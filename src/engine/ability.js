import { validateKeyCost } from './key-cost.js'
import { normalizePatrolTarget } from './patrol-target.js'
import { validateDamageSourceRule } from './effect-provenance.js'
import { validateSealEntry } from './seal-entry.js'
// 诡镇奇谈：卡牌版 · 声明式能力注册表（Ability Registry）
//
// P0-A 的核心。此前「一张卡能做什么」只有两个去处：
//   1. src/cards/card-effects.js 的效果 DSL（能力被写死成 effect 对象）；
//   2. engine.js 里按卡号/调查员名写死的分支（elder sign、看门狗、安奎娜……）。
// 本模块提供第三种、也是主张长期使用的去处：卡片模块只导出**描述子数组**，
// 引擎按窗口枚举、按成本校验、按上限记账，执行时调用描述子自己的 resolve()。
//
// 描述子形状（除 kind 外全部可选）：
// {
//   kind: 'action' | 'free' | 'reaction' | 'forced' | 'constant' | 'elderSign' | 'setup'
//       | 'played' | 'commit' | 'weakness' | 'entersPlay' | 'leavesPlay',
//   label: '横置：获得 2 资源',        // 牌桌与 AI 看到的行动文案
//   text:  '卡面原文',                  // 便于审计对照，不参与结算
//   trigger: 'clueDiscovered' | ['a','b'],   // reaction/forced 必填，见 windows.js
//   criteria: [here(), engagedWithMe()],     // 可否使用（matcher.js 组合子）
//   target:  { kind: 'enemy', query: ... },   // 需要选择目标时（见 targets.js）
//   cost:    { action, exhaust, uses, resources, clues, discardSelf, horror, damageSelf },
//   limit:   'oncePerTest' | { scope, owner, count },   // 见 limits.js（Phase 2 C4）
//   fromHand: true,                    // 事件卡：从手牌打出（结算后按打出规则弃置）
//   countsAs: 'evade',                 // 本次能力按哪种行动结算（借机攻击判定；旧式能力写在 effect.kind）
//   duringOwnSkillTest: true,          // 只在本人检定期间可用
//   effect / skill / weakness / entersPlay / leavesPlay,  // 生命周期钩子的数据体
//   resolve(ctx)                       // ctx = { state, inv, seat, source, descriptor, target, context, events, api }
// }
//
// 条目级字段（一个 src/cards/entries/<code>.js 条目）：
//   { code, modifiers[], abilities[], elderSign, playCondition[], uses, usesType, discardWhenEmpty,
//     name, source }
//
// 约定：
//   · 注册在模块加载时完成；内容错误（未知 kind、缺必填 payload、未知 trigger、未知 target、
//     未知费用字段、非法费用表达式、非法 limit）在注册时直接抛错，而不是等到对局中途静默失效。
//   · kind 为 action/free 的描述子会同时生成一份旧式 ability 形状（label/cost/effect），
//     使 legalMoves、牌桌按钮、doAbility 无需为能力层写第二套枚举。
//   · 描述子不可变（Object.freeze）；引擎不得就地修改描述子，运行期数据放 state。
//   · 生命周期钩子（played/commit/weakness/entersPlay/leavesPlay）只带数据体、不带 trigger，
//     读点在 lifecycle.js；`weakness` 可带 resolve 接管揭示结算。
//   · Phase 2：费用表达式（C3，cost.js）与上限作用域/归属（C4，limits.js）是两个独立模块，
//     本文件只负责在注册时校验它们，并在读点上再导出，避免引擎出现第二套口径。

import { normalizeTrigger, isKnownWindow, windowKind } from './windows.js'
import { normalizeTarget } from './targets.js'
import { normalizeLimit } from './limits.js'
import { NUMERIC_COST_KEYS, validateCostValue } from './cost.js'
// P2-4：重印别名数据（015xx → 01xx，事实源 cards-data）。注册期按这份映射生成「只改 code」的别名条目。
import { ALL_CARDS } from '../cards/cards-data.js'
import { collectionLoanPrintedCode } from './collection-loans.js'
import { reprintAliasesFor, reprintEntry } from '../cards/entries/_reprint-aliases.js'
import { registerDeckCardRule } from '../../web/deck-rules.js'
import { customizationOptions as registeredCustomizationOptions, registerCustomizationChoices, registerCustomizationEffects, registerCustomizationOptions } from './tsk-customizable.js'
import { validateTokenCost } from './token-cost.js'
// Phase 2（C4）：上限的作用域与归属从 ability.js 搬进 limits.js，这里只保留再导出，
// 引擎与测试的 import 位置因此不需要改（引擎仍从 ability.js 取 limitUsed）。
export { describeLimit, limitKey, limitUsed, markLimitUsed } from './limits.js'

export const ABILITY_KINDS = Object.freeze(['action', 'free', 'reaction', 'forced', 'constant', 'elderSign',
  // Phase 5（5c-39）：开局效果（「原定计划」），只在 setup 阶段跑一次。
  'setup',
  'played', 'commit', 'weakness', 'entersPlay', 'leavesPlay'])

// Phase 3（D1）：条目的作用域。'card' / 'investigator' 是玩家侧通道（叙述见文件头）；
// 其余是非玩家卡通道：敌人、地点、幕/议程、剧情支援、威胁区遭遇卡。
// scope 决定引擎在哪个枚举点把这张卡的行为挂进窗口，以及审计把它算进哪本账。
export const ABILITY_SCOPES = Object.freeze(['card', 'investigator', 'enemy', 'location', 'act', 'agenda',
  'storyAsset', 'treachery', 'scenario'])
// 非玩家作用域：这些卡不在调查员的控制列表里，由引擎按「场上实体」枚举。
export const NON_PLAYER_SCOPES = Object.freeze(['enemy', 'location', 'act', 'agenda', 'storyAsset', 'treachery', 'scenario'])

const KINDS_NEEDING_TRIGGER = new Set(['reaction', 'forced'])
// 生命周期描述子不带时机窗口，但必须带自己的数据体：
//   played       效果 DSL（事件卡打出）
//   commit       检定档案（投入技能检定）
//   weakness     弱点档案（揭示时结算）
//   entersPlay   效果 DSL（进场钩子）
//   leavesPlay   效果 DSL（离场钩子）
const KINDS_NEEDING_PAYLOAD = Object.freeze({
  played: { field: 'effect', hint: '效果解释器的纯数据描述' },
  commit: { field: 'skill', hint: '检定档案' },
  weakness: { field: 'weakness', hint: '弱点档案（揭示时由 resolveWeakness 结算）' },
  entersPlay: { field: 'entersPlay', hint: '进场时结算的效果数据' },
  leavesPlay: { field: 'leavesPlay', hint: '离场时结算的效果数据' },
})
const LIFECYCLE_KINDS = new Set(Object.keys(KINDS_NEEDING_PAYLOAD))
// Phase 5（5c-19）：这两个生命周期钩子允许「只带 resolve」——效果 DSL 表达不了时由 resolve 接管，
// 读点仍是 lifecycle 的 playedEffect / entersPlayEffect，引擎侧没有第二条路径。
// 第 5 步 P7：leavesPlay 同理（05313/05316 的绑定副本收回要走 api.bonded.return）。
const LIFECYCLE_RESOLVE_KINDS = new Set(['played', 'entersPlay', 'setup', 'leavesPlay'])
const COST_KEYS = new Set(['action', 'exhaust', 'uses', 'resources', 'clues', 'discardSelf',
  'exileSelf', 'horror', 'damageSelf', 'assetDamage', 'discardHand', 'discardHandIcon', 'discardHandType', 'discardHandIcons', 'discardControlledAsset',
  // Phase 5（5b-6）：旧式反应的「花 1 线索但放回地点」费用（02302 马莱森博士）。
  // 读点在 triggerReaction 的付费段：clues 照扣，returnClue 为真时把线索放回所在地点。
  'returnClue', 'damage', 'doomOnSource', 'drawEncounter', 'groupClues'])
const DESCRIPTOR_KEYS = new Set(['kind', 'allowTeamActivation', 'id', 'label', 'text', 'trigger', 'criteria', 'target', 'cost', 'prepay',
  'limit', 'fromHand', 'fromDiscard', 'noPlayCost', 'duringOwnSkillTest', 'oncePerTest', 'oncePerPhase', 'requiresNoClues',
  'maximumInvestigatorDamage', 'requiresEncounterDeck',
  // Phase 5（5c-37）：支援能力上的计数器上限（「时间借取」最多 3 声滴答）；读点在 canAffordAbility。
  'maxClicks',
  'resolve', 'effect', 'skill', 'weakness', 'entersPlay', 'leavesPlay', 'additionalTokenCost',
  'source', 'simplified', 'note', 'partOfAbility', 'additionalKeyCost',
  // Phase 2：事件卡的打出关键字从 EFFECTS 顶层字段搬进描述子（迁移逃生卡的前提）。
  'fast', 'noOpportunityAttack', 'noOpportunityAttackFrom',
  // Phase 5（5c-24）：`played` 描述子也能声明「打出后去向」——移出游戏 / 加入胜利区 / 变成场上卡。
  'becomesAsset', 'exileAfterPlay', 'addToVictory',
  // Phase 5（5c）：能力"按哪种行动结算"。旧式能力把这件事写在 `effect.kind`（`fight`/`evade`），
  // 描述子用 resolve 实现时没有 effect 数据体，需要显式声明，否则借机攻击判定会把它当成普通行动。
  'countsAs', 'additionalActionKinds',
  // 第 2 步 P2.7：能力按哪种行动结算（'parley' 谈判不引发借机攻击）。
  'actionKind',
  'range',
  'groupClueScope',
  // Phase 5（5b-6）：反应能力的"旧式询问"兼容标记。
  // 从 `EFFECTS[code].reactions` 搬过来的反应描述子带这个标记：引擎仍用旧式反应询问
  // （`是否触发「X」的反应？` + skip/trigger）结算它，保证迁移前后玩家看到的提示与状态指纹一致。
  // Phase 6 删掉旧式询问后，这个标记随之消失。
  'legacyReaction',
  // P2-4（2026-10-28）：「快速事件统一通道」标记（只能写在 reaction + fromHand 描述子上）。
  // reactionWindow 用 ability.js#quickEventView 把 played+fast 与 reaction+fromHand+quickEvent
  // 归一成同一份候选视图：唯一候选出口（反应窗口的旧手牌下标 id/卡名 label/⚡ 日志/去向旗标）
  // 与唯一执行器（assets.js#playReactionCard）。这样两种写法不再各走一条窗口/弃牌口径。
  'quickEvent', 'windowCostIncrease', 'useBeforePlayCost',
  // 强制/反应描述子默认会写一行「✨ 使用「X」…」；印在敌人卡上的强制效果通常没有这行，
  // 用 silent 保持迁移前后的日志逐字一致（读点在 openAbilityWindow -> executeDescriptor）。
  'silent'])
// 这里仍包含迁移期遗留的扁平兼容字段；它们不是新增内容的扩展目录。新机制优先进入
// abilities/modifiers/playCondition 或有类型的通用规则组，禁止再增加以单卡/角色命名的布尔字段。
// 存量清理由 audit/card-entry-compliance.json 与架构守卫跟踪。
const ENTRY_KEYS = new Set(['code', 'name', 'kind', 'scope', 'text', 'abilities', 'modifiers', 'elderSign', 'source',
  // 第 2 步 P2.9：塔罗的开局入场 / 手牌封锁 / 不能换掉（只有布尔值，无行为代码）。
  'entersPlayFromOpeningHand', 'blocksCommitWhileInHand', 'cannotMulliganAway',
  // 八循环 TSK P6：定制升级卡的勾选面板契约。选项与运行时效果由条目静态声明
  // （数据来自 cards-data 的 customizationText），注册期统一登记到 tsk-customizable 原语；
  // 读点：web 定制面板/升级校验（api.interactions.tsk.customizable）与 modifiers 的 playCost 修正。
  'customizationOptions', 'customizationEffects', 'customizationChoices', 'enemyAttachmentTestDifficulty',
  'uses', 'usesType', 'playCondition', 'simplified', 'note', 'onFound', 'assetRule', 'flags', 'additionalTokenCost', 'playCostModifier', 'playTimingProvider',
  // P2-4：重印别名条目（注册期由 canonical 克隆生成）记录 canonical 卡号，供指标/审计去重。
  'reprintOf',
  // Phase 5（D2）：「用完弃置」是使用次数元数据，与 uses/usesType 同层。
  // 读点仍是 assetEffect / executeDescriptor 两处，旧 DSL 字段逐渐消失。
  'discardWhenEmpty',
  // Phase 5：资产/调查员卡的「快速」「不引发借机攻击」也是卡面关键字，需要与事件卡同名的条目级字段
  // （事件卡写在 played 描述子上；资产没有 played 钩子，只能写在条目上）。
  // Phase 5（5b-7）：「天赋」牌的自动投入档位（`freeTriggers`）与配套的 `minimumHandForBoost`，
  // 以及「沉静」关键字（`composure`，非直接恐惧必须分配给该支援）。读点都在 `assetEffect` 合并处。
  'freeTriggers', 'minimumHandForBoost', 'composure',
  // Phase 5（5c-10）：从弃牌堆打出与「打出后去向」（洗回牌库 / 移出游戏）。
  // 旧 DSL 把它们写在 EFFECTS 顶层，读点分别是 play-condition 与 doPlay 的收尾段。
  'playableFromDiscard', 'playableOnlyFromDiscard', 'returnToHandAfterPlay', 'shuffleBackAfterPlay', 'removeAfterPlay',
  'connectsAttachedLocations',
  // Phase 5（5b-9）：资产上的规则性字段（回合结束自愈恐惧 / 维护阶段付费 / 被击败反伤 / 恐惧转移 / 不可离场）。
  'healSelfHorrorAfterTurn', 'forcedUpkeepPayOrDiscard', 'defeatedDamage',
  'redirectOneHorrorToSelf', 'cannotLeavePlay',
  // P7 TDC 11662/11663/11664：遭遇附属「将离场时的去向」声明（setAside / removed / victory），
  // 读点 scenario-decks.js#discardEncounterAttachment（引擎统一路由，不再由章节 flag 近似）。
  'leavesPlayTo',
  // Phase 5（5b-10）：入场封印 / 替换封印旧印 / 附属目标声明（`attachTo` + `onAttach`）。
  'sealOnEnter', 'substituteSealedElderSign', 'attachTo', 'onAttach',
  // 2026-10-25：05042「必须留在起始手牌」的条目级声明字段。
  // 2026-10-26：占用豁免泛化为 slotExemptions:[{ slot, traitsAny?, count }]（05009 工具手槽）。
  'staysInOpeningHand', 'slotExemptions',
  // 2026-10-25：05230 瞄准镜「所附属支援不能攻击与你交战的敌人」宿主限制读点。
  // 2026-11-09：05230 的「本地无敌人时宿主攻击仍可激活、改指连接地点」也走附属声明读点。
  'hostCannotAttackEngaged', 'hostAttackConnecting',
  // 地点计数器型障碍（奥术屏障 02102）：检定难度、取消/继续选项与「弃牌库顶 N 张」都由卡条目声明，
  // 引擎按 locationBarrier.counter 找规则，不再写死卡号（REPORT.md 第 1 批）。
  'locationBarrier',
  // 地点自身的行为规则（墓地 01133 / 扭曲的道路 01151）：进入失败的选项、离开检定都声明在卡条目上。
  // 与 locationBarrier 一样是静态注册表数据，不进 state，因此不改重放指纹。
  'locationRule', 'scenarioRule',
  // 调查员卡面规则（旧 INVESTIGATOR_ABILITIES 表的数据体，第 6 批搬进单卡条目）。
  'investigator',
  // 诡计的自己规则别名：卡面数据里的 kind 可能是卡名（onWingsOfDarkness），
  // 由条目映射成通用 kind，避免引擎 switch 认识具体卡（REPORT.md 第 2 批）。
  'penaltyKind',
  // 「没有线索时获得涌动」这类数据开关；放条目上，不写进关卡定义（否则会改 state 指纹）。
  'surgeIfNoClues',
  // 敌人卡面的特殊规则（数值/布尔）：双倍负修正、远程难度减免、只能被某张卡伤害等。
  // 原 card-rules.js 的 ENEMY_RULE_FLAGS，按 REPORT.md 第 3 批搬进卡条目。
  'enemyRule',
  // P6（食梦者）：这张牌被「查找牌库」找到时的规则（神秘证据 / 惊人的发现）。
  // 形状 `{ mode: 'reaction'|'forced', label, take?, discard?, cancelSearch?, drawEncounter?, discoverClue? }`；
  // 读点是 src/engine/deck-ops.js 的 searchedCardsWindow（牌还在牌库里，描述子枚举看不到它）。
  'searchedCardRule',
  'onUsesEmptied',
  'cannotAffectOtherInvestigators',
  'trackActionHistory', 'trackDefeatedEnemyHealth', 'trackDefeatedEnemyPrintedHealth', 'sharedSlotGroup', 'ignoreSkillSubstitution',
  'trackRoundActionHistory', 'trackFailedTestsThisTurn', 'handCommitIconReduction', 'campaignDeck',
  'zoneReplacement',
  'deckConstruction',
  'attachedAssetsIgnoreSlots',
  'bondedShufflePlayCost', 'discardPlayCost', 'optionalPlayActionDiscount',
  // 敌人脚本钩子（函数，不进入关卡定义，避免 structuredClone 失败）。
  'enemyScript', 'treacheryScript',
  // 隐藏卡/威胁区卡的数据型规则（第 7 批从 content/.../card-data.js 的表搬来）。
  'hiddenRule',
  'threatEffect', 'encounterLookRule',
  'treacheryRule',
  // 威胁区卡面的「当你将受到伤害/恐惧时」强制修正（02221 灵魂之歌 / 05269 同文重印）。
  // 形状 `{ trigger: 'damage' | 'horror', extra: number, discard?: boolean }`；
  // 读点：enemies.js 的 applyHarm，在 scenarioBehavior.beforeHarm 之后、分配伤害之前。
  'harmInterceptor',
  // 敌人入场/移动后在该地点放裂口（05311 混沌见证者）：数据声明，章节按字段统一执行。
  'breachOnEnter',
  // 2026-10-25 第四轮修复 cannot-cancel-card-flag（05342）：「本卡的显现效果不能被取消」。
  // 读点：encounter.js 抽牌取消窗口、treachery-tokens.js 显现窗口、api.cancelEncounterDraw。
  'cannotBeCanceledRevelation',
  // 幕/议程揭示规则（第 7 批从章节 behavior.js 的 originalCode 分支搬来）。
  'actRule',
  'agendaRule',
  // 第 120 轮：同一卡号在不同剧本里的议程规则不同时，按剧本提供变体
  // （读点：card-rules.js 的 agendaRuleFor(code, scenarioId)）。
  'agendaRuleByScenario',
  // 地点标记（第 7 批：历史房间等章节级分组）。
  'historicalRoom',
  // 条目声明「这张遭遇卡的规则已经实现」，替代 encounter-rules 里的卡号集合。
  'implemented',
  // 密谋毁灭阈值按调查员人数计算（第 7 批从内容层 card-data 的集合搬来）。
  'doomPerInvestigator',
  // 卡面「跳过神话阶段的放毁灭步骤」（03121/03122/03123）：引擎在 runMythos 读当前议程条目。
  'skipMythosDoom',
  // 卡面「在本密谋推进时，不要移除……毁灭标记」（04055/04211 地点、05326/05327/05328 敌人、
  // 05044/05149 自身）：引擎在 advanceAgenda 的 clearDoomInPlay 读这个条目字段。
  // 'locations' | 'enemies' | 'self'
  'doomKeptOnAgendaAdvance',
  // 卡面「离场时从游戏中移除」（03182a 丹尼尔·契斯特菲尔德）。
  'removeFromGameOnLeave',
  // 卡面「受到恐惧时，只要有 1 点没有分配给这张支援就受到 1 点伤害」（03182a）。
  'horrorOverflowDamage',
  // 威胁区卡「还有恐惧时不能离场」（01009 死灵之书）。
  'threatCannotLeaveWhileCounters',
  // 威胁区卡的可执行「摆脱」行动（第 7 批从内容层 encounter-rules 的表搬来）。
  'threatAction',
  // 剧情角色（第 8 批：不再在引擎里写死丽塔/古代遗物等卡号）。
  'storyRole',
  // 第 123 轮（第 8 批）：战役层读的条目字段，取代 src/campaign 里的卡号表。
  // - `researchRequirement`：升级这张卡需要哪条战役记录（奇怪的溶液 / 古代雕文）；
  // - `startingXp`：调查员开局额外经验（马泰奥神父）；
  // - `shrewdAnalysis` / `arcaneResearch`：两张永久资产的身份标志（老练分析 / 奥术研究）；
  // - `uniqueInDeck`：战役把这张卡加入牌组时同名只保留一张（丽塔·钱德勒）；
  'researchRequirement', 'startingXp', 'shrewdAnalysis', 'arcaneResearch',
  'researchUpgradeFrom', 'trackTestAssetSource',
  'drawAfterShuffleBack',
  'uniqueInDeck',
  // 「中毒」这类弱点：战役补给点/药品按这个标志找它（第 8 批，取代 campaign-effects.js 的默认卡号）。
  'poisonWeakness',
  // 第 124 轮：把 card-rules.js 最后几个流程常量交给条目声明。
  // - `randomBasicWeakness`：「随机基础弱点」占位卡自身的卡号；
  // - `doomPerInvestigatorAmount`：旧存档里议程毁灭阈值按人数计的倍率；
  // - `legacyStraitjacket` / `legacyFightOrFlight`：旧存档迁移要认的两张卡。
  'randomBasicWeakness', 'doomPerInvestigatorAmount', 'legacyStraitjacket', 'legacyFightOrFlight',
  // 第 125 轮（第 8 批）：公开投影里的「翻面/变体」表现（03009 苏菲）。
  // 形状 `{ code, minDamage }`：调查员伤害达到 minDamage 时，投影成另一张卡。
  'observationVariant',
  // 地点复仇点何时「视同进入胜利区」（第 7 批从内容层 encounter-rules 搬来）。
  'vengeanceWhile',
  // 只进注册表、不并进 state 的敌人规则（第 7 批：避免改变场景定义哈希）。
  'enemyStatRule',
  'enemySpawnRule',
  // 共享遭遇卡的结算入口（第 7 批：从内容层 encounter-rules 的 if 链搬来）。
  'encounterResolve',
  // 共享遭遇入口的生效战役（第 7 批：避免不同战役的同号卡互相覆盖）。
  'encounterResolveCampaigns',
  // 原 card-rules.js 的其余卡号级规则（第 3 批），全部由卡条目自己声明：
  // 清空某类特质、强制显示反应提示、中毒威胁、议程手牌惩罚、调查额外行动、
  // 地点计数器、空生成点放地点、苍白面具、遗物折扣、移出游戏去向、弱点升级来源。
  'blanksTraits', 'explicitReactionPrompt', 'poisonThreat', 'agendaHandSizePenalty',
  'investigateExtraActions', 'locationCounter', 'placesLocationForEmptySpawn', 'pallidMask',
  'relicDiscountLocation', 'relocateDestination', 'scenarioPlayable', 'cluesFromSurvivors', 'upgradesFrom',
  // Phase 5（5b-11）：击败敌人后横置治愈恐惧。
  'exhaustOnEnemyDefeatedHealHorror',
  // Phase 5（5b-6d）：被动数据体（stats / handSizeBonus / sanityBonus …）。
  // 过渡方案：整块搬到条目上，读点仍是 assetEffect 的合并结果；5b-8 再逐键换成 modifiers。
  'passive',
  // Phase 5（5c-20）：卡面自带的「打出限制」与「团队仅限 N 张」。
  // 旧 DSL 写在 EFFECTS 顶层、由引擎的 cardPlayBlockedReason 读；搬到条目上之后读点不变
  // （先读条目、再回落 EFFECTS），这样迁移不影响 legalMoves 的可见性。
  'playRestriction', 'teamLimit',
  // Phase 5（5c-24）：「打出后去向」的三个字段也允许写在条目上（与 played 描述子同层），
  // 读点在 doPlay 的收尾段（移出游戏 / 加胜利区 / 卡牌本身留在场上）。
  'becomesAsset', 'exileAfterPlay', 'addToVictory',
  // Phase 5（5c-24）：这张支援会把封印其上的混乱标记当成本次检定的结算结果（危险预感）。
  'substituteSealedToken',
  // Phase 5（5c-34）：这张支援的 attachedCards 可以当作手牌打出（背包）。读点见 doPlay / legalMoves / validateMove。
  'cardBackpack',
  // Phase 5（5c-39）：这张支援的 attached 可以当作手牌打出（原定计划）；读点同 cardBackpack。
  'cardPlan',
  // Phase 5（5c-39）：手上有（或附属在计划里）这张牌时，动作前要留时间曲折快照。
  'rewindAction',
  // Phase 5（5b-8）：安奎娜这类「把这次攻击转给另一个敌人」的支援；读点在 tryAquinnahRedirect。
  'redirectAttackToAsset',
  // Phase 5（5b-8）：神话阶段结束时弃掉这张支援（戴红手套的男子）；读点在 mythosPhase。
  'forcedMythosEndDiscard',
  // Phase 5（5b-9）：关间免费替换（适应性，次数即上限）；读点在 campaign.js 的 upgrade 报价。
  'adaptableSwaps',
  // Phase 5（5b-9）：结局结算时的「卡戎的银币」契约（+2 经验、被击败即死亡）；读点在结局发经验段。
  'obolContract',
  // 2026-10-26：书位已并入 restrictedSlots（受限额外槽原语），不再单独注册 tomeHandSlotsPerCopy。
  // Phase 5（5a-6）：回合开始把卡上的 clicks 换成额外行动（时间借取）。
  'clicksToActions',
  // Phase 5（5a-7）：控制占用盟友槽位的支援时自我弃掉（自食其力）。
  'discardIfControllingAlly',
  // Phase 5（5a-8）：威胁卡在结局带来的创伤（计数 / 充能阈值）。
  'mentalTraumaIfCounters',
  'physicalTraumaIfUsesBelow',
  // Phase 5（5a-8）：「谈判」检定的难度降低（02272）。
  'negotiationDifficultyReduction',
  // Phase 5（5a-9）：本该成功时改为再揭示一枚标记（雷克斯的诅咒）。
  'rerollRevealedTokenOnSuccess',
  // Phase 5（5a-10）：花 1 充能改揭示 2 枚标记并选 1（古代雕像）。
  'chaosTokenExtraReveal',
  // Phase 5（5a-12）：弱点入场时横置你所有支援（噩梦来袭）。
  'weaknessExhaustsAssets',
  // Phase 5（5a-18）：打出的事件进牌库顶（温蒂的护身符）/ 打出时自选花费（珍妮的双枪）。
  'playedEventsToDeckTop',
  'chooseResourceCostOnPlay',
  // 2026-11-05：X 费用卡把「选定的 X」记到哪：缺省 uses（02010 装填等量弹药）；paidX 供卡面读点
  // 使用（07268「封印至多 X」读 paidX）。参考实现两者都按 PaidForCardCost 的实付资源结算。
  'variableCostPaidAs',
  // Phase 5（5a-18）：打出后留在场上（屏障这类附属事件）。
  'keepOnPlay',
  // Phase 5（5a-19）：调查员被消除时离场（远古遗物这类支援）。
  'discardOnElimination',
  // Phase 5（5a-21）：花资源取消并重抽标记（幸运骰）/ 投入后流放换自动成功（天赐良机）。
  'rerollTokenCost',
  'exileForAutoSuccess',
  // Phase 5（5a-22）：抽到后留在手里的弱点（黑暗回忆）。
  'weaknessStaysInHand', 'cannotLeaveHand',
  'hiddenEnemyInHand',
  'asIfEvent',
  // P0：留在手牌时的提示文案（03142 黑玛瑙扣环）。
  'weaknessHandNote',
  // Phase 5（5a-24）：附属在宿主支援上时给宿主的技能加成（值得信赖）。
  'attachedSkillBonus',
  // Phase 5（5a-25）：弱点在离承受者最远的地点生成（随行鬼影）。
  'weaknessSpawnsAtFarthestLocation',
  // 批次 3（12099）：弱点在离承受者最远且无调查员的地点生成。
  'weaknessSpawnsAtFarthestEmptyLocation',
  // 批次 3（12098/12012）：威胁区卡不能被移出游戏（除非结算强制移除）。
  'cannotLeavePlay',
  // 批次 3（12003）：游戏结束时无条件承受 1 点肉体创伤。
  'physicalTraumaAtGameEnd',
  // 批次 3（12006）：游戏结束时仍在手牌则少获得 N 点经验。
  'xpPenaltyInHand',
  // 批次 3（12012）：在场期间不能触发其它支援上的能力。
  'cannotTriggerOtherAssetAbilities',
  // 批次 3（12052）：轮末把该装备返回手牌。
  'returnAssetToHandAtRoundEnd',
  // 批次 3（60454）：同地点任意调查员受伤时，每轮第一次让该调查员受恐惧。
  'locationHarmFirstPerRound',
  // 批次 3（60465）：轮末把该装备洗回牌库。
  'shuffleAssetIntoDeckAtRoundEnd',
  // Phase 5（5a-26）：复制牌库下方的事件（彩绘世界）/ 附属期间让敌人 aloof（藏身地点）。
  'copiesBeneathEvents',
  'grantsHidingSpot',
  // Phase 5（5a-27）：附属触发型（埋伏 / 陷阱）。
  'ambushAttachment', 'discardWhenNoInvestigator', 'spawnChoices', 'charlesRoss', 'handSlotsPenaltyWhileInvestigating', 'spawnFarthestFromAll',
  'spawnMostClues', 'spawnRearmost', 'spawnAtStoryAsset',
  'detachAction', 'spawnAncientFirst', 'darkPactForced', 'replacementCode',
  'bonusVsVictoryCombat', 'bonusVsVengeanceAgility',
  'snareAttachment',
  // Phase 5（5a-28）：附属提供地点行动（捷径）/ 禁放毁灭 / 禁重整（手铐）。
  'grantsShortcutMove',
  'restrainsDoom',
  'restrainsReady',
  // Phase 5（5a-29）：附属给宿主的「攻击怪物 +N 伤害」。
  'monsterAttackDamageBonus',
  // Phase 5（5a-30）：抽牌后花秘密做什么（古代巨石：damageEnemy / healHorror）。
  'cardDrawSecretAction',
  // Phase 5（5a-31）：光环（丽塔）/ 鉴定后弃置自身（古代巨石）。
  'auraWhileInPlay',
  'identifiedStoneOnInvestigateSuccess',
  // Phase 5（5a-32）：移除自身来跳过/重复阶段（黄金怀表）。
  'skipOrRepeatPhase',
  // Phase 5（5a-33）：黄衣之王威胁（改变敏的投入规则）。
  'kingInYellowThreat',
  // Phase 5（5c-35）：这个 played 描述子的结算不写 `使用「X」：…` 日志（复刻旧数据体事件卡）。
  'quietPlay',
  // Phase 6（6e-14）：「入场时放毁灭」与「回合结束弃置自己」也是条目级规则字段，
  // 读点分别是 doPlay 的入场段（assetEffect 合并后读 eff.onPlayDoom）与回合结束扫描。
  'onPlayDoom', 'discardAtRoundEnd',
  // 2026-10-25 第五轮修复 05186：花费充能/弹药时获得等量资源。
  'spentUsesGainResources',
  // 2026-10-25 第五轮修复 05150：打出一张牌时「场上来源」可能有的减费上限（number 或函数）。
  'playCostReductionProvider',
  // 2026-10-25 第六轮新增条目字段（05112/05019/05013/05196/05279/05323/05021）。
  'restrictedSlots', 'cannotLeavePlayWhile', 'beneathPlayAsIfInHand', 'teamActivatable',
  'attachedCommitAsIfInHand', 'commitFromPlay',
  'commitIconBonus',
  'playAsHand', 'lureAttachment', 'payOrDiscardSelf', 'ignoreCosts',
  // 2026-10-25 第七轮（05008/05021/05323 内容准备需要）：
  'redirectHeal', 'overflow', 'blockHealOtherCards', 'locationLure', 'discardAtRoundEnd',
  'playAttachedEvents', 'weaknessPlaysAsAsset', 'playAttachedEventCost', 'playAttachedEventStaysAttached',
  // Phase 6（6e-15）：起始资源修正（02037 负债）、使用次数取自战役记录（04230/04231）、
  // 「入场时封印若干标记」的选择式封印（04030/04031）、标记当结算结果（04030）、
  // 回合结束付费或弃置（04031）、符号标记充能（04311）、用尽移出游戏（04311）。
  'startingResources', 'usesFromStoneRecord', 'sealOnEnterChoice',
  // 第 5 步 P7：永久卡的开局手牌修正（05276 苦心钻研）。读点：setup.js#drawOpeningHand。
  'openingHandBonus',
  'returnToHandOnAutoFail', 'forcedTurnEndPayOrDiscard', 'chargesOnSymbolReveal',
  'removeFromGameWhenEmpty',
  // Phase 6（6e-16）：最后一批规则字段 —— 敌人弱点数据、可打出的弱点、手牌 Horror、
  // 非法物的快速/费用优惠、幸存者事件折扣、每人张数限制。
  'enemyWeakness', 'playableWeakness', 'endTurnInHandHorror', 'endTurnInHandDamage', 'fastForIllicit',
  'survivorEventDiscount', 'limitPerInvestigator', 'limitPerLocation', 'engageNoOpportunityAttack',
  // 第 5 步 M1 调查员批次（P6）：三个只有卡面语义的布尔标记。
  // - `threatHorrorSink`：威胁卡上的恐惧优先被治疗，其他卡牌的恐惧不能被治疗（05008 理性思考）；
  // - `blocksHealReward`：在场时不能从「治愈恐惧后获得资源」的能力获利（05008）；
  // - `avoidHunchShuffle`：本应洗入直觉牌库时改为进入威胁区域（05010 悬案）。
  'threatHorrorSink', 'blocksHealReward', 'avoidHunchShuffle',
  // 2026-10-27：区域许可——声明后这张牌在威胁区里也能被「打出」（05010 悬案被改为加入威胁区域后
  // 仍可结算「放 1 个线索 + 移出游戏」）。读点：play-condition.playAccess().fromThreat、
  // moves.js 的合法行动/validateMove、actions.js 的 doPlay（fromThreatId）。
  'playableFromThreat',
  // 2026-10-25 本循环修复 05010：「本场冒险少取得 N 点经验」的通用条目字段，读点在
  // campaign-flow.applyResolutionEffects 的 XP 结算循环（威胁区里有该卡时生效）。
  'scenarioXpModifier',
  // 2026-10-25 第四轮修复 05012：游戏结束时仍在手牌中则承受 1 点精神创伤。
  'traumaAtGameEndWhenInHand',
  // 2026-10-25 第四轮修复 05041：威胁区光环——同地点调查员的检定平局按失败结算。
  'failTies', 'transferOnControllerDefeat', 'movesThroughVoid', 'betweenActionsAnyTurn',
  // P7 TDC：受控剧情资产（神器）可像玩家资产一样声明 action/free 能力，
  // 由 controlledAbilityCards 枚举进玩家行动窗口；仅 scope:'storyAsset' 允许。
  'controlledAsset',
  // P7 TDC 11688 黏土恐怖：受控剧情资产对匹配特性敌人的关键词/猎物改写声明。
  // 形状 { enemyOverride: { trait, lose?: ['patrol','prey'], gain?: ['hunter'], prey?: 'controller' } }；
  // 读点 src/engine/story-asset-rules.js → turn.js（猎手/巡逻）与 card-ops.js#preyTarget（猎物）。
  'storyAssetRule',
  // P7 TDC 11690/11691a 幕牌 [fast]：「在你所在地点的一次攻击期间，花费 1 线索：本次攻击伤害 +1」。
  // 形状 { clueDamageBonus: { cost, amount } }；读点 moves.js 的额外 fight 变体 + dispatch 扣线索/加伤。
  'attackRule',
  'fast', 'noOpportunityAttack'])

// 条目级「能不能打出」条件：函数式 predicate，或 { when, message }（message 直接展示给玩家）。
// 与描述子的 criteria 共用 matcher.js 的 ctx 形状，读点是 src/engine/play-condition.js。
export function normalizePlayCondition(raw, origin = 'playCondition') {
  if (raw == null) return null
  if (!Array.isArray(raw)) throw new Error(`${origin}: playCondition 必须是数组`)
  return Object.freeze(raw.map((item, index) => {
    if (typeof item === 'function') return Object.freeze({ when: item, message: null })
    if (item && typeof item === 'object' && typeof item.when === 'function') {
      return Object.freeze({ when: item.when, message: item.message ? String(item.message) : null })
    }
    throw new Error(`${origin}[${index}]: playCondition 项必须是函数或 { when, message }`)
  }))
}

const REGISTRY = new Map()
const KNOWN_WINDOW_WARNINGS = new Set()

// ---------------------------------------------------------------------------
// 校验与规范化
// ---------------------------------------------------------------------------

function assertKnownKeys(object, allowed, origin) {
  for (const key of Object.keys(object)) {
    if (!allowed.has(key)) throw new Error(`${origin}: 未知字段 ${key}`)
  }
}

// 第 5 步 P7：条件技能图标（commit 描述子的 skill.conditionalIcons）。注册期校验形状，
// 避免条件名/图标名写错后在对局中途静默失效。读点：src/engine/stats.js#commitIcons。
const COMMIT_ICON_NAMES = new Set(['willpower', 'intellect', 'combat', 'agility', 'wild'])
const COMMIT_ICON_CONDITION_KEYS = new Set([
  'remainingHealthSanityAtLeast', 'handAtLeast', 'resourcesAtLeast', 'doomAtLeast', 'controlledTraitAtMost',
])

function validateConditionalIcons(list, origin) {
  if (!Array.isArray(list)) throw new Error(`${origin}: conditionalIcons 必须是数组`)
  for (const [index, item] of list.entries()) {
    if (!item || typeof item !== 'object') throw new Error(`${origin}: conditionalIcons[${index}] 必须是对象`)
    if (!item.when || typeof item.when !== 'object') throw new Error(`${origin}: conditionalIcons[${index}] 缺少 when`)
    for (const key of Object.keys(item.when)) {
      if (!COMMIT_ICON_CONDITION_KEYS.has(key)) {
        throw new Error(`${origin}: conditionalIcons[${index}] 未知条件 ${key}`)
      }
    }
    if (!item.icons || typeof item.icons !== 'object') throw new Error(`${origin}: conditionalIcons[${index}] 缺少 icons`)
    for (const key of Object.keys(item.icons)) {
      if (!COMMIT_ICON_NAMES.has(key)) throw new Error(`${origin}: conditionalIcons[${index}] 未知图标 ${key}`)
      if (!Number.isInteger(item.icons[key]) || item.icons[key] < 1) {
        throw new Error(`${origin}: conditionalIcons[${index}] 图标 ${key} 必须是正整数`)
      }
    }
  }
}

export function normalizeDescriptor(raw, { code, index }) {
  const origin = `能力 ${code}#${index}`
  if (!raw || typeof raw !== 'object') throw new Error(`${origin}: 描述子必须是对象`)
  assertKnownKeys(raw, DESCRIPTOR_KEYS, origin)
  validateTokenCost(raw.additionalTokenCost)
  validateKeyCost(raw.additionalKeyCost)
  if (raw.skill?.tokenModifiers && Object.entries(raw.skill.tokenModifiers).some(([face, amount]) => !['bless', 'curse'].includes(face) || !Number.isFinite(amount))) throw new TypeError(`${origin}: 非法技能标记修正`)
  const kind = raw.kind
  if (!ABILITY_KINDS.includes(kind)) throw new Error(`${origin}: 未知 kind ${JSON.stringify(kind)}`)
  // P2-4：quickEvent 是 reaction+fromHand 的快速事件统一通道标记；其它 kind 不合法。
  if (raw.quickEvent != null && typeof raw.quickEvent !== 'boolean') {
    throw new Error(`${origin}: quickEvent 必须是布尔值`)
  }
  if (raw.quickEvent === true && kind !== 'reaction') {
    throw new Error(`${origin}: quickEvent 只能写在 reaction 描述子上（fromHand 快速事件）`)
  }
  const trigger = normalizeTrigger(raw.trigger)
  if (KINDS_NEEDING_TRIGGER.has(kind) && !trigger.length) throw new Error(`${origin}: ${kind} 必须声明 trigger`)
  for (const id of trigger) {
    if (!isKnownWindow(id)) KNOWN_WINDOW_WARNINGS.add(id)
  }
  if (raw.cost) {
    if (typeof raw.cost !== 'object') throw new Error(`${origin}: cost 必须是对象`)
    for (const key of Object.keys(raw.cost)) {
      if (!COST_KEYS.has(key)) throw new Error(`${origin}: 未知费用 ${key}`)
      // Phase 2（C3）：数值费用允许数字 / 函数 / 声明式表达式。
      if (NUMERIC_COST_KEYS.includes(key) && !(key === 'action' && typeof raw.cost[key] === 'boolean')) {
        validateCostValue(key, raw.cost[key], `${origin} 的 cost`)
      }
    }
  }
  // Phase 2（C4）：limit 可以是旧字符串，也可以是 { scope, owner, count }。
  const limit = normalizeLimit(
    raw.limit ?? (raw.oncePerTest ? 'oncePerTest' : raw.oncePerPhase ? 'oncePerPhase' : null), origin)
  if (raw.resolve != null && typeof raw.resolve !== 'function') throw new Error(`${origin}: resolve 必须是函数`)
  if (raw.prepay != null && (kind !== 'action' || typeof raw.prepay !== 'function')) throw new Error(`${origin}: prepay 仅用于行动费用`)
  if (kind === 'reaction' || kind === 'forced') {
    // Phase 5（5b-6）：从旧式 reactions 搬来的反应是**纯数据**（effect 数据体 + 旧式条件/费用），
    // 由引擎的旧式反应流程结算；新写的反应/强制能力仍要求 resolve()。
    const legacyData = raw.legacyReaction === true && raw.effect && typeof raw.effect === 'object'
    if (!raw.resolve && !legacyData) throw new Error(`${origin}: ${kind} 必须提供 resolve()`)
  }
  const payload = KINDS_NEEDING_PAYLOAD[kind]
  if (payload && (!raw[payload.field] || typeof raw[payload.field] !== 'object')) {
    // Phase 2：事件卡的 played 钩子允许只带 resolve（当效果 DSL 表达不了时）——
    // 读点仍是 lifecycle.playedEffect()，引擎侧没有第二条路径。
    // Phase 5（5c-19）：entersPlay 同理（04021 的「牌库顶 9 张找遗物并附属」）。
    if (!(LIFECYCLE_RESOLVE_KINDS.has(kind) && typeof raw.resolve === 'function')) {
      throw new Error(`${origin}: ${kind} 必须提供 ${payload.field}（${payload.hint}）`)
    }
  }
  // 第 5 步 P7：投入时按调查员状态追加图标的技能卡（05022/05026/05030/05034/05038）。
  if (kind === 'commit' && raw.skill?.conditionalIcons != null) {
    validateConditionalIcons(raw.skill.conditionalIcons, origin)
  }
  if (kind === 'commit' && raw.skill?.cancelFailureEffects != null
    && typeof raw.skill.cancelFailureEffects !== 'boolean') {
    throw new TypeError(`${origin}: cancelFailureEffects 必须是布尔值`)
  }
  // Phase 5（5c-8）：`played` 平时是生命周期钩子、不声明 trigger；但**快速事件**可以在
  // 反应窗口打出（旧 DSL 写成 `fast: true, reaction: { when }`），所以允许 fast 的 played 声明 trigger。
  const fastPlayed = kind === 'played' && raw.fast === true
  if (LIFECYCLE_KINDS.has(kind) && trigger.length && !fastPlayed) {
    throw new Error(`${origin}: ${kind} 是生命周期钩子，不声明 trigger（快速事件除外）`)
  }
  const target = normalizeTarget(raw.target, origin)
  if (raw.countsAs != null && (typeof raw.countsAs !== 'string' || !raw.countsAs)) {
    throw new Error(`${origin}: countsAs 必须是非空字符串（如 'fight' / 'evade'）`)
  }
  if (raw.additionalActionKinds != null && (kind !== 'played' || !Array.isArray(raw.additionalActionKinds)
    || raw.additionalActionKinds.some(action => typeof action !== 'string' || !action))) {
    throw new Error(`${origin}: additionalActionKinds 必须是事件行动类型列表`)
  }
  if (raw.partOfAbility != null && (!Number.isInteger(raw.partOfAbility) || raw.partOfAbility < 0)) throw new Error(`${origin}: partOfAbility 必须是非负能力索引`)
  const label = raw.label || raw.text || code
  return Object.freeze({
    id: raw.id || `${code}#${index}`,
    code,
    index,
    partOfAbility: Number.isInteger(raw.partOfAbility) ? raw.partOfAbility : null,
    kind,
    label,
    text: raw.text || null,
    trigger,
    criteria: raw.criteria ?? null,
    target,
    cost: Object.freeze({ ...(raw.cost || {}) }),
    ...(raw.additionalKeyCost ? { additionalKeyCost: Object.freeze({ ...raw.additionalKeyCost, colors: Object.freeze([...raw.additionalKeyCost.colors]) }) } : {}),
    additionalTokenCost: raw.additionalTokenCost ? Object.freeze({ ...raw.additionalTokenCost }) : null,
    limit,
    fromHand: raw.fromHand === true || raw.quickEvent === true,
    ...(raw.allowTeamActivation === true ? { allowTeamActivation: true } : {}),
    ...(raw.fromDiscard === true ? { fromDiscard: true } : {}),
    // P2-4：快速事件统一通道标记（reaction+fromHand 写法；读点 reactionWindow / playReactionCard）。
    quickEvent: raw.quickEvent === true,
    ...(typeof raw.windowCostIncrease === 'function' ? { windowCostIncrease: raw.windowCostIncrease } : {}),
    ...(raw.useBeforePlayCost === true ? { useBeforePlayCost: true } : {}),
    noPlayCost: raw.noPlayCost === true,
    // Phase 2：事件卡的"快速"/"不引发借机攻击"是卡面关键字，跟着描述子走。
    fast: raw.fast === true,
    noOpportunityAttack: raw.noOpportunityAttack === true,
    noOpportunityAttackFrom: Object.freeze([...(raw.noOpportunityAttackFrom || [])]),
    // Phase 5（5c-24）：`played` 描述子的「打出后去向」（读点在 doPlay 的收尾段）。
    becomesAsset: raw.becomesAsset === true,
    exileAfterPlay: raw.exileAfterPlay === true,
    addToVictory: raw.addToVictory === true,
    // Phase 5：这条能力"按哪种行动结算"（借机攻击判定用）。
    countsAs: raw.countsAs || null,
    ...(raw.additionalActionKinds ? { additionalActionKinds: Object.freeze([...raw.additionalActionKinds]) } : {}),
    // 第 2 步 P2.7：显式的行动种类（'parley' 谈判 / 'circle' 阵法…），优先于 countsAs；
    // 非玩家实体只有带 actionKind 的 action 才允许注册。
    actionKind: raw.actionKind || null,
    ...(raw.groupClueScope != null ? { groupClueScope: (() => { if (!['here', 'anywhere'].includes(raw.groupClueScope)) throw new TypeError('Invalid group clue scope'); return raw.groupClueScope })() } : {}),
    ...(raw.range != null ? { range: (() => { if (!['here', 'connecting', 'anywhere'].includes(raw.range)) throw new TypeError('Invalid entity ability range'); return raw.range })() } : {}),
    // Phase 5（5b-6）：从旧式 reactions 搬来的反应，沿用旧式询问（见 DESCRIPTOR_KEYS 注释）。
    legacyReaction: raw.legacyReaction === true,
    // 不写「✨ 使用「X」…」日志（敌人卡上的强制效果等）。
    silent: raw.silent === true,
    duringOwnSkillTest: raw.duringOwnSkillTest === true,
    requiresNoClues: raw.requiresNoClues === true,
    ...(raw.requiresEncounterDeck != null ? { requiresEncounterDeck: (() => {
      if (typeof raw.requiresEncounterDeck !== 'boolean') throw new TypeError('无效遭遇牌库要求')
      return raw.requiresEncounterDeck
    })() } : {}),
    maximumInvestigatorDamage: raw.maximumInvestigatorDamage ?? null,
    // Phase 5（5c-37）：支援能力的计数器上限（「时间借取」最多 3 声滴答）。
    maxClicks: raw.maxClicks ?? null,
    // 兼容旧 DSL：effect 描述子走效果解释器，resolve 描述子走自己的函数。
    effect: raw.effect ?? null,
    // 生命周期钩子的数据体（见 lifecycle.js）。
    skill: raw.skill ?? null,
    weakness: raw.weakness ?? null,
    entersPlay: raw.entersPlay ?? null,
    leavesPlay: raw.leavesPlay ?? null,
    source: raw.source || null,
    simplified: raw.simplified === true,
    note: raw.note || null,
    ...(raw.prepay ? { prepay: raw.prepay } : {}),
    resolve: raw.resolve || null,
  })
}

function windowKindMatches(descriptor, windowId) {
  const kind = windowKind(windowId)
  if (descriptor.kind === 'free') return kind === 'player'
  if (descriptor.kind === 'reaction' || descriptor.kind === 'forced') return kind !== 'player'
  return false
}

// ---------------------------------------------------------------------------
// 注册
// ---------------------------------------------------------------------------

export function registerCardAbilities(entries) {
  const list = Array.isArray(entries) ? entries : [entries]
  const batchCodes = new Set(list.map(entry => entry?.code))
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') throw new Error('能力条目必须是对象')
    const origin = `能力条目 ${entry.code || '<无 code>'}`
    assertKnownKeys(entry, ENTRY_KEYS, origin)
    validateSealEntry(entry)
    if (entry.hiddenRule?.playerWeakness != null && typeof entry.hiddenRule.playerWeakness !== 'boolean') {
      throw new TypeError(`${entry.code}: hiddenRule.playerWeakness 必须是布尔值`)
    }
    if (entry.hiddenRule?.scenarioXpModifier != null && (!entry.hiddenRule.playerWeakness
      || !Number.isSafeInteger(entry.hiddenRule.scenarioXpModifier))) {
      throw new TypeError(`${entry.code}: hiddenRule.scenarioXpModifier 需要隐私玩家弱点与整数修正`)
    }
    // P7 TDC 11752：威胁区卡声明「你不能触发[[符文]]或[[神器]]卡牌的能力」。
    // 读点：ability-rules.js#descriptorUsable（action/free/reaction 同一入口，forced 不受影响）。
    // 两种等价写法：threatEffect.cannotTriggerAbilityTraits（引擎规范键）或
    // flags.cannotTriggerCardAbilitiesWithTraits（早期内容批次已落的声明键，保留兼容）。
    for (const traits of [
      entry.threatEffect?.cannotTriggerAbilityTraits,
      entry.flags?.cannotTriggerCardAbilitiesWithTraits,
    ]) {
      if (traits == null) continue
      if (!Array.isArray(traits) || !traits.length
        || traits.some(trait => typeof trait !== 'string' || !trait.trim())) {
        throw new TypeError(`${origin}: cannotTriggerAbilityTraits 必须是非空字符串数组`)
      }
    }
    // P7 TDC：攻击期间支付线索加伤（11690/11691a 幕牌）。
    if (entry.attackRule?.clueDamageBonus != null) {
      const bonus = entry.attackRule.clueDamageBonus
      if (!bonus || typeof bonus !== 'object' || Array.isArray(bonus)
        || !Number.isSafeInteger(bonus.cost) || bonus.cost < 1
        || !Number.isSafeInteger(bonus.amount) || bonus.amount < 1) {
        throw new TypeError(`${origin}: attackRule.clueDamageBonus 需要 { cost, amount } 正整数`)
      }
    }
    // P7 TDC 11688：受控剧情资产对匹配特性敌人的关键词/猎物改写声明。
    if (entry.storyAssetRule?.enemyOverride != null) {
      const override = entry.storyAssetRule.enemyOverride
      if (!override || typeof override !== 'object' || Array.isArray(override)
        || typeof override.trait !== 'string' || !override.trait.trim()
        || (override.lose != null && (!Array.isArray(override.lose)
          || override.lose.some(item => !['patrol', 'prey'].includes(item))))
        || (override.gain != null && (!Array.isArray(override.gain)
          || override.gain.some(item => !['hunter', 'relentless', 'retaliate', 'alert', 'aloof', 'elusive'].includes(item))))
        || (override.prey != null && override.prey !== 'controller')) {
        throw new TypeError(`${origin}: storyAssetRule.enemyOverride 形状无效`)
      }
    }
    // P7 TDC 11638：受控剧情资产「每轮可忽略第一次符合特性敌人的攻击」。
    if (entry.storyAssetRule?.ignoreFirstAttack != null) {
      const rule = entry.storyAssetRule.ignoreFirstAttack
      if (!rule || typeof rule !== 'object' || Array.isArray(rule)
        || !Array.isArray(rule.traits) || !rule.traits.length
        || rule.traits.some(trait => typeof trait !== 'string' || !trait.trim())) {
        throw new TypeError(`${origin}: storyAssetRule.ignoreFirstAttack.traits 必须是非空字符串数组`)
      }
    }
    // P7 TDC 11568：受控剧情资产承接[[异教徒]]敌人的伤害。
    if (entry.storyAssetRule?.redirectEnemyDamage != null) {
      const rule = entry.storyAssetRule.redirectEnemyDamage
      if (!rule || typeof rule !== 'object' || Array.isArray(rule)
        || !Array.isArray(rule.traits) || !rule.traits.length
        || rule.traits.some(trait => typeof trait !== 'string' || !trait.trim())) {
        throw new TypeError(`${origin}: storyAssetRule.redirectEnemyDamage.traits 必须是非空字符串数组`)
      }
    }
    const discardPlayCost = entry.discardPlayCost
    if (discardPlayCost != null && (typeof discardPlayCost !== 'object' || Array.isArray(discardPlayCost)
      || Object.keys(discardPlayCost).some(key => !['trait', 'slot', 'zones', 'upTo', 'count', 'anyControlled', 'allowReturn'].includes(key))
      || (discardPlayCost.count != null && (!Number.isSafeInteger(discardPlayCost.count) || discardPlayCost.count < 1
        || discardPlayCost.upTo != null || discardPlayCost.trait != null || discardPlayCost.slot != null
        || discardPlayCost.zones?.length !== 1 || discardPlayCost.zones[0] !== 'hand'))
      || (discardPlayCost.anyControlled === true && (discardPlayCost.count != null || discardPlayCost.upTo != null
        || discardPlayCost.trait != null || discardPlayCost.slot != null
        || discardPlayCost.zones?.length !== 1 || discardPlayCost.zones[0] !== 'play'))
      || (discardPlayCost.allowReturn != null && (!discardPlayCost.anyControlled || typeof discardPlayCost.allowReturn !== 'function'))
      || (!discardPlayCost.anyControlled && discardPlayCost.count == null && discardPlayCost.upTo == null && (typeof discardPlayCost.trait !== 'string' || !discardPlayCost.trait.trim()
        || !['hand', 'arcane', 'body', 'accessory', 'ally', 'tarot'].includes(discardPlayCost.slot)))
      || (discardPlayCost.upTo != null && (!Number.isSafeInteger(discardPlayCost.upTo) || discardPlayCost.upTo < 1
        || discardPlayCost.trait != null || discardPlayCost.slot != null
        || discardPlayCost.zones?.length !== 1 || discardPlayCost.zones[0] !== 'hand'))
      || !Array.isArray(discardPlayCost.zones) || !discardPlayCost.zones.length
      || discardPlayCost.zones.some(zone => !['hand', 'play'].includes(zone)))) {
      throw new TypeError(origin + ': 非法额外打出弃置费用')
    }
    validateTokenCost(entry.additionalTokenCost)
    if (entry.transferOnControllerDefeat != null && ![true, false, 'nearest'].includes(entry.transferOnControllerDefeat)) {
      throw new TypeError(`${origin}: 非法 transferOnControllerDefeat`)
    }
    for (const key of ['playCostModifier', 'playTimingProvider']) if (entry[key] != null && typeof entry[key] !== 'function') throw new TypeError(`${origin}: ${key} 必须是函数`)
    if (entry.teamActivatable != null && !['boolean', 'function'].includes(typeof entry.teamActivatable)) {
      throw new TypeError(`${origin}: teamActivatable 必须是布尔值或函数`)
    }
    for (const key of ['skipUpkeepReady', 'discardWithoutSealedTokens', 'sharedLocationAbility', 'costReductionAtLocation', 'playUnderAnyAtLocation', 'trackTestTarget']) {
      if (entry.assetRule?.[key] != null && typeof entry.assetRule[key] !== 'boolean') throw new TypeError(`${origin}: assetRule.${key} 必须为布尔值`)
    }
    for (const [key, allowed] of Object.entries({ harmCapacity: ['unlimited'], restrictedAction: ['engage', 'handAssetPlay'], hostExtraSlot: ['arcane'], sharedUses: ['secrets'] })) {
      if (entry.assetRule?.[key] != null && !allowed.includes(entry.assetRule[key])) throw new TypeError(`${origin}: 非法 assetRule.${key}`)
    }
    const playCostUses = entry.assetRule?.playCostUses
    if (playCostUses != null && (typeof playCostUses !== 'object' || Array.isArray(playCostUses)
      || Object.keys(playCostUses).some(key => !['cardType', 'trait', 'traitsAny', 'scope', 'usesFrom'].includes(key))
      || (playCostUses.cardType != null && !['asset', 'event'].includes(playCostUses.cardType))
      || (!playCostUses.cardType && !playCostUses.trait && !playCostUses.traitsAny) || !['self', 'location'].includes(playCostUses.scope)
      || (playCostUses.trait != null && (typeof playCostUses.trait !== 'string' || !playCostUses.trait.trim()))
      || (playCostUses.traitsAny != null && (!Array.isArray(playCostUses.traitsAny) || !playCostUses.traitsAny.length
        || playCostUses.traitsAny.some(trait => typeof trait !== 'string' || !trait.trim())))
      || (playCostUses.usesFrom != null && (playCostUses.usesFrom !== 'controlled' || playCostUses.scope !== 'self'))
      || !entry.usesType)) throw new TypeError(`${origin}: 非法 assetRule.playCostUses`)
    if (entry.assetRule?.hostTrait != null && (typeof entry.assetRule.hostTrait !== 'string' || !entry.assetRule.hostTrait)) throw new TypeError(`${origin}: 非法附属特性`)
    if (entry.assetRule?.hostIgnoresOpportunityAttack != null && typeof entry.assetRule.hostIgnoresOpportunityAttack !== 'function') {
      throw new TypeError(`${origin}: assetRule.hostIgnoresOpportunityAttack 必须是函数`)
    }
    // P7 TDC 11764：「完全淹没视为部分淹没」的受控支援声明；读点 flood.js#effectiveFloodLevel。
    if (entry.assetRule?.effectiveFloodLevelCap != null
      && (!Number.isInteger(entry.assetRule.effectiveFloodLevelCap)
        || entry.assetRule.effectiveFloodLevelCap < 0 || entry.assetRule.effectiveFloodLevelCap > 2)) {
      throw new TypeError(`${origin}: assetRule.effectiveFloodLevelCap 必须是 0–2 的整数`)
    }
    if (entry.assetRule?.enemyEntryAmbush != null) {
      const rule = entry.assetRule.enemyEntryAmbush
      if (!rule || typeof rule !== 'object' || Object.keys(rule).some(key => !['autoEvade', 'clues', 'preventReady'].includes(key))
        || rule.autoEvade != null && typeof rule.autoEvade !== 'boolean'
        || ['clues', 'preventReady'].some(key => rule[key] != null && (!Number.isSafeInteger(rule[key]) || rule[key] < 0))) throw new TypeError(`${origin}: 非法敌人进入地点规则`)
    }
    if (typeof entry.code !== 'string' || !entry.code) throw new Error(`${origin}: 缺少 code`)
    if (entry.openingHandBonus != null
      && (!Number.isInteger(entry.openingHandBonus) || entry.openingHandBonus < 1)) {
      throw new Error(`${origin}: openingHandBonus 必须是正整数`)
    }
    // 威胁区强制修正：形状在注册期校验，避免对局中途静默失效（「声明即接线」）。
    if (entry.harmInterceptor != null) {
      const harm = entry.harmInterceptor
      if (!harm || typeof harm !== 'object' || Array.isArray(harm)) {
        throw new Error(`${origin}: harmInterceptor 必须是对象`)
      }
      assertKnownKeys(harm, new Set(['trigger', 'extra', 'discard']), `${origin} harmInterceptor`)
      if (!['damage', 'horror', 'damageOrHorror'].includes(harm.trigger)) {
        throw new Error(`${origin}: harmInterceptor.trigger 必须是 damage / horror / damageOrHorror`)
      }
      if (!Number.isInteger(harm.extra) || harm.extra < 1) {
        throw new Error(`${origin}: harmInterceptor.extra 必须是正整数`)
      }
      if (harm.discard != null && typeof harm.discard !== 'boolean') {
        throw new Error(`${origin}: harmInterceptor.discard 必须是布尔值`)
      }
    }
    if (entry.breachOnEnter != null) {
      if (!Number.isInteger(entry.breachOnEnter) || entry.breachOnEnter < 1) {
        throw new Error(`${origin}: breachOnEnter 必须是正整数`)
      }
    }
    // 声明式「显现 - 检定」：形状在注册期校验；读点 treachery-tokens.js。
    if (entry.treacheryRule?.test != null) {
      const test = entry.treacheryRule.test
      if (!test || typeof test !== 'object' || Array.isArray(test)) {
        throw new Error(`${origin}: treacheryRule.test 必须是对象`)
      }
      assertKnownKeys(test, new Set(['skill', 'skills', 'difficulty', 'fail', 'penaltyKind']), `${origin} treacheryRule.test`)
      const skillNames = ['willpower', 'intellect', 'combat', 'agility']
      if (test.skills == null) {
        if (!skillNames.includes(test.skill)) throw new Error(`${origin}: treacheryRule.test.skill 必须是四项技能之一`)
      } else if (test.skill != null || !Array.isArray(test.skills) || test.skills.length < 2
        || new Set(test.skills).size !== test.skills.length || test.skills.some(skill => !skillNames.includes(skill))) {
        throw new Error(`${origin}: treacheryRule.test.skills 必须是至少两项不同的有效技能，且不能与 skill 并用`)
      }
      const difficulty = test.difficulty
      if (difficulty && typeof difficulty === 'object') {
        assertKnownKeys(difficulty, new Set(['base', 'plus']), `${origin} treacheryRule.test.difficulty`)
        if (!Number.isInteger(difficulty.base) || difficulty.base < 0) {
          throw new Error(`${origin}: treacheryRule.test.difficulty.base 必须是非负整数`)
        }
        if (!['damage', 'horror', 'doom', 'clues', 'depth', 'investigators', 'shroud'].includes(difficulty.plus)) {
          throw new Error(`${origin}: treacheryRule.test.difficulty.plus 不受支持`)
        }
      } else if (!Number.isInteger(difficulty) || difficulty < 0) {
        throw new Error(`${origin}: treacheryRule.test.difficulty 必须是非负整数或 { base, plus }`)
      }
      if (!test.fail || typeof test.fail !== 'object' || Array.isArray(test.fail)) {
        throw new Error(`${origin}: treacheryRule.test.fail 必须是对象`)
      }
      if (!test.fail.kind && !test.penaltyKind) {
        throw new Error(`${origin}: treacheryRule.test.fail.kind 或 penaltyKind 必填`)
      }
      if ((test.penaltyKind || test.fail.kind) === 'discardChosenByAmount'
        && (!Number.isSafeInteger(test.fail.max) || test.fail.max < 1)) {
        throw new Error(`${origin}: treacheryRule.test.fail.max 必须是正整数`)
      }
    }
    if (REGISTRY.has(entry.code) && REGISTRY.get(entry.code).registered !== false) {
      throw new Error(`${origin}: 重复注册（能力层同一卡号只允许一个条目）`)
    }
    const entryKind = entry.kind || (entry.elderSign ? 'investigator' : 'card')
    const scope = entry.scope || (entryKind === 'investigator' ? 'investigator' : 'card')
    if (!ABILITY_SCOPES.includes(scope)) {
      throw new Error(`${origin}: 未知 scope ${JSON.stringify(scope)}（可选：${ABILITY_SCOPES.join(' / ')}）`)
    }
    if (entry.scenarioRule != null) {
      assertKnownKeys(entry.scenarioRule, new Set(['resolveChaosToken','applyTokenEffect','afterTest','testAutoFail','trackTestTarget']), 'scenarioRule')
      if(Object.entries(entry.scenarioRule).some(([key,handler])=>key==='trackTestTarget'?typeof handler!=='boolean':typeof handler!=='function'))throw new TypeError('Invalid scenario rule handler')
    }
    if(entry.actRule?.keyClaimBlockedTraits!=null&&(!Array.isArray(entry.actRule.keyClaimBlockedTraits)||entry.actRule.keyClaimBlockedTraits.some(trait=>typeof trait!=='string'||!trait)))throw new TypeError('Invalid key claim trait restriction')
    if (entry.actRule?.objective != null && !['function', 'object'].includes(typeof entry.actRule.objective)) throw new TypeError('Invalid printed act objective')
    if (entry.actRule?.optionalObjective != null && (typeof entry.actRule.optionalObjective !== 'boolean'
      || (entry.actRule.optionalObjective && typeof entry.actRule.objective !== 'function'))) {
      throw new TypeError('Invalid optional act objective')
    }
    // 步行额外行动费用（07164/07165/07166 的「在[[海洋]]地点间移动」，07199–07201 的「任何移动」）：
    // 读点是 turn-flow.js 的 movementActionSurcharge（基础移动行动加费，载具上不付）。
    for (const rule of [entry.actRule?.movementActionSurcharge, entry.agendaRule?.movementActionSurcharge]) {
      if (rule == null) continue
      if (typeof rule === 'number') {
        if (!Number.isSafeInteger(rule) || rule < 1) throw new TypeError('Invalid walking surcharge')
        continue
      }
      if (typeof rule !== 'object' || Array.isArray(rule)) throw new TypeError('Invalid walking surcharge')
      assertKnownKeys(rule, new Set(['amount', 'betweenTraits']), 'movementActionSurcharge')
      if (!Number.isSafeInteger(rule.amount) || rule.amount < 1) throw new TypeError('Invalid walking surcharge amount')
      if (rule.betweenTraits != null && (!Array.isArray(rule.betweenTraits) || !rule.betweenTraits.length
        || rule.betweenTraits.some(trait => typeof trait !== 'string' || !trait))) throw new TypeError('Invalid walking surcharge traits')
    }
    if (entry.locationRule?.objective != null && typeof entry.locationRule.objective !== 'function') throw new TypeError('Invalid printed location objective')
    if(entry.enemyRule?.ignoreHunterBarriers!=null && typeof entry.enemyRule.ignoreHunterBarriers!=='boolean')throw new TypeError('Invalid Hunter barrier rule')
    if (entry.enemyRule?.patrolTarget != null) normalizePatrolTarget(entry.enemyRule.patrolTarget)
    // P7 TDC 11727/11747：条目级条件关键词与关键词光环；读点 enemy-keyword-movement.js#enemyHasAttackKeyword。
    const keywordWhitelist = ['alert', 'aloof', 'elusive', 'hunter', 'immobile', 'relentless', 'retaliate']
    if (entry.enemyRule?.whileDamagedKeywords != null) {
      const list = entry.enemyRule.whileDamagedKeywords
      if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length
        || list.some(keyword => !keywordWhitelist.includes(keyword))) {
        throw new TypeError(`${origin}: enemyRule.whileDamagedKeywords 声明无效`)
      }
    }
    if (entry.enemyRule?.grantsKeywordsToTraits != null) {
      const rule = entry.enemyRule.grantsKeywordsToTraits
      if (!rule || typeof rule !== 'object' || !Array.isArray(rule.keywords) || !rule.keywords.length
        || new Set(rule.keywords).size !== rule.keywords.length
        || rule.keywords.some(keyword => !keywordWhitelist.includes(keyword))
        || (rule.traits != null && (!Array.isArray(rule.traits)
          || rule.traits.some(trait => typeof trait !== 'string' || !trait.trim())))) {
        throw new TypeError(`${origin}: enemyRule.grantsKeywordsToTraits 声明无效`)
      }
    }
    // P7 TDC 11744：条目级生成落点声明；读点 enemies.js#spawnEnemy。
    if (entry.enemyRule?.spawnLocation != null && typeof entry.enemyRule.spawnLocation !== 'function') {
      const rule = entry.enemyRule.spawnLocation
      if (!rule || typeof rule !== 'object' || Array.isArray(rule)
        || !['nearestEmpty', 'nearestEmptyConnecting', 'nearestEmptyTrait'].includes(rule.kind)
        || (rule.trait != null && (typeof rule.trait !== 'string' || !rule.trait.trim()))
        || (rule.onlyIfEmpty != null && typeof rule.onlyIfEmpty !== 'boolean')) {
        throw new TypeError(`${origin}: enemyRule.spawnLocation 声明无效`)
      }
    }
    if (entry.enemyRule?.onlyPrey != null && typeof entry.enemyRule.onlyPrey !== 'function') throw new TypeError('无效专属猎物声明')
    if (entry.enemyRule?.protectsTowerWhileReady != null && typeof entry.enemyRule.protectsTowerWhileReady !== 'boolean') throw new TypeError('无效迷雾高塔保护声明')
    if (entry.enemyRule?.elusive != null && typeof entry.enemyRule.elusive !== 'boolean') throw new TypeError('无效逃逸声明')
    if (entry.enemyRule?.relentless != null && typeof entry.enemyRule.relentless !== 'boolean') throw new TypeError('无效无情声明')
    // P7 TDC 11702–11704（克苏鲁部位非[[狂怒]]面）：「不能受到伤害、被击败或横置」。
    // 读点：enemies.js#canDamageEnemy / scenario-runtime#exhaustEnemy / actions.js 躲避横置；
    // 换面后按当前面条目的 enemyRule 动态判定。
    for (const key of ['cannotBeDamaged', 'cannotBeExhausted']) {
      if (entry.enemyRule?.[key] != null && typeof entry.enemyRule[key] !== 'boolean') {
        throw new TypeError(`无效 ${key} 声明`)
      }
    }
    if (entry.enemyRule?.allowedDamageSources != null) validateDamageSourceRule(entry.enemyRule.allowedDamageSources)
    if (entry.enemyRule?.discardToScenarioDeck != null && (typeof entry.enemyRule.discardToScenarioDeck !== 'string'
      || !/^[a-z][a-zA-Z0-9]{0,63}$/.test(entry.enemyRule.discardToScenarioDeck)
      || ['constructor', 'prototype'].includes(entry.enemyRule.discardToScenarioDeck))) throw new TypeError('无效敌人弃牌去向')
    if (entry.enemyRule?.ignoreDefenses != null && (!Array.isArray(entry.enemyRule.ignoreDefenses)
      || entry.enemyRule.ignoreDefenses.some(type => !['barrier', 'decoy', 'trap'].includes(type)))) throw new TypeError('无效工事豁免')
    if (entry.assetRule?.parleyEventsFromDiscard != null && typeof entry.assetRule.parleyEventsFromDiscard !== 'boolean') throw new TypeError('无效弃牌堆谈判通道')
    if (entry.assetRule?.shareSuppliesAs != null && (!Array.isArray(entry.assetRule.shareSuppliesAs)
      || !entry.assetRule.shareSuppliesAs.length || new Set(entry.assetRule.shareSuppliesAs).size !== entry.assetRule.shareSuppliesAs.length
      || entry.assetRule.shareSuppliesAs.some(type => !['supply', 'ammo'].includes(type)))) throw new TypeError('无效补给代付声明')
    for (const rule of [entry.assetRule?.controlledTraitLimit, entry.investigator?.firstAssetOfRound]) {
      if (rule == null) continue
      assertKnownKeys(rule, new Set(['trait', 'amount']), '支援特质声明')
      if (typeof rule.trait !== 'string' || !rule.trait.trim() || !Number.isSafeInteger(rule.amount) || rule.amount < 1) {
        throw new TypeError('无效支援特质声明')
      }
    }
    // 沉睡：读点是 effect-provenance 的 enemyEffectAllowed（伤害/交战/攻击/躲避一律先问它）。
    if(entry.enemyRule?.slumbering!=null && typeof entry.enemyRule.slumbering!=='boolean')throw new TypeError('Invalid slumbering rule')
    // 连续条件的冷漠：读点是 enemy-aloof 的 enemyIsAloof（07086「有调查员没有手牌时失去冷漠」）。
    if (entry.enemyRule?.losesAloofWhen != null && typeof entry.enemyRule.losesAloofWhen !== 'function') throw new TypeError('Invalid aloof condition reader')
    // 「与你交战期间你不能做 X」的敌方持续限制（07183「不能进入载具或获得资源」）：
    // 读点是 enemy-entry.js 的 enemyEngagedRestricts（载具进入与资源获得两处）。
    if (entry.enemyRule?.engagedRestrictions != null) {
      if (!Array.isArray(entry.enemyRule.engagedRestrictions) || !entry.enemyRule.engagedRestrictions.length
        || entry.enemyRule.engagedRestrictions.some(value => !['enterVehicle', 'gainResources'].includes(value))) {
        throw new TypeError('Invalid engaged restriction')
      }
    }
    // 「你不能进入载具」的威胁区声明（07188 拖入水底）：读点是 vehicles.js 的 vehicleAccessError。
    if (entry.treacheryRule?.forbidsVehicles != null && typeof entry.treacheryRule.forbidsVehicles !== 'boolean') {
      throw new TypeError('Invalid vehicle restriction')
    }
    // 「不能进入[[洞穴]]地点」（07164b/07165b）：读点 enemy-entry.js#enemyCanEnterLocation。
    if (entry.enemyRule?.cannotEnterTraits != null) {
      const traits = entry.enemyRule.cannotEnterTraits
      if (!Array.isArray(traits) || !traits.length || traits.some(trait => typeof trait !== 'string' || !trait)) {
        throw new TypeError('Invalid cannot-enter traits')
      }
    }
    // 「生成 - 最后方的地点」（07213/07214）：读点在 enemies.js#spawnEnemy（与 spawnMostClues 同段）。
    // P7 TDC 11605：「不能进入/生成在未淹没地点」；读点 enemy-entry.js#enemyCanEnterLocation。
    if (entry.enemyRule?.enterOnlyFlooded != null && typeof entry.enemyRule.enterOnlyFlooded !== 'boolean') {
      throw new TypeError('Invalid enter-only-flooded rule')
    }
    if (entry.spawnRearmost != null && typeof entry.spawnRearmost !== 'boolean') throw new TypeError('Invalid rearmost spawn flag')
    // 「生成 - 某张剧情支援（载具）所在地点」（07164b/07165b「生成 - 渔船所在地点」）：
    // 条目声明剧情支援卡号；读点在 enemies.js#spawnEnemy（取实例当前 location）。
    if (entry.spawnAtStoryAsset != null && (typeof entry.spawnAtStoryAsset !== 'string' || !entry.spawnAtStoryAsset)) {
      throw new TypeError('Invalid story asset spawn code')
    }
    // P7 剩余单卡的声明式规则键（每个键都在同一轮有真实读点；这里只做形状校验）：
    //   · actRule.enemiesGainHunter：07202「每个敌人获得猎手」→ turn.js#enemyHasHunter；
    //   · enemyRule.hunterTreatsFloodedConnected：07332「移动时完全淹没地点视作相连」→ turn.js#hunterStep；
    //   · treacheryRule.extraTokenOnAttackAtFlooded：07185 → tests.js 的标记揭示循环；
    //   · treacheryRule.suppressesHostActions：07099「附属支援上的 [action] 不能触发」→ parley.js；
    //   · treacheryRule.blocksMovementWhileReady：07299「重整状态时不能离开附属地点」→ hidden-rules.js；
    //   · treacheryRule.attachToNearestVehicleStoryAsset：07099 显现目标（条目里用 api 实现，仅标记）；
    //   · treacheryRule.attackBonus：07259「攻击时 +1 伤害/+1 恐惧，然后弃掉本卡」→ enemies.js#enemyAttack；
    //   · assetRule.ignoreAgendaForced：07338「你忽略当前密谋的强制能力」→ turn.js 的求取空气读点。
    if (entry.actRule?.enemiesGainHunter != null && typeof entry.actRule.enemiesGainHunter !== 'boolean') throw new TypeError('Invalid enemies-gain-hunter rule')
    // 07199–07201 轮末道路清理：读点 phases.js#upkeepPhase（runAgendaForced 同层）。
    if (entry.agendaRule?.onRoundEnd != null && typeof entry.agendaRule.onRoundEnd !== 'function') throw new TypeError('Invalid agenda round-end hook')
    if (entry.enemyRule?.hunterTreatsFloodedConnected != null && typeof entry.enemyRule.hunterTreatsFloodedConnected !== 'boolean') throw new TypeError('Invalid flooded hunter connection rule')
    if (entry.treacheryRule?.extraTokenOnAttackAtFlooded != null && typeof entry.treacheryRule.extraTokenOnAttackAtFlooded !== 'boolean') throw new TypeError('Invalid flooded attack token rule')
    if (entry.treacheryRule?.suppressesHostActions != null && typeof entry.treacheryRule.suppressesHostActions !== 'boolean') throw new TypeError('Invalid host action suppression rule')
    if (entry.treacheryRule?.blocksMovementWhileReady != null && typeof entry.treacheryRule.blocksMovementWhileReady !== 'boolean') throw new TypeError('Invalid ready movement block rule')
    const movementActionCost = entry.treacheryRule?.movementActionCost
    if (movementActionCost != null && (!Number.isInteger(movementActionCost) || movementActionCost < 1)) throw new TypeError('Invalid attachment movement action cost')
    if (entry.treacheryRule?.attachToNearestVehicleStoryAsset != null && typeof entry.treacheryRule.attachToNearestVehicleStoryAsset !== 'boolean') throw new TypeError('Invalid vehicle story asset attachment rule')
    if (entry.assetRule?.ignoreAgendaForced != null && typeof entry.assetRule.ignoreAgendaForced !== 'boolean') throw new TypeError('Invalid agenda forced ignore rule')
    // 07338 潜水服：伤害转移读点在 enemies.js#applyHarm（每次结算最多 1 点）。
    if (entry.assetRule?.redirectOneDamageToSelf != null && typeof entry.assetRule.redirectOneDamageToSelf !== 'boolean') throw new TypeError('Invalid damage redirect rule')
    const harmAssignmentTraitLimit = entry.assetRule?.harmAssignmentTraitLimit
    if (entry.assetRule?.waivesAbilityLimit != null && (typeof entry.assetRule.waivesAbilityLimit !== 'string'
      || !entry.assetRule.waivesAbilityLimit.trim())) throw new TypeError(`${origin}: 非法发动次数豁免`)
    const exileRepurchaseDiscount = entry.campaignDeck?.exileRepurchaseDiscount
    if (exileRepurchaseDiscount != null && (!Number.isSafeInteger(exileRepurchaseDiscount.amount)
      || !Number.isSafeInteger(exileRepurchaseDiscount.limit) || exileRepurchaseDiscount.amount < 1
      || exileRepurchaseDiscount.limit < 1)) throw new TypeError(`${origin}: 非法重新购入放逐卡减免`)
    if (harmAssignmentTraitLimit != null && (typeof harmAssignmentTraitLimit.trait !== 'string'
      || !harmAssignmentTraitLimit.trait.trim() || !Number.isSafeInteger(harmAssignmentTraitLimit.maximum)
      || harmAssignmentTraitLimit.maximum < 0)) throw new TypeError(`${origin}: 非法支援伤害分配上限`)
    if (entry.treacheryRule?.attackBonus != null) {
      const bonus = entry.treacheryRule.attackBonus
      assertKnownKeys(bonus, new Set(['damage', 'horror', 'discardOnAttack']), 'treacheryRule.attackBonus')
      for (const key of ['damage', 'horror']) if (bonus[key] != null && (!Number.isSafeInteger(bonus[key]) || bonus[key] < 0)) throw new TypeError('Invalid enemy attack bonus')
      if (bonus.discardOnAttack != null && typeof bonus.discardOnAttack !== 'boolean') throw new TypeError('Invalid enemy attack bonus discard')
    }
    if (entry.treacheryRule?.attachmentAbilities != null) {
      if (!Array.isArray(entry.treacheryRule.attachmentAbilities) || !entry.treacheryRule.attachmentAbilities.length) throw new TypeError('Invalid location attachment abilities')
      if (entry.treacheryRule.attachmentAbilities.some(raw => !raw || typeof raw !== 'object' || typeof raw.actionKind !== 'string')) {
        throw new TypeError('Location attachment abilities require actionKind')
      }
    }
    // 「本次攻击造成 +N 伤害」（07213）：读点在 enemies.js#enemyAttack。
    if (entry.enemyRule?.attackDamageBonus != null) {
      const bonus = entry.enemyRule.attackDamageBonus
      if (typeof bonus !== 'function' && (typeof bonus !== 'object' || Array.isArray(bonus) || !Number.isFinite(Number(bonus.amount)) || Number(bonus.amount) < 1)) {
        throw new TypeError('Invalid attack damage bonus')
      }
      if (bonus.unlessTargetInVehicle != null && typeof bonus.unlessTargetInVehicle !== 'boolean') {
        throw new TypeError('Invalid attack damage bonus condition')
      }
    }
    if (entry.assetRule?.vehicleAccessLocked != null && typeof entry.assetRule.vehicleAccessLocked !== 'boolean') {
      throw new TypeError('Invalid vehicle access lock')
    }
    // 攻击来源特性减伤（07094「除[[远程]]/[[枪械]]/[[法术]]外每次攻击伤害 -1，最低 1」）：
    // 读点在 combat.js 的攻击伤害段，与既有 damageReductionWhileExhausted 同一位置。
    // 2026-11-13 P1-8（09124 暗处潜伏者）：「只能用 [[武器]] 支援或 [[策略]] 事件攻击/造成伤害」
    // 与「从每个来源受到的伤害减 1」两个声明式规则。
    if (entry.enemyRule?.damageOnlyFromSourceTraits != null) {
      const rule = entry.enemyRule.damageOnlyFromSourceTraits
      if (!rule || typeof rule !== 'object' || Array.isArray(rule)) throw new TypeError('enemyRule.damageOnlyFromSourceTraits 必须是对象')
      assertKnownKeys(rule, new Set(['traits', 'sourceTypes']), 'enemyRule.damageOnlyFromSourceTraits')
      if (!Array.isArray(rule.traits) || !rule.traits.length
        || rule.traits.some(trait => typeof trait !== 'string' || !trait)) {
        throw new TypeError('enemyRule.damageOnlyFromSourceTraits.traits 必须是非空字符串数组')
      }
      if (rule.sourceTypes != null && (!Array.isArray(rule.sourceTypes)
        || rule.sourceTypes.some(type => !['asset', 'event'].includes(type)))) {
        throw new TypeError('enemyRule.damageOnlyFromSourceTraits.sourceTypes 只能是 asset/event')
      }
    }
    if (entry.enemyRule?.damageReductionFromAllSources != null) {
      const amount = entry.enemyRule.damageReductionFromAllSources
      if (!Number.isSafeInteger(amount) || amount < 0) throw new TypeError('enemyRule.damageReductionFromAllSources 必须是非负整数')
    }
    if (entry.enemyRule?.maxDamagePerSource != null
      && (!Number.isSafeInteger(entry.enemyRule.maxDamagePerSource) || entry.enemyRule.maxDamagePerSource < 0)) {
      throw new TypeError('enemyRule.maxDamagePerSource 必须是非负整数')
    }
    if (entry.enemyRule?.damageReductionExceptSourceTraits != null) {
      const rule = entry.enemyRule.damageReductionExceptSourceTraits
      if (typeof rule !== 'object' || Array.isArray(rule)) throw new TypeError('Invalid attack source damage reduction')
      assertKnownKeys(rule, new Set(['amount', 'minimum', 'traits']), 'enemyRule.damageReductionExceptSourceTraits')
      if (!Number.isSafeInteger(rule.amount) || rule.amount < 1) throw new TypeError('Invalid attack source damage reduction amount')
      if (rule.minimum != null && (!Number.isSafeInteger(rule.minimum) || rule.minimum < 0)) throw new TypeError('Invalid attack source damage reduction minimum')
      if (!Array.isArray(rule.traits) || !rule.traits.length || rule.traits.some(trait => typeof trait !== 'string' || !trait)) {
        throw new TypeError('Invalid attack source damage reduction traits')
      }
    }
    if (entry.enemyRule?.revelationSpawn != null) {
      const rule = entry.enemyRule.revelationSpawn
      assertKnownKeys(rule, new Set(['locationOriginalCodes', 'farthestOfCodes', 'cluesPerInvestigator']), 'enemyRule.revelationSpawn')
      for (const field of ['locationOriginalCodes', 'farthestOfCodes']) if (rule[field] != null && (!Array.isArray(rule[field]) || !rule[field].length || rule[field].some(code => typeof code !== 'string' || !code))) throw new TypeError('Invalid revelation spawn rule')
      if (rule.locationOriginalCodes && rule.farthestOfCodes) throw new TypeError('Ambiguous revelation spawn rule')
      if (rule.cluesPerInvestigator != null && (!Number.isSafeInteger(rule.cluesPerInvestigator) || rule.cluesPerInvestigator < 0)) throw new TypeError('Invalid revelation clue quantity')
    }
    if (entry.enemyRule?.revelationSpawnOptions != null && typeof entry.enemyRule.revelationSpawnOptions !== 'function') throw new TypeError('Invalid revelation spawn options reader')
    if (entry.locationRule?.cannotPlaceBarriers != null && typeof entry.locationRule.cannotPlaceBarriers !== 'boolean') throw new TypeError('Invalid barrier placement rule')
    // P7（印斯茅斯《暗潮之下》07320–07327）：「地点入场即部分/完全淹没」与线索发现限制。
    // 读点：locations.js#placeLocation（entersPlayFlooded）、locations.js#canDiscoverClueAt / discoverClueAt。
    if (entry.locationRule?.entersPlayFlooded != null
      && (!Number.isInteger(entry.locationRule.entersPlayFlooded) || entry.locationRule.entersPlayFlooded < 1 || entry.locationRule.entersPlayFlooded > 2)) {
      throw new TypeError('Invalid enters-play flood level')
    }
    if (entry.locationRule?.cluesOnlyByInvestigation != null && typeof entry.locationRule.cluesOnlyByInvestigation !== 'boolean') {
      throw new TypeError('Invalid clue discovery restriction')
    }
    if (entry.locationRule?.cannotDiscoverWhileFlooded != null && typeof entry.locationRule.cannotDiscoverWhileFlooded !== 'boolean') {
      throw new TypeError('Invalid flooded clue discovery restriction')
    }
    if (entry.locationRule?.connectsToTrait != null && (typeof entry.locationRule.connectsToTrait !== 'string' || !entry.locationRule.connectsToTrait.trim())) throw new TypeError('Invalid location trait connection')
    if (entry.locationRule?.floodBounds != null) {
      const bounds = entry.locationRule.floodBounds
      assertKnownKeys(bounds, new Set(['min', 'max', 'onlyRevealed']), 'locationRule.floodBounds')
      if (['min','max'].some(key => bounds[key] != null && (!Number.isInteger(bounds[key]) || bounds[key] < 0 || bounds[key] > 2))
        || (bounds.onlyRevealed != null && typeof bounds.onlyRevealed !== 'boolean')
        || (bounds.min ?? 0) > (bounds.max ?? 2)) throw new TypeError('Invalid flood bounds')
    }
    // P7 TDC 11623 古代祭坛：进入地点的共同线索费用（movement.js#moveAfterCosts 预付费）。
    if (entry.locationRule?.entryCost != null) {
      const cost = entry.locationRule.entryCost
      if (!cost || typeof cost !== 'object' || Array.isArray(cost)
        || cost.kind !== 'groupClues'
        || (cost.scope != null && !['here', 'connected'].includes(cost.scope))
        || (cost.onlyUnrevealed != null && typeof cost.onlyUnrevealed !== 'boolean')
        || !Number.isSafeInteger(cost.perInvestigator) || cost.perInvestigator < 1) {
        throw new TypeError('Invalid locationRule.entryCost')
      }
    }
    // P7 TDC 11648–11652：「不能被移动或离场」的地点声明；读点 scenario-runtime 的
    // swapLocation / removeLocationFromGame 统一入口。
    for (const key of ['cannotLeavePlay', 'cannotBeMoved', 'cannotBeDefeated']) {
      if (entry.locationRule?.[key] != null && typeof entry.locationRule[key] !== 'boolean') {
        throw new TypeError(`Invalid location ${key} rule`)
      }
    }
    // P7 TDC 11662：「进入本地点时若不控制 X：花 N 线索或检定[敏捷](D)，失败取消移动」。
    // 读点 movement.js#entryTollFor / relocateInvestigator。
    if (entry.locationRule?.entryToll != null) {
      const toll = entry.locationRule.entryToll
      const validUnless = toll?.unlessControls == null || (typeof toll.unlessControls === 'string'
        ? Boolean(toll.unlessControls.trim())
        : Array.isArray(toll.unlessControls) && toll.unlessControls.length
          && toll.unlessControls.every(code => typeof code === 'string' && code.trim()))
      const validCost = toll?.cost == null || (Number.isSafeInteger(toll.cost.clues) && toll.cost.clues > 0)
      const validTest = toll?.test == null || (typeof toll.test.skill === 'string'
        && Number.isSafeInteger(toll.test.difficulty) && toll.test.difficulty > 0)
      if (!toll || typeof toll !== 'object' || Array.isArray(toll) || !validUnless || !validCost || !validTest
        || (toll.cost == null && toll.test == null)
        || (toll.cancelOnFail != null && typeof toll.cancelOnFail !== 'boolean')
        || (toll.onlyUnrevealed != null && typeof toll.onlyUnrevealed !== 'boolean')) {
        throw new TypeError('Invalid location entryToll rule')
      }
    }
    // P7 TDC 11662/11663/11664：遭遇附属离场去向白名单。
    if (entry.leavesPlayTo != null && !['setAside', 'removed', 'victory'].includes(entry.leavesPlayTo)) {
      throw new TypeError('Invalid leavesPlayTo disposition')
    }
    // P7 TDC 11571：从本地点移动到指定目的地必须支付额外费用（伤害/恐惧）。
    if (entry.locationRule?.movementExtraCost != null) {
      const extra = entry.locationRule.movementExtraCost
      const cost = extra?.cost
      const validCodes = extra?.toOriginalCodes == null
        || (Array.isArray(extra.toOriginalCodes) && extra.toOriginalCodes.length
          && extra.toOriginalCodes.every(code => typeof code === 'string' && code))
      const validTraits = extra?.toTraits == null
        || (Array.isArray(extra.toTraits) && extra.toTraits.length
          && extra.toTraits.every(trait => typeof trait === 'string' && trait))
      if (!extra || typeof extra !== 'object' || Array.isArray(extra)
        || !validCodes || !validTraits
        || (extra.toOriginalCodes == null && extra.toTraits == null)
        || !cost || !['damage', 'horror'].includes(cost.kind)
        || !Number.isSafeInteger(cost.amount) || cost.amount < 1) {
        throw new TypeError('Invalid locationRule.movementExtraCost')
      }
    }
    // P7 TIC 07252b 拘禁室：「敌人不能进入或生成在本地点」的地点侧声明。
    // 读点：enemy-entry.js#enemyCanEnterLocation（进入/猎人/生成校验）与
    // enemies.js#spawnEnemy（生成落点按 enemySpawnRedirect 改换）。
    if (entry.locationRule?.enemiesCannotEnter != null
      && !['boolean', 'function'].includes(typeof entry.locationRule.enemiesCannotEnter)) {
      throw new TypeError('Invalid enemies-cannot-enter rule')
    }
    // P7 TDC 11641/11642：「非弱点敌人可进出开阔天空」；读点 enemy-entry.js#enemyCanEnterLocation。
    if (entry.locationRule?.weaknessEnemiesCannotEnter != null
      && typeof entry.locationRule.weaknessEnemiesCannotEnter !== 'boolean') {
      throw new TypeError('Invalid weakness-enemies-cannot-enter rule')
    }
    // P7 TDC 11661：「你在此地时不能触发[[枪械]]支援的能力」；读点 ability-rules.js#traitTriggerBlocked。
    if (entry.locationRule?.cannotTriggerAbilityTraits != null) {
      const traits = entry.locationRule.cannotTriggerAbilityTraits
      if (!Array.isArray(traits) || !traits.length
        || traits.some(trait => typeof trait !== 'string' || !trait.trim())) {
        throw new TypeError('Invalid location cannot-trigger-ability-traits rule')
      }
    }
    if (entry.locationRule?.enemySpawnRedirect != null) {
      const redirect = entry.locationRule.enemySpawnRedirect
      if (typeof redirect !== 'object' || Array.isArray(redirect)) throw new TypeError('Invalid enemy spawn redirect')
      assertKnownKeys(redirect, new Set(['toOriginalCodes', 'toTrait', 'chooser']), 'locationRule.enemySpawnRedirect')
      const codes = redirect.toOriginalCodes
      if (codes != null && (!Array.isArray(codes) || !codes.length
        || codes.some(code => typeof code !== 'string' || !code))) throw new TypeError('Invalid enemy spawn redirect codes')
      if (redirect.toTrait != null && (typeof redirect.toTrait !== 'string' || !redirect.toTrait)) {
        throw new TypeError('Invalid enemy spawn redirect trait')
      }
      if (redirect.chooser != null && !['lead', 'random'].includes(redirect.chooser)) {
        throw new TypeError('Invalid enemy spawn redirect chooser')
      }
      if (!codes?.length && redirect.toTrait == null) throw new TypeError('Enemy spawn redirect needs a target')
      if (entry.locationRule.enemiesCannotEnter !== true) throw new TypeError('Enemy spawn redirect requires enemiesCannotEnter')
    }
    // P7 TIC 07252 剧情卡（惨遭俘获！）：「首次被俘时翻面成拘禁室地点并入场」的声明。
    // 读点：capture.js#ensureStoryCaptureLocation（引擎读场上剧情资产条目的 flags.captureLocation，
    // 内容层不写卡号分支；坐标取 chapter-data 的 setup.expandedMap.holdingCells）。
    if (entry.flags?.captureLocation != null) {
      const spec = entry.flags.captureLocation
      if (typeof spec !== 'object' || Array.isArray(spec)) throw new TypeError('Invalid capture location declaration')
      assertKnownKeys(spec, new Set(['code', 'column', 'row', 'isolated']), 'flags.captureLocation')
      if (typeof spec.code !== 'string' || !spec.code) throw new TypeError('Invalid capture location code')
      for (const key of ['column', 'row']) {
        if (!Number.isSafeInteger(spec[key])) throw new TypeError('Invalid capture location position')
      }
      if (spec.isolated != null && typeof spec.isolated !== 'boolean') throw new TypeError('Invalid capture location isolation')
    }
    const abilities = (entry.abilities || []).map((raw, index) => normalizeDescriptor(raw, { code: entry.code, index }))
    const seen = new Set()
    for (const descriptor of abilities) {
      if (seen.has(descriptor.id)) throw new Error(`${origin}: 重复能力 id ${descriptor.id}`)
      seen.add(descriptor.id)
    }
    // 非玩家卡没有「打出」「投入」这类玩家侧时机：生命周期钩子与 action/free 都不成立，
    // 否则会声明出永远不结算的条目。注册期直接失败，不等到对局中途静默失效。
    // P7 TDC：受控剧情资产（controlledAsset:true）例外——它由某名调查员控制、随其资产实例
    // 进入玩家行动窗口（controlledAbilityCards），因此允许 action/free（无需 actionKind）。
    const controlledStoryAsset = scope === 'storyAsset' && entry.controlledAsset === true
    if (entry.controlledAsset != null && typeof entry.controlledAsset !== 'boolean') {
      throw new TypeError(`${origin}: controlledAsset 必须是布尔值`)
    }
    if (entry.controlledAsset === true && scope !== 'storyAsset') {
      throw new Error(`${origin}: controlledAsset 只允许用于 scope:'storyAsset'`)
    }
    if (NON_PLAYER_SCOPES.includes(scope)) {
      for (const descriptor of abilities) {
        // 第 2 步 P2.7：非玩家实体可以声明「由调查员发起的行动」（谈判），但必须显式写
        // actionKind 说明它按哪种行动结算；其余 action/free 仍然拒绝，避免声明出永远不结算的条目。
        const playerInitiated = ['action', 'free'].includes(descriptor.kind) && typeof descriptor.actionKind === 'string'
        if (LIFECYCLE_KINDS.has(descriptor.kind)
          || (['action', 'free'].includes(descriptor.kind) && !playerInitiated && !controlledStoryAsset)) {
          throw new Error(`${origin}: 非玩家卡（scope ${scope}）不能声明 ${descriptor.kind}`
            + '（只能写 constant / reaction / forced / elderSign；谈判类行动必须带 actionKind）')
        }
      }
      if (entry.playCondition) throw new Error(`${origin}: 非玩家卡不能声明 playCondition`)
      if (entry.elderSign) throw new Error(`${origin}: 非玩家卡不能声明 elderSign`)
    }
    const normalized = {
      code: entry.code,
      name: entry.name || null,
      kind: entryKind,
      scope,
      // 非玩家卡的卡面参考文本（玩家卡的原文写在描述子的 text 上）。
      text: entry.text || null,
      abilities: Object.freeze(abilities),
      modifiers: Object.freeze((entry.modifiers || []).map(raw => ({ ...raw }))),
      // 条目级打出条件（描述子化卡牌的唯一写法；旧 DSL 字段由 play-condition.js 收敛）。
      playCondition: normalizePlayCondition(entry.playCondition, origin),
      elderSign: entry.elderSign || null,
      uses: entry.uses ?? null,
      usesType: entry.usesType || null,
      // Phase 5（D2）：使用次数元数据三件套一起进注册表，迁移 uses 时不用改引擎读点。
      discardWhenEmpty: entry.discardWhenEmpty === true,
      // Phase 5：条目级卡面关键字（资产/调查员的 fast 与不引发借机攻击）。
      transferOnControllerDefeat: entry.transferOnControllerDefeat ?? false,
      // P7 TDC：受控剧情资产（scope storyAsset）允许声明 action/free 能力。
      controlledAsset: entry.controlledAsset === true,
      movesThroughVoid: entry.movesThroughVoid === true,
      betweenActionsAnyTurn: entry.betweenActionsAnyTurn === true,
      fast: entry.fast === true,
      noOpportunityAttack: entry.noOpportunityAttack === true,
      // Phase 5（5b-7）：天赋牌的自动投入档位与「沉静」关键字（读点见 assetEffect 的合并）。
      // freeTriggers 是纯数据数组（每个元素 { skill, cost, bonus, requireTestTrait }）。
      freeTriggers: Object.freeze((entry.freeTriggers || []).map(trigger => Object.freeze({ ...trigger, cost: Object.freeze({ ...(trigger.cost || {}) }) }))),
      minimumHandForBoost: entry.minimumHandForBoost != null ? entry.minimumHandForBoost : null,
      composure: entry.composure === true,
      playableFromDiscard: entry.playableFromDiscard === true,
      playableOnlyFromDiscard: entry.playableOnlyFromDiscard === true,
      returnToHandAfterPlay: entry.returnToHandAfterPlay === true,
      connectsAttachedLocations: entry.connectsAttachedLocations === true,
      shuffleBackAfterPlay: entry.shuffleBackAfterPlay === true,
      removeAfterPlay: entry.removeAfterPlay === true,
      passive: entry.passive ? Object.freeze({ ...entry.passive }) : null,
      // Phase 5（5b-9）：规则性字段（数值或布尔）原样透传，读点与旧 DSL 相同。
      healSelfHorrorAfterTurn: entry.healSelfHorrorAfterTurn ?? null,
      forcedUpkeepPayOrDiscard: entry.forcedUpkeepPayOrDiscard ?? null,
      defeatedDamage: entry.defeatedDamage ?? null,
      redirectOneHorrorToSelf: entry.redirectOneHorrorToSelf === true,
      cannotLeavePlay: entry.cannotLeavePlay === true,
      leavesPlayTo: entry.leavesPlayTo || null,
      // 2026-10-25：05042 起始手牌弱点；2026-10-26：占用豁免读 slotExemptions。
      staysInOpeningHand: entry.staysInOpeningHand === true,
      slotExemptions: entry.slotExemptions ?? null,
      hostCannotAttackEngaged: entry.hostCannotAttackEngaged === true,
      hostAttackConnecting: entry.hostAttackConnecting === true,
      sealOnEnter: entry.sealOnEnter ?? null,
      substituteSealedElderSign: entry.substituteSealedElderSign === true,
      attachTo: entry.attachTo ? Object.freeze({ ...entry.attachTo }) : null,
      onAttach: entry.onAttach ? Object.freeze({ ...entry.onAttach }) : null,
      exhaustOnEnemyDefeatedHealHorror: entry.exhaustOnEnemyDefeatedHealHorror ?? null,
      // Phase 5（5c-20）：卡面自带的打出限制 / 团队张数上限（读点 cardPlayBlockedReason）。
      playRestriction: entry.playRestriction ?? null,
      teamLimit: entry.teamLimit ?? null,
      attackRule: entry.attackRule ? Object.freeze({ ...entry.attackRule }) : null,
      storyAssetRule: entry.storyAssetRule ? Object.freeze({ ...entry.storyAssetRule }) : null,
      // Phase 5（5c-24）：打出后去向与「封印标记当结算结果」的声明。
      becomesAsset: entry.becomesAsset === true,
      exileAfterPlay: entry.exileAfterPlay === true,
      addToVictory: entry.addToVictory === true,
      substituteSealedToken: entry.substituteSealedToken === true,
      // Phase 5（5c-34）：attachedCards 可以当手牌打出（背包）。
      cardBackpack: entry.cardBackpack === true,
      // Phase 5（5c-39）：attached 可以当手牌打出（原定计划）与「动作前留回滚快照」。
      cardPlan: entry.cardPlan === true,
      rewindAction: entry.rewindAction === true,
      // Phase 5（5b-8）：攻击转移支援 / 神话结束弃掉。
      redirectAttackToAsset: entry.redirectAttackToAsset === true,
      forcedMythosEndDiscard: entry.forcedMythosEndDiscard === true,
      // Phase 5（5b-9）：关间免费替换次数 / 结局契约。
      adaptableSwaps: entry.adaptableSwaps ?? null,
      obolContract: entry.obolContract === true,
      // Phase 5（5a-6）：「滴答换行动」；书位已并入 restrictedSlots（见 ENTRY_KEYS）。
      clicksToActions: entry.clicksToActions === true,
      discardIfControllingAlly: entry.discardIfControllingAlly === true,
      // Phase 5（5a-8）：结局创伤与谈判降难度。
      mentalTraumaIfCounters: entry.mentalTraumaIfCounters === true,
      physicalTraumaIfUsesBelow: entry.physicalTraumaIfUsesBelow ?? null,
      negotiationDifficultyReduction: entry.negotiationDifficultyReduction ?? null,
      rerollRevealedTokenOnSuccess: entry.rerollRevealedTokenOnSuccess === true,
      // 批次 3（12068）：既支持旧的 true，也保留对象数据 { symbolHorror, keepWhenEmpty }。
      chaosTokenExtraReveal: entry.chaosTokenExtraReveal === true ? true
        : (entry.chaosTokenExtraReveal && typeof entry.chaosTokenExtraReveal === 'object' && !Array.isArray(entry.chaosTokenExtraReveal)
          ? Object.freeze({ ...entry.chaosTokenExtraReveal }) : false),
      weaknessExhaustsAssets: entry.weaknessExhaustsAssets === true,
      playedEventsToDeckTop: entry.playedEventsToDeckTop === true,
      chooseResourceCostOnPlay: entry.chooseResourceCostOnPlay === true,
      // 2026-11-05：X 费用卡的 X 去向（见 actions.js#payPlayCost）。缺省 null 视为 uses。
      variableCostPaidAs: entry.variableCostPaidAs === 'paidX' ? 'paidX' : entry.variableCostPaidAs === 'uses' ? 'uses' : null,
      keepOnPlay: entry.keepOnPlay === true,
      discardOnElimination: entry.discardOnElimination === true,
      rerollTokenCost: entry.rerollTokenCost ?? null,
      exileForAutoSuccess: entry.exileForAutoSuccess === true,
      weaknessStaysInHand: entry.weaknessStaysInHand === true,
      cannotLeaveHand: entry.cannotLeaveHand === true,
      hiddenEnemyInHand: entry.hiddenEnemyInHand === true,
      asIfEvent: entry.asIfEvent === true,
      weaknessHandNote: entry.weaknessHandNote ? String(entry.weaknessHandNote) : null,
      attachedSkillBonus: entry.attachedSkillBonus ?? null,
      weaknessSpawnsAtFarthestLocation: entry.weaknessSpawnsAtFarthestLocation === true,
      weaknessSpawnsAtFarthestEmptyLocation: entry.weaknessSpawnsAtFarthestEmptyLocation === true,
      cannotLeavePlay: entry.cannotLeavePlay === true,
      physicalTraumaAtGameEnd: entry.physicalTraumaAtGameEnd === true,
      xpPenaltyInHand: Number.isSafeInteger(entry.xpPenaltyInHand) ? entry.xpPenaltyInHand : null,
      cannotTriggerOtherAssetAbilities: entry.cannotTriggerOtherAssetAbilities === true,
      returnAssetToHandAtRoundEnd: entry.returnAssetToHandAtRoundEnd === true,
      locationHarmFirstPerRound: entry.locationHarmFirstPerRound && typeof entry.locationHarmFirstPerRound === 'object'
        && !Array.isArray(entry.locationHarmFirstPerRound) ? Object.freeze({ ...entry.locationHarmFirstPerRound }) : null,
      shuffleAssetIntoDeckAtRoundEnd: entry.shuffleAssetIntoDeckAtRoundEnd === true,
      copiesBeneathEvents: entry.copiesBeneathEvents === true,
      grantsHidingSpot: entry.grantsHidingSpot === true,
      ambushAttachment: entry.ambushAttachment === true,
      discardWhenNoInvestigator: entry.discardWhenNoInvestigator === true,
      spawnChoices: Array.isArray(entry.spawnChoices) ? [...entry.spawnChoices] : null,
      charlesRoss: entry.charlesRoss === true,
      handSlotsPenaltyWhileInvestigating: entry.handSlotsPenaltyWhileInvestigating === true,
      spawnFarthestFromAll: entry.spawnFarthestFromAll === true,
      // 07105「生成 - 线索最多的地点」：读点在 enemies.js#spawnEnemy（与 spawnFarthestFromAll 同段）。
      spawnMostClues: entry.spawnMostClues === true,
      // 07213/07214「生成 - 最后方的地点」：读点同在 enemies.js#spawnEnemy。
      spawnRearmost: entry.spawnRearmost === true,
      // 07164b/07165b「生成 - 渔船所在地点」：读点同在 enemies.js#spawnEnemy（按剧情支援实例取地点）。
      spawnAtStoryAsset: typeof entry.spawnAtStoryAsset === 'string' ? entry.spawnAtStoryAsset : null,
      detachAction: entry.detachAction === true,
      spawnAncientFirst: entry.spawnAncientFirst === true,
      darkPactForced: entry.darkPactForced === true,
      replacementCode: entry.replacementCode || null,
      bonusVsVictoryCombat: entry.bonusVsVictoryCombat ?? 0,
      bonusVsVengeanceAgility: entry.bonusVsVengeanceAgility ?? 0,
      snareAttachment: entry.snareAttachment === true,
      grantsShortcutMove: entry.grantsShortcutMove === true,
      restrainsDoom: entry.restrainsDoom === true,
      restrainsReady: entry.restrainsReady === true,
      monsterAttackDamageBonus: entry.monsterAttackDamageBonus ?? null,
      cardDrawSecretAction: entry.cardDrawSecretAction || null,
      auraWhileInPlay: entry.auraWhileInPlay === true,
      identifiedStoneOnInvestigateSuccess: entry.identifiedStoneOnInvestigateSuccess === true,
      skipOrRepeatPhase: entry.skipOrRepeatPhase === true,
      kingInYellowThreat: entry.kingInYellowThreat === true,
      // Phase 5（5c-35）：结算时静默（不写 `使用「X」：…`）。
      quietPlay: entry.quietPlay === true,
      onPlayDoom: entry.onPlayDoom ?? null,
      spentUsesGainResources: entry.spentUsesGainResources === true,
      // 2026-10-25 第六轮新增条目字段（读点分散在 moves/assets/dispatch/tests 等处）。
      restrictedSlots: entry.restrictedSlots ?? null,
      cannotLeavePlayWhile: entry.cannotLeavePlayWhile ?? null,
      beneathPlayAsIfInHand: entry.beneathPlayAsIfInHand === true,
      attachedCommitAsIfInHand: entry.attachedCommitAsIfInHand === true,
      commitFromPlay: entry.commitFromPlay === true,
      commitIconBonus: entry.commitIconBonus || null,
      teamActivatable: entry.teamActivatable ?? false,
      playAsHand: entry.playAsHand === true,
      lureAttachment: entry.lureAttachment ?? null,
      payOrDiscardSelf: entry.payOrDiscardSelf ?? null,
      ignoreCosts: entry.ignoreCosts === true,
      redirectHeal: entry.redirectHeal ?? null,
      overflow: entry.overflow ?? null,
      blockHealOtherCards: entry.blockHealOtherCards === true,
      locationLure: entry.locationLure === true,
      discardAtRoundEnd: entry.discardAtRoundEnd === true,
      playAttachedEvents: entry.playAttachedEvents === true,
      playAttachedEventCost: entry.playAttachedEventCost || null,
      playAttachedEventStaysAttached: entry.playAttachedEventStaysAttached === true,
      weaknessPlaysAsAsset: entry.weaknessPlaysAsAsset === true,
      discardAtRoundEnd: entry.discardAtRoundEnd === true,
      startingResources: entry.startingResources ?? null,
      openingHandBonus: entry.openingHandBonus ?? null,
      usesFromStoneRecord: entry.usesFromStoneRecord === true,
      sealOnEnterChoice: entry.sealOnEnterChoice ?? null,
      returnToHandOnAutoFail: entry.returnToHandOnAutoFail === true,
      forcedTurnEndPayOrDiscard: entry.forcedTurnEndPayOrDiscard ?? null,
      chargesOnSymbolReveal: entry.chargesOnSymbolReveal ?? null,
      removeFromGameWhenEmpty: entry.removeFromGameWhenEmpty === true,
      enemyWeakness: entry.enemyWeakness ? Object.freeze({ ...entry.enemyWeakness }) : null,
  // P6（食梦者）：被查找到的那张牌自己的规则（读点：deck-ops.js 的 searchedCardsWindow）。
  searchedCardRule: entry.searchedCardRule ? Object.freeze({ ...entry.searchedCardRule }) : null,
      locationBarrier: entry.locationBarrier ? Object.freeze({
        ...entry.locationBarrier,
        test: entry.locationBarrier.test ? Object.freeze({ ...entry.locationBarrier.test }) : null,
        options: Object.freeze((entry.locationBarrier.options || []).map(option => Object.freeze({ ...option }))),
      }) : null,
      locationRule: entry.locationRule ? Object.freeze({
        ...entry.locationRule,
        onEnter: entry.locationRule.onEnter ? Object.freeze({
          ...entry.locationRule.onEnter,
          test: entry.locationRule.onEnter.test ? Object.freeze({ ...entry.locationRule.onEnter.test }) : null,
          failChoice: entry.locationRule.onEnter.failChoice ? Object.freeze({
            ...entry.locationRule.onEnter.failChoice,
            options: Object.freeze((entry.locationRule.onEnter.failChoice.options || []).map(option => Object.freeze({ ...option }))),
          }) : null,
        }) : null,
        onLeave: entry.locationRule.onLeave ? Object.freeze({
          ...entry.locationRule.onLeave,
          test: entry.locationRule.onLeave.test ? Object.freeze({ ...entry.locationRule.onLeave.test }) : null,
        }) : null,
        // P7 TDC 11571 酸性体腔：从本地点移动到指定目的地的额外费用（读点 movement.js#moveAfterCosts）。
        movementExtraCost: entry.locationRule.movementExtraCost ? Object.freeze({
          ...entry.locationRule.movementExtraCost,
          toOriginalCodes: Object.freeze([...(entry.locationRule.movementExtraCost.toOriginalCodes || [])]),
          toTraits: Object.freeze([...(entry.locationRule.movementExtraCost.toTraits || [])]),
        }) : null,
      }) : null,
      penaltyKind: entry.penaltyKind || null,
      surgeIfNoClues: entry.surgeIfNoClues === true,
      enemyRule: entry.enemyRule ? Object.freeze({ ...entry.enemyRule }) : null,
      enemyScript: entry.enemyScript ? Object.freeze({ ...entry.enemyScript }) : null,
      treacheryScript: entry.treacheryScript ? Object.freeze({ ...entry.treacheryScript }) : null,
      onUsesEmptied: entry.onUsesEmptied || null,
      cannotAffectOtherInvestigators: entry.cannotAffectOtherInvestigators === true,
      trackActionHistory: entry.trackActionHistory === true,
      trackDefeatedEnemyHealth: entry.trackDefeatedEnemyHealth === true,
      trackDefeatedEnemyPrintedHealth: entry.trackDefeatedEnemyPrintedHealth === true,
      sharedSlotGroup: entry.sharedSlotGroup || null,
      ...(entry.trackRoundActionHistory === true ? { trackRoundActionHistory: true } : {}),
      ...(entry.trackFailedTestsThisTurn === true ? { trackFailedTestsThisTurn: true } : {}),
      ...(Number.isSafeInteger(entry.handCommitIconReduction) && entry.handCommitIconReduction > 0
        ? { handCommitIconReduction: entry.handCommitIconReduction } : {}),
      ...(entry.campaignDeck ? { campaignDeck: Object.freeze({ ...entry.campaignDeck,
        ...(exileRepurchaseDiscount ? { exileRepurchaseDiscount: Object.freeze({ ...exileRepurchaseDiscount }) } : {}),
      }) } : {}),
      ignoreSkillSubstitution: entry.ignoreSkillSubstitution || null,
      zoneReplacement: entry.zoneReplacement || null,
      deckConstruction: entry.deckConstruction || null,
      attachedAssetsIgnoreSlots: entry.attachedAssetsIgnoreSlots || [],
      bondedShufflePlayCost: entry.bondedShufflePlayCost || null,
      ...(discardPlayCost ? { discardPlayCost: Object.freeze({
        ...discardPlayCost, zones: Object.freeze([...new Set(discardPlayCost.zones)]),
      }) } : {}),
      onFound: typeof entry.onFound === 'function' ? entry.onFound : null,
      assetRule: entry.assetRule ? Object.freeze({ ...entry.assetRule,
        ...(playCostUses ? { playCostUses: Object.freeze({ ...playCostUses }) } : {}),
        ...(harmAssignmentTraitLimit ? { harmAssignmentTraitLimit: Object.freeze({ ...harmAssignmentTraitLimit }) } : {}),
      }) : null,
      additionalTokenCost: entry.additionalTokenCost ? Object.freeze({ ...entry.additionalTokenCost }) : null,
      playCostModifier: entry.playCostModifier || null,
      ...(Number.isSafeInteger(entry.optionalPlayActionDiscount) && entry.optionalPlayActionDiscount > 0
        ? { optionalPlayActionDiscount: entry.optionalPlayActionDiscount } : {}),
      playTimingProvider: entry.playTimingProvider || null,
      flags: entry.flags ? Object.freeze({ ...entry.flags }) : null,
      hiddenRule: entry.hiddenRule ? Object.freeze({
        ...entry.hiddenRule,
        cannotCommitTypes: Object.freeze([...(entry.hiddenRule.cannotCommitTypes || [])]),
        cannotFightTraits: Object.freeze([...(entry.hiddenRule.cannotFightTraits || [])]),
        cannotPlayTypes: Object.freeze([...(entry.hiddenRule.cannotPlayTypes || [])]),
        discard: entry.hiddenRule.discard ? Object.freeze({ ...entry.hiddenRule.discard }) : null,
      }) : null,
      encounterLookRule: entry.encounterLookRule || null,
      threatEffect: entry.threatEffect ? Object.freeze({
        ...entry.threatEffect,
        extraActionCost: Object.freeze([...(entry.threatEffect.extraActionCost || [])]),
        endTurnTest: entry.threatEffect.endTurnTest ? Object.freeze({ ...entry.threatEffect.endTurnTest }) : null,
      }) : null,
      treacheryRule: entry.treacheryRule ? Object.freeze({
        ...entry.treacheryRule,
        // 声明式「显现 - 检定」：读点 src/cards/card-rules.js 的 resolveDeclarativeTreacheryTest。
        // 使用 skill 指定技能，或用 skills 列出一次检定的备选技能。
        test: entry.treacheryRule.test ? Object.freeze({
          ...entry.treacheryRule.test,
          ...(entry.treacheryRule.test.skills ? { skills: Object.freeze([...entry.treacheryRule.test.skills]) } : {}),
          difficulty: entry.treacheryRule.test.difficulty && typeof entry.treacheryRule.test.difficulty === 'object'
            ? Object.freeze({ ...entry.treacheryRule.test.difficulty })
            : entry.treacheryRule.test.difficulty,
          fail: entry.treacheryRule.test.fail ? Object.freeze({ ...entry.treacheryRule.test.fail }) : null,
        }) : null,
        threat: entry.treacheryRule.threat ? Object.freeze({
          ...entry.treacheryRule.threat,
          extraActionCost: Object.freeze([...(entry.treacheryRule.threat.extraActionCost || [])]),
          cannotPlay: Object.freeze([...(entry.treacheryRule.threat.cannotPlay || [])]),
        }) : null,
        // 07299 石障这类「附属于地点、自身带行动」的诡计：描述子与实体 abilities 同一套
        // normalizeDescriptor 校验/形状；枚举与执行在 parley.js / ability-exec.js 的实体管线。
        attachmentAbilities: Object.freeze((entry.treacheryRule.attachmentAbilities || [])
          .map((raw, index) => normalizeDescriptor({ kind: 'action', ...raw }, { code: entry.code, index }))),
      }) : null,
      // 威胁区「当你将受到伤害/恐惧时」的强制修正（读点：enemies.js applyHarm）。
      harmInterceptor: entry.harmInterceptor ? Object.freeze({ ...entry.harmInterceptor }) : null,
      actRule: entry.actRule ? Object.freeze({ ...entry.actRule }) : null,
      scenarioRule: entry.scenarioRule ? Object.freeze({ ...entry.scenarioRule }) : null,
      agendaRule: entry.agendaRule ? Object.freeze({ ...entry.agendaRule }) : null,
      // 2026-10-25 第四轮修复 cannot-cancel-card-flag（05342）。
      cannotBeCanceledRevelation: entry.cannotBeCanceledRevelation === true,
      // 2026-10-25 第五轮修复 05150：打出一张牌时，场上来源可提供的减费上限（数字或函数）。
      playCostReductionProvider: entry.playCostReductionProvider ?? null,
      // 第 120 轮：按剧本的议程变体（浅冻结每一份规则对象）。
      agendaRuleByScenario: entry.agendaRuleByScenario
        ? Object.freeze(Object.fromEntries(Object.entries(entry.agendaRuleByScenario)
          .map(([scenarioId, rule]) => [scenarioId, rule && typeof rule === 'object' ? Object.freeze({ ...rule }) : rule])))
        : null,
      historicalRoom: entry.historicalRoom === true,
      implemented: entry.implemented === true,
      // 第 2 步 P2.9：塔罗的条目级标记（读点在 src/engine/tarot-slot.js）。
      entersPlayFromOpeningHand: entry.entersPlayFromOpeningHand === true,
      blocksCommitWhileInHand: entry.blocksCommitWhileInHand === true,
      cannotMulliganAway: entry.cannotMulliganAway === true,
      doomPerInvestigator: entry.doomPerInvestigator === true,
      skipMythosDoom: entry.skipMythosDoom === true,
      doomKeptOnAgendaAdvance: ['locations', 'enemies', 'self', 'storyAssets'].includes(entry.doomKeptOnAgendaAdvance)
        ? entry.doomKeptOnAgendaAdvance : null,
      removeFromGameOnLeave: entry.removeFromGameOnLeave === true,
      horrorOverflowDamage: Number.isSafeInteger(entry.horrorOverflowDamage) ? entry.horrorOverflowDamage : null,
      threatCannotLeaveWhileCounters: entry.threatCannotLeaveWhileCounters === true,
      threatAction: entry.threatAction ? Object.freeze({
        ...entry.threatAction,
        skills: Object.freeze([...(entry.threatAction.skills || [])]),
        skillLabels: entry.threatAction.skillLabels ? Object.freeze({ ...entry.threatAction.skillLabels }) : null,
      }) : null,
      storyRole: entry.storyRole || null,
      // 第 123 轮（第 8 批）：战役层的条目字段（读点见 card-rules.js / campaign.js）。
      researchRequirement: entry.researchRequirement || null,
      ...(entry.researchUpgradeFrom ? { researchUpgradeFrom: entry.researchUpgradeFrom } : {}),
      ...(entry.trackTestAssetSource === true ? { trackTestAssetSource: true } : {}),
      ...(entry.drawAfterShuffleBack ? { drawAfterShuffleBack: entry.drawAfterShuffleBack } : {}),
      startingXp: Number.isSafeInteger(entry.startingXp) ? entry.startingXp : null,
      shrewdAnalysis: entry.shrewdAnalysis === true,
      arcaneResearch: entry.arcaneResearch === true,
      uniqueInDeck: entry.uniqueInDeck === true,
      poisonWeakness: entry.poisonWeakness === true,
      randomBasicWeakness: entry.randomBasicWeakness === true,
      doomPerInvestigatorAmount: Number.isSafeInteger(entry.doomPerInvestigatorAmount)
        ? entry.doomPerInvestigatorAmount : null,
      legacyStraitjacket: entry.legacyStraitjacket === true,
      legacyFightOrFlight: entry.legacyFightOrFlight === true,
      observationVariant: entry.observationVariant ? Object.freeze({ ...entry.observationVariant }) : null,
      vengeanceWhile: entry.vengeanceWhile || null,
      enemyStatRule: entry.enemyStatRule ? Object.freeze({ ...entry.enemyStatRule }) : null,
      enemySpawnRule: entry.enemySpawnRule ? Object.freeze({ ...entry.enemySpawnRule }) : null,
      encounterResolve: typeof entry.encounterResolve === 'function' ? entry.encounterResolve : null,
      encounterResolveCampaigns: Object.freeze([...(entry.encounterResolveCampaigns || [])]),
      investigator: entry.investigator ? Object.freeze({ ...entry.investigator }) : null,
      blanksTraits: Object.freeze([...(entry.blanksTraits || [])]),
      explicitReactionPrompt: entry.explicitReactionPrompt === true,
      poisonThreat: entry.poisonThreat === true,
      agendaHandSizePenalty: entry.agendaHandSizePenalty ?? null,
      investigateExtraActions: entry.investigateExtraActions ?? null,
      locationCounter: entry.locationCounter || null,
      placesLocationForEmptySpawn: entry.placesLocationForEmptySpawn === true,
      pallidMask: entry.pallidMask === true,
      relicDiscountLocation: entry.relicDiscountLocation === true,
      relocateDestination: entry.relocateDestination === true,
      scenarioPlayable: entry.scenarioPlayable === true,
      cluesFromSurvivors: Object.freeze([...(entry.cluesFromSurvivors || [])]),
      upgradesFrom: entry.upgradesFrom || null,
      playableWeakness: entry.playableWeakness === true,
      endTurnInHandHorror: entry.endTurnInHandHorror ?? null,
      endTurnInHandDamage: entry.endTurnInHandDamage ?? null,
      fastForIllicit: entry.fastForIllicit === true,
      survivorEventDiscount: entry.survivorEventDiscount === true,
      limitPerInvestigator: entry.limitPerInvestigator === true,
      limitPerLocation: entry.limitPerLocation === true,
      engageNoOpportunityAttack: entry.engageNoOpportunityAttack === true,
      // 第 5 步 P6：三个卡面语义的布尔标记（见 ENTRY_KEYS 的注释）。
      threatHorrorSink: entry.threatHorrorSink === true,
      blocksHealReward: entry.blocksHealReward === true,
      avoidHunchShuffle: entry.avoidHunchShuffle === true,
      // 2026-10-27：威胁区可打出（05010 悬案的「改为加入威胁区域」之后仍能打出结算）。
      playableFromThreat: entry.playableFromThreat === true,
      // 2026-10-25 本循环修复 05010：XP 修正字段必须进入规范化对象，campaign-flow 的读点才拿得到。
      scenarioXpModifier: Number.isSafeInteger(entry.scenarioXpModifier) ? entry.scenarioXpModifier : null,
      // 2026-10-25 第四轮修复 05041：平局失败光环（威胁区条目让同地点调查员的检定平局按失败结算）。
      failTies: entry.failTies === true,
      // 2026-10-25 第四轮修复 05012：游戏结束时手牌中的创伤读点（campaign-flow.finishScenario）。
      traumaAtGameEndWhenInHand: entry.traumaAtGameEndWhenInHand === true,
      // 八循环 TSK P6：定制升级卡的勾选面板/运行时效果（读点在 tsk-customizable 原语）。
      customizationOptions: entry.customizationOptions
        ? Object.freeze(entry.customizationOptions.map(option => Object.freeze({ ...option })))
        : null,
      customizationEffects: entry.customizationEffects ? Object.freeze({ ...entry.customizationEffects }) : null,
      ...(entry.enemyAttachmentTestDifficulty != null ? { enemyAttachmentTestDifficulty: entry.enemyAttachmentTestDifficulty } : {}),
      // 条目级的「简化声明」：审计把 simplified + note 汇总进 remaining，不静默放过。
      simplified: entry.simplified === true,
      // P2-4：重印别名条目的 canonical 卡号（null = 自己就是唯一实现）。
      reprintOf: entry.reprintOf || null,
      note: entry.note ? String(entry.note) : null,
      source: entry.source || null,
      registered: true,
    }
    REGISTRY.set(entry.code, normalized)
    registerDeckCardRule(entry.code, normalized.deckConstruction)
    // TSK P6：定制升级卡把勾选面板契约挂到 tsk-customizable 原语上（重复注册守卫：
    // 测试夹具可能二次 registerCardAbilities，同一卡号只登记一次）。
    if (normalized.customizationOptions && !registeredCustomizationOptions(entry.code)) {
      registerCustomizationOptions({ [entry.code]: normalized.customizationOptions })
    }
    if (normalized.customizationEffects) registerCustomizationEffects({ [entry.code]: normalized.customizationEffects })
    if (entry.customizationChoices) registerCustomizationChoices(entry.code, entry.customizationChoices)
  }
  // P2-4：重印别名注册（015xx → 01xx，数据在 src/cards/reprint-aliases.js）。
  // canonical 条目已经在本次批量里注册、且别名号没有自己的条目文件时，生成「只改 code」的别名条目；
  // 同一张印刷卡因此仍只有一份实现，别名号也能被 registeredEntry / 窗口枚举 / 卡面开关读到。
  // 注册期校验 cards-data 的双向重印关系，防止手写真号与印刷数据漂移。
  const aliasEntries = []
  for (const entry of list) {
    for (const alias of reprintAliasesFor(entry.code) || []) {
      if (batchCodes.has(alias) || REGISTRY.has(alias)) continue
      if (ALL_CARDS[alias]?.duplicateOfCode !== entry.code) {
        throw new Error(`重印别名 ${entry.code} → ${alias}：cards-data 的 duplicateOfCode 不匹配`)
      }
      aliasEntries.push(reprintEntry(entry, alias))
    }
  }
  return list.length + (aliasEntries.length ? registerCardAbilities(aliasEntries) : 0)
}

// 2026-11-13 P1-16（09766 基金会情报）：「不能离开手牌」的唯一读点 helper。
export function cannotLeaveHand(code) {
  return registeredEntry(code)?.cannotLeaveHand === true
}

export function registeredEntry(code) {
  return REGISTRY.get(collectionLoanPrintedCode(code) || code) || null
}

export function registeredCodes() {
  return [...REGISTRY.keys()].sort()
}

// 全部已注册条目（只读）。给「按条目级规则字段找唯一声明」的通用读点用，
// 例如 movement.js 用 locationBarrier.counter 找奥术屏障规则，而不是写死 02102。
export function registeredEntries() {
  return [...REGISTRY.values()]
}

export function declaredAbilityCount() {
  let total = 0
  // P2-4：重印别名是 canonical 的注册副本，不重复计入「已实现能力数」（指标只减不增）。
  for (const entry of REGISTRY.values()) {
    if (entry.reprintOf) continue
    total += entry.abilities.length
  }
  return total
}

// Phase 3（D1）：非玩家卡通道的查询。
// 引擎按「场上实体」枚举它们，审计按 scope 单独记账，不与玩家卡混在一起。
export function nonPlayerEntries() {
  const out = []
  for (const entry of REGISTRY.values()) {
    if (!NON_PLAYER_SCOPES.includes(entry.scope)) continue
    if (!entry.abilities.length && !entry.modifiers.length) continue
    out.push(entry)
  }
  return out
}

export function nonPlayerCodes() {
  return nonPlayerEntries().map(entry => entry.code).sort()
}

export function abilityScopeOf(code) {
  return REGISTRY.get(code)?.scope || null
}

// 某张非玩家卡有没有「行为」（能力或修正）。
export function hasNonPlayerBehavior(code) {
  const entry = REGISTRY.get(code)
  return Boolean(entry && NON_PLAYER_SCOPES.includes(entry.scope) && (entry.abilities.length || entry.modifiers.length))
}

// 实体声明窗口能力的唯一枚举点：传 code，返回该卡在此窗口的强制/反应能力。
// scope 校验放在这里，避免玩家卡被非玩家枚举点误用。
export function entityDescriptorsForWindow(code, windowId, kind) {
  const entry = REGISTRY.get(code)
  if (!entry || !NON_PLAYER_SCOPES.includes(entry.scope)) return []
  return descriptorsInEntry(entry, windowId, kind)
}

export function unknownTriggerWarnings() {
  return [...KNOWN_WINDOW_WARNINGS].sort()
}

// ---------------------------------------------------------------------------
// 查询
// ---------------------------------------------------------------------------

export function actionDescriptors(code) {
  const entry = REGISTRY.get(code)
  if (!entry) return []
  return entry.abilities.filter(descriptor => descriptor.kind === 'action' || descriptor.kind === 'free')
}

// 旧式 ability 形状：legalMoves / 牌桌按钮 / doAbility 共用同一份枚举。
export function abilityShim(code) {
  const descriptors = actionDescriptors(code)
  if (!descriptors.length) return []
  return descriptors.map(descriptor => ({
    label: descriptor.label,
    // kind 'free' 一律表示不消耗行动点，与旧 DSL 的 cost.action === false 同义。
    cost: descriptor.kind === 'free' ? Object.freeze({ ...descriptor.cost, action: false }) : descriptor.cost,
    effect: descriptor.effect || null,
    descriptor,
    // 目标枚举（B1）：legalMoves 按 target 展开成逐目标行动，validateMove 用同一份枚举校验。
    target: descriptor.target,
    windowTrigger: descriptor.trigger,
    // Phase 2（C4）：上限现在是对象，旧式布尔字段从 scope 推导，别再比较字符串。
    oncePerTest: descriptor.limit?.scope === 'perTest' || undefined,
    oncePerPhase: descriptor.limit?.scope === 'perPhase' || undefined,
    duringOwnSkillTest: descriptor.duringOwnSkillTest || undefined,
    requiresNoClues: descriptor.requiresNoClues || undefined,
    maximumInvestigatorDamage: descriptor.maximumInvestigatorDamage ?? undefined,
    // Phase 5（5c-37）：计数器上限（「时间借取」最多 3 声滴答），读点在 canAffordAbility。
    maxClicks: descriptor.maxClicks ?? undefined,
    fromAbilityLayer: true,
  }))
}

export function handAbilitySources(inv, requestedId) {
  return (inv.hand || []).flatMap((code, handAbilityIndex) => {
    const id = `hand-ability:${handAbilityIndex}:${code}`
    if (requestedId != null && id !== requestedId) return []
    if (!REGISTRY.get(code)?.abilities.some(ability => ability.kind === 'action' && ability.fromHand)) return []
    return [{ id, code, handAbilityIndex }]
  })
}

export function descriptorsForWindow(code, windowId, kind = null) {
  return descriptorsInEntry(REGISTRY.get(code), windowId, kind)
}

// 同一份窗口匹配逻辑也用于「持续效果携带的能力」：那些能力没有自己的注册条目，
// 只有 entry 形状 { abilities }，这里避免在引擎里重复实现一遍 kind/窗口判定。
export function descriptorsInEntry(entry, windowId, kind = null) {
  return (entry?.abilities || []).filter(descriptor => {
    if (kind && descriptor.kind !== kind) return false
    if (!descriptor.trigger.includes(windowId)) return false
    return windowKindMatches(descriptor, windowId)
  })
}

export function allDescriptors(code) {
  return REGISTRY.get(code)?.abilities || []
}

export function elderSignDescriptor(code) {
  return REGISTRY.get(code)?.elderSign || null
}

// 生命周期钩子的通用查询：lifecycle.js 与引擎的弱点/进出场读点都从这里取，
// 避免每加一种钩子就在两处各写一遍 find()。
export function descriptorOfKind(code, kind) {
  const entry = REGISTRY.get(code)
  if (!entry) return null
  return entry.abilities.find(descriptor => descriptor.kind === kind) || null
}

export function weaknessDescriptor(code) {
  return descriptorOfKind(code, 'weakness')
}

// P6（九循环）：Double 特质卡片的「作为额外费用，花费 1 个行动」统一读点。
// 打印文本写在卡面（`As an additional cost to play X, spend an action.`），条目在 played
// 描述子上声明 `cost: { action: 1 }`；legalMoves/validateMove/doPlay 共用本函数，
// 保证「预览 = 校验 = 扣费」同源。非事件/无声明时返回 0。
export function playedActionCost(code) {
  const played = descriptorOfKind(code, 'played')
  const amount = Number(played?.cost?.action)
  return Number.isFinite(amount) && amount > 0 ? amount : 0
}

// P2-4「快速事件统一通道」的唯一候选视图：把两种合法写法归一成同一份形状。
//   · 旧写法：`kind:'played', fast:true, trigger:[...], effect|resolve`（47 张 A 支卡，日志/指纹已锁）
//   · 新写法：`kind:'reaction', fromHand:true, quickEvent:true, trigger:[...], criteria, effect|resolve`
// 读点只有两个：encounter.js#reactionWindow（候选出口）与 assets.js#playReactionCard（执行器）。
// 返回值：{ style:'played'|'reaction', descriptor, trigger, criteria }；不是快速事件时返回 null。
export function quickEventView(code) {
  const played = descriptorOfKind(code, 'played')
  if (played?.fast && played.trigger.length) {
    return { style: 'played', descriptor: played, trigger: played.trigger, criteria: played.criteria }
  }
  const reaction = (REGISTRY.get(code)?.abilities || []).find(descriptor =>
    descriptor.kind === 'reaction' && descriptor.fromHand && descriptor.quickEvent)
  if (reaction && reaction.trigger.length) {
    return { style: 'reaction', descriptor: reaction, trigger: reaction.trigger, criteria: reaction.criteria }
  }
  return null
}

export function modifiersFor(code) {
  return REGISTRY.get(code)?.modifiers || []
}

export function playConditionFor(code) {
  return REGISTRY.get(code)?.playCondition || null
}

export function describeRegistry() {
  return registeredCodes().map(code => {
    const entry = REGISTRY.get(code)
    return {
      code,
      kind: entry.kind,
      abilities: entry.abilities.map(descriptor => ({
        id: descriptor.id, kind: descriptor.kind, trigger: descriptor.trigger, label: descriptor.label, limit: descriptor.limit,
      })),
      modifiers: entry.modifiers.length,
      elderSign: entry.elderSign ? { id: entry.elderSign.id || 'elderSign' } : null,
    }
  })
}

// 给 AI 上下文与图鉴用的轻量摘要：只暴露「这张卡能做什么」，不含 resolve 实现。
export function abilitySummary(code) {
  const entry = REGISTRY.get(code)
  if (!entry) return null
  const abilities = entry.abilities.map(descriptor => ({
    kind: descriptor.kind,
    label: descriptor.label,
    trigger: descriptor.trigger.length ? descriptor.trigger : undefined,
    cost: Object.keys(descriptor.cost).length ? descriptor.cost : undefined,
    limit: descriptor.limit || undefined,
    simplified: descriptor.simplified || undefined,
  }))
  const modifiers = entry.modifiers.map(modifier => ({ target: modifier.target, amount: modifier.amount }))
  if (!abilities.length && !modifiers.length && !entry.elderSign) return null
  // 打出条件的文案提示（不暴露 predicate 实现）：AI 与图鉴据此解释「为什么现在打不出」。
  const playCondition = entry.playCondition
    ? entry.playCondition.map(item => item.message).filter(Boolean)
    : []
  return {
    abilities,
    modifiers,
    playCondition: playCondition.length ? playCondition : undefined,
    elderSign: entry.elderSign ? { id: entry.elderSign.id || 'elderSign' } : null,
  }
}

export function windowDescriptorSummary(windowId) {
  const rows = []
  for (const entry of REGISTRY.values()) {
    for (const descriptor of entry.abilities) {
      if (!descriptor.trigger.includes(windowId)) continue
      rows.push({
        code: entry.code,
        id: descriptor.id,
        kind: descriptor.kind,
        label: descriptor.label,
        limit: descriptor.limit,
      })
    }
  }
  return rows
}

// 上限记账（limitKey / limitUsed / markLimitUsed）在 limits.js；
// 本文件在顶部再导出，保持引擎与内容层的 import 位置稳定。
