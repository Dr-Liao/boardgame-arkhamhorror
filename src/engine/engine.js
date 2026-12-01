import { filterHand, spliceHand } from './hand-icons.js'
import { collectionLoanCode } from './collection-loans.js'
import { discardPlayerCards, replacePlayerZoneCards, splicePlayerDiscard } from './player-zones.js'
import { enemyIsPart, enemyParts } from './enemy-parts.js'
import { wrapInvestigatorEffects } from './effect-recipient.js'
import { createInvestigatorApi } from './investigator-mechanics.js'
import { createPlayerApi } from './player-mechanics.js'
import { setTokenCostShroudReader } from './token-cost.js'
import { setResourcesSpentHook } from './resource-bank.js'
import { notePromiseEvent } from './turn-promises.js'
import { returnTekeliToShuffledDeck, tekeliDraw, tekeliReturn } from './eote-tekeli.js'
import { setThreatEntryHooks } from './threat-entry.js'
// 诡镇奇谈：卡牌版 · 规则引擎（Night of the Zealot 三关简化流程）
//
// 职责划分：
//   - cards-data.js     全量卡牌目录；可用范围由 availability.js 单独控制
//   - card-effects.js   卡牌效果编码（DSL 效果定义）
//   - content/registered.js 战役、关卡和卡包注册入口；各关数据与行为独立定义
//   - deckbuilding.js   牌组构筑（deck_options + deck_requirements）
//   - effects.js        效果 DSL 解释器（原语结算）
//   - engine.js（本文件）规则引擎：阶段机 + 技能检定 + 敌人 + 关键词 + 胜负 + 战役推进 + AI 接口
//
// Phase 4 新增：
//   - 战役状态 state.campaign（剧本顺序 / 累计胜利点 / 创伤 / 冒险日志 records）；
//   - 剧本动态化：state.scenario 指向当前剧本，场景/密谋/地点/敌人/诡计/遭遇牌堆/标记含义均按剧本读取；
//   - 第二幕《午夜假面》（异教徒牌堆 + 谈判盘问 + 撤退 + 假面猎手）；
//   - 第三幕《地底噬魔》（密林地图 + 仪式地 + 乌默尔多斯 + 破坏仪式）。
//
// Phase 1 新增（状态基础，见 docs/architecture-refactor-roadmap.md §6）：
//   - 生命周期读点：played / commit / weakness / entersPlay / leavesPlay 统一经 lifecycle.js；
//   - A1：state.effects[] 持续效果 + 统一过期点（effect-state.js）与修正/能力读点；
//   - B1：描述子 target 枚举（targets.js）接入 legalMoves / validateMove / ctx.target；
//   - playCondition 收敛（play-condition.js）：引擎不再逐字段读旧可用性字段。
//
// 所有函数都是纯数据操作，原地修改 state 并返回事件数组。
// Mod 入口 index.js 只做胶水（createState / validateMove / applyMove / describeState / legalMoves）。

import { randomUUID } from 'node:crypto'
// P6 原语：actionTaken 窗口（行动类型记账）与窗口监听者守卫（无监听者时零开销、不改变旧回放）。
import { hasWindowListener } from './window-listeners.js'
import { createTurnFlow } from './turn-flow.js'
import { dispatchVehicleEvent } from './road-hazards.js'
import { dreamGateEntryError } from './dream-gate.js'
import { createHiddenRules, isHiddenPlayerWeakness } from './hidden-rules.js'
import { createCardDefs } from './card-defs.js'
import { createCardOps } from './card-ops.js'
import { createActAgenda } from './act-agenda.js'
import { createStats } from './stats.js'
import { createAssets } from './assets.js'
import { createHarmThreat } from './harm-threat.js'
import { createTreacheryTokens } from './treachery-tokens.js'
import { createCampaignPlugin } from '../cards/campaign-plugin.js'
import { createCampaignState } from '../cards/campaign-state.js'
import { createDescribeAi } from './describe-ai.js'
import { createActionsExtra } from './actions-extra.js'
import { createTableDecisions } from './table-decisions.js'
import { createCombatOdds } from './combat-odds.js'
import { createAbilityRules } from './ability-rules.js'
import {
  SKILL_NAMES, CLASS_NAMES, CLASS_EMOJI, CLASS_COLOR, TOKEN_LABEL,
} from './presentation-constants.js'
import {
  ALL_CARDS, INVESTIGATORS as ALL_INVESTIGATORS, BASIC_WEAKNESSES, META,
} from '../cards/cards-data.js'
import { CHAOS_BAGS, SYMBOL_DEFAULTS } from '../../content/campaigns/nightOfTheZealot/shared.js'
import { contentRegistry } from '../../content/registered.js'
import { buildDeck, buildDeckFromList, playablePool, expandedPlayablePool, hashSeed, shuffle } from '../deck/deckbuilding.js'
import { enemyIsMassive } from './enemy-keyword-movement.js'
import { groupClueTotal, locationGroupClueCost } from './group-cost.js'
import { PLAYABLE_INVESTIGATOR_CODES, SELECTABLE_INVESTIGATOR_CODES, canSelectInvestigator, isCardAvailable, getAvailability } from '../deck/availability.js'
import { campaignInvestigatorRecords, investigatorIdentity } from '../deck/investigator-identity.js'
import { applyInvestigatorForm } from './investigator-form.js'
import { EFFECTS, isAutomaticReward } from '../cards/card-effects.js'
import {
  agendaHandSizePenalty, blanksTraits, enemyWeaknessExtra, entryNeedsReactionPrompt,
  isPoisonThreat, isTextBlankEnemy, poisonThreatCode,
  RELIC_OF_AGES_CODE,
  RANDOM_BASIC_WEAKNESS_CODE,
  investigateExtraActionsFor,
  enemyRuleFlags,
  locationCounterTreacheries,
  SMITE_THE_WICKED_CODE,
  SEARCHING_FOR_IZZIE_CODE,
  weaknessUpgradeCode,
  LITA_CHANDLER_CODE,
  actPlacesLocationForEmptySpawn,
  pallidMaskCode,
  relocateDestinationCode,
  relicDiscountLocation,
} from '../cards/card-rules.js'
import { CARD_ABILITY_ENTRIES } from '../cards/card-abilities.js'
// Phase 3（D1）：非玩家卡（敌人/地点/幕/议程/剧情支援）的声明式行为通道。
import { NON_PLAYER_ABILITY_ENTRIES } from '../cards/encounter-abilities.js'
import { resolveEffect, effectDefinitionError } from './effects.js'
import {
  commitProfile, entersPlayEffect, leavesPlayEffect, playedEffect, playFlag, weaknessProfile,
} from './lifecycle.js'
import {
  abilityShim, cannotLeaveHand, descriptorOfKind, descriptorsForWindow, descriptorsInEntry, elderSignDescriptor, limitUsed, markLimitUsed,
  modifiersFor, quickEventView, registeredCodes, registeredEntry, registerCardAbilities, weaknessDescriptor,
  // Phase 3（D1）：非玩家卡通道的枚举点。
  hasNonPlayerBehavior,
} from './ability.js'
import { enumerateTargets, resolveTarget, setTargetHooks } from './targets.js'
import {
  activeEffects, clearEffects, createEffect, effectAbilitySources, effectModifiers, expireEffects,
  removeEffectsFromSource,
} from './effect-state.js'
import { playAccess, playConditionError } from './play-condition.js'
import { canSearchPlayableAsset } from './asset-search-play.js'
import { increaseEnemyDamage } from './enemy-damage.js'
import { availableResources } from './resource-bank.js'
import { availablePlayResources } from './play-payment.js'
import { bondedPlayCostAvailable } from './play-attempt.js'
import { sealAvailable } from './seal-entry.js'
import { tokenCostAvailable } from './token-cost.js'
import {
  statPipeline, enemyHealthDelta, playCostDelta, slotBonus, setModifierRegistry, setModifierHooks,
  // Phase 2（C1/C2）：布尔修正与授予类修正的读点。
  capabilityBlocked, ruleIgnored, collectGrants,
  // Phase 3（D1）：非玩家卡的数值修正与布尔规则读点。
  entityModifierTotal, entityRuleActive,
} from './modifiers.js'
// Phase 2（C3/C4）：费用表达式与上限作用域。
import { costIsDynamic, describeCost, normalizeCostValues } from './cost.js'
import { describeLimit } from './limits.js'
// Phase 2（B3/B5/B6）：检定结果契约、看牌/检索、区域与牌的去向。
import { describeTestResult, pendingTestResult, summarizeTestResult, testStage } from './test-result.js'
import { describeLook, describeSearch, normalizeLookOptions, normalizeSearchOptions } from './look.js'
import { describeCardMove, normalizeCardMove } from './zones.js'
import { playerWindowLabel, noteUnknownWindow } from './windows.js'
import { all } from './matcher.js'
// 第 5 步 M1 调查员批次（P6）：直觉牌库 / 资源寄存 / 法术专用额外行动。
import { createHunchDeck } from './hunch-deck.js'
import { createResourceBank } from './resource-bank.js'
// 2026-10-27：「如同手牌」通道（弃牌堆/威胁区/背包/原定计划/宿主附属/银暮匕首下方/直觉牌库）
// 收敛成唯一原语，窗口与 validate/dispatch 都从这里取条目（见 play-channels.js）。
import { createPlayChannels } from './play-channels.js'
// 2026-10-28：地点特性原语（运行期授予 + 「带某特性的地点互相连接」阶段规则）。
// 细节见 location-traits.js 文件头；本文件只做惰性装配与 commonDeps/serio API 接线。
import { createLocationTraits, grantedTraitsOf } from './location-traits.js'
import {
  clearSpellCredit, doomAmongControlled, grantSpellCredit, spellOnlyActionsOf,
} from './spell-actions.js'
// P6（食梦者）：受限额外行动（法术 / 赏金）的算术与授权。
import {
  actionsAvailable as restrictedActionsAvailable, consumeAction as consumeRestrictedAction,
  grantRestrictedAction, restrictedActionRule, restrictedGrantedThisTurn,
} from './restricted-actions.js'
import { noteCardCancelled } from './cancel-note.js'
// P6（食梦者）：支援被击败的唯一判定点（含 assetDefeated 窗口）。
import { checkAssetDefeated } from './asset-defeat.js'
import { beginCancelNoteFrame, cancelNoteFrameNoted, currentRevelation } from './resolution-scope.js'
import { cardIdentityFields } from '../cards/card-identity.js'
import { captureTableState, publicAttachments } from '../integration/presentation-state.js'
import { presentWeaknessDraw } from './card-reveal-audio.js'
import { flushCardOutcomeAudio, setCardOutcomeAttachmentReader, withCardOutcomeAudio } from './card-outcome-audio.js'
import { attackStyle } from '../integration/attack-style.js'
import { describeTeamParticipation, investigatorParticipation, investigatorAssigned } from '../ai/ai-participation.js'
import { narrativeLogTexts } from '../ai/ai-story.js'
import { STATE_SCHEMA_VERSION, RULES_VERSION, randomValue, nextInstanceId, stateCompatibilityError, agendaDoom, totalDoom, doomCards, enemyHealthValue } from './rules-state.js'
import { swarmGroup, returnSwarmCard } from './swarm.js'
import { assetTextBlanked, assetTextBlankedExceptForced } from './card-text.js'
import { requestChoice, choiceMoves, choiceSeats, choiceError, resolveTransaction, resolutionCheckpoint } from './resolution.js'
import { introduction, resolutionStory } from '../campaign/story.js'
import { campaignGraph, enterCampaignNode, walkCampaign } from '../campaign/campaign-flow.js'
import { roomSeatForEvent } from './lane-runtime.js'
import { partManifest, partFlow } from '../campaign/part-flow.js'
import { applyCampaignEffect, applyResolutionResults } from '../campaign/campaign-effects.js'
import { initializeChaosBag, beginChaosTest, drawChaosToken, returnChaosToken, endChaosTest, releaseChaosTokens, sealChaosToken } from './chaos-bag.js'
import { registerCampaignInvestigator, updateCampaignStatus, replacementCandidates, awardExperience, campaignCardChange, settleExiledCards, availablePurchases, replacementOptions, purchaseCard, upgradeRecord, stagePurchase, finishUpgradeDraft, recommendUpgrade, campaignEnding, refreshArcaneResearch } from '../campaign/campaign.js'

// P10（M5 发布）：两套调查员池职责分开——
//   PLAYABLE_INVESTIGATORS：AI 自动选人 + 默认候选顺序（保持既有种子对局/13 局 replay 不漂移）；
//   SELECTABLE_INVESTIGATORS：真人在大厅/关间可选的全部调查员（含第五循环食梦者 5 人）。
const PLAYABLE_INVESTIGATORS = PLAYABLE_INVESTIGATOR_CODES
const SELECTABLE_INVESTIGATORS = SELECTABLE_INVESTIGATOR_CODES

// 修正管线（modifiers.js）通过注入读取能力层注册表，避免两个模块互相 import。
setModifierRegistry(registeredEntry)
setCardOutcomeAttachmentReader(publicAttachments)
setTargetHooks({ enemyHealth: (...args) => enemyHealth(...args), enemyEvade: (state, enemy, seat) => enemyEvadeValue(state, enemy, state.investigators[seat]),
  entityRuleActive,
  canDamageEnemy: (state, enemy, seat, source) => canDamageEnemy(state, enemy, seat, source),
  canMoveTo: (state, seat, id) => canMoveTo(state, seat, id),
  // 沉睡目标的合法性过滤（targets.js）：候选卡面类型 + 沉睡判定都走引擎同一份读点。
  cardDef, entryOf: registeredEntry, enemyBlanked: enemyTextBlanked })
setModifierHooks({
  maxSanity: getMaxSanity,
  occupiedAssetSlots: (inv, spec) => inv ? slotUsage(inv, spec.traitsAny)[spec.slot] || 0 : 0,
  emptyAssetSlots: (inv, slot) => createAssetsApi().emptyAssetSlots(inv, slot),
  // 与 assetEffect 的空白判定保持一致：文本空白时被动与声明式修正都不生效（同一份判定见 card-text.js）。
  sourceBlanked: (state, inv, source) => assetTextBlankedExceptForced(source) || assetTextBlanked(source, inv, state),
  investigatorBlanked: (state, inv) => investigatorTextBlanked(state, inv),
  // Phase 3（D1）：非玩家实体的「文本视为空白」——敌人 textBlanked 时，
  // 它自己声明的修正与布尔规则都不再生效（与支援的空白口径一致）。
  entityBlanked: (state, entity) => (state.enemies?.includes(entity)||Boolean(entity?.textBlanked)) && enemyTextBlanked(state, entity),
  // Phase 1 A1：持续效果是修正的第三条来源（有到期时间的那种）。
  activeEffects: state => effectModifiers(state),
  // 弱点数据走生命周期读点（描述子优先），威胁区的被动修正因此也能读到。
  weaknessProfile: code => weaknessProfile(code),
  // 沉睡目标的修正行过滤要按这一行自己的来源分类（modifiers.js 不 import card-lookup）。
  // 2026-11-04 合并：main 侧 batch2 用 hooks.cardDef + SCENE_ENTITY_RULES 实现；
  // backup 侧的 modifierRowAllowed 钩子已被同一读点取代，不重复保留。
  cardDef,
})
// 威胁区入场收尾要重判击败（threat-entry.js 不 import 引擎，判定由这里注入）：
// 威胁卡的持续生命/神智上限修正（如 04085 伊格的诅咒 -1 生命）在入场瞬间生效，
// 若已有伤害/恐惧已经等于新上限，调查员应当立即被击败，而不是拖到下一次行动结算。
// 只有确实下调了对应上限才检查：上限没变时提前判负会改变既有结算顺序。
setThreatEntryHooks({
  checkLimitDefeat: (state, inv, card, events) => {
    const effect = getThreatEffect(card)
    const healthDown = (effect?.healthModifier || 0) < 0
    const sanityDown = (effect?.sanityModifier || 0) < 0
    if (!healthDown && !sanityDown) return
    if ((healthDown && inv.damage >= getMaxHealth(inv))
      || (sanityDown && inv.horror >= getMaxSanity(inv))) checkDefeated(state, inv.seat, events)
  },
})
// 能力层内容注册（src/cards/card-abilities.js）：描述子、修正、旧印效果。
// 注册是幂等的"谁先加载谁注册"：审计工具（tools/audit-abilities.mjs）在单进程测试里
// 可能先于引擎注册同一批内容，重复调用会命中"同一卡号只允许一个条目"的守卫。
if (!registeredCodes().length) registerCardAbilities([...CARD_ABILITY_ENTRIES, ...NON_PLAYER_ABILITY_ENTRIES])

const SCENARIOS = Object.fromEntries(contentRegistry.listScenarios()
  .filter(entry => ['playable', 'verified'].includes(entry.status))
  .map(entry => [entry.id, contentRegistry.getScenarioData(entry.id)]))
// P5 批次 2：声明了 parts 的战役在选定模式后按模式返回 flow/scenarioIds；
// 未声明 parts（或尚未选模式）的战役原样返回，既有循环字节不变。
const campaignManifestFor = state => {
  const manifest = contentRegistry.getCampaign(state.campaign.id)
  const mode = state.campaign?.mode
  const selected = manifest?.parts && mode ? partManifest(manifest, mode) : manifest
  return state.parallelLane && manifest?.parallelInterludes
    ? { ...selected, flow: partFlow(manifest.parts, { mode }) } : selected
}
const campaignFor = state => ({ ...campaignManifestFor(state), scenarioOrder: campaignManifestFor(state).scenarioIds })
// 章节钩子各自是一个「剧本来源」帧（见 effect-provenance）：钩子里的写入来自剧本，不是外层那张卡。
const scenarioBehavior = state => state.scenario
  ? scopedScenarioBehavior(state, contentRegistry.getBehavior(state.scenario.id) || {})
  : {}
function canMoveTo(state, seat, id, options={}) {
  const inv = state.investigators[seat], location = state.locations.find(loc => loc.id === id)
  return Boolean(inv && !inv.defeated && !inv.resigned && inv.steamImmobileRound !== state.round
    && location && inv.location !== id && !movementError(state, inv, id, options)
    && !investigatorEntryError(state, id, seat) && !scenarioBehavior(state).moveError?.(state, inv, location, id))
}

// Content modules receive a narrow, transaction-local interface. All choices,
// randomness, damage and tests use the same replay path as the original campaign.
const SLOT_CAPACITY = { hand: 2, ally: 1, arcane: 2, accessory: 1, body: 1, head: 1, tarot: 1 }

const HAND_SIZE_BASE = 8

// ---------------------------------------------------------------------------
// 合并剧本注册表（遭遇牌 code 全局唯一，跨剧本合并后可按 code 直查）
// ---------------------------------------------------------------------------

import { ALL_ENEMIES, ALL_STORY_ASSETS, ALL_TREACHERIES } from './card-lookup.js'

// ---------------------------------------------------------------------------

// 所有卡牌定义（供前端渲染）。cards-data.js 的卡以「中文名」作为 name 暴露给前端，
// 并附上由 card-effects.js 反推的 statBonus/fightDamageBonus（兼容现有前端 ahEffStat）。
// Phase 5（§7 迁移清单第 4 条）：passive.stats 搬成声明式修正后，图鉴仍要看得到
// statBonus / extraSlots。只反推"无条件的数值修正"，条件修正照旧由图鉴文案描述。

function campaignRuleCodes(campaignId) {
  return [...new Set(contentRegistry.listScenarios(campaignId).flatMap(entry => {
    const scenario = contentRegistry.getScenarioData(entry.id)
    return ['enemies', 'treacheries', 'storyAssets'].flatMap(key => Object.keys(scenario[key] || {}))
  }))]
}

// campaignId limits scenario rule cards to that campaign; states embed this
// copy, so carrying every registered campaign would exceed the save budget.


// ---------------------------------------------------------------------------
// 牌组构筑（委托 deckbuilding.js）
// ---------------------------------------------------------------------------



// ---------------------------------------------------------------------------
// 状态创建（战役入口）
// ---------------------------------------------------------------------------






// 存档迁移用：把状态里内嵌的资源副本（卡牌定义、调查员定义、展示常量）刷新为当前版本。
// 只替换派生数据，不改变牌序、随机状态、实例编号或战役进度。
const DERIVED_STATE_KEYS = new Set(['cards', 'investigatorDefs', 'classNames', 'classColors', 'skillNames', 'tokenLabels', 'log', 'legalMoves'])
const CARD_CODE = /^\d{5}[a-z]?$/











class ScenarioEnded extends Error {
  constructor(nextIndex) {
    super('剧本结算完成')
    this.nextIndex = nextIndex
  }
}

// 剧本重开原语（失落时代 P2：04059 结局 4「重演本场冒险」）。结局钩子调用后，
// 引擎放弃本次结算、把当前战役节点的 visit 计数 +1，并在原地重新布置同一剧本。
class ScenarioRestarted extends Error {
  constructor() {
    super('剧本重演')
  }
}

// 只负责「把 visit 计数 +1」；真正的重新布置由 executeCommand 在捕获
// ScenarioRestarted 后调用 startScenario 完成。返回 false 表示当前局面不能重开。








// ---------------------------------------------------------------------------
// 通用小工具
// ---------------------------------------------------------------------------

// 个人检定期间的日志默认只对执行者可见（投入窗口会暴露手牌与牌库顺序）。
// `{ public: true }` 给「规则书里本来就正面朝上」的事实开口子：投入的牌摆在检定旁，
// 其他座位都看得见，不该在别人的时间线里消失（见 performTest 的投入循环）。
//
// 显式演出提示（第 4 参数 presentation）一律视为桌面公开事实：翻面、揭示、攻击、
// 地点、剧本推进、阶段播报等本来就要全桌看到，即使发生在 AI/玩家的个人检定结算内，
// 也不能按 privateSeat 只发给检定者（否则 AI 触发时没有界面可看，所有玩家都看不到）。
// 确实只该给一个座位看的演出走 privateInfo（它始终按座位过滤）。
function info(state, events, text, presentation = null, { public: isPublic = false } = {}) {
  flushCardOutcomeAudio(state)
  state.log.push(text)
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120)
  const cue = presentation || (['enemy', 'upkeep', 'mythos'].includes(state.phase)
    ? { kind: 'automatic', phase: state.phase, round: state.round, text } : null)
  const privateSeat = presentation == null && state.skillTest && !state.skillTest.helpRequested && !isPublic
    ? roomSeatForEvent(state, state.skillTest.seat) : null
  const event = { type: 'info', text, ...(privateSeat == null ? {} : { privateSeat }), ...(cue ? { presentation: { ...cue, tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }) } } : {}) }
  if (events) events.push(event)
  if (state._resolution) state._resolution.events.push(event)
  return text
}

function privateInfo(state, events, seat, text, presentation = null) {
  const event = { type: 'info', text, privateSeat: roomSeatForEvent(state, seat),
    ...(presentation ? { presentation } : {}) }
  if (events) events.push(event)
  if (state._resolution && events !== state._resolution.events) state._resolution.events.push(event)
}















function aliveInvestigators(state) {
  return state.investigators.filter((i) => !i.defeated && !i.resigned)
}


// Team decisions stay with a human player even if their investigator is out.



import { createDescribeState } from './describe.js'
import { createCombat } from './combat.js'
import { bondedSetProjection, createBonded, bondedSetKey, bondedCardList } from './bonded.js'
import {
  banishEnemyToVictory, currentFaceCode, enemyCannotBeDefeated, enemyFacesOf, faceOf, flipEnemyFace,
} from './enemy-faces.js'
import { enterOpeningHandCards as enterOpeningHandCardsImpl } from './tarot-slot.js'
import { tarotSlotInfo } from './tarot-slot.js'
import { createHaunted, isLocationHaunted, normalizeScenarioHaunted } from './haunted.js'
import { hauntedAbilitiesAt } from './haunted.js'
import { isSpectralLocation, spectralFaceOf } from './locations.js'
import {
  buildTarotDeck, chooseTarot, discardDrawnTarot, drawTarot, shuffleTarotIntoDeck, tarotInfo, tarotOrientation, tarotRemaining,
} from './tarot.js'
import {
  addToExtraEncounterDeck, discardFromExtraEncounterDeck, discardTopOfExtraEncounterDeck,
  extraEncounterDeckInfo, extraEncounterDecksInfo, setExtraEncounterDeck, shuffleIntoExtraEncounterDeck,
} from './alt-decks.js'
import { createActions } from './actions.js'
import { createPhases } from './phases.js'
import { createMoves } from './moves.js'
import { createCardApi } from './api-card.js'
import { createEnemyApi } from './api-enemy.js'
import { createClueApi } from './api-clue.js'
import { sortEncounterLook, discardStashedEncounter, drawStashedEncounter } from './encounter-look.js'
import { createTestApi } from './api-test.js'
import { createMiscApi } from './api-misc.js'
import { createMechanicsApi } from './api-mechanics.js'
import { createPerformTest } from './tests.js'
import { createScenarioRuntime } from './scenario-runtime.js'
import { createWeakness } from './weakness.js'
import { createAbilityExecution } from './ability-exec.js'
import { createCampaignFlow } from './campaign-flow.js'
import { createSetup } from './setup.js'
import { createDispatch } from './dispatch.js'
// 2026-10-28 调试控制台（CONTRACT §3）：引擎侧调试 move 的校验/执行原语。
import { createDebugExecutor } from './debug.js'
import { createEncounter } from './encounter.js'
import { createMovement } from './movement.js'
import { createEnemies } from './enemies.js'
import { enemyIgnoresInvestigator } from './trait-passives.js'
import { createLocations } from './locations.js'
import { createSkillEffects } from './skill-effects.js'
import { createTurn, grantActionOnNextTurn, grantActionThisRound, redirectMythosEncounterDraw } from './turn.js'
import { enemyProtectionBlocks } from './enemy-entry.js'
import { createReveal } from './reveal.js'
import { createDeckOps } from './deck-ops.js'
import { createHub } from './hub.js'
import { currentEffectSource, enemyEffectAllowed, scopedScenarioBehavior } from './effect-provenance.js'
import { enemyIsAloof } from './enemy-aloof.js'
// TIC 捕获/押送（07252/07252b/07253/07260/07233）：唯一写入口在 capture.js；
// 引擎侧只装配依赖并把只读查询转出给 observation / 测试使用。
import { createCapture, isCaptured } from './capture.js'
import { putInHand } from './hand-entry.js'
import { discardHostedAssets } from './hosted-assets.js'
import { routeEnemyDiscardToScenarioDeck } from './scenario-decks.js'
import { keysAt as keysAtTarget, transferKey } from './scenario-keys.js'
export { isCaptured, capturedSeats, capturedLocation, capturedAtLocation, capturedCount, capturedActionError } from './capture.js'

// Phase 6（6d-1）：卡牌 / 敌人定义查找搬进 card-lookup.js；这里既 import 自用，也转出给外部调用方，
// 外部模块的 import 路径保持不变。
import { cardDef, cardName, originalCardCode, ruleCodeForOriginal, isWeaknessCard, isWeaknessCode, enemyDef } from './card-lookup.js'
export { cardDef, cardName, originalCardCode, ruleCodeForOriginal, isWeaknessCard, isWeaknessCode, enemyDef }

// ---------------------------------------------------------------------------
// 属性 / 被动加成（来自 card-effects.js 的 passive）
// ---------------------------------------------------------------------------

const LOLA_ROLES = ['guardian', 'seeker', 'rogue', 'mystic', 'survivor', 'neutral']


// ---------------------------------------------------------------------------
// 战役机制：Phase 6（6e-7）起搬到内容层 src/cards/campaign-plugin.js
// ---------------------------------------------------------------------------
// 探索牌库、检查补给、复仇、伊格之怒、中毒、古代遗物与领队，以及「数据体表达不了」的
// 玩家卡效果调度，都由那个模块提供；本文件只保留同名 export 包装（见文件末尾装配）。






// 「检查补给」：同地点的任意调查员持有该补给即算通过。


// 复仇：胜利区中带有复仇点数的卡牌（含被视为在胜利区的卡牌）。


// 中毒：永久弱点 04102 在威胁区域，或显式中毒标记。




// 领队：战役记录中的远征求领队，默认由队长担任。


// 古代遗物：剧情资产在各章之间移动或由调查员携带。



// 探索牌库：牌库顺序、牌堆与弃牌堆都写入状态，保证存档恢复后一致。



// 供剧本行为、卡牌效果与测试直接调用的机制接口：
// Phase 6（战役插件化第一批）起由 src/cards/campaign-plugin.js 提供，
// 本文件只保留同名 export 包装（见文件末尾的 createCampaignPlugin 装配），外部 import 路径不变。


// Phase 5（5a-31）：丽塔的光环由条目级 auraWhileInPlay 声明；会让盟友文字空白化的威胁
// 通过 BLANKS_TRAITS 判断（02088 就是「清除盟友文字」的那种）。


// Phase 5（5b-8）：被动数据体可能在能力层条目上（过渡方案），布尔/数值判定统一走这里。




// 「本回合额外一次行动，只能用于探索」（04148 探险日志）。这类行动单独记账，
// 普通行动不能花掉它；探索行动优先花普通行动，不够时才动用额外行动。


// 当前这次行动的类型（由 executeAction 设置），spendAction 用它判断能否使用探索专用行动。
let currentActionKind = null
// 第 5 步 P6：正在结算的行动是不是「法术行动」（法术专用额外行动的唯一判据，由 dispatch 写入）。
let currentSpellAction = false
// P6（食梦者）：当前行动可用的受限额外行动类型（'spell' | 'bounty' | null，由 dispatch 写入）。
let currentRestrictedKind = null


// 手牌上限：8 + 剧本修正（handSizeModifier，失落时代 P2）+ 支援/威胁修正。
// 整理阶段的弃牌、抽到超上限的判断与前端提示都走这里。


// Phase 2：事件卡的打出关键字（fast / noOpportunityAttack）有两个来源——
// 描述子（迁移后的写法）与 EFFECTS 顶层字段（旧写法）。读点在 lifecycle.playFlag，
// actionCost / actionKind 因此不需要知道卡在哪条通道上。


// ---------------------------------------------------------------------------
// Phase 2（C2）：授予类修正的引擎读点。
//
// 三件事必须走同一条读点，否则「授予」会退化成新的引擎特判：
//   effectiveTraits  卡在运行期获得的特性（供特性判定、附件目标、计数）
//   cardKeyword      卡在运行期获得的关键词（fast / noOpportunityAttack …）
//   commitIcons      卡在投入时获得的额外技能图标
// 授予只来自「这张卡自己声明的 add:*」，因此查询时带上 code（来源必须匹配）。
// ---------------------------------------------------------------------------




// 投入技能检定时的图标数：卡面图标 + 声明的 add:skillIcon。

// 当前密谋的被动（地底噬魔密谋 2：所有敌人 +1 攻击 +1 躲避）。


// 敌人不能攻击 / 不能被攻击：卡面声明（D1，entityRuleActive）优先，其次剧本钩子。
// 两个读点都在这里，避免 scenarioRuntime、敌人阶段和攻击行动各写一份判定。


// 敌人是否发动借机攻击：卡面声明（D1）与剧本钩子同一读点，避免两处各写一份。

// 敌人能否被击败：卡面/实例字段（cannotBeDefeated）优先，其次能力层声明，最后剧本钩子。

// 敌人生命值统一读点：印刷值 + 当前剧本的常驻修正（enemyStatModifier('health')）。
// 04124/04132「遗物/亚历山卓附属的敌人 +2×人数」、04140「猎物 +1×人数」等
// 都在共享/章节 behavior 里用这个分支返回修正值。









// 额外盟友槽只能由非独特盟友占用；独特盟友仍受基础 1 个槽位限制。





// ---------------------------------------------------------------------------
// 抽牌 / 抽遭遇牌
// ---------------------------------------------------------------------------







// 04318 彼端的世界：敌人要生成在无人地点、场上却没有无人地点时，从探索牌库
// 逐张揭示到地点为止，把该地点放置入场并作为生成地点，其余牌洗回探索牌库。



// Phase 5（5a-18）：「打出的事件进牌库顶而不是弃牌堆」由条目级 playedEventsToDeckTop 声明。





// 敌人攻击统一入口：先开反应窗口，再结算伤害与恐惧。
// options.kind 区分攻击来源（P2 钩子）：
//   'enemy'       敌人阶段 / 神话阶段的普通攻击（默认）
//   'opportunity' 借机攻击（趁乱攻击）
//   'retaliate'   反击
//   'alert'       警戒
//   'effect'      卡牌或剧本效果造成的攻击

function chooseAttack(state, inv, enemies, timing) {
  if (enemies.length === 1) return enemies[0]
  const id = requestChoice(state, { kind: 'attackOrder', source: timing, seat: inv.seat,
    prompt: '选择下一名攻击的敌人；攻击结算后可重新决定余下顺序。',
    options: enemies.map(enemy => ({ id: enemy.id, label: `${enemy.name}：${enemy.damage} 伤害／${enemy.horror} 恐惧` })) })
  return enemies.find(enemy => enemy.id === id)
}








// 从收藏里随机获得一张基础弱点并洗入牌库（04165「查找收藏」）。
// 只从 BASIC_WEAKNESSES 里挑、跳过牌库里已有的同名卡；没有可选牌时给中文提示。


// 将线索放回所在地点（午夜假面 tablet / 错误指示）。






// 结算特殊标记：返回 { delta, drawAnother, onDraw:[fx], onFail:[fx] }。




const failedTestResolves = new WeakMap()
// 古代抄本：揭示前弃掉本卡，改为结算封印其上的旧印标记。







function locationExists(state, id) {
  return state.locations.some((l) => l.id === id)
}

export function investigatorEntryError(state, locationId, seat = state.currentSeat) {
  const location = state.locations.find(loc => loc.id === locationId)
  if (!location) return '目标地点未入场'
  const inv = state.investigators[seat]
  // 梦境之门（06015a/b）：「敌人和除卢克·罗宾逊以外的调查员不能进入梦境之门」。
  // 行动移动（moves.js）与脚本/卡牌效果的移动（movement.js → 本函数）共用同一读点。
  const gateError = dreamGateEntryError(inv, location)
  if (gateError) return gateError
  if (inv?.steamImmobileRound === state.round) return '本轮受到蒸汽之爪影响，不能移动'
  if (inv && state.enemies.some(enemy => enemyRuleFlags(enemy.code).blocksMovementWhileEngaged && enemy.engagedSeat === seat && !enemyTextBlanked(state, enemy))) return '与攫取恐怖交战时不能移动'
  // 地点条目的 entryError / beforeEnter 是未揭示面文字。地点一旦揭示，这面失效，
  // 引擎不再调用；不能靠每张卡自己记得判断 revealed。
  // 「爵士」马利根这类「忽略未揭示面文字」同样跳过这面（剧本钩子另判）。
  const ignoresRevealText = scenarioBehavior(state).ignoreLocationRevealText?.(state, inv, location) === true
  const rule = registeredEntry(location.originalCode || location.code)?.locationRule
  if (!location.revealed && !ignoresRevealText && rule?.unrevealedRestrictions?.investigatorsCannotEnter) return '调查员不能进入该未揭示地点'
  const contentError = location.revealed || ignoresRevealText ? null : rule?.entryError?.(state, location, inv)
  if (contentError) return contentError
  const groupCost = ignoresRevealText ? null : locationGroupClueCost(state, location)
  if (inv && groupCost && groupClueTotal(state, inv, other => canSpendClues(state, other), groupCost.scope) < groupCost.count) {
    return `进入该地点需要符合位置条件的调查员共同支付 ${groupCost.count} 个线索`
  }
  return scenarioBehavior(state).investigatorEntryError?.(state, location, inv) || null
}

function remainingHealth(inv) {
  return getMaxHealth(inv) - inv.damage
}

function remainingSanity(inv) {
  return getMaxSanity(inv) - inv.horror
}

// 与某调查员交战的敌人（含庞大敌人：与所在地点所有调查员交战）。

// 从多个合法对象中取唯一项；出现并列时按规则交给指定座位显式选择。

// 猎物（prey）目标。

function invClues(inv) {
  return inv.clues || 0
}

// 供内容层与测试查询「这只敌人的猎物是谁」：并列时由队长选择（会走待决选择）。


function spendClues(state, inv, amount, events = [], source = currentEffectSource(state)) {
  if (!Number.isInteger(amount) || amount < 0 || inv.clues < amount) throw new Error('个人线索不足')
  if (amount && !canSpendClues(state, inv)) throw new Error('当前效果禁止花费线索')
  inv.clues -= amount
  syncClues(state)
  if (amount && hasWindowListener(state, 'cluesSpent')) reactionWindow(state, 'cluesSpent', {
    when: 'cluesSpent', seat: inv.seat, location: inv.location, amount, source,
  }, events, { allowNested: true })
}

function groupClues(state, location) {
  return aliveInvestigators(state).filter(inv => canSpendClues(state, inv)).filter(inv => !location || inv.location === location).reduce((sum, inv) => sum + inv.clues, 0)
}




function clearEnemyAssetHost(state, enemy) {
  if (!enemy?.attachedToAssetId) return
  const host = state.investigators.flatMap(owner => owner.assets || []).find(card => card.id === enemy.attachedToAssetId)
  if (host?.attachedEnemyTextBlankId === enemy.id) {
    const remaining = state.enemies.find(other => other !== enemy && other.attachedToAssetId === host.id)
    if (remaining) host.attachedEnemyTextBlankId = remaining.id
    else delete host.attachedEnemyTextBlankId
  }
  delete enemy.attachedToAssetId
}

function replaceEnemyLeaveDestination(state, enemy, events) {
  if (!registeredEntry(enemy.originalCode || enemy.code)?.enemyWeakness?.shuffleIntoBearerDeckOnLeave) return false
  const owner = state.investigators[enemy.bearerSeat]
  if (!owner) return false
  owner.deck = replacePlayerZoneCards(state, owner, shuffle([...owner.deck, enemy.originalCode || enemy.code],
    () => randomValue(state)), 'shuffle')
  info(state, events, `「${enemy.name}」离场，洗回其承受者的牌库。`)
  return true
}

function returnBondedEnemyAttachments(state, enemy) {
  for (const source of (enemy.attachments || []).slice()) {
    if (!registeredEntry(source.code)?.assetRule?.enemyAttachmentRule?.bondedReturn) continue
    const owner = state.investigators[source.ownerSeat]
    if (bondedApi().store(state, owner, source.code)) removeOne(enemy.attachments, source)
  }
}

function discardEnemyCard(state, enemy, events = [], { seat = state._resolvingSeat, destinationReplaced = false } = {}) {
  clearEnemyAssetHost(state, enemy)
  for (const part of enemyParts(state, enemy)) discardEnemyCard(state, part)
  if (enemy.hostId) { returnSwarmCard(state, enemy); return }
  for (const member of swarmGroup(state, enemy).slice(1)) returnSwarmCard(state, member)
  disengageEnemy(state, enemy)
  discardHostedAssets(state, enemy, (owner, code) => owner.discard.push(code))
  for (const attachment of enemy.attachments || []) {
    if (!registeredEntry(attachment.code)?.assetRule?.sharedEnemyAttachment) continue
    const owner = state.investigators[attachment.ownerSeat]
    if (registeredEntry(attachment.code)?.assetRule?.enemyAttachmentRule?.bondedReturn) {
      bondedApi().store(state, owner, attachment.code)
    } else if (owner) discardPlayerCards(state, owner, attachment.code)
  }
  removeOne(state.enemies, enemy)
  const owner = state.investigators[enemy.bearerSeat]
  if (!destinationReplaced && !replaceEnemyLeaveDestination(state, enemy, events)) {
    if (isWeaknessCode(enemy.code) && owner) owner.discard.push(enemy.code)
    else if (!routeEnemyDiscardToScenarioDeck(state, enemy)) state.encounterDiscard.push(enemy.code)
  }
  if (enemy.enemyLocation) removeLocation(state, enemy.id, [])
  // P7 统一「敌人离场（非击败）」钩子：discarded / setAside / removed 三种原因共用；
  // 章节 behavior 可据此翻面为剧情资产或加入胜利区（enemyDiscarded 保留给旧章节）。
  scenarioBehavior(state).enemyLeftPlay?.(state, enemy, 'discarded', scenarioRuntime(state, []))
  scenarioBehavior(state).enemyDiscarded?.(state, enemy, scenarioRuntime(state, []))
  if (Number.isSafeInteger(seat)) reactionWindow(state, 'encounterCardDiscardedFromPlay', {
    when: 'encounterCardDiscardedFromPlay', seat, code: enemy.code, targetId: enemy.id, location: enemy.location,
  }, events, { allowNested: true })
}



// 谈判盘问异教徒（午夜假面）。
function interrogateCultist(state, enemy, events) {
  if (enemy.engagedSeat != null) {
    const inv = state.investigators[enemy.engagedSeat]
    if (inv) removeOne(inv.engaged, enemy.id)
  }
  removeOne(state.enemies, enemy)
  addVictory(state, enemy, events)
  checkAct(state, events)
}

function engagesAutomatically(state, enemy, options={}) {
  if (enemy.enemyLocation || enemyIsPart(enemy)) return false
  // 沉睡（enemyRule.slumbering）的敌人印着「不能与调查员交战」：连自动交战也不发生，
  // 不论当前效果来源；换到清醒面后这条立刻失效（读当前印刷面）。
  if (!enemyEffectAllowed(state, enemy, 'autoEngage', { entryOf: registeredEntry, isBlanked: enemyTextBlanked })) return false
  // 冷漠读点是 enemyIsAloof：印刷正文里的连续条件（07086）在这里求值，不写入实例。
  // 2026-11-04 合并：main 侧的 entityRuleActive('loses:aloof') 已覆盖 backup 的
  // scenarioBehavior.enemyLosesAloof 数据驱动写法（07124-07127 用的是 main 版实体规则）。
  return !enemy.hostId && !enemy.exhausted && enemy.engagedSeat == null && !enemyIsMassive(state, enemy)
    && (!enemyIsAloof(state, enemy, { isBlanked: enemyTextBlanked }) || options.ignoreAloofFor===enemy.id)
}

function autoEngageAt(state, locationId, events = [], options={}) {
  for (const enemy of state.enemies) {
    if (enemy.location !== locationId || !engagesAutomatically(state, enemy, options)) continue
    const here = aliveInvestigators(state)
      .filter((i) => i.location === locationId && !enemyIgnoresInvestigator(state, i, enemy) && !capabilityBlocked(state, i, 'engage')
        && !enemyProtectionBlocks(state, i, enemy, 'engage')
        && !isCaptured(state, i.seat))
      .map((i) => i.seat)
    const target = preyTarget(state, enemy, here)
    if (target != null) engageEnemy(state, enemy, target, events)
  }
}

function autoEngageAll(state, events) {
  for (const enemy of state.enemies) {
    if (!engagesAutomatically(state, enemy)) continue
    const here = aliveInvestigators(state)
      .filter((i) => i.location === enemy.location && !enemyIgnoresInvestigator(state, i, enemy) && !capabilityBlocked(state, i, 'engage')
        && !enemyProtectionBlocks(state, i, enemy, 'engage')
        && !isCaptured(state, i.seat))
      .map((i) => i.seat)
    const target = preyTarget(state, enemy, here)
    if (target != null) {
      engageEnemy(state, enemy, target, events)
      info(state, events, `「${enemy.name}」与 ${state.investigators[enemy.engagedSeat]?.name} 交战。`)
    }
  }
}

// ---------------------------------------------------------------------------
// 场景 / 密谋推进
// ---------------------------------------------------------------------------





// Only the current act's public objective; never include its unrevealed reverse.


// 场景目标判定。











// A normal investigate test without automatic clue discovery. Scenario actions
// that replace the discovery step use this so investigate bonuses, reaction
// windows and symbol handling still apply.





// 毁灭放置统一入口。剧本可以用 doomPlaced 钩子观察「每一次」放置：
//   04282 撼地之怒 / 04283 赤红深渊（密谋上）、04329 隐匿之城（异教徒敌人上）。
// 「手铐」（04265）在这里拦住非精英敌人的毁灭。


// ---------------------------------------------------------------------------
// 阶段机（神话 → 调查（3 行动）→ 敌人（猎手移动→交战→攻击）→ 重整）
// ---------------------------------------------------------------------------












// Wracked by Nightmares: "Assets you control cannot ready."

// 「残酷拷问」（04261）：威胁区域禁止抽取行动（卡实例或 threat 数据两者都认）。
// Phase 2（C1）：capability:draw 也在这里判定，两条来源共用一个读点。


// Phase 2（B2）：伤害/恐惧的分配策略。
//   'distribute'（默认）逐点询问（规则原样）
//   'self'       全部由调查员本人承受（不询问；直接伤害/恐惧的默认口径）
//   'assetsFirst'/'soakFirst' 先分给支援，溢出的部分由本人承受
//   'assetsOnly' 同 assetsFirst，但从不主动询问"由本人承受"
// 策略只影响"分给谁"，伤害/恐惧的量、时机、反应窗口完全相同——两条读点共用一份管线。








// Phase 5（5b-6）：把「从旧式 reactions 搬过来的反应描述子」翻译成旧式反应的数据形状。
// 目标不是新语义，而是**同一份结算流程**：条件、费用、上限、日志、效果解释器都与
// `EFFECTS[code].reactions` 走完全相同的代码，迁移因此只搬数据、不改行为。
//   · trigger       → when（窗口名）
//   · criteria 纯数据 → 旧式条件字段（selfOnly / nonElite / requiresClue / symbols …）
//   · cost          → 旧式费用（exhaust / uses / resources / clues / discardSelf …）
//   · limit         → 旧式上限字符串（'round' / 'phase' / 'turn'，键与旧实现一致）
//   · effect        → resolveEffect 的数据体（迁移时不改写成 resolve）

function legacyReactionLimit(limit) {
  if (!limit) return undefined
  const scope = typeof limit === 'string' ? limit : limit.scope
  if (scope === 'phase' || scope === 'perPhase') return 'phase'
  if (scope === 'turn' || scope === 'perTurn') return 'turn'
  if (scope === 'round' || scope === 'perRound') return 'round'
  return undefined
}






// 调查员被消除（败退或撤退）：解除交战，并按参考规则把线索放回所在地点。








// 「不能解除交战」类限制（失落时代 04089：半身入土）。















// ---------------------------------------------------------------------------
// 效果运行时（rt）：供 effects.js 回调引擎内部机制，避免循环依赖
// ---------------------------------------------------------------------------







function isChargeAsset(asset) {
  return ['charge', 'charges'].includes(String(asset?.usesType || '').toLowerCase())
}




// ---------------------------------------------------------------------------
// 玩家卡效果调度：Phase 6（6e-7）起搬到内容层 src/cards/campaign-plugin.js
// ---------------------------------------------------------------------------
// 调查员专属卡 / 玩家卡「数据体表达不了」的效果按 effect.type / action 分派；
// 引擎侧只留同名 export 包装。

// 揭示混乱标记之前的替代/额外揭示：
//   - 「危险预感」（04199）强制改为结算封印其上的标记；
//   - 「奥利芙·麦克布莱德」（04197）横置后揭示 3 个并选 2 个结算；
//   - 「黑暗预言」（04032）改为揭示 5 个并选 1 个带符号的标记结算。

// 把已揭示的混乱标记直接封印到某张卡上（「虚空碎裂」）。

// 「销赃贩子」（04108）与「自食其力」（04236）的打出优惠预览（不修改状态）。


// 「自食其力」：控制占用盟友槽位的支援时强制弃掉。

// 「时间借取」（04308）：回合开始时移除所有滴答，换成额外行动。

// 失落时代第三批卡牌的调度器。





function exileExitAssets(state, inv, events) {
  for (const asset of inv.assets.slice()) {
    const below = registeredEntry(asset.originalCode || asset.code)?.assetRule?.exiledOnExitBelowResources
    if (below == null || inv.resources >= below) continue
    leaveAsset(state, inv, asset, events)
    if (inv.assets.includes(asset) || asset.removedFromGame) continue
    abilityApi(state, events).exileDepartingAsset(inv.seat, asset)
  }
}

function exilePlayerCard(state, inv, code, events) {
  state.exiled.push(code)
  state.exiledBySeat ||= []
  state.exiledBySeat.push({ seat: inv.seat, code })
  info(state, events, `${inv.name} 流放「${cardName(code)}」；本关结束后从战役牌组移除。`)
}



function discardableHandCards(inv, requiredIcon = null, requiredType = null) {
  return inv.hand.map((code, index) => ({ code, index })).filter(({ code }) =>
    !isWeaknessCode(code) && canDiscardFromHand(inv, code)
      // 2026-11-13 P1-16：不能离开手牌的牌（09766）不能成为弃牌候选。
      && !cannotLeaveHand(code)
      && (!requiredType || cardDef(code)?.type === requiredType)
      && (!requiredIcon || Number(cardDef(code)?.icons?.[requiredIcon] || 0) > 0))
}










// ---------------------------------------------------------------------------
// 行动结算
// ---------------------------------------------------------------------------

function spendAction(state, inv) {
  if (state._actionPaid) return
  if (inv.actionsLeft < 1) throw new Error('行动点不足')
  if (currentActionKind === 'explore') {
    // 探索：先花普通行动，不够时才花「只能探索」的额外行动。
    if (normalActionsLeft(inv) < 1) inv.exploreOnlyActions = Math.max(0, (inv.exploreOnlyActions || 0) - 1)
    inv.actionsLeft--
  } else {
    // 第 5 步 P6：法术专用额外行动（玛丽·朗博）——最后一个行动只能花在法术卡/法术能力上。
    // P6（食梦者）：托尼·摩尔根的赏金行动走同一读点（受限 kind 由 dispatch 写入）。
    if (restrictedActionsAvailable(inv, currentRestrictedKind) < 1) {
      throw new Error(currentRestrictedKind === 'bounty'
        ? '行动点不足（额外行动只能用于交战或攻击带赏金的敌人）'
        : spellOnlyActionsOf(inv)
          ? '行动点不足（额外行动只能用于探索或法术）'
          : '行动点不足（额外行动只能用于探索）')
    }
    consumeRestrictedAction(inv, 1, currentRestrictedKind)
  }
  inv.exploreOnlyActions = Math.min(inv.exploreOnlyActions || 0, Math.max(0, inv.actionsLeft))
  state.moveCount++
}


/** Seats allowed to submit now; per-seat hub preparation is simultaneous. */

const HUB_SEAT_ACTIONS = new Set(['hubDraftRefill', 'hubResumeDraft', 'hubDraftPick', 'hubDraftBuy', 'hubDraftRefresh', 'hubDraftLock', 'hubSelectInvestigator', 'hubConfigureInvestigator', 'hubAutoDeck', 'hubSetDeck', 'hubConfirmDeck', 'hubPurchase', 'hubCustomize',
  'hubConfigureCustomization', 'hubConfirmUpgrades', 'hubCancelUpgrades', 'hubAutoUpgrade', 'hubDoneSeat'])

/** Seat preparation only touches the submitting seat, so it may follow a teammate's newer revision. */

const HUB_DIFFICULTIES = ['easy', 'standard', 'hard', 'expert']
const inHub = state => state.hubFlow && state.uiState !== 'inScenario'
const hubConcurrentPhase = state => (state.uiState === 'scenarioSetup'
  && (!state.hubReady || state.deckMode === 'draft' || state.campaign?.mode === 'parallel')) || state.uiState === 'interlude'
const hubPendingSeats = state => state.investigators.map(inv => inv.seat).filter(seat => !state.hubSeatDone?.[seat])
// AI teammates prepare after every human has confirmed: they pick from what is left,
// and their model latency never holds the session while humans are still choosing.

// A campaign may begin with a route choice whose exits are scenarios. Surface
// that choice as ordinary case selection instead of a detached story prompt.









// 大厅的可选契约 decisionSeed：给 agent 的兜底选择提供一个由对局状态决定的种子。
// 同一局（同一种子）在同一步的兜底动作因此可复现，便于回放与回归；
// 未提供时大厅退化为按对局编号决定，行为同样不会退化成「恒选第一项」。

// 大厅的可选契约 moveCost：该动作消耗的行动点数。
// 「结束回合 / 撤退」不消耗行动点，返回 0 —— 模型失败时的确定性兜底会优先挑正成本动作，
// 因此不会把 AI 回合直接结束掉（见 lib/agent/orchestrator.js 的 pickFallback 分档）。

// 卡面自带的打出限制（不是库存或构筑限制）。



// 一次 move 对应的能力对象（能力层描述子折叠后与旧式 ability 同形）。






// 幕间效果可能禁止下一场冒险换起始手牌；读到一次就清空。











// —— 打出卡牌 ——


// ---- 附属（attachments）支持 ----


// 附带的 +1 生命/+1 神智等会提高宿主可承受的伤害上限。

// Phase 6（6a-1）：把「打出它的那张牌」注入效果对象，效果处理器不再需要写死自己的卡号。
// 只在结算入口注入（`playedEffect` 本身保持纯函数，生命周期读点的测试才能继续断言原始数据体）。







// 谈判盘问独特异教徒（午夜假面）。


// 抽取异教徒牌堆（午夜假面场景 1 能力：共同花费 2 线索/人）。

// 破坏仪式（地底噬魔场景 3）。

// 献祭丽塔（地底噬魔，结局 3）。

// 破门（上锁的门）。

















// Phase 6（6d-27）：25 张依赖表里大量条目被反复复制（info 23 张、cardName 19 张、
// aliveInvestigators 17 张…）。把「3 张以上表都要、且不是工厂产物」的条目提成 commonDeps，
// 各表只写自己额外需要的依赖。工厂产物（doFight/doEvade/… 等 const 绑定）仍逐表内联：
// 它们在模块末尾才初始化，进 commonDeps 会 TDZ。
// Phase 6（战役插件化第三批）：战役专属状态字段只经这个访问器读写。
const campaignState = createCampaignState()
setTokenCostShroudReader((state, inv) => {
  const loc = state.locations.find(loc => loc.id === inv.location)
  if (!loc) return 0
  if (loc.attachments?.some(item => item.shroudAsOne)) return 1
  const rule = registeredEntry(loc.originalCode || loc.code)?.locationRule
  return (loc.shroud || 0) + (loc.shroudMod || 0) + (state.fogMod || 0)
    + campaignState.turnShroudModifier(loc, state)
    + (loc.turnShroudMod?.round === state.round && loc.turnShroudMod.turnSeat === state.currentSeat ? loc.turnShroudMod.amount : 0)
    + (scenarioBehavior(state).locationShroudModifier?.(state, loc, inv) || 0)
    + (rule?.shroudModifier?.(state, loc, inv) || 0) + entityModifierTotal(state, loc, 'locationShroud')
})

// 第 5 步 M1 调查员批次（P6）：两个调查员专属读点的惰性门面。
// 工厂（hunchDeckApi / resourceBankApi）在本文件后面才初始化，因此这里只放转发函数，
// 调用发生在对局里，模块初始化顺序不受影响。
const hunchDeck = {
  ruleOf: code => hunchDeckApi().hunchRuleOf(code),
  isHunchInvestigator: (state, inv) => hunchDeckApi().isHunchInvestigator(state, inv),
  prepare: (state, inv, events) => hunchDeckApi().prepareHunchDeck(state, inv, events),
  reveal: (state, inv, events) => hunchDeckApi().revealHunchCard(state, inv, events),
  returnCard: (state, inv, events) => hunchDeckApi().returnHunchCard(state, inv, events),
  playDiscount: (state, inv, code) => hunchDeckApi().hunchPlayDiscount(state, inv, code),
  insightsInDiscard: inv => hunchDeckApi().insightInDiscard(inv),
  moveToBottom: (state, inv, code, events) => hunchDeckApi().moveInsightToHunchBottom(state, inv, code, events),
  clear: inv => hunchDeckApi().clearHunchDeck(inv),
  projection: state => hunchDeckApi().hunchProjection(state),
}

const resourceBank = {
  availableResources,
  ruleOf: code => resourceBankApi().ruleOf(code),
  bankAsset: inv => resourceBankApi().bankAsset(inv),
  bankedOf: inv => resourceBankApi().bankedOf(inv),
  gainResource: (...args) => resourceBankApi().gainResource(...args),
  beginTurn: (state, inv, events) => resourceBankApi().beginTurn(state, inv, events),
  endTurn: (state, inv, events) => resourceBankApi().endTurn(state, inv, events),
  withdrawAll: (state, inv, events) => resourceBankApi().withdrawAll(state, inv, events),
  bankResources: (state, inv, amount, events) => resourceBankApi().bankResources(state, inv, amount, events),
  withdrawBanked: (state, inv, amount, events) => resourceBankApi().withdrawBanked(state, inv, amount, events),
  spendBanked: (state, inv, amount, events) => resourceBankApi().spendBanked(state, inv, amount, events),
  spendResources: (state, inv, amount, events) => resourceBankApi().spendResources(state, inv, amount, events),
  // 引擎内所有支付资源路径的统一入口；两处都有资源时选择来源。
  spendFromPool: (inv, amount, state) => resourceBankApi().spendFromPool(inv, amount, state),
  projection: inv => resourceBankApi().projection(inv),
}

// 2026-10-27「如同手牌」通道原语（play-channels.js）的惰性门面。
// 工厂在文件后部才初始化，这里只转发；调用发生在对局/校验里，模块初始化顺序不受影响。
const playChannels = {
  entries: (state, inv) => playChannelsApi().entries(state, inv),
  windowEntries: (state, inv) => playChannelsApi().windowEntries(state, inv),
  byChannel: (state, inv, channel) => playChannelsApi().byChannel(state, inv, channel),
  entryOf: (state, inv, move) => playChannelsApi().entryOf(state, inv, move),
  isChannelMove: move => playChannelsApi().isChannelMove(move),
  entryError: (...args) => playChannelsApi().entryError(...args),
  channelMissingReason: (...args) => playChannelsApi().channelMissingReason(...args),
  discountOf: candidate => playChannelsApi().discountOf(candidate),
  discountedCost: (...args) => playChannelsApi().discountedCost(...args),
  takeToHand: (...args) => playChannelsApi().takeToHand(...args),
  putBack: (...args) => playChannelsApi().putBack(...args),
  actionTake: (...args) => playChannelsApi().actionTake(...args),
  actionFinish: (...args) => playChannelsApi().actionFinish(...args),
  commitEntries: (...args) => playChannelsApi().commitEntries(...args),
  takeCommit: (...args) => playChannelsApi().takeCommit(...args),
  actionLabel: (...args) => playChannelsApi().actionLabel(...args),
  candidateId: candidate => playChannelsApi().candidateId(candidate),
}

// 2026-10-28：地点特性原语（location-traits.js）的惰性门面。
// 同 hunchDeck / resourceBank / playChannels：工厂在文件后部才初始化，这里只放转发函数，
// 调用发生在对局里，模块初始化顺序不受影响。
const locationTraits = {
  add: (...args) => locationTraitsApi().addLocationTrait(...args),
  remove: (...args) => locationTraitsApi().removeLocationTrait(...args),
  sync: state => locationTraitsApi().syncLocationTraitLinks(state),
  active: state => locationTraitsApi().activeLocationTraitLinks(state),
  granted: location => locationTraitsApi().grantedTraitsOf(location),
}

const commonDeps = {
  exileExitAssets,
  investigatorBlanked: (state, inv) => investigatorTextBlanked(state, inv),
  eventPlayChoices,
  prepareEnemyOutcome,
  campaignState,
  ALL_CARDS,
  CLASS_NAMES,
  EFFECTS,
  SKILL_NAMES,
  ScenarioEnded,
  abilityApi,
  abilityTargets,
  addDoom,
  addTrauma,
  defeatInvestigatorWithTrauma,
  advanceAct,
  aliveInvestigators,
  aloofPreventsAttack,
  applyDamage,
  applyHarm,
  applyHorror,
  presentCardDamage,
  // 2026-10-28 P1：内容层的声明式遭遇检定（treacheryRule.test）失败分支复用同一份 applyPenalty。
  applyPenalty,
  assetEffect,
  assetsCannotReady,
  attachCardTo,
  autoEngageAll,
  autoEngageAt,
  autoEvadeEnemy,
  basicWeaknessPool,
  beginChaosTest,
  campaignFor,
  canDiscardFromHand,
  canDiscoverClueAt,
  discardableHandCards,
  bondedAvailable: (state, seat, main, copy) => {
    const set=state.bondedSets?.[bondedSetKey(state,main,seat)]
    return set ? set.cards.filter(card=>(card.code || card)===copy).length
      : bondedCardList(ALL_CARDS[main]).find(entry=>entry.code===copy)?.count || 0
  },
  canMoveTo,
  canDamageEnemy,
  clearEnemyAssetHost,
  discardEnemyCard,
  canAutoEvade: (state, enemy, seat) => Boolean(enemy && !enemy.defeated && !enemy.global
    && enemyDef(enemy.code)?.evade != null
    && (enemyTextBlanked(state, enemy) || !enemyRuleFlags(enemy.code).cannotEvade)
    && scenarioBehavior(state).canEvadeEnemy?.(state, state.investigators[seat], enemy) !== false
    && scenarioBehavior(state).canEvade?.(state, state.investigators[seat], enemy) !== false),
  cannotPlayTypes,
  capabilityBlocked,
  cardDef,
  cardName,
  checkAct,
  checkDefeated,
  checkOutcome,
  chooseEnemy,
  commitProfile,
  controlledAbilityCard,
  damageEnemy,
  defeatEnemy,
  descriptorOfKind,
  // P2-4：快速事件统一通道的候选视图（encounter.js#reactionWindow / assets.js#playReactionCard 读点）。
  quickEventView,
  discardRandomFromHand,
  discoverClueAt,
  disengageEnemy,
  doResign,
  drawCards,
  drawChaosToken,
  drawEncounter,
  effectError,
  endChaosTest,
  enemiesEngagedWith,
  // 07327：地点声明「敌军阶段期间，重整的古神敌人可以攻击本地点的调查员（如同已交战）」。
  enemyAttacksAsIfEngaged,
  enemyAttack,
  enemyCanBeDefeated,
  enemyCannotBeAttacked,
  enemyDef,
  enemyEvadeValue,
  enemyFightValue,
  // 2026-11-01：演出快照（captureTableState）也要带有效生命值，与 viewState 的 health 同口径；
  // 原先只有 combat/harm-threat 的依赖对象里有它，dispatch 的 checkpoint 快照取不到。
  enemyHealth,
  enemyRuleFlags,
  enemyTextBlanked,
  engageEnemy,
  entityModifierTotal,
  entityRuleActive,
  executeDescriptor,
  exilePlayerCard,
  expireEffects,
  extraActionBonus,
  finishScenario,
  getMaxHealth,
  getMaxSanity,
  getStat,
  baseStatValue,
  getThreatEffect,
  healHorrorFrom,
  extendHealHorror,
  hunchDeck,
  resourceBank,
  playChannels,
  inHub,
  info,
  investigatorMoveDestinations,
  investigatorTextBlanked,
  isWeaknessCard,
  isWeaknessCode,
  leadDecisionSeat,
  leaveAsset,
  locLabel,
  locName,
  locationExists,
  // 2026-10-28：地点特性原语（location-traits.js）与地点帷幕临时修正读点。
  locationTraits,
  setLocationShroudMod,
  lolaCanUseCard,
  makeRuntime,
  newCardInstance,
  newPlayerAssetInstance,
  notifyCluesRemoved,
  performTest,
  placeDoomOnCard,
  placeLocation,
  playCost,
  // 隐私牌的「不能打出某类型卡牌」读点（03084d 等）；普通出牌与快速事件共用。
  playTypeBlocked,
  playedEffect,
  playerWindow,
  randomValue,
  reactionWindow,
  registeredEntry,
  relocateEnemy, moveEnemyToward,
  relocateInvestigator,
  removeCardByCode,
  removeOne,
  requestChoice,
  resolveEffect,
  returnAssetToHand,
  // 2026-10-25：05319「查看另一位调查员手牌」的私密投影入口（abilityApi.privateInfo）。
  privateInfo,
  revealLocation,
  ruleIgnored,
  runtimeCardAvailable,
  scenarioBehavior,
  scenarioRuntime,
  searchTop,
  shuffle,
  spawnEnemy,
  spendAction,
  spendClues,
  syncClues,
  tokenLabel,
  topDiscardEvent,
  triggerReaction,
  unique,
}

const apiDeps = { ...commonDeps,
  descriptorUsable,
  enumerateTargets,
  nextInstanceId,
  chooseLolaRole,
  canEquip,
  // 塔罗槽读数需要卡面查询函数才能把「实例只有 code」的支援算进 usage。
  tarotSlotInfo: (state, inv) => tarotSlotInfo(state, inv, cardDef),
  replaceAssets,
  disengageAll,
  farthestLocationsFor,
  itemDiscountAtLocation,
  // 第 2 步 P2.8：绑定（ctx.api.bonded 的三个读点）。
  bondedGroupOf: (...args) => bondedGroupOf(...args),
  retrieveBonded: (...args) => retrieveBonded(...args),
  shuffleBondedCopyIntoDeck: (state, inv, main, code) => bondedApi().shuffleCopyIntoDeck(state, inv, main, code,
    cards => shuffle(cards, () => randomValue(state))),
  returnBonded: (...args) => returnBonded(...args),
  attachCardTo,
  bondedHas: (state, inv, code) => bondedApi().has(state, inv, code),
  bondedTake: (state, inv, code) => bondedApi().take(state, inv, code),
  bondedStore: (state, inv, code) => bondedApi().store(state, inv, code),
}

const apiEnemyDeps = { ...commonDeps,
  replaceEnemyLeaveDestination,
  returnBondedEnemyAttachments,
  placeCluesOnLocation,
  assetCannotLeavePlay,
  isChargeAsset,
  reactionWindow,
  shuffleEnemyIntoEncounterDeck: (...args) => enemiesApi().shuffleEnemyIntoEncounterDeck(...args),
  recordResearch, }

const apiClueDeps = { ...commonDeps,
  nextInstanceId,
  doInvestigate: (...args) => doInvestigate(...args),
  doEvade: (...args) => doEvade(...args),
  doPlay: (...args) => doPlay(...args),
  doEndTurn,
  removeThreat, }

const apiTestDeps = { ...commonDeps,
  elderSignEffect,
  discardLocked,
  sealRevealedChaosToken,
  nextInstanceId,
  commitIcons,
  describeLimit,
  describeLook,
  describeSearch,
  describeTestResult,
  lookAt,
  moveCardTo,
  searchDeck,
  testStage, }

const apiMiscDeps = { ...commonDeps,
  canPlayCardAsEffect,
  SKILL_NAMES,
  discardHandTo,
  // P6（食梦者）：支援被击败判定（applyHarm 与「移动伤害」共用同一实现）。
  checkAssetDefeated: (state, owner, asset, events, options) => checkAssetDefeated(state, owner, asset, events, {
    cardDef, cardName, leaveAsset, info, reactionWindow, triggerReaction,
    registeredEntry, defeatedAssetRetaliation, exilePlayerCard,
    shuffleIntoDeck: (target, code) => { target.deck = replacePlayerZoneCards(state, target, shuffle([...target.deck, code], () => randomValue(state)), 'shuffle') },
  }, options),
  // 2026-10-25 第五轮：条目 API 里的通用读点（敌人运行期修正 / 地点帷幕 / 显现作用域）。
  scenarioRuntime,
  extendHealHorror,
  activeEffects,
  cardHasTrait,
  createEffect,
  doResign,
  effectiveTraits,
  // 调查员有效特性（卡面 + inv.traits + 声明式授予），给威胁区卡/描述层用。
  investigatorTraits,
  investigatorHasTrait,
  failedTestResolves,
  getHandSize,
  handSize,
  placeCluesOnLocation,
  // 第 122 轮（第 4 批收尾）：搜查入场与移动目的地原语。
  triggerReaction,
  investigatorMoveDestinations,
  // 第 5 步 P6：取消/忽略效果的记账（黛安娜·史丹利的反应挂在 cardCancelled 窗口上）。
  noteCardCancelled,
  // P6（食梦者 · 托尼的 .38）：从手牌免费打出第二张同名卡。
  doPlay: (...args) => doPlay(...args),
  // 第 5 步 P6：直觉牌库与资源寄存的卡面读取点（乔·戴蒙德的旧印 / 家族遗产的行动）。
  hunchDeck,
  // 2026-10-25 第五轮：api.addUses 需要条目字段（05186「花费充能/弹药时获得资源」）。
  registeredEntry,
  performImmediateAction: (...args) => performImmediateAction(...args),
  doFightRaw: (...args) => doFight(...args),
  playCardFromDiscardForced: (...args) => playCardFromDiscardForced(...args),
  playCardFromOtherHandForced: (...args) => playCardFromOtherHandForced(...args),
  // P6 原语：治疗伤害的统一入口（威胁区 threatDamageSink 承接）与放逐手牌账本写点。
  healDamageFrom: (...args) => healDamageFrom(...args),
  exilePlayerCard,
  resolveTekeliWeakness,
  resolveTekeliTop,
  returnTekeliFromDeck, }

function abilityApi(state, events) {
  // 机制面（载具/水位/钥匙/地图/障碍…）在能力面与场景运行时共用同一份实例：
  // 能力面把它摊平到顶层（历史写法 `api.vehicles` 等），同时挂到 `api.mechanics`，
  // 让同一段结算里的两种入口看到同一份状态视图。
  const mechanicsApi = createMechanicsApi(state, {
    abilityApi: () => abilityApi(state, events),
    disengageEnemy: enemy => disengageEnemy(state, enemy),
    resolveTekeliTop: (seat, options) => resolveTekeliTop(state, seat, events, options),
    enemyZones: enemyZoneApi(state, events),
    choice: spec => requestChoice(state, spec), cardName,
    drawCard: (seat, code) => { state.encounterDeck.push(code); drawEncounter(state, state.investigators[seat], events) },
    cardsSeen: (deck, seat, cards) => scenarioBehavior(state).scenarioCardsSeen?.(state, deck, seat, cards, scenarioRuntime(state, events)),
    floodChanged: context => reactionWindow(state, 'floodChanged', { when: 'floodChanged', ...context }, events, { allowNested: true }),
    // 2026-11-13 P1-1：TSK 两个内容时机窗口的唯一派发点（api-mechanics 的 concealed.expose / keys.shift）。
    // 上下文由包装器组成：暴露 = {id, kind, decoy, locationId, position, seat}；变换 = {keyId, from, to, keyStable, seat}。
    wouldExpose: (state, context) => hasWindowListener(state, 'tskWouldExpose')
      ? reactionWindow(state, 'tskWouldExpose', { when: 'tskWouldExpose', ...context }, events, { allowNested: true }) : context,
    engageExposedEnemy: locationId => autoEngageAt(state, locationId, events),
    exposed: (state, context) => reactionWindow(state, 'tskExposed', { when: 'tskExposed', ...context }, events, { allowNested: true }),
    // 2026-11-13 P1-11：09517「隐匿迷你卡要进入其它地点时改为进入伦敦塔监狱」的唯一放置重定向读点。
    redirectConcealedLocation: (state, locationId) =>
      scenarioBehavior(state).redirectConcealedLocation?.(state, locationId) ?? locationId,
    keyShifted: (state, context) => reactionWindow(state, 'tskKeyShifted', { when: 'tskKeyShifted', ...context }, events, { allowNested: true }),
    sealedChanged: () => abilityApi(state, events).resolveEmptyUses(),
    discardLocked: seat => discardLocked(state, state.investigators[seat]),
    directDamage: (seat, amount) => applyDamage(state, state.investigators[seat], amount, events, true),
    moveInvestigator: (seat, destination) => relocateInvestigator(state, seat, destination, events, null, { reason: 'vehicle' }),
    vehicleLeft: event => dispatchVehicleEvent(state, 'left', event, () => scenarioRuntime(state, events)),
    vehicleEntered: event => dispatchVehicleEvent(state, 'entered', event, () => scenarioRuntime(state, events)),
    entryError: (seat, destination) => investigatorEntryError(state, destination, seat)
      || movementError(state, state.investigators[seat], destination, { vehicle: true }),
    placeLocation: id => { scenarioRuntime(state, events).place(id); return state.locations.some(loc => loc.id === id) ? id : null },
    giveArtifact: (seat, code) => scenarioRuntime(state, events).giveAsset(seat, code),
    canCommitOrigin: (seat, code) => {
      const draft = structuredClone(state), count = draft.skillTest?.committed.length || 0
      draft.investigators[seat].hand.push(code)
      createTestApi(draft, [], apiTestDeps).commitCards(seat, [code], { syntheticHand: true })
      return (draft.skillTest?.committed.length || 0) > count
    },
    commit: (seat, code, options) => {
      const count = state.skillTest?.committed.length || 0
      createTestApi(state, events, apiTestDeps).commitCards(seat, [code], options)
      return state.skillTest?.committed.length > count ? state.skillTest.committed.at(-1) : null
    },
  })
  // P6 地球边缘：play-misc 的通用原语并入 api.playerTools（同一对象，卡面只读一份入口）。
  // 先建两个工厂再摊平，避免 API 构造路径重复调用工厂。
  const miscApi = createMiscApi(state, events, apiMiscDeps)
  const playerApi = createPlayerApi(state, events, {
    leaveAsset,
    reassignHarm: (seat, context) => {
      const inv = state.investigators[seat]
      if (inv) applyHarm(state, inv, context.damage, context.horror, events, context.direct,
        context.attack, false, null, null, { source: context.source, cannotCancel: context.cannotCancel, playerEffect: context.playerEffect })
    },
    canPlace: (seat, source) => assetReplacementPlans({ ...state.investigators[seat], assets: state.investigators[seat].assets.filter(asset => asset !== source) }, cardDef(source.code), state).length > 0,
    makeRoom: (seat, source) => replaceAssets(state, state.investigators[seat], cardDef(source.code), events),
    notifyDraw: (seat, code) => {
      const inv = state.investigators[seat]
      notePromiseEvent(state, seat, 'draw', context => reactionWindow(state, 'promiseBroken', context, events, { allowNested: true }))
      reactionWindow(state, 'cardDrawn', { when: 'cardDrawn', seat, location: inv.location, cardCode: code, weakness: false, from: 'beneath' }, events, { allowNested: true })
      reactionWindow(state, 'cardsDrawn', { when: 'cardsDrawn', seat, location: inv.location, cards: [code], count: 1 }, events, { allowNested: true })
    },
    nextId: () => nextInstanceId(state, 'c'),
    baseStatValue: (seat, skill) => baseStatValue(state, state.investigators[seat], skill),
    api: () => abilityApi(state, events), choice: spec => requestChoice(state, spec),
    drawWeakness: (seat, code) => { state.investigators[seat].deck.push(code); drawCards(state, state.investigators[seat], 1, events) },
  })
  const playerTools = { ...playerApi.playerTools, ...(miscApi.playerToolsExtras || {}) }
  return wrapInvestigatorEffects(state, {
    ...playerApi,
    occupiedAssetSlots: (seat, slot) => {
      const inv = state.investigators[seat]
      return inv ? slotUsage(inv)[slot] || 0 : 0
    },
    emptyAssetSlots: (seat, slot) => createAssetsApi().emptyAssetSlots(state.investigators[seat], slot),
    redirectMythosEncounterDraw: (context, seat, options) => redirectMythosEncounterDraw(state, context, seat, options),
    grantActionOnNextTurn: (seat, amount) => grantActionOnNextTurn(state, seat, amount),
    grantActionThisRound: (seat, amount) => grantActionThisRound(state, seat, amount),
    // 批次 3（60480）：重复一次当前调查阶段（阶段回合结束时执行）。
    repeatInvestigationPhase: options => createTurnFlowApi().repeatInvestigationPhase(state, events, options),
    grantRestrictedTurnAction: (seat, kind) => {
      const inv = state.investigators[seat]
      if (state.phase !== 'investigation' || state.currentSeat !== seat || inv?.turnEnded || inv?.defeated || inv?.resigned) return 0
      return grantRestrictedAction(state, inv, kind)
    },
    repeatAssetAbility: (context, options) => abilityExec().repeatAssetAbility(state, context, options, events),
    hasImmediateAction: (seat, options) => hasImmediateAction(state, seat, options),
    performImmediateAction: (seat, source, options) => performImmediateAction(state, seat, events, source, options),
    copyableInvestigatorFronts: seat => copyableInvestigatorFronts(state, seat),
    copyInvestigatorFront: (seat, code) => {
      if (!copyableInvestigatorFronts(state, seat).includes(code)) return false
      applyInvestigatorForm(state, state.investigators[seat], { code, form: 'copied', keepHarmCapacity: true })
      return true
    },
    chooseCollectionPlay: (seat, { source, level = 0, returnToCollectionAtGameEnd = false } = {}) => {
      const inv = state.investigators[seat]
      const choices = expandedPlayablePool().filter(def => def.xp === level && !def.permanent
        && canPlayCardAsEffect(state, inv, def, { free: true }))
      if (!choices.length) return false
      const picked = requestChoice(state, { kind: 'search', source, seat, canSkip: true,
        prompt: '从收藏选择一张可免费打出的卡。',
        options: [{ id: 'skip', label: '不选择' }, ...choices.map(def => ({ id: def.code, label: cardName(def.code), cardCode: def.code }))] })
      if (!choices.some(def => def.code === picked)) return false
      if (returnToCollectionAtGameEnd) {
        const loan = collectionLoanCode(nextInstanceId(state, 'c'), picked)
        const loans = state.collectionLoans ||= []
        loans.push(loan)
        spliceHand(inv, 0, 0, loan)
        if (doPlay(state, seat, loan, events, false, true, null, null, null, null,
          playCost(state, inv, cardDef(loan)), null, null, { syntheticHand: true, reportPlayResult: true })) {
          if (state.cards) state.cards[loan] = { ...(state.cards[picked] || cardDef(picked)), code: loan, originalCode: picked }
          return true
        }
        spliceHand(inv, inv.hand.indexOf(loan), 1)
        loans.pop()
        if (!loans.length) delete state.collectionLoans
        return false
      }
      const count = inv.hand.filter(code => code === picked).length
      spliceHand(inv, 0, 0, picked)
      doPlay(state, seat, picked, events, false, true, null, null, null, null,
        playCost(state, inv, cardDef(picked)), null, null, { syntheticHand: true })
      if (inv.hand.filter(code => code === picked).length <= count) return true
      spliceHand(inv, inv.hand.indexOf(picked), 1)
      return false
    },
    sortEncounterLook: (seat, context) => sortEncounterLook(state, seat, context, events, {
      requestChoice, cardName, cardDef, isWeaknessCode, defeatInvestigatorWithTrauma,
    }),
    discardStashedEncounter: (seat, code) => discardStashedEncounter(state, seat, code),
    drawStashedEncounter: (seat, options) => drawStashedEncounter(state, seat, options, events, { drawEncounter, randomValue, isWeaknessCode }),
    eventPlayChoices: (seat, options) => eventPlayChoices(state, state.investigators[seat], options),
    offerEventPlay: (seat, options = {}) => {
      const inv = state.investigators[seat]
      const choices = eventPlayChoices(state, inv, options)
      if (!choices.length) return
      const code = requestChoice(state, {
        kind: 'card', source: options.source, seat, prompt: '选择要打出的事件。',
        options: [{ id: 'skip', label: '不打出' }, ...choices.map(id => ({ id, cardCode: id, label: cardName(id) }))],
      })
      if (!choices.includes(code)) return
      doPlay(state, seat, code, events, false, true, null, null, null, null, 0, null, null, {
        grantedEvent: true, eventOrigin: options.from === 'discard' ? 'discard' : null,
        removeEventAfter: options.removeAfter === true,
      })
    },
    cardDef,
    increaseEnemyDamage,
    isWeaknessCode,
    concealedDamageTargets: (seat, location) => createHarmThreatApi().concealedDamageTargets(state, seat, location),
    exposeConcealedInsteadOfDamage: (seat, location, id) => createHarmThreatApi().exposeConcealedInsteadOfDamage(state, seat, location, id, events),
    concealedTargetsForEffect: (seat, location) => createHarmThreatApi().concealedTargetsForEffect(state, seat, location),
    exposeConcealedByEffect: (seat, location, id) => createHarmThreatApi().exposeConcealedByEffect(state, seat, location, id, events),
    turnAssetFacedown: (seat, asset) => {
      const inv = state.investigators[seat]
      if (!inv?.assets.includes(asset) || asset.inactiveFaceDown) return false
      asset.inactiveFaceDown = true
      asset.facedown = true
      const entry = registeredEntry(asset.code)
      if (entry?.restrictedSlots || entry?.modifiers.some(rule => rule.target.startsWith('slot:') || rule.target === 'add:slot')) {
        const assets = createAssetsApi()
        for (const host of [...inv.assets]) {
          if (assets.normalizedSlots(cardDef(host.code)).length) assets.enforceAssetSlotCapacity(state, inv, host, events)
        }
      }
      checkDefeated(state, seat, events)
      return true
    },
    ignoreAssetRegulation: (seat, asset) => {
      if (!state.investigators[seat]?.assets.includes(asset) || asset.inactiveFaceDown) return false
      asset.ignoreRegulationRound = state.round
      return true
    },
    removeOwnedCopies: (seat, code, options) => deckOpsApi().removeOwnedCopies(state, seat, code, events, options),
    placeHiddenWeakness: (seat, code) => {
      const inv = state.investigators[seat]
      const definition = cardDef(code)
      if (!inv || !definition || !isHiddenPlayerWeakness(code)) return false
      placeHiddenCard(state, inv, definition, events)
      return true
    },
    discardHiddenWeakness: (seat, code) => isHiddenPlayerWeakness(code) && state.investigators[seat]
      ? discardHiddenCard(state, state.investigators[seat], code, events) : false,
    canSearchPlayableAsset: (seat, options) => canPlayNamedAsset(state, state.investigators[seat], options),
    canMakeRoomForAsset: (seat, code) => {
      const inv = state.investigators[seat]
      const definition = cardDef(code)
      if (!inv || definition?.type !== 'asset') return false
      if (definition.unique && state.investigators.some(owner =>
        owner.assets.some(asset => cardDef(asset.code)?.name === definition.name))) return false
      return canEquip(inv, definition) || assetReplacementPlans(inv, definition, state).length > 0
    },
    makeRoomForAsset: (seat, code) => replaceAssets(state, state.investigators[seat], cardDef(code), events),
    searchPlayableAsset: (seat, options) => {
      const inv = state.investigators[seat]
      return deckOpsApi().searchPlayableAsset(state, inv, {
        ...options, canPlay: candidate => canPlayAssetSearchCandidate(state, inv, candidate, options),
        play: ({ zone, code }) => doPlay(state, seat, code, events, false, true, null, null, null, null, options.discount || 0, null, null,
          { assetOrigin: zone, hostIgnoresSlots: options.hostIgnoresSlots }),
      }, events)
    },
    ...createInvestigatorApi(state, events, {
      discardEnemy: enemy => { if (!state.enemies.includes(enemy)) return false; discardEnemyCard(state, enemy, events); return true },
      choice: spec => requestChoice(state, spec), cardName,
      draw: (seat, n) => { for (const line of drawCards(state, state.investigators[seat], n, events)) info(state, events, line) },
      canCommit: (seat, code, options) => createTestApi(state, events, apiTestDeps).canCommitCard(seat, code, options),
      commit: (seat, spec) => abilityApi(state, events).commitOrigins.commit(seat, spec),
      discardAsset: (seat, asset) => abilityApi(state, events).discardAsset(seat, asset),
      returnAsset: (seat, asset) => abilityApi(state, events).returnAssetToHand(seat, asset),
      playAsset: (seat, code, options) => abilityApi(state, events).playCardFromHandFree(seat, code, options),
      playCost: (seat, code) => playCost(state, state.investigators[seat], cardDef(code)),
      locationShroud: (id, seat) => scenarioRuntime(state, events).locationShroud(id, seat),
    }),
    ...miscApi,
    ...createTestApi(state, events, apiTestDeps),
    ...createClueApi(state, events, apiClueDeps),
    ...createEnemyApi(state, events, apiEnemyDeps),
    enemyOutcomes:enemyOutcomePublicApi(state,events),
    enemyZones:enemyZoneApi(state,events),
    ...createCardApi(state, events, apiDeps),
    ...mechanicsApi,
    // P6 地球边缘：合并后的 api.playerTools（基础玩家工具 + 新增原语；键同名时新原语覆盖）。
    playerTools,
    // 与场景运行时的形状对齐：`api.mechanics.vehicles` / `api.mechanics.water` 在能力面也能用。
    // 两个 api 面共用**同一个**实例，避免同一段结算里出现两份载具/水位状态视图。
    mechanics: mechanicsApi,
  })
}


// 执行一条描述子。source 可以是资产实例、手牌 code（fromHand）、调查员本身，
// 或持续效果（effect 记录，Phase 1 A1）。


// 收集某个窗口下、某调查员能用的描述子（资产/威胁/调查员自身/手牌事件/持续效果）。

// ---------------------------------------------------------------------------
// Phase 3（D1）：非玩家卡的能力来源枚举
//
// 这些卡没有持有者，因此：
//   · 每个窗口只枚举一次（不按调查员重复），否则同一张敌人的强制能力会结算 N 次；
//   · 需要「谁来决定」时统一落到 decideSeatFor：窗口 context.seat → 当前回合座位 → 队长；
//   · 结算时把该座位当作执行者（费用里的资源/线索、条件里的 inv 都指向他），
//     与「剧本替卡牌做决定」的既有约定一致（见 content/registry 的关卡行为）。
// ---------------------------------------------------------------------------



// 非玩家卡的「决定座位」：窗口没指定就落到当前回合/队长座位，保证选择有回答人。
function decideSeatFor(state, context = {}) {
  for (const seat of [context.seat, context.decisionSeat, state.currentSeat, state.campaign?.leadSeat]) {
    if (!Number.isInteger(seat)) continue
    const inv = state.investigators[seat]
    if (inv && !inv.defeated && !inv.resigned) return seat
  }
  return aliveInvestigators(state)[0]?.seat ?? null
}

// 打开一个能力层窗口：先结算强制能力，再按座位询问可选反应。
// 返回被修改过的 context（与 reactionWindow 的约定一致）。

const windowLabelOf = id => playerWindowLabel(id)

function doEngage(state, seat, enemyId, events) {  const inv = state.investigators[seat]
  const enemy = state.enemies.find((e) => e.id === enemyId)
  if (!enemy) return
  // 04325b/04326b：「不与你交战」——不能主动与该特性的敌人建立交战。
  if (enemyIgnoresInvestigator(state, inv, enemy) || enemyProtectionBlocks(state, inv, enemy, 'engage')) {
    info(state, events, `🕊️ ${inv.name} 不能与「${enemy.name}」交战（调查员被动）。`)
    return
  }
  engageEnemy(state, enemy, seat, events)
  info(state, events, `${inv.name} 主动与「${enemy.name}」交战。`)
}

// 04002 厄休拉·唐斯等：「进行一次调查行动」的能力授予行动。
// 与行动入口同口径：先走借机攻击，再执行 noSpend 的调查（不扣行动点），
// 且只能在调查阶段、自己的回合、回合未结束时执行。
export function grantedInvestigateAction(state, seat, events = []) {
  const inv = state.investigators?.[seat]
  if (!inv || inv.defeated || inv.resigned || state.status !== 'playing') return null
  if (state.phase !== 'investigation' || state.currentSeat !== seat || inv.turnEnded) {
    info(state, events, `⏳ ${inv.name} 现在不能执行额外的调查行动（只能在自己的调查阶段）。`)
    return null
  }
  const pending = enemiesEngagedWith(state, inv)
    .filter(enemy => !enemy.exhausted && enemyCanOpportunityAttack(state, enemy)).map(enemy => enemy.id)
  while (pending.length) {
    const candidates = pending.map(id => state.enemies.find(enemy => enemy.id === id)).filter(enemy => enemy && !enemy.exhausted)
    if (!candidates.length) break
    const enemy = chooseAttack(state, inv, candidates, 'opportunity')
    pending.splice(pending.indexOf(enemy.id), 1)
    if (inv.onTheLam && !enemy.elite) continue
    const opportunity = reactionWindow(state, 'opportunityAttack', {
      when: 'opportunityAttack', seat, location: inv.location, enemy,
      prompt: `「${enemy.name}」对 ${inv.name} 发动借机攻击`,
    }, events)
    if (opportunity.cancelled) {
      info(state, events, `${inv.name} 取消了「${enemy.name}」的借机攻击。`)
      continue
    }
    enemyAttack(state, enemy, inv, events, `${enemy.name} 发动借机攻击。`, { kind: 'opportunity' })
    if (inv.defeated || state.status !== 'playing') return null
  }
  return doInvestigate(state, seat, {}, events, true)
}


// play-condition.js 需要两个引擎侧读数：理智上限（含被动加成）与「能否撤退」。
// 由引擎注入而不是让规则层 import 引擎，保持依赖方向单向。

function doResign(state, seat, events) {
  const inv = state.investigators[seat]
  // 04038 黑暗契约：退场时仍在手牌 → 移出牌库，换成「失败的代价」。
  for (const code of [...(inv.hand || [])]) {
    const entry = registeredEntry(code)
    if (!entry?.darkPactForced || !entry.replacementCode) continue
    filterHand(inv, item => item !== code)
    inv.deck = (inv.deck || []).filter(item => item !== code)
    inv.deck.push(entry.replacementCode)
    info(state, events, `📜 「${cardName(code)}」仍在你手中：移出牌库，换成「${cardName(entry.replacementCode)}」。`)
  }
  if (hasWindowListener(state, 'investigatorResigning')) reactionWindow(state, 'investigatorResigning', {
    when: 'investigatorResigning', seat, location: inv.location,
  }, events, { allowNested: true })
  inv.resigned = true
  eliminateInvestigator(state, inv, events)
  info(state, events, `🏳️ ${inv.name} 撤退了。`)
  if (aliveInvestigators(state).length === 0) scenarioBehavior(state).allResigned?.(state, scenarioRuntime(state, events))
  checkOutcome(state, events)
}














// 资产能力成本是否可支付（不判定行动点，仅看资源/充能/横置）。
// Phase 2（C3）：费用表达式在这里求值——「预览 = 校验 = 扣费」三处共用一份数值，
// 因此「每有 1 个线索付 1 资源」这类动态费用不会出现"预览说付得起、结算说付不起"。

// 动态费用的预览文案（静态费用返回 null，避免牌桌/AI 看到多余的括号）。
// 注意：文案用**未求值**的 cost 生成，这样玩家看到的是"2 资源（按线索数）"而不是光秃秃的 2，
// 求值结果只用来判断"费用是否合法"。

// 资产能力效果的可选目标敌人（用于目标选择拆分）。

// 把 targetId（敌人 id）注入到能力效果，供效果解释器定向结算。


// 汇总当前调查员可用的「免费能力」（异能 / 免费资产能力 / 天赋牌），供 describeState 展示。

// 卡面赋予的行动提示：不论此刻能否执行都列出，并给出不可执行的原因。
// 数据来源是行为自己的 actions()/encounterActions()——每一项都可以带 reason（条件不满足时给），
// legalMoves 只取不带 reason 的，这里取全部，所以"什么时候可用"只在一个地方写一遍。
// scriptCard 标明行动归属：'act'/'agenda' 显示在牌桌剧本区；'enemy'/'location' 只喂 AI 计划，
// 牌桌不渲染。真正执行仍只走 legalMoves/validateMove。



// ---------------------------------------------------------------------------
// 给 AI 的局面描述
// ---------------------------------------------------------------------------


// Phase 6（6d-3）：战斗 / 躲避搬进 combat.js；依赖在这里一次性注入（函数声明已提升，可直接引用）。
const { doFight, doEvade } = createCombat({
  ...commonDeps,
  afterEvade,
  attackStyle,
  canDisengage,
  captureTableState,
  enemyHealth,
  enemyStatMods,
  hiddenFightBlocked,
  litaAuraAt,
  moveInvestigatorTo,
  payActionCost,
  sealRevealedChaosToken,
})

// 批次 3（12103）：「花费资源后」窗口的唯一派发点（队伍里没有监听者时不付窗口开销）。
setResourcesSpentHook((state, inv, amount) => {
  if (!hasWindowListener(state, 'resourcesSpent')) return
  reactionWindow(state, 'resourcesSpent', { when: 'resourcesSpent', seat: inv.seat, amount,
    location: inv.location }, state._resolution?.events || [])
})

// Phase 6（6d-4）：打牌 / 调查搬进 actions.js；依赖一次性注入。
function defeatInvestigatorWithTrauma(state, inv, mental, events) {
  inv.defeated = true
  inv.defeatCause = 'card'
  if (mental) addTrauma(state, inv.seat, 'mental', mental, events)
  eliminateInvestigator(state, inv, events)
  checkOutcome(state, events)
}

function eventPlayChoices(state, inv, { from = 'hand', traits = [], exclude = null } = {}) {
  if (!inv || inv.defeated || inv.resigned || playTypeBlocked(state, inv, 'event') || cannotPlayTypes(inv, state).has('event')) return []
  return [...new Set(inv[from])].filter(code => {
    const def = cardDef(code)
    const access = playAccess(code)
    return def?.type === 'event' && def.name !== cardDef(exclude)?.name
      && !isWeaknessCard(def) && runtimeCardAvailable(state, inv, code)
      && !access.reactionOnly && (!access.onlyFromDiscard || from === 'discard')
      && (!traits.length || traits.some(trait => def.traits?.some(value => value.toLowerCase() === trait)))
      && !cardPlayBlockedReason(state, inv, def)
      && lolaCanUseCard(inv, code)
      && scenarioBehavior(state).canPlayCard?.(state, inv, def) !== false
      && !playConditionError(state, inv, code, playConditionHelpers(state))
      && playCost(state, inv, def) <= availableResources(inv)
      && normalActionsLeft(inv) >= (Number(descriptorOfKind(code, 'played')?.cost?.action) || 0)
  })
}

// 2026-10-25 第七轮修复 05235：不经过「弃牌堆顶/playableFromDiscard」限制，强制从弃牌堆打出事件。
export function playCardFromDiscardForced(state, seat, code, events, options = {}) {
  const inv = state.investigators[seat]
  if (!inv || !cardDef(code) || !Array.isArray(inv.discard) || !inv.discard.includes(code)) return false
  const index = inv.discard.indexOf(code)
  splicePlayerDiscard(inv, index, 1)
  inv.hand.push(code)
  if (options.discount) inv.playDiscount = (inv.playDiscount || 0) + options.discount
  // 2026-10-25 第七轮修复 05320：用「手牌张数是否减少」判定是否真的打出；
  // 手里还有同名第二张时 includes(code) 会误判为未打出。
  const handAfterPush = inv.hand.length
  doPlay(state, seat, code, events, false)
  if (inv.hand.length >= handAfterPush) {
    // 未实际打出：撤回临时 push 的那一张并退回弃牌堆。
    const at = inv.hand.lastIndexOf(code)
    if (at >= 0) spliceHand(inv, at, 1)
    discardPlayerCards(state, inv, code)
    return false
  }
  if (options.exileAfter !== false) {
    // 结算后从实际落点移出游戏（卡面：「该事件结算后，将其从游戏中移除」）。
    for (const pile of [inv.discard, inv.deck, inv.hand]) {
      const at = pile.indexOf(code)
      if (at >= 0) pile.splice(at, 1)
    }
    state.removedFromGame ||= []
    if (!state.removedFromGame.includes(code)) state.removedFromGame.push(code)
    info(state, events, `${inv.name} 的「${cardName(code)}」结算后从游戏中移除。`)
  }
  return true
}

// 2026-10-25 第七轮修复 05319：从另一名调查员手牌打出卡牌（由本调查员控制/付费）。
export function playCardFromOtherHandForced(state, seat, fromSeat, code, events, { noAction = false } = {}) {
  const actor = state.investigators[seat]
  const owner = state.investigators[fromSeat]
  if (!actor || !owner || !Array.isArray(owner.hand) || !owner.hand.includes(code)) return false
  const def = cardDef(code)
  if (!def || isWeaknessCard(def)) return false
  spliceHand(owner, owner.hand.indexOf(code), 1)
  actor.hand.push(code)
  const previousControl = state._playedUnderControl
  state._playedUnderControl = { seat, fromSeat, code }
  const copiesBefore = actor.hand.filter(card => card === code).length
  let played
  try {
    played = doPlay(state, seat, code, events, false, noAction)
  } finally {
    if (previousControl === undefined) delete state._playedUnderControl
    else state._playedUnderControl = previousControl
  }
  if (!played && actor.hand.filter(card => card === code).length >= copiesBefore) {
    const at = actor.hand.lastIndexOf(code)
    if (at >= 0) spliceHand(actor, at, 1)
    owner.hand.push(code)
    return false
  }
  return true
}

const { doPlay, doInvestigate } = createActions({
  ...commonDeps,
  assetReplacementPlans,
  hauntedAfterFail: (...args) => hauntedApi().resolveAfterFailedAction(...args),
  afterEvade,
  attachmentTargets,
  awardLocationVictory,
  charlesPayCandidate,
  chooseEnemyFrom,
  consumeItemDiscountAtLocation,
  consumePlayThreatResources,
  disposePlayedEvent,
  engagedWithClueBlocker,
  clueBlockerName,
  entersPlayEffect,
  investigateBonus,
  nextInstanceId,
  playAccess,
  enforceAssetSlotCapacity: (...args) => createAssetsApi().enforceAssetSlotCapacity(...args),
  replaceAssets,
  sealChaosToken,
  campaignApplyPlayCost,
  campaignPlayCostPreview,
  withEffectCode,
})

// Phase 6（6d-5）：补给阶段 / 密谋揭示搬进 phases.js；依赖一次性注入。
const { upkeepPhase, runAgendaReveal } = createPhases({
  openAbilityWindow,
  ...commonDeps,
  defeatAll,
  discardHandTo,
  discardUntilEnemyTrait,
  eliminateInvestigator,
  exploreOnlyActionBonus,
  firstAliveSeat,
  getHandSize,
  phaseBeginningWindow,
  runAgendaForced,
  runEnemyRoundEnd,
  runLocationRoundEnd,
  runThreatEndTurn,
  campaignDiscardOnYourOwn,
})

// Phase 6（6d-6）：合法行动枚举 / 校验搬进 moves.js；外部仍然从 engine.js 取这两个名字。
export const { legalMoves, validateMove } = createMoves({
  canEquip,
  descriptorUsable,
  ...commonDeps,
  LITA_CHANDLER_CODE,
  META,
  actingSeats,
  actionCost,
  actionKind,
  isSpellAction,
  restrictedKindOfMove,
  activeHiddenRules,
  assetReplacementPlans,
  availableThreatAbilities,
  canAdvanceWithClues,
  canAdvanceOptionalAct: (...args) => createActAgendaApi().canAdvanceOptionalAct(...args),
  canAffordAbility,
  canParleyCultist,
  canUseExtraEvade,
  cannotTriggerFreeAbility,
  cardPlayBlockedReason,
  charlesPayCandidate,
  choiceError,
  choiceMoves,
  controlledAbilityCards,
  costPreviewSuffix,
  decisionSeat,
  drawBlocked,
  enumerateTargets,
  groupClues,
  hasHiddenCard,
  hasPlayedEventsToDeckTop,
  hiddenFightBlocked,
  hiddenRule,
  hubLegalMoves,
  investigatorEntryError,
  isCardAvailable,
  limitUsed,
  litaUncontrolled,
  locationAbilityAvailable,
  movementError,
  normalActionsLeft,
  normalizedSlots,
  playAccess,
  playConditionError,
  playConditionHelpers,
  resolveTarget,
  stateCompatibilityError,
  campaignPlayCostPreview,
  tomeActionEligible,
  validateHubMove,
})

// Phase 6（6d-2）：状态描述搬进 describe.js（纯投影 + 依赖注入）。
const describeApi = createDescribeState({
  ...commonDeps,
  describeTeamParticipation,
  actingSeats,
  legalMoves,
  actObjectiveContext,
  enemyIsAloof,
  investigatorTraits,
  totalDoom,
  agendaDoom,
  investigatorParticipation,
  investigatorAssigned,
  decisionSeat,
  describeFreeAbilities,
  describePrey,
  enemyHealth,
  narrativeLogTexts,
  scriptActionHints,
  stripLabel,
  actionPreview,
  enemyCanOpportunityAttack,
  abilityUsage,
})
export const describeState = describeApi.describeState
// 观察分段：body 是局势、tail 是决策块。Mod 入口用它在两段之间插入【决策资料】JSON，
// 让「推进条件 / 敌人 / 借机攻击 / 可执行行动」落在提示词末尾（见 index.js 的 describeState）。
export const describeParts = describeApi.describeParts

// 2026-10-28：AI 专用战斗/躲避预估（combat-odds.js）。只被 src/ai/ai-context.js 读取——
// 不进 viewState / legalMoves / actionPreview，牌桌与浏览器拿不到，避免「AI 看到的概率」
// 变成玩家界面上没实现的提示。
let combatOddsImpl = null
function combatOddsApi() {
  combatOddsImpl ||= createCombatOdds({ ...commonDeps, abilityOfMove, enemyHealth })
  return combatOddsImpl
}
export function combatOdds(...args) { return combatOddsApi()(...args) }

// 第四循环P2.1：闹鬼原语的核心在 haunted.js；数据规范化与读取是纯函数直接导入，
// 需要窗口/询问/剧本钩子的部分在这里惰性装配（依赖表在模块顶层立即求值）。
// 第 2 步 P2.8：绑定（场外集合/检索/洗回/收回）。随机只走 randomValue（洗回牌库，
// 由调用方把 state 传进来），因此工厂本身不需要 state。
let bondedImpl = null
function bondedApi() {
  bondedImpl ||= createBonded({ ALL_CARDS, cardName, info })
  return bondedImpl
}

let hauntedImpl = null
function hauntedApi() {
  hauntedImpl ||= createHaunted({ reactionWindow, requestChoice, scenarioBehavior, cardDef })
  return hauntedImpl
}

// 第 5 步 M1 调查员批次（P6）：直觉牌库与资源寄存的工厂（惰性装配，依赖 commonDeps 里的读点）。
let hunchDeckImpl = null
function hunchDeckApi() {
  hunchDeckImpl ||= createHunchDeck({
    cardDef, cardName, info, newCardInstance, randomValue, registeredEntry, requestChoice, shuffle, reactionWindow,
  })
  return hunchDeckImpl
}

let resourceBankImpl = null
function resourceBankApi() {
  resourceBankImpl ||= createResourceBank({
    cardName, info, requestChoice,
    onResourcesGained: (state, inv, amount, events, source) => reactionWindow(state, 'resourcesGained', {
      when: 'resourcesGained', seat: inv.seat, location: inv.location, amount,
      ...(source ? { source } : {}),
      prompt: `${inv.name} 获得了 ${amount} 点资源。`,
    }, events, { allowNested: true }),
  })
  return resourceBankImpl
}

// 2026-10-27：「如同手牌」通道原语（play-channels.js）。依赖都是 commonDeps 里的读点；
// 工厂惰性装配，窗口/validate/dispatch 都通过上面的 playChannels 门面调用。
let playChannelsImpl = null
function playChannelsApi() {
  playChannelsImpl ||= createPlayChannels({
    investigatorBlanked: investigatorTextBlanked,
    reactionWindow,
    cardDef,
    cardName,
    registeredEntry,
    hunchDeck,
    isCardAvailable,
    isWeaknessCard,
    isWeaknessCode,
    runtimeCardAvailable,
    lolaCanUseCard,
    cannotPlayTypes,
    playAccess,
    cardPlayBlockedReason,
    // assets 门面在本文件后部才初始化，这里用转发函数包一层，避免 TDZ。
    hasPlayedEventsToDeckTop: (...args) => hasPlayedEventsToDeckTop(...args),
    topDiscardEvent: (...args) => topDiscardEvent(...args),
    leaveAsset: (...args) => leaveAsset(...args),
    info,
    unique,
  })
  return playChannelsImpl
}

// 2026-10-28：地点特性原语（location-traits.js）。只依赖注册表与卡面定义；
// 工厂惰性装配，地点/幕密谋/开局与 scenarioRuntime 都通过上面的 locationTraits 门面调用。
let locationTraitsImpl = null
function locationTraitsApi() {
  locationTraitsImpl ||= createLocationTraits({ registeredEntry, cardDef })
  return locationTraitsImpl
}

// 2026-10-28：调试控制台（CONTRACT §3；v1.1 追加批次见 §10）。惰性装配的原因同其它工厂：
// 依赖里的 startScenario / spawnEnemy / defeatEnemy / info / locName / syncClues 等都在本文件
// 后部用函数声明定义，模块顶层立即求值会 TDZ；调用发生在对局/校验里，初始化顺序不受影响。
let debugImpl = null
function debugApi() {
  debugImpl ||= createDebugExecutor({
    campaignGraph,
    campaignManifestFor,
    startScenario,
    spawnEnemy,
    defeatEnemy,
    // v1.1（契约 §10.1）：抽牌 / 传送 / 揭示 / 败退检查 / 地点查询。
    drawCards,
    relocateInvestigator,
    revealLocation,
    checkDefeated,
    locationExists,
    info,
    locName,
    cardName,
    syncClues,
    awardExperience,
    finishScenario,
    advanceAct,
    advanceAgenda,
    drawEncounter,
    newPlayerAssetInstance,
  })
  return debugImpl
}

// Phase 6（6d-12）：技能检定主流程搬进 tests.js。
// 用惰性装配的原因：performTest 被多个 api 依赖表引用，而那些表在模块顶层立即求值；
// 若这里用 const 初始化会 TDZ（Cannot access 'performTest' before initialization）。
// 函数声明 + 首次调用装配，既保持 hoisting，也保证依赖在运行时才解析。
let performTestImpl = null
export function performTest(state, seat, skill, difficulty, options = {}) {
  performTestImpl ||= createPerformTest({
    abilityApi,
    checkOutcome,
  ...commonDeps,
  descriptorSources,
  // 窗口守卫要能看见「场上非玩家实体」的监听者（沉睡达贡这类敌人卡的 testEnds 强制能力），
  // 只看玩家来源会把整个窗口关掉。
  nonPlayerAbilitySources,
  activeHiddenRules,
  applyFreeTriggers,
  applySkillOnSuccess,
  applyTokenFx,
  codexSealedElderSign,
  commitIcons,
  elderSignEffect,
  hasHiddenCard,
  hiddenDefinition,
  hiddenRule,
  hiddenCommitLimitReached,
  noteHiddenCommit,
  isChargeAsset,
  minhCommitWildBonus,
  pendingTestResult,
  removeHiddenMarker,
  resolveSpecialToken,
  returnChaosToken,
  summarizeTestResult,
  campaignBeforeChaosReveal,
  campaignFailedTestWindow,
})
  return performTestImpl(state, seat, skill, difficulty, options)
}

// P7《暗潮之下》第八章：并行幕（07316/07317/07318「深海之城」v.I/II/III）。
// 叶子模块只读/纯数据结构；运行时写入口在 scenario-runtime 的 api.scenario.*。
// 没有 state.parallelActs 时 actsInPlay 退化为 [当前幕]，旧剧本/旧 replay 零变化。
export {
  parallelActs, actsInPlay, findParallelAct, appendParallelAct, removeParallelAct,
  addActToVictory, completeParallelAct, checkParallelActObjectives, resolveActCompletion,
} from './parallel-acts.js'

// Phase 6（6d-13）：剧本运行时搬进 scenario-runtime.js；同样用惰性装配（依赖表在顶层立即求值）。
let scenarioRuntimeImpl = null
export function scenarioRuntime(state, events, testSource = null) {
  scenarioRuntimeImpl ||= createScenarioRuntime({
  abilityApi,
  canMoveTo,
  clearEnemyAssetHost,
  canSpendClues,
  hasWindowListener,
  mechanicsEntryError: (state, seat, destination) => investigatorEntryError(state, destination, seat)
    || movementError(state, state.investigators[seat], destination, { vehicle: true }),
  resolveEnemyPhaseOf: (...args) => turnApi().resolveEnemyPhaseOf(...args),
  // P7 TDC 11706/11707：内容层「额外执行一次巡逻」的读点（与敌人阶段同一个 patrolMove 实现）。
  runEnemyPatrol: (state2, enemy, events2 = []) => turnApi().runEnemyPatrol(state2, enemy, events2),
  // 第 2 步 P2.12：异端者多面/放逐（deps 注入卡面定义与胜利区结算）。
  flipEnemyFace: (state2, enemy, nextCode, deps) => flipEnemyFace(state2, enemy, nextCode, { ...deps, defOf: code => enemyDef(code), reactionWindow }),
  replaceEnemyLeaveDestination,
  returnBondedEnemyAttachments,
  banishEnemyToVictory: (state2, enemy, deps) => {
    if (!deps.skipLeaveReplacement && state2.enemies.includes(enemy) && replaceEnemyLeaveDestination(state2, enemy, deps.events)) {
      discardEnemyCard(state2, enemy, deps.events, { destinationReplaced: true })
      return true
    }
    returnBondedEnemyAttachments(state2, enemy)
    clearEnemyAssetHost(state2, enemy)
    return banishEnemyToVictory(state2, enemy, { addVictory, ...deps })
  },
  // 2026-10-25 本循环修复 05294/05312：遭遇弃牌堆就地结算显现（不经过抽牌窗口）。
  replayEncounterRevelation,
  enemyFace: enemy => faceOf(enemy),
  enemyFaces: enemy => enemyFacesOf(enemy),
  ...commonDeps,
  // 2026-11-13 P1-13：内容层 api.moveCard 依赖（规格归一在 deck-ops#moveCardTo，events 由运行时注入）。
  moveCardTo,
  // TIC 捕获/押送：剧本运行时把 api.scenario.capture/freeCaptured 转发到 capture.js 的唯一写入口。
  captureSeat,
  freeCapturedSeat,
  addBasicWeakness,
  drawSetAsideWeakness,
  // 2026-10-25 第五轮：剧情资产附属到敌人 / 地点当前帷幕读点。
  attachCardTo: (...args) => attachCardTo(...args),
  entityModifierTotal,
  addToExplorationDeck,
  addYigsFury,
  advanceAgenda,
  advanceAgendaTo,
  // P7 幕/议程牌库操作（Harper 07060 的「营救」装进下一格幕牌库、flashback 的替代幕）。
  setActDeckCards,
  setAgendaDeckCards,
  // P7：跳过当前幕背面直接推进（07232b「直接推进到场景2a，不结算1b」）。
  advanceActDirectly,
  // P7（《暗潮之下》幕背面布置）：把「Victory X 且无线索」的地点加入胜利区。
  awardLocationVictory,
  healDamageFrom,
  buildExplorationDeck,
  campaignCardChange,
  doInvestigate,
  doFight: (...args) => doFight(...args),
  performImmediateAction: (...args) => performImmediateAction(...args),
  spendAction,
  checkSupplies,
  crossOffSupply,
  checkAssetDefeated: apiMiscDeps.checkAssetDefeated,
  defeatAll,
  discardEnemyCard,
  discardUntilEnemy,
  discardUntilEnemyTrait,
  discardUntilEnemyFromEncounter,
  doExplore,
  doPlay,
  doomCards,
  searchDeck,
  drawMadnessWeakness,
  eliminateInvestigator,
  enemyCannotAttack,
  enemyHealth,
  // Phase 7（第 116 轮）：条目要写「揭示的混乱标记」日志时用同一份中文标记名，避免复制标签表。
  tokenLabel,
  preyTarget,
  ruleCodeForOriginal,
  expeditionLeaderSeat,
  flipLocationFace,
  flipScenarioLocation,
  isSpectralLocation,
  spectralFaceOf,
  buildTarotDeck,
  chooseTarot,
  discardDrawnTarot,
  drawTarot,
  shuffleTarotIntoDeck,
  tarotInfo,
  tarotOrientation,
  tarotRemaining,
  grantSupplies,
  groupPayment,
  hasSupply,
  hunterStep, enemyZoneApi, enemyOutcomePublicApi,
  resolveHunterMove, resolveHunterMoves,
  investigateTest,
  isPoisoned,
  moveRelicOfAges,
  poisonInvestigator,
  privateInfo,
  recordVengeance,
  relicOfAges,
  relicOfAgesLocation,
  removeLocation,
  scenarioAssetPlayError,
  setExpeditionLeader,
  spawnStoryAsset,
  spawnStoryEnemy,
  stepToward,
  resolveHaunted: (...args) => hauntedApi().resolveHaunted(...args),
  grantHaunted: (...args) => hauntedApi().grantHaunted(...args),
  clearHauntedGrants: (...args) => hauntedApi().clearHauntedGrants(...args),
  hauntedAbilitiesAt,
  isLocationHaunted,
  // 第 2 步 P2.2：第二遭遇牌堆的纯数据操作（建堆/加牌/洗回/弃牌/公开读数）与抽牌管线。
  addToExtraEncounterDeck,
  discardFromExtraEncounterDeck,
  discardTopOfExtraEncounterDeck,
  extraEncounterDeckInfo,
  extraEncounterDecksInfo,
  setExtraEncounterDeck,
  shuffleIntoExtraEncounterDeck,
  drawExtraEncounter: (...args) => drawExtraEncounter(...args),
  suppliesAtLocation,
  suppliesFor,
  vengeancePoints,
  yigsFury,
  // P8（M3 食梦者）：隐私手牌（Hidden 遭遇卡）的读写入口。之前只有引擎内部/旧条目直写
  // `inv.hiddenCards`，内容层（whereTheGodsDwell 的 5 形态奈亚拉托提普）无法经 api 结算；
  // 这里把 hidden-rules 的四个函数注入 scenarioRuntime，内容层统一走 `api.hiddenCards.*`。
  placeHiddenCard,
  discardHiddenCard,
  hasHiddenCard,
  removeHiddenMarker,
})
  return scenarioRuntimeImpl(state, events, testSource)
}

// Phase 6（6d-14）：弱点结算搬进 weakness.js；同样惰性装配（依赖表在顶层立即求值）。
let resolveWeaknessImpl = null
function drawSetAsideWeakness(state, seat, code, events) {
  const inv = state.investigators[seat]
  const pile = state.scenarioZones?.setAside
  const index = pile?.indexOf(code) ?? -1
  const definition = cardDef(code)
  if (!inv || inv.defeated || inv.resigned || index < 0 || !definition || !isWeaknessCode(code)) return false
  pile.splice(index, 1)
  const name = cardName(code)
  const hidden = !!definition.hidden
  info(state, events, hidden ? `⚠️ ${inv.name} 从搁置区抽到了一张隐私弱点。`
    : `⚠️ ${inv.name} 从搁置区抽到了弱点「${name}」。`)
  presentWeaknessDraw(state, inv, definition, events, { hidden, name })
  resolveWeakness(state, inv, definition, events, [])
  return true
}

function resolveTekeliWeakness(state, seat, code, events, options = {}) {
  const inv = state.investigators[seat]
  const def = cardDef(code)
  if (!inv || !def || !registeredEntry(code)?.flags?.tekelili) return false
  info(state, events, `⚠️ ${inv.name} 抽到了弱点「${cardName(code)}」。`)
  presentWeaknessDraw(state, inv, def, events, {
    name: cardName(code), tekeli: true, fromTekeliDeck: true,
    tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }),
  })
  resolveWeakness(state, inv, def, events, [], options)
  return code
}

function resolveTekeliTop(state, seat, events, options = {}) {
  if (!state.investigators[seat]) return false
  const code = tekeliDraw(state)
  return code ? resolveTekeliWeakness(state, seat, code, events, options) : false
}

function returnTekeliFromDeck(state, seat, count, { shuffleIntoTekeli = false } = {}) {
  const inv = state.investigators[seat]
  if (!inv || !Number.isSafeInteger(count) || count < 1) return []
  const start = Math.max(0, inv.deck.length - count)
  const returned = inv.deck.slice(start).filter(code => registeredEntry(code)?.flags?.tekelili)
  const remaining = [...inv.deck.slice(0, start), ...inv.deck.slice(start).filter(code => !registeredEntry(code)?.flags?.tekelili)]
  if (shuffleIntoTekeli) returnTekeliToShuffledDeck(state, returned)
  else for (const code of returned) tekeliReturn(state, code, { destination: 'bottom' })
  inv.deck = replacePlayerZoneCards(state, inv, shuffle(remaining, () => randomValue(state)), 'shuffle')
  return returned
}

function resolveWeakness(state, inv, def, events, texts, options) {
  resolveWeaknessImpl ||= createWeakness({
  ...commonDeps,
  assetCannotLeavePlay,
  farthestLocationsFor,
  replaceAssets,
  sealChaosToken,
  weaknessDescriptor,
  weaknessProfile,
  weaknessUpgradeCode,
})
  const hidden = def.hidden || registeredEntry(def.code)?.hiddenEnemyInHand || isHiddenPlayerWeakness(def.code)
  return withCardOutcomeAudio(state, events, !hidden, () => resolveWeaknessImpl(state, inv, def, events, texts, options))
}

// 第 122 轮（第 4 批收尾）：`player-effects.js` 已删除——原先按 effect.type 分派的
// 单卡逻辑全部搬进各自条目（02115 / 02232 / 02014 / 02261 / 02302 / 02309 / 02012 等），
// 通用部分走 api.cancelHarm / cancelEncounterDraw / recallCommittedSkill / searchDeckIntoPlay。

// Phase 6（6d-16）：能力执行搬进 ability-exec.js；惰性装配（部分依赖表在顶层立即求值）。
let abilityExecution = null
function abilityExec() {
  abilityExecution ||= createAbilityExecution({
  ...commonDeps,
  abilityApi,
  markLimitUsed,
  applyAbilityTarget,
  assetReplacementPlans,
  autoEvadeNonElite,
  blankEnemy,
  damagedTargetsAtLocation,
  dealDamageAll,
  dealDamageExhausted,
  decideSeatFor,
  descriptorSources,
  descriptorUsable,
  descriptorsInEntry,
  discardChosenCards,
  discardLocked,
  discardableHandCards,
  effectDefinitionError,
  healDamageAtLocation,
  investigateForResources,
  nonPlayerAbilitySources,
  normalizeCostValues,
  noteUnknownWindow,
  rechargeAsset,
  reloadAmmo,
  shuffleIntoEncounter,
  windowLabelOf,
})
  return abilityExecution
}
function doAbility(state, seat, assetId, index, targetId, choice, events, ownerSeat = null) {
  // 2026-10-25 第七轮修复 05196：透传 ownerSeat（同地点队友的 teamActivatable 支援由本调查员激活）。
  return abilityExec().doAbility(state, seat, assetId, index, targetId, choice, events, ownerSeat)
}
function openAbilityWindow(state, when, context, events, opts) {
  // 2026-10-25：必须把 opts（allowNested）透传给能力层实现；否则 reactionWindow 的
  // cardCancelled 嵌套放行在中间 wrapper 处丢失，黛安娜 05004 的真实取消路径仍不触发。
  return abilityExec().openAbilityWindow(state, when, context, events, opts)
}
function effectError(state, inv, effect) {
  return abilityExec().effectError(state, inv, effect)
}

// Phase 6（6d-17）：战役流程搬进 campaign-flow.js。
// 用函数声明 + 惰性装配：这些函数被多个依赖表在模块顶层引用，const 解构会 TDZ。
let campaignFlowImpl = null
function campaignFlowApi() {
  campaignFlowImpl ||= createCampaignFlow({
  ...commonDeps,
  ALL_INVESTIGATORS,
  CHAOS_BAGS,
  pallidMaskCode,
  ScenarioRestarted,
  addLitaToCampaign,
  applyCampaignEffect,
  applyResolutionResults,
  awardExperience,
  campaignCardChange,
  campaignGraph,
  campaignManifestFor,
  endCampaign,
  enterCampaignNode,
  initializeChaosBag,
  introduction,
  originalCardCode,
  resolutionStory,
  runInterlude,
  runMulligans,
  refreshArcaneResearch,
  settleExiledCards,
  startScenario,
  updateCampaignStatus,
  walkCampaign,
})
  return campaignFlowImpl
}
function progressCampaign(...args) { return campaignFlowApi().progressCampaign(...args) }
function restartScenario(...args) { return campaignFlowApi().restartScenario(...args) }
function reopenReplacementPreparation(...args) { return campaignFlowApi().reopenReplacementPreparation(...args) }
export function finishScenario(...args) { return campaignFlowApi().finishScenario(...args) }
function applyResolutionEffects(...args) { return campaignFlowApi().applyResolutionEffects(...args) }
function addTrauma(...args) { return campaignFlowApi().addTrauma(...args) }
function applyDefeatTrauma(...args) { return campaignFlowApi().applyDefeatTrauma(...args) }

// Phase 6（6d-18）：建局流程搬进 setup.js。函数声明 + 惰性装配，保持所有调用点与导出不变。
let setupImpl = null
function setupApi() {
  setupImpl ||= createSetup({
  returnAllBonded: (...args) => returnAllBonded(...args),
  ...commonDeps,
  ALL_INVESTIGATORS,
  CARD_CODE,
  CHAOS_BAGS,
  CLASS_COLOR,
  CLASS_EMOJI,
  DERIVED_STATE_KEYS,
  META,
  PLAYABLE_INVESTIGATORS,
  SELECTABLE_INVESTIGATORS,
  RULES_VERSION,
  SCENARIOS,
  STATE_SCHEMA_VERSION,
  TOKEN_LABEL,
  allCardDefs,
  buildDeck,
  buildDeckFromList,
  campaignManifestFor,
  canSelectInvestigator,
  consumeStartingAdjustments,
  corePlayerPool,
  embeddedCardDefs,
  executeCommand,
  expeditionLeaderSeat,
  firstAliveSeat,
  hashSeed,
  initialHubScenarioMoves,
  initializeChaosBag,
  introduction,
  legalMoves,
  openAbilityWindow,
  randomUUID,
  registerCampaignInvestigator,
  registerCampaignScenarios,
  relicOfAges,
  resolveAgendaDoomThresholds,
  resolveTransaction,
})
  return setupImpl
}
// setupApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function makeInvestigator(...args) { return setupApi().makeInvestigator(...args) } export function drawOpeningHand(...args) { return setupApi().drawOpeningHand(...args) } export function buildInvestigatorsDeck(...args) { return setupApi().buildInvestigatorsDeck(...args) }
export function prepareInvestigator(...args) { return setupApi().prepareInvestigator(...args) } export function refreshStateResources(...args) { return setupApi().refreshStateResources(...args) } export function unknownCardCodes(...args) { return setupApi().unknownCardCodes(...args) }
export function syncRuntimeCardTable(state) { return setupApi().syncRuntimeCardTable(state) }
export function createGameState(...args) { return setupApi().createGameState(...args) } export function pickAiInvestigator(...args) { return setupApi().pickAiInvestigator(...args) } export function startScenario(...args) { return setupApi().startScenario(...args) }
export function scenarioStartLocation(...args) { return setupApi().scenarioStartLocation(...args) } export function setupScenarioLocations(...args) { return setupApi().setupScenarioLocations(...args) } export function setupScenarioEnemies(...args) { return setupApi().setupScenarioEnemies(...args) }
export function setupScenarioDecks(...args) { return setupApi().setupScenarioDecks(...args) } export function setupChaosBag(...args) { return setupApi().setupChaosBag(...args) }

// Phase 6（6d-19）：行动分派搬进 dispatch.js；函数声明 + 惰性装配，保持导出与调用点不变。
let dispatchImpl = null
function dispatchApi() {
  dispatchImpl ||= createDispatch({
    ...commonDeps,
  getCurrentActionKind: () => currentActionKind,
  setCurrentActionKind: value => { currentActionKind = value },
  setCurrentSpellAction: value => { currentSpellAction = value === true },
  setCurrentRestrictedKind: value => {
    currentRestrictedKind = value ?? null
    // 法术 kind 与既有全局标志保持同步（第四循环读点不变）。
    currentSpellAction = value === 'spell'
  },
  ALL_INVESTIGATORS,
  ScenarioRestarted,
  actionCost,
  actionKind,
  isSpellAction,
  restrictedKindOfMove,
  advanceInvestigator,
  buildDeck,
  buildDeckFromList,
  captureTableState,
  campaignDiscardOnYourOwn,
  chooseAttack,
  corePlayerPool,
  availablePlayerPool,
  currentActionKind,
  doAbility,
    doEntityAbility: (...args) => doEntityAbility(...args),
    prepayEntityAbility: (...args) => abilityExec().prepayEntityAbility(...args),
  doBreakDoor,
  doDiscardThreat,
  doDraw,
  doDrawCultist,
  doEndTurn,
  doEngage,
  doEvade,
  doExplore,
  doFight,
  performTest,
  doFreeAction,
  doHiddenAction,
  doInterruptRitual,
  doInvestigate,
  doLocationAbility,
  doMove,
  doParley,
  doParleyCultist,
  doParleyLita,
  doPayDebt,
  doPlay,
  doPurgeThreat,
  doResource,
  doSacrificeLita,
  doSearchIzzie,
  doShortcutMove,
  doDetachLocationAttachment,
  endCampaign,
  // 2026-10-28 调试控制台（CONTRACT §3）：executeCommand 在 inHub 之前分发到它。
  executeDebugMove: (...args) => debugApi().executeDebugMove(...args),
  finishUpgradeDraft,
  hubActingSeats,
  hubPendingSeats,
  initialHubPreparation,
  legalMoves,
  makeInvestigator,
  normalActionsLeft,
  payAndAdvanceAct,
  opportunityAttackEnemies,
  playCost,
  progressCampaign,
  recommendUpgrade,
  registerCampaignInvestigator,
  reopenReplacementPreparation,
  resolveTransaction,
  runInterlude,
  runMulligans,
  selectInitialHubScenario,
  stagePurchase,
  startScenario,
  syncRuntimeCardTable,
  unpaidExtraActionThreats,
  validateMove,
})
  return dispatchImpl
}
// dispatchApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function applyMove(...args) { return dispatchApi().applyMove(...args) } export function executeCommand(...args) { return dispatchApi().executeCommand(...args) }
export function executeAction(...args) { return dispatchApi().executeAction(...args) }
export function executeHubMove(...args) { return dispatchApi().executeHubMove(...args) } export function applyMoveUnchecked(...args) { return dispatchApi().applyMoveUnchecked(...args) }

// Phase 6（6d-20）：遭遇牌与窗口搬进 encounter.js；惰性装配保持调用点与导出。
let encounterImpl = null
function encounterApi() {
  encounterImpl ||= createEncounter({
  ...commonDeps,
  ALL_ENEMIES,
  ALL_TREACHERIES,
  // 收尾玩家窗口里的快速卡：与 legalMoves / validateMove 共用同一份判定。
  actionCost: (...args) => actionCost(...args),
  actPlacesLocationForEmptySpawn,
  canAffordAbility,
  cannotTriggerFreeAbility,
  chooseAmong,
  controlledAbilityCards,
  descriptorReactionSpec,
  descriptorSources,
  descriptorUsable,
  descriptorsForWindow,
  concealedDamageTargets: (...args) => createHarmThreatApi().concealedDamageTargets(...args),
  doAbility,
  doFreeDescriptor,
  doPlay: (...args) => doPlay(...args),
  evaluateCriteria,
  isAutomaticReward,
  legalMoves: (...args) => legalMoves(...args),
  limitUsed,
  openAbilityWindow,
  placeLocationForEmptySpawn,
  playConditionError,
  playConditionHelpers,
  playReactionCard,
  playerWindowLabel,
  resolveTreachery,
})
  return encounterImpl
}
// encounterApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function drawEncounter(...args) { return encounterApi().drawEncounter(...args) } export function drawExtraEncounter(...args) { return encounterApi().drawExtraEncounter(...args) } export function replayEncounterRevelation(...args) { return encounterApi().replayEncounterRevelation(...args) } export function reactionWindow(...args) { return encounterApi().reactionWindow(...args) } export function triggerReaction(...args) { return encounterApi().triggerReaction(...args) }
export function playerWindow(...args) { return encounterApi().playerWindow(...args) }

// Phase 6（6d-21）：移动与位置搬进 movement.js；惰性装配保持调用点与导出。
let movementImpl = null
function movementApi() {
  movementImpl ||= createMovement({
  ...commonDeps,
  applyPenalty,
  discardBarricades,
  investigatorEntryError,
  locationRevealCue,
  movementError,
  payActionCost,
  processPlayerEnemyEntry,
  // 2026-10-25 第六轮修复 05036。
  reactionWindow,
})
  return movementImpl
}
// movementApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function stepToward(...args) { return movementApi().stepToward(...args) } export function distanceToInvestigator(...args) { return movementApi().distanceToInvestigator(...args) } export function investigatorMoveDestinations(...args) { return movementApi().investigatorMoveDestinations(...args) }
export function moveInvestigatorTo(...args) { return movementApi().moveInvestigatorTo(...args) } export function doShortcutMove(...args) { return movementApi().doShortcutMove(...args) } export function doDetachLocationAttachment(...args) { return movementApi().doDetachLocationAttachment(...args) } export function doMove(...args) { return movementApi().doMove(...args) }
export function moveEnemyToward(...args) { return movementApi().moveEnemyToward(...args) }
export function relocateInvestigator(...args) { return movementApi().relocateInvestigator(...args) } export function relocateEnemy(...args) { return movementApi().relocateEnemy(...args) }

// Phase 6（6d-22）：敌人与伤害原语搬进 enemies.js；惰性装配保持导出与调用点。
let enemiesImpl = null
function enemiesApi() {
  enemiesImpl ||= createEnemies({
  replaceEnemyLeaveDestination,
  bondedStore: (state, inv, code) => bondedApi().store(state, inv, code),
  ...commonDeps,
  captureTableState,
  pallidMaskCode,
  SMITE_THE_WICKED_CODE,
  addVictory, syncClues, placeDoomOnCard,
  assetPassiveData,
  assignHarm,
  cardIdentityFields,
  checkAgendaForcedEnemyDefeated,
  enemyCannotAttack,
  enemyHealthDelta,
  enemyHealthValue,
  enemyStatMods,
  newEnemyId,
  processPlayerEnemyEntry,
  releaseChaosTokens,
  triggerThreatForced,
  tryAquinnahRedirect,
})
  return enemiesImpl
}
// enemiesApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function enemyZoneApi(...args) { return enemiesApi().enemyZoneApi(...args) }
export function enemyOutcomePublicApi(...args) { return enemiesApi().enemyOutcomePublicApi(...args) }
export function prepareEnemyOutcome(...args) { return enemiesApi().prepareEnemyOutcome(...args) }
export function canDamageEnemy(...args) { return enemiesApi().canDamageEnemy(...args) }
export function enemyHealth(...args) { return enemiesApi().enemyHealth(...args) } export function enemyFightValue(...args) { return enemiesApi().enemyFightValue(...args) } export function enemyEvadeValue(...args) { return enemiesApi().enemyEvadeValue(...args) }
export function enemiesEngagedWith(...args) { return enemiesApi().enemiesEngagedWith(...args) } export function enemyAttacksAsIfEngaged(...args) { return enemiesApi().enemyAttacksAsIfEngaged(...args) } export function enemyAttack(...args) { return enemiesApi().enemyAttack(...args) } export function spawnEnemy(...args) { return enemiesApi().spawnEnemy(...args) }
export function engageEnemy(...args) { return enemiesApi().engageEnemy(...args) } export function disengageEnemy(...args) { return enemiesApi().disengageEnemy(...args) } export function defeatEnemy(...args) { return enemiesApi().defeatEnemy(...args) }
export function damageEnemy(...args) { return enemiesApi().damageEnemy(...args) } export function autoEvadeEnemy(...args) { return enemiesApi().autoEvadeEnemy(...args) } export function applyHarm(...args) { return enemiesApi().applyHarm(...args) }
export function defeatedAssetRetaliation(...args) { return enemiesApi().defeatedAssetRetaliation(...args) } export function applyDamage(...args) { return enemiesApi().applyDamage(...args) } export function applyHorror(...args) { return enemiesApi().applyHorror(...args) }
function presentCardDamage(...args) { return enemiesApi().presentCardDamage(...args) }

// Phase 6（6d-23）：地点与线索搬进 locations.js；惰性装配保持导出与调用点。
let locationsImpl = null
function locationsApi() {
  locationsImpl ||= createLocations({
  ...commonDeps,
  discardEnemyCard,
  eliminateInvestigator,
  ALL_TREACHERIES,
  relocateDestinationCode,
  assetPassiveData,
  discardBarricades,
  engagedWithClueBlocker,
  clueBlockerName,
  locationCounterTreacheries,
  locationRevealCue,
})
  return locationsImpl
}
// locationsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function flipLocationFace(...args) { return locationsApi().flipLocationFace(...args) } export function locName(...args) { return locationsApi().locName(...args) } export function locLabel(...args) { return locationsApi().locLabel(...args) } export function placeLocation(...args) { return locationsApi().placeLocation(...args) } export function flipScenarioLocation(...args) { return locationsApi().flipScenarioLocation(...args) }
export function revealLocation(...args) { return locationsApi().revealLocation(...args) } export function removeLocation(...args) { return locationsApi().removeLocation(...args) } export function syncClues(...args) { return locationsApi().syncClues(...args) }
export function placeCluesOnLocation(...args) { return locationsApi().placeCluesOnLocation(...args) } export function notifyCluesRemoved(...args) { return locationsApi().notifyCluesRemoved(...args) } export function canDiscoverClueAt(...args) { return locationsApi().canDiscoverClueAt(...args) } export function discoverClueAt(...args) { return locationsApi().discoverClueAt(...args) }
export function awardLocationVictory(...args) { return locationsApi().awardLocationVictory(...args) }
export function setLocationShroudMod(...args) { return locationsApi().setLocationShroudMod(...args) }

// ---------------------------------------------------------------------------
// createCapture 装配（TIC 捕获/押送，P7）：唯一写入口在 src/engine/capture.js。
// 读点（hidden-rules/moves/enemies/observation）直接 import capture.js 的纯函数；
// 这里只把写入口 + 其依赖注入装配起来，并导出给 scenarioRuntime 的窄接口。
// ---------------------------------------------------------------------------
let captureImpl = null
function captureApi() {
  captureImpl ||= createCapture({
    cardDef,
    cardName,
    info,
    registeredEntry,
    requestChoice,
    leadDecisionSeat,
    normalizedSlots,
    leaveAsset,
    putInHand,
    disengageEnemy,
    relocateInvestigator,
    placeLocation,
    revealLocation,
    keysAt: keysAtTarget,
    transferKey,
    scenarioBehavior,
    scenarioRuntime,
  })
  return captureImpl
}

function captureSeat(state, seat, options = {}, events = []) {
  return captureApi().captureSeat(state, seat, options, events)
}

function freeCapturedSeat(state, seat, options = {}, events = []) {
  return captureApi().freeCapturedSeat(state, seat, options, events)
}

// 外部（测试/工具/内容层装配）需要写入口时用的公开包装：语义与 api.scenario.capture 相同。
export function captureInvestigator(...args) { return captureApi().captureSeat(...args) }
export function freeCapturedInvestigator(...args) { return captureApi().freeCapturedSeat(...args) }

// 2026-10-28：地点特性原语（location-traits.js）的对外入口。
// 场景 behavior 的 api 走 scenarioRuntime（addLocationTrait/removeLocationTrait/setShroudMod），
// 这里额外导出纯函数入口，供测试、工具与后续内容复用。
export function addLocationTrait(...args) { return locationTraits.add(...args) }
export function removeLocationTrait(...args) { return locationTraits.remove(...args) }
export function syncLocationTraitLinks(...args) { return locationTraits.sync(...args) }
export function activeLocationTraitLinks(state) { return locationTraits.active(state) }
export function grantedLocationTraits(location) { return grantedTraitsOf(location) }

// Phase 6（6d-24）：检定的效果侧搬进 skill-effects.js；惰性装配保持导出与调用点。
let skillEffectsImpl = null
function skillEffectsApi() {
  skillEffectsImpl ||= createSkillEffects({
    tfaInvestigatorEffect,
    carcosaPlayerEffect,
    carcosaInvestigatorEffect,
    campaignPlayerEffect,
  ...commonDeps,
  legalMoves,
  upkeepPhase,
  doPlay,
  doInvestigate,
  doEvade,
  doFight,
  all,
  attachBarricade,
  autoEvadeNonElite,
  blankEnemy,
  chooseInvestigator,
  createEffect,
  dealDamageAll,
  dealDamageExhausted,
  defeatNonEliteEnemyAt,
  discardHandTo,
  discardRandomAsset,
  disengageAll,
  drawEnemyByTrait,
  dukeInvestigate,
  enemyForTarget,
  healDamageAtLocation,
  healHorrorNearby,
  ignoreChaos,
  investigateForResources,
  moveHorrorToInvestigator,
  moveInvestigatorTo,
  nearestEnemyByTrait,
  placeCluesOnLocation,
  rechargeAsset,
  reloadAmmo,
  researchSolution,
  scryDeck,
  searchCards,
  searchDiscard,
  shuffleIntoEncounter,
  targetedTest,
})
  return skillEffectsImpl
}
// skillEffectsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function applyTokenFx(...args) { return skillEffectsApi().applyTokenFx(...args) } export function applySkillOnSuccess(...args) { return skillEffectsApi().applySkillOnSuccess(...args) } export function makeRuntime(...args) { return skillEffectsApi().makeRuntime(...args) }

// Phase 6（6d-25）：回合与阶段推进搬进 turn.js；惰性装配保持导出与调用点。
let turnImpl = null
function turnApi() {
  turnImpl ||= createTurn({
  ...commonDeps,
  upkeepPhase,
  eliminateInvestigator,
  PREY_RANK: createCardOpsApi().PREY_RANK,
  applyThreatForced,
  checkAgenda,
  chooseAmong,
  chooseAttack,
  chooseTurn,
  distanceToInvestigator,
  exploreOnlyActionBonus,
  removeThreat,
  runAgendaForced,
  campaignBorrowedTimeTurnStart,
  useGoldPocketWatch,
  openAbilityWindow,
})
  return turnImpl
}
// turnApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function runMythos(...args) { return turnApi().runMythos(...args) } export function enemyPhase(...args) { return turnApi().enemyPhase(...args) } export function hunterStep(...args) { return turnApi().hunterStep(...args) }
export function resolveHunterMove(...args) { return turnApi().resolveHunterMove(...args) }
export function resolveHunterMoves(...args) { return turnApi().resolveHunterMoves(...args) }
export function runLocationRoundEnd(...args) { return turnApi().runLocationRoundEnd(...args) } export function runEnemyRoundEnd(...args) { return turnApi().runEnemyRoundEnd(...args) } export function runThreatEndTurn(...args) { return turnApi().runThreatEndTurn(...args) }
export function phaseBeginningWindow(...args) { return turnApi().phaseBeginningWindow(...args) } export function turnBeginningWindow(...args) { return turnApi().turnBeginningWindow(...args) } export function beginInvestigationPhase(...args) { return turnApi().beginInvestigationPhase(...args) }
export function runBetweenInvestigationPhases(...args) { return turnApi().runBetweenInvestigationPhases(...args) } export function doEndTurn(...args) { return turnApi().doEndTurn(...args) }

// Phase 6（6d-26）：揭示与描述子执行搬进 reveal.js；惰性装配保持导出与调用点。
let revealImpl = null
function revealApi() {
  revealImpl ||= createReveal({
  ...commonDeps,
  LITA_CHANDLER_CODE,
  applyAbilityTarget,
  canSpendClues,
  consumePlayThreatResources,
  descriptorCost,
  discardUntilEnemy,
  disposePlayedEvent,
  drawEnemyByTrait,
  markLimitUsed,
  nearestEnemyByTrait,
  payAbilityCost,
  removeLocation,
  resolveTarget,
  ruleCodeForOriginal,
  spawnStoryAsset,
  stepToward,
  // 2026-10-25 第五轮修复 05004：取消自动记账。
  noteCardCancelled,
  reactionWindow,
  beginCancelNoteFrame,
  cancelNoteFrameNoted,
})
  return revealImpl
}
// revealApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function resolveTreacheryEffect(...args) { return revealApi().resolveTreacheryEffect(...args) } export function runActReveal(...args) { return revealApi().runActReveal(...args) } export function runAgendaForced(...args) { return revealApi().runAgendaForced(...args) }
export function executeDescriptor(...args) { return revealApi().executeDescriptor(...args) }
export function doEntityAbility(...args) { return abilityExec().doEntityAbility(...args) }
export function doFreeDescriptor(...args) { return abilityExec().doFreeDescriptor(...args) }
export function enterOpeningHandCards(...args) { return enterOpeningHandCardsImpl(...args) }
export function bondedGroupOf(code) { return bondedApi().groupOf(code) }
export function retrieveBonded(state, inv, mainCode, options = {}) {
  return bondedApi().retrieve(state, inv, mainCode, { ...options, shuffle: options.shuffle || (list => shuffle(list, () => randomValue(state))) })
}
export function returnBonded(state, inv, mainCode, options = {}) { return bondedApi().returnToSet(state, inv, mainCode, options) }
export function returnAllBonded(state, options = {}) { return bondedApi().returnAll(state, options) }
export function bondedProjection(state) { return bondedSetProjection(state) }
// 第 2 步 P2.12：异端者多面与放逐。
export { banishEnemyToVictory, currentFaceCode, enemyCannotBeDefeated, enemyFacesOf, faceOf, flipEnemyFace }

// Phase 6（6d-28）：牌堆操作搬进 deck-ops.js；惰性装配保持导出与调用点。
let deckOpsImpl = null
function canPlayAssetSearchCandidate(state, inv, { zone, code }, options) {
  const def = cardDef(code)
  const entry = registeredEntry(code)
  return (zone === 'discard' || !playAccess(code).onlyFromDiscard)
    && !cannotPlayTypes(inv, state).has('asset') && lolaCanUseCard(inv, code)
    && !cardPlayBlockedReason(state, inv, def)
    && !playConditionError(state, inv, code, playConditionHelpers(state))
    && (!def.unique || !state.investigators.some(owner => owner.assets.some(asset => cardDef(asset.code)?.name === def.name)))
    && (options.hostIgnoresSlots || canEquip(inv, def) || assetReplacementPlans(inv, def, state).length > 0)
    && sealAvailable(state, entry) && tokenCostAvailable(state, inv, entry?.additionalTokenCost)
    && bondedPlayCostAvailable(state, inv, code)
    && (options.reservedResources || 0) <= availableResources(inv)
    && Math.max(0, playCost(state, inv, def) - (options.discount || 0)) + (options.reservedResources || 0) <= availablePlayResources(state, inv, def)
}

function canPlayNamedAsset(state, inv, options) {
  return canSearchPlayableAsset(state, inv, options.titles, { ...options, cardDef, isWeaknessCard, discardLocked: discardLocked(state, inv),
    canPlay: candidate => canPlayAssetSearchCandidate(state, inv, candidate, options) })
}

function canPlayCardAsEffect(state, inv, def, { free = false, discount = 0 } = {}) {
  if (!inv || !def || inv.defeated || inv.resigned || !['asset', 'event'].includes(def.type) || isWeaknessCard(def)) return false
  const entry = registeredEntry(def.code)
  const access = playAccess(def.code)
  if (!runtimeCardAvailable(state, inv, def.code) || access.onlyFromDiscard || access.reactionOnly
    || cannotPlayTypes(inv, state).has(def.type) || !lolaCanUseCard(inv, def.code) || cardPlayBlockedReason(state, inv, def)
    || playConditionError(state, inv, def.code, playConditionHelpers(state))
    || !sealAvailable(state, entry) || !tokenCostAvailable(state, inv, entry?.additionalTokenCost)
    || !bondedPlayCostAvailable(state, inv, def.code)) return false
  if (entry?.attachTo && !attachmentTargets(state, inv, entry.attachTo, def.code).length) return false
  if (def.type === 'asset' && !canEquip(inv, def) && !assetReplacementPlans(inv, def, state).length) return false
  if (def.unique && state.investigators.some(owner => owner.assets.some(asset => cardDef(asset.code)?.name === def.name))) return false
  const effect = playedEffect(def.code)
  if (effect && effectError(state, inv, effect)) return false
  return free || Math.max(0, playCost(state, inv, def) - discount) <= availablePlayResources(state, inv, def)
}

function deckOpsApi() {
  deckOpsImpl ||= createDeckOps({
    canPlaySearchedCard: (state, inv, def, options) => options.free
      ? canPlayCardAsEffect(state, inv, def, { free: true })
      : !playAccess(def.code).onlyFromDiscard
      && !cannotPlayTypes(inv, state).has(def.type) && lolaCanUseCard(inv,def.code)
      && !cardPlayBlockedReason(state,inv,def)
      && !playConditionError(state,inv,def.code,playConditionHelpers(state))
      && (!def.unique || !state.investigators.some(owner=>owner.assets.some(asset=>cardDef(asset.code)?.name===def.name)))
      && (def.type!=='asset' || canEquip(inv,def) || assetReplacementPlans(inv, def, state).length>0),
    enemyAttack,
    playCost,
    abilityApi,
    EFFECTS,
    aliveInvestigators,
    applyHorror,
    applyDamage,
    attachCardTo,
    canDiscardFromHand,
    cardDef,
    cardName,
    info,
    isWeaknessCard,
    leaveAsset,
    newPlayerAssetInstance,
    randomValue,
    registeredEntry,
    requestChoice,
    reactionWindow,
    scenarioBehavior,
    scenarioRuntime,
    shuffle,
    triggerReaction,
    describeCardMove,
    describeLook,
    describeSearch,
    discardLocked,
    findZoneCard,
    isThreatWeakness,
    normalizeCardMove,
    normalizeLookOptions,
    normalizeSearchOptions,
    removeThreat,
    resolveWeakness,
    capturePresentationState: state => captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }),
    campaignCardDrawReaction,
    weaknessProfile,
    // P6（食梦者）：被查找到的那张牌自己的规则（searchedCardRule）。
    discoverClueAt,
    drawEncounter,
  })
  return deckOpsImpl
}
// deckOpsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function lookZoneAdapter(...args) { return deckOpsApi().lookZoneAdapter(...args) } export function lookAt(...args) { return deckOpsApi().lookAt(...args) } export function scryDeck(...args) { return deckOpsApi().scryDeck(...args) }
export function searchDeck(...args) { return deckOpsApi().searchDeck(...args) } export function moveCardTo(...args) { return deckOpsApi().moveCardTo(...args) } export function drawCards(...args) { return deckOpsApi().drawCards(...args) }
export function discardRandomFromHand(...args) { return deckOpsApi().discardRandomFromHand(...args) } export function removeOne(...args) { return deckOpsApi().removeOne(...args) } export function removeCardByCode(...args) { return deckOpsApi().removeCardByCode(...args) }

// Phase 6（6d-29）：战役台面与幕间搬进 hub.js；惰性装配保持导出与调用点。
let hubImpl = null
function hubApi() {
  hubImpl ||= createHub({
    aliveInvestigators,
    campaignFor,
    cardName,
    info,
    randomValue,
    requestChoice,
    reactionWindow,
    shuffle,
    ALL_CARDS,
    ALL_ENEMIES,
    ALL_INVESTIGATORS,
    ALL_STORY_ASSETS,
    ALL_TREACHERIES,
    HUB_DIFFICULTIES,
    LITA_CHANDLER_CODE,
    SCENARIOS,
    actingSeats,
    applyCampaignEffect,
    availablePurchases,
    buildDeck,
    campaignCardChange,
    campaignEnding,
    campaignManifestFor,
    corePlayerPool,
    decisionSeat,
    hubInvestigatorChoices,
    hubStartingDeckReady,
    initialHubPreparation,
    initialHubScenarioMoves,
    makeInvestigator,
    progressCampaign,
    purchaseCard,
    registerCampaignInvestigator,
    replacementCandidates,
    replacementOptions,
    resolutionCheckpoint,
    upgradeRecord,
    walkCampaign,
  })
  return hubImpl
}
// hubApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function registerCampaignScenarios(...args) { return hubApi().registerCampaignScenarios(...args) } export function addLitaToCampaign(...args) { return hubApi().addLitaToCampaign(...args) } export function runInterlude(...args) { return hubApi().runInterlude(...args) }
export function endCampaign(...args) { return hubApi().endCampaign(...args) } export function firstAliveSeat(...args) { return hubApi().firstAliveSeat(...args) } export function leadDecisionSeat(...args) { return hubApi().leadDecisionSeat(...args) }
export function nextSeat(...args) { return hubApi().nextSeat(...args) } export function chooseTurn(...args) { return hubApi().chooseTurn(...args) } export function expeditionLeaderSeat(...args) { return hubApi().expeditionLeaderSeat(...args) }
export function selectInitialHubScenario(...args) { return hubApi().selectInitialHubScenario(...args) } export function hubLegalMoves(...args) { return hubApi().hubLegalMoves(...args) }


// ---------------------------------------------------------------------------
// createAbilityRules 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createAbilityRulesImpl = null
function createAbilityRulesApi() {
  createAbilityRulesImpl ||= createAbilityRules({
  discardLocked,
    canPlayNamedAsset,
    ...commonDeps,
    doAbility,
    legalMoves,
    all,
    controlledAbilityCards,
    costIsDynamic,
    describeCost,
    discardChosenCards,
    discardableHandCards,
    effectAbilitySources,
    engagedWithClueBlocker,
    canSpendClues,
    hasNonPlayerBehavior,
    hiddenFightBlocked,
    hasImmediateAction,
    copyableInvestigatorFronts,
    canRepeatAssetAbility: (state, context, options) => abilityExec().canRepeatAssetAbility(state, context, options),
    limitUsed,
    normalizeCostValues,
    openAbilityWindow,
    scenarioResignAvailable,
  })
  return createAbilityRulesImpl
}
// createAbilityRulesApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function payAbilityCost(...args) { return createAbilityRulesApi().payAbilityCost(...args) } export function descriptorCost(...args) { return createAbilityRulesApi().descriptorCost(...args) } export function descriptorUsable(...args) { return createAbilityRulesApi().descriptorUsable(...args) }
export function descriptorSources(...args) { return createAbilityRulesApi().descriptorSources(...args) } export function entityAbilityEntry(...args) { return createAbilityRulesApi().entityAbilityEntry(...args) } export function nonPlayerAbilitySources(...args) { return createAbilityRulesApi().nonPlayerAbilitySources(...args) }
export function canAffordAbility(...args) { return createAbilityRulesApi().canAffordAbility(...args) } export function abilityTargets(...args) { return createAbilityRulesApi().abilityTargets(...args) } export function applyAbilityTarget(...args) { return createAbilityRulesApi().applyAbilityTarget(...args) }
export function costPreviewSuffix(...args) { return createAbilityRulesApi().costPreviewSuffix(...args) }


// ---------------------------------------------------------------------------
// createTableDecisions 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createTableDecisionsImpl = null
function createTableDecisionsApi() {
  createTableDecisionsImpl ||= createTableDecisions({
    ...commonDeps,
    legalMoves,
    ALL_INVESTIGATORS,
    HUB_SEAT_ACTIONS,
    PLAYABLE_INVESTIGATORS,
    SELECTABLE_INVESTIGATORS,
    actionCost,
    assetPassiveData,
    buildDeckFromList,
    campaignGraph,
    campaignManifestFor,
    cardKeyword,
    cardPlayFlag,
    choiceSeats,
    chooseLolaRole,
    chooseTurn,
    availablePlayerPool,
    drawOpeningHand,
    enemyCanOpportunityAttack,
    groupClues,
    hubConcurrentPhase,
    hubLegalMoves,
    hubPendingSeats,
    phaseBeginningWindow,
    turnBeginningWindow,
  })
  return createTableDecisionsImpl
}
// createTableDecisionsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function validateHubMove(...args) { return createTableDecisionsApi().validateHubMove(...args) } export function autoHubMove(...args) { return createTableDecisionsApi().autoHubMove(...args) } export function decisionSeed(...args) { return createTableDecisionsApi().decisionSeed(...args) }
export function moveCost(...args) { return createTableDecisionsApi().moveCost(...args) } export function cardPlayBlockedReason(...args) { return createTableDecisionsApi().cardPlayBlockedReason(...args) } export function actionKind(...args) { return createTableDecisionsApi().actionKind(...args) } export function isSpellAction(...args) { return createTableDecisionsApi().isSpellAction(...args) } export function restrictedKindOfMove(...args) { return createTableDecisionsApi().restrictedKindOfMove(...args) }
export function actionPreview(...args) { return createTableDecisionsApi().actionPreview(...args) } export function consumeStartingAdjustments(...args) { return createTableDecisionsApi().consumeStartingAdjustments(...args) } export function consumeMulliganBlock(...args) { return createTableDecisionsApi().consumeMulliganBlock(...args) }
function opportunityAttackEnemies(...args) { return createTableDecisionsApi().opportunityAttackEnemies(...args) }
export function runMulligans(...args) { return createTableDecisionsApi().runMulligans(...args) } export function useGoldPocketWatch(...args) { return createTableDecisionsApi().useGoldPocketWatch(...args) } export function resolveCallOfTheUnknown(...args) { return createTableDecisionsApi().resolveCallOfTheUnknown(...args) }
export function hubStartingDeckReady(...args) { return createTableDecisionsApi().hubStartingDeckReady(...args) } export function initialHubScenarioMoves(...args) { return createTableDecisionsApi().initialHubScenarioMoves(...args) } export function hubInvestigatorChoices(...args) { return createTableDecisionsApi().hubInvestigatorChoices(...args) }
export function initialHubPreparation(...args) { return createTableDecisionsApi().initialHubPreparation(...args) } export function hubActingSeats(...args) { return createTableDecisionsApi().hubActingSeats(...args) } export function decisionSeat(...args) { return createTableDecisionsApi().decisionSeat(...args) }
export function actingSeats(...args) { return createTableDecisionsApi().actingSeats(...args) } export function seatLocalMove(...args) { return createTableDecisionsApi().seatLocalMove(...args) } export function jakeSkipsOpportunityAttack(...args) { return createTableDecisionsApi().jakeSkipsOpportunityAttack(...args) }
export function canUseExtraEvade(...args) { return createTableDecisionsApi().canUseExtraEvade(...args) } export function abilityOfMove(...args) { return createTableDecisionsApi().abilityOfMove(...args) }


// ---------------------------------------------------------------------------
// createActionsExtra 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createActionsExtraImpl = null
function createActionsExtraApi() {
  createActionsExtraImpl ||= createActionsExtra({
    ...commonDeps,
    applyMove,
    executeAction,
    LITA_CHANDLER_CODE,
    SEARCHING_FOR_IZZIE_CODE,
    activeHiddenRules,
    assetReplacementPlans,
    campaignCardChange,
    canEquip,
    cardHasTrait,
    discardChosenCards,
    discardHiddenCard,
    discardEnemyCard,
    effectiveTraits,
    groupClues,
    groupPayment,
    hasHiddenCard,
    hiddenRule,
    interrogateCultist,
    nextInstanceId,
    normalizedSlots,
    removeThreat,
    reactionWindow,
  })
  return createActionsExtraImpl
}
// createActionsExtraApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function scenarioAssetPlayError(...args) { return createActionsExtraApi().scenarioAssetPlayError(...args) } export function attachmentTargets(...args) { return createActionsExtraApi().attachmentTargets(...args) }
export function attachCardTo(...args) { return createActionsExtraApi().attachCardTo(...args) } export function assetCapacityValue(...args) { return createActionsExtraApi().assetCapacityValue(...args) } export function withEffectCode(...args) { return createActionsExtraApi().withEffectCode(...args) }
export function doDraw(...args) { return createActionsExtraApi().doDraw(...args) } export function doResource(...args) { return createActionsExtraApi().doResource(...args) } export function doFreeAction(...args) { return createActionsExtraApi().doFreeAction(...args) }
export function doHiddenAction(...args) { return createActionsExtraApi().doHiddenAction(...args) } export function doParley(...args) { return createActionsExtraApi().doParley(...args) } export function doParleyCultist(...args) { return createActionsExtraApi().doParleyCultist(...args) }
export function doParleyLita(...args) { return createActionsExtraApi().doParleyLita(...args) } export function doDrawCultist(...args) { return createActionsExtraApi().doDrawCultist(...args) } export function doInterruptRitual(...args) { return createActionsExtraApi().doInterruptRitual(...args) }
export function doSacrificeLita(...args) { return createActionsExtraApi().doSacrificeLita(...args) } export function doBreakDoor(...args) { return createActionsExtraApi().doBreakDoor(...args) } export function doDiscardThreat(...args) { return createActionsExtraApi().doDiscardThreat(...args) }
export function doPayDebt(...args) { return createActionsExtraApi().doPayDebt(...args) } export function doPurgeThreat(...args) { return createActionsExtraApi().doPurgeThreat(...args) } export function engagedWithClueBlocker(...args) { return createActionsExtraApi().engagedWithClueBlocker(...args) } export function clueBlockerName(...args) { return createActionsExtraApi().clueBlockerName(...args) }
export function canSpendClues(...args) { return createActionsExtraApi().canSpendClues(...args) } export function locationAbilityAvailable(...args) { return createActionsExtraApi().locationAbilityAvailable(...args) } export function locationAbilityStatus(...args) { return createActionsExtraApi().locationAbilityStatus(...args) } export function locationInvestigateStatus(...args) { return createActionsExtraApi().locationInvestigateStatus(...args) } export function markLocationAbilityUsed(...args) { return createActionsExtraApi().markLocationAbilityUsed(...args) }
export function doLocationAbility(...args) { return createActionsExtraApi().doLocationAbility(...args) } export function doSearchIzzie(...args) { return createActionsExtraApi().doSearchIzzie(...args) } export function afterEvade(...args) { return createActionsExtraApi().afterEvade(...args) }


// ---------------------------------------------------------------------------
// createDescribeAi 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createDescribeAiImpl = null
function createDescribeAiApi() {
  createDescribeAiImpl ||= createDescribeAi({
    ...commonDeps,
    validateMove,
    canAffordAbility,
    cannotTriggerFreeAbility,
    choiceSeats,
    controlledAbilityCards,
    groupClues,
    limitUsed,
  })
  return createDescribeAiImpl
}
// createDescribeAiApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function describePrey(...args) { return createDescribeAiApi().describePrey(...args) } export function describeFreeAbilities(...args) { return createDescribeAiApi().describeFreeAbilities(...args) } export function scriptActionHints(...args) { return createDescribeAiApi().scriptActionHints(...args) }
export function moveToText(...args) { return createDescribeAiApi().moveToText(...args) } export function stripLabel(...args) { return createDescribeAiApi().stripLabel(...args) }


// ---------------------------------------------------------------------------
// createCampaignPlugin 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createCampaignPluginImpl = null
function createCampaignPluginApi() {
  createCampaignPluginImpl ||= createCampaignPlugin({
    ...commonDeps,
    campaignCardChange,
    doInvestigate,
    doPlay,
    grantedInvestigateAction,
    RELIC_OF_AGES_CODE,
    assetReplacementPlans,
    cardPlayFlag,
    chooseLolaRole,
    discardLocked,
    expeditionLeaderSeat,
    failedTestResolves,
    isPoisonThreat,
    normalizedSlots,
    payActionCost,
    poisonThreatCode,
  })
  return createCampaignPluginImpl
}
// createCampaignPluginApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function ensureSupplies(...args) { return createCampaignPluginApi().ensureSupplies(...args) } export function suppliesFor(...args) { return createCampaignPluginApi().suppliesFor(...args) } export function hasSupply(...args) { return createCampaignPluginApi().hasSupply(...args) }
export function grantSupplies(...args) { return createCampaignPluginApi().grantSupplies(...args) } export function crossOffSupply(...args) { return createCampaignPluginApi().crossOffSupply(...args) } export function checkSupplies(...args) { return createCampaignPluginApi().checkSupplies(...args) }
export function suppliesAtLocation(...args) { return createCampaignPluginApi().suppliesAtLocation(...args) } export function vengeancePoints(...args) { return createCampaignPluginApi().vengeancePoints(...args) } export function recordVengeance(...args) { return createCampaignPluginApi().recordVengeance(...args) }
export function isPoisoned(...args) { return createCampaignPluginApi().isPoisoned(...args) } export function poisonInvestigator(...args) { return createCampaignPluginApi().poisonInvestigator(...args) } export function yigsFury(...args) { return createCampaignPluginApi().yigsFury(...args) }
export function addYigsFury(...args) { return createCampaignPluginApi().addYigsFury(...args) } export function setExpeditionLeader(...args) { return createCampaignPluginApi().setExpeditionLeader(...args) } export function moveRelicOfAges(...args) { return createCampaignPluginApi().moveRelicOfAges(...args) }
export function relicOfAges(...args) { return createCampaignPluginApi().relicOfAges(...args) } export function relicOfAgesLocation(...args) { return createCampaignPluginApi().relicOfAgesLocation(...args) } export function buildExplorationDeck(...args) { return createCampaignPluginApi().buildExplorationDeck(...args) }
export function addToExplorationDeck(...args) { return createCampaignPluginApi().addToExplorationDeck(...args) } export function doExplore(...args) { return createCampaignPluginApi().doExplore(...args) } export function campaignPlayCostPreview(...args) { return createCampaignPluginApi().campaignPlayCostPreview(...args) } export function campaignCardDrawReaction(...args) { return createCampaignPluginApi().campaignCardDrawReaction(...args) }
export function campaignFailedTestWindow(...args) { return createCampaignPluginApi().campaignFailedTestWindow(...args) } 
export function campaignApplyPlayCost(...args) { return createCampaignPluginApi().campaignApplyPlayCost(...args) } export function campaignDiscardOnYourOwn(...args) { return createCampaignPluginApi().campaignDiscardOnYourOwn(...args) } export function campaignBorrowedTimeTurnStart(...args) { return createCampaignPluginApi().campaignBorrowedTimeTurnStart(...args) }
export function campaignBeforeChaosReveal(...args) { return createCampaignPluginApi().campaignBeforeChaosReveal(...args) } export function carcosaPlayerEffect(...args) { return createCampaignPluginApi().carcosaPlayerEffect(...args) } export function carcosaInvestigatorEffect(...args) { return createCampaignPluginApi().carcosaInvestigatorEffect(...args) } export function tfaInvestigatorEffect(...args) { return createCampaignPluginApi().tfaInvestigatorEffect(...args) } export function tfaPlayerEffect(...args) { return createCampaignPluginApi().tfaPlayerEffect(...args) } export function campaignPlayerEffect(...args) { return createCampaignPluginApi().campaignPlayerEffect(...args) }


// ---------------------------------------------------------------------------
// createTreacheryTokens 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createTreacheryTokensImpl = null
function createTreacheryTokensApi() {
  createTreacheryTokensImpl ||= createTreacheryTokens({
    ...commonDeps,
    BASIC_WEAKNESSES,
    SYMBOL_DEFAULTS,
    TOKEN_LABEL,
    cannotTriggerFreeAbility,
    chooseAmong,
    discardChosenCards,
    discardRandomAsset,
    placeCluesOnLocation,
    placeHiddenCard,
    privateInfo,
    resolveTreacheryEffect,
    totalDoom,
  })
  return createTreacheryTokensImpl
}
// createTreacheryTokensApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function resolveTreachery(...args) { return createTreacheryTokensApi().resolveTreachery(...args) } export function resolveTreacheryBody(...args) { return createTreacheryTokensApi().resolveTreacheryBody(...args) } export function nearestEnemyByTrait(...args) { return createTreacheryTokensApi().nearestEnemyByTrait(...args) }
export function applyPenalty(...args) { return createTreacheryTokensApi().applyPenalty(...args) } export function addBasicWeakness(...args) { return createTreacheryTokensApi().addBasicWeakness(...args) } export function drawMadnessWeakness(...args) { return createTreacheryTokensApi().drawMadnessWeakness(...args) }
export function tokenLabel(...args) { return createTreacheryTokensApi().tokenLabel(...args) } export function applyFreeTriggers(...args) { return createTreacheryTokensApi().applyFreeTriggers(...args) } export function ghoulsAtLocation(...args) { return createTreacheryTokensApi().ghoulsAtLocation(...args) }
export function monstersInPlay(...args) { return createTreacheryTokensApi().monstersInPlay(...args) } export function countTokenValue(...args) { return createTreacheryTokensApi().countTokenValue(...args) } export function resolveSpecialToken(...args) { return createTreacheryTokensApi().resolveSpecialToken(...args) }
export function drawEnemyByTrait(...args) { return createTreacheryTokensApi().drawEnemyByTrait(...args) } export function minhCommitWildBonus(...args) { return createTreacheryTokensApi().minhCommitWildBonus(...args) }


// ---------------------------------------------------------------------------
// createHarmThreat 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createHarmThreatImpl = null
function createHarmThreatApi() {
  createHarmThreatImpl ||= createHarmThreat({
    ...commonDeps,
    ALL_TREACHERIES,
    activeHiddenRules,
    all,
    assetCapacityValue,
    assetPassiveData,
    captureTableState,
    chooseInvestigator,
    discardHiddenCard,
    doInvestigate,
    enemyHealth,
    investigateBonus,
    placeCluesOnLocation,
    weaknessProfile,
  })
  return createHarmThreatImpl
}
// createHarmThreatApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function hasTomeAsset(...args) { return createHarmThreatApi().hasTomeAsset(...args) } export function getThreatEffect(...args) { return createHarmThreatApi().getThreatEffect(...args) } export function availableThreatAbilities(...args) { return createHarmThreatApi().availableThreatAbilities(...args) }
export function assetsCannotReady(...args) { return createHarmThreatApi().assetsCannotReady(...args) } export function drawBlocked(...args) { return createHarmThreatApi().drawBlocked(...args) } export function removeThreat(...args) { return createHarmThreatApi().removeThreat(...args) }
export function HARM_STRATEGIES(...args) { return createHarmThreatApi().HARM_STRATEGIES(...args) } export function assignHarm(...args) { return createHarmThreatApi().assignHarm(...args) } export function triggerThreatForced(...args) { return createHarmThreatApi().triggerThreatForced(...args) }
export function applyThreatForced(...args) { return createHarmThreatApi().applyThreatForced(...args) } export function unpaidExtraActionThreats(...args) { return createHarmThreatApi().unpaidExtraActionThreats(...args) } export function payActionCost(...args) { return createHarmThreatApi().payActionCost(...args) }
export function defeatAll(...args) { return createHarmThreatApi().defeatAll(...args) } export function eliminateInvestigator(...args) { return createHarmThreatApi().eliminateInvestigator(...args) } export function checkDefeated(...args) { return createHarmThreatApi().checkDefeated(...args) }
export function checkOutcome(...args) { return createHarmThreatApi().checkOutcome(...args) } export function disengageAll(...args) { return createHarmThreatApi().disengageAll(...args) } export function canDisengage(...args) { return createHarmThreatApi().canDisengage(...args) }
export function targetedTest(...args) { return createHarmThreatApi().targetedTest(...args) } export function investigateForResources(...args) { return createHarmThreatApi().investigateForResources(...args) } export function dealDamageAll(...args) { return createHarmThreatApi().dealDamageAll(...args) }
export function dealDamageExhausted(...args) { return createHarmThreatApi().dealDamageExhausted(...args) } export function blankEnemy(...args) { return createHarmThreatApi().blankEnemy(...args) } export function ignoreChaos(...args) { return createHarmThreatApi().ignoreChaos(...args) }
export function returnAssetToHand(...args) { return createHarmThreatApi().returnAssetToHand(...args) } export function shuffleIntoEncounter(...args) { return createHarmThreatApi().shuffleIntoEncounter(...args) } export function moveHorrorToInvestigator(...args) { return createHarmThreatApi().moveHorrorToInvestigator(...args) }
export function damagedTargetsAtLocation(...args) { return createHarmThreatApi().damagedTargetsAtLocation(...args) } export function healDamageAtLocation(...args) { return createHarmThreatApi().healDamageAtLocation(...args) } export function recordResearch(...args) { return createHarmThreatApi().recordResearch(...args) }
export function researchSolution(...args) { return createHarmThreatApi().researchSolution(...args) } export function healHorrorNearby(...args) { return createHarmThreatApi().healHorrorNearby(...args) } export function healHorrorFrom(...args) { return createHarmThreatApi().healHorrorFrom(...args) } export function extendHealHorror(...args) { return createHarmThreatApi().extendHealHorror(...args) } export function healDamageFrom(...args) { return createHarmThreatApi().healDamageFrom(...args) } export function dukeInvestigate(...args) { return createHarmThreatApi().dukeInvestigate(...args) }


// ---------------------------------------------------------------------------
// createAssets 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createAssetsImpl = null
function createAssetsApi() {
  createAssetsImpl ||= createAssets({
    ...commonDeps,
    SLOT_CAPACITY,
    blanksTraits,
    distanceToInvestigator,
    leavesPlayEffect,
    nextInstanceId,
    releaseChaosTokens,
    removeEffectsFromSource,
    slotBonus,
    triggerReaction,
    weaknessProfile,
    withEffectCode,
  })
  return createAssetsImpl
}
// createAssetsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function litaAuraAt(...args) { return createAssetsApi().litaAuraAt(...args) } export function assetPassiveBonus(...args) { return createAssetsApi().assetPassiveBonus(...args) } export function assetPassiveData(...args) { return createAssetsApi().assetPassiveData(...args) }
export function assetCannotLeavePlay(...args) { return createAssetsApi().assetCannotLeavePlay(...args) } export function normalizedSlots(...args) { return createAssetsApi().normalizedSlots(...args) } export function slotUsage(...args) { return createAssetsApi().slotUsage(...args) }
export function canEquip(...args) { return createAssetsApi().canEquip(...args) } export function assetReplacementPlans(...args) { return createAssetsApi().assetReplacementPlans(...args) } export function replaceAssets(...args) { return createAssetsApi().replaceAssets(...args) }
export function isWeaponCard(...args) { return createAssetsApi().isWeaponCard(...args) }
export function isThreatWeakness(...args) { return createAssetsApi().isThreatWeakness(...args) } export function leaveAsset(...args) { return createAssetsApi().leaveAsset(...args) } export function discardRandomAsset(...args) { return createAssetsApi().discardRandomAsset(...args) }
export function placeLocationForEmptySpawn(...args) { return createAssetsApi().placeLocationForEmptySpawn(...args) } export function farthestLocationsFor(...args) { return createAssetsApi().farthestLocationsFor(...args) } export function discardLocked(...args) { return createAssetsApi().discardLocked(...args) }
export function hasPlayedEventsToDeckTop(...args) { return createAssetsApi().hasPlayedEventsToDeckTop(...args) } export function topDiscardEvent(...args) { return createAssetsApi().topDiscardEvent(...args) } export function disposePlayedEvent(...args) { return createAssetsApi().disposePlayedEvent(...args) }
export function consumePlayThreatResources(...args) { return createAssetsApi().consumePlayThreatResources(...args) } export function playReactionCard(...args) { return createAssetsApi().playReactionCard(...args) }


// ---------------------------------------------------------------------------
// createStats 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createStatsImpl = null
function createStatsApi() {
  createStatsImpl ||= createStats({
    scenarioRuntime,
    enemyTextBlanked,
    ...commonDeps,
    doPlay,
    HAND_SIZE_BASE,
    LOLA_ROLES,
    abilityShim,
    agendaHandSizePenalty,
    applyFreeTriggers,
    assetPassiveBonus,
    cardName,
    collectGrants,
    doAbility,
    isCardAvailable,
    legalMoves,
    playFlag,
    statPipeline,
  })
  return createStatsImpl
}
// createStatsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function assetEffect(...args) { return createStatsApi().assetEffect(...args) } export function controlledAbilityCards(...args) { return createStatsApi().controlledAbilityCards(...args) } export function controlledAbilityCard(...args) { return createStatsApi().controlledAbilityCard(...args) }
export function abilityUsage(...args) { return createStatsApi().abilityUsage(...args) }
export function lolaCanUseCard(...args) { return createStatsApi().lolaCanUseCard(...args) } export function chooseLolaRole(...args) { return createStatsApi().chooseLolaRole(...args) } export function runtimeCardAvailable(...args) { return createStatsApi().runtimeCardAvailable(...args) }
export function getStat(...args) { return createStatsApi().getStat(...args) } export function baseStatValue(...args) { return createStatsApi().baseStatValue(...args) } export function getMaxHealth(...args) { return createStatsApi().getMaxHealth(...args) } export function getMaxSanity(...args) { return createStatsApi().getMaxSanity(...args) }
export function extraActionBonus(...args) { return createStatsApi().extraActionBonus(...args) } export function exploreOnlyActionBonus(...args) { return createStatsApi().exploreOnlyActionBonus(...args) } export function normalActionsLeft(...args) { return createStatsApi().normalActionsLeft(...args) }
export function investigateBonus(...args) { return createStatsApi().investigateBonus(...args) } export function handSize(...args) { return createStatsApi().handSize(...args) } export function getHandSize(...args) { return createStatsApi().getHandSize(...args) }
export function cardPlayFlag(...args) { return createStatsApi().cardPlayFlag(...args) } export function iconValue(...args) { return createStatsApi().iconValue(...args) } export function effectiveTraits(...args) { return createStatsApi().effectiveTraits(...args) }
export function cardHasTrait(...args) { return createStatsApi().cardHasTrait(...args) } export function cardKeyword(...args) { return createStatsApi().cardKeyword(...args) }
export function investigatorTraits(...args) { return createStatsApi().investigatorTraits(...args) } export function investigatorHasTrait(...args) { return createStatsApi().investigatorHasTrait(...args) } export function commitIcons(...args) { return createStatsApi().commitIcons(...args) }
export function enemyStatMods(...args) { return createStatsApi().enemyStatMods(...args) }


// ---------------------------------------------------------------------------
// createActAgenda 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createActAgendaImpl = null
function createActAgendaApi() {
  createActAgendaImpl ||= createActAgenda({
    ...commonDeps,
    ALL_STORY_ASSETS,
    agendaDoom,
    groupClues,
    groupPayment,
    investigateBonus,
    preyTarget,
    runActReveal,
    runAgendaReveal,
    startScenario,
  })
  return createActAgendaImpl
}
// createActAgendaApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function advanceAct(...args) { return createActAgendaApi().advanceAct(...args) } export function discardUntilEnemy(...args) { return createActAgendaApi().discardUntilEnemy(...args) } export function canAdvanceWithClues(...args) { return createActAgendaApi().canAdvanceWithClues(...args) }
// P7：跳过当前幕背面、直接把场景推进到下一张（07232b「直接推进到场景2a，不结算1b」）。
export function advanceActDirectly(...args) { return createActAgendaApi().advanceActDirectly(...args) }
export function actObjectiveContext(...args) { return createActAgendaApi().actObjectiveContext(...args) } export function payAndAdvanceAct(...args) { return createActAgendaApi().payAndAdvanceAct(...args) } export function checkAct(...args) { return createActAgendaApi().checkAct(...args) }
export function locationRevealCue(...args) { return createActAgendaApi().locationRevealCue(...args) } export function spawnStoryAsset(...args) { return createActAgendaApi().spawnStoryAsset(...args) } export function advanceAgenda(...args) { return createActAgendaApi().advanceAgenda(...args) }
// P7：跳过当前密谋背面、直接推进到指定议程次序（07236b/07237b 的印刷用语）。
export function advanceAgendaTo(...args) { return createActAgendaApi().advanceAgendaTo(...args) }
// P7：幕/议程牌库操作（把卡号放到当前牌库的指定槽；index === 长度时追加扩展）。
export function setActDeckCards(...args) { return createActAgendaApi().setActDeckCards(...args) }
export function setAgendaDeckCards(...args) { return createActAgendaApi().setAgendaDeckCards(...args) }
export function discardUntilEnemyFromEncounter(...args) { return createActAgendaApi().discardUntilEnemyFromEncounter(...args) } export function investigateTest(...args) { return createActAgendaApi().investigateTest(...args) }
export function discardUntilEnemyTrait(...args) { return createActAgendaApi().discardUntilEnemyTrait(...args) } export function checkAgenda(...args) { return createActAgendaApi().checkAgenda(...args) } export function checkAgendaForcedEnemyDefeated(...args) { return createActAgendaApi().checkAgendaForcedEnemyDefeated(...args) }
export function placeDoomOnCard(...args) { return createActAgendaApi().placeDoomOnCard(...args) } export function addDoom(...args) { return createActAgendaApi().addDoom(...args) }


// ---------------------------------------------------------------------------
// createCardOps 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createCardOpsImpl = null
function createCardOpsApi() {
  createCardOpsImpl ||= createCardOps({
    ...commonDeps,
    searchDeck,
    // P6（食梦者）：「被查找到的牌自身规则」读点由 deck-ops 提供；searchTop 与 lookAt 共用。
    searchedCardsWindow: (...args) => deckOpsApi().searchedCardsWindow(...args),
    afterEvade,
    describePrey,
    discardLocked,
    disposePlayedEvent,
    invClues,
    remainingHealth,
  })
  return createCardOpsImpl
}
// createCardOpsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function chooseAmong(...args) { return createCardOpsApi().chooseAmong(...args) } export function preyTarget(...args) { return createCardOpsApi().preyTarget(...args) }
export function preySeatForTest(...args) { return createCardOpsApi().preySeatForTest(...args) } export function searchDiscard(...args) { return createCardOpsApi().searchDiscard(...args) } export function autoEvadeNonElite(...args) { return createCardOpsApi().autoEvadeNonElite(...args) }
export function attachBarricade(...args) { return createCardOpsApi().attachBarricade(...args) } export function discardBarricades(...args) { return createCardOpsApi().discardBarricades(...args) } export function findZoneCard(...args) { return createCardOpsApi().findZoneCard(...args) }
export function chooseInvestigator(...args) { return createCardOpsApi().chooseInvestigator(...args) } export function searchTop(...args) { return createCardOpsApi().searchTop(...args) } export function refillAsset(...args) { return createCardOpsApi().refillAsset(...args) }
export function reloadAmmo(...args) { return createCardOpsApi().reloadAmmo(...args) } export function defeatNonEliteEnemyAt(...args) { return createCardOpsApi().defeatNonEliteEnemyAt(...args) } export function rechargeAsset(...args) { return createCardOpsApi().rechargeAsset(...args) }
export function chooseEnemy(...args) { return createCardOpsApi().chooseEnemy(...args) } export function enemyForTarget(...args) { return createCardOpsApi().enemyForTarget(...args) } export function searchCards(...args) { return createCardOpsApi().searchCards(...args) }


// ---------------------------------------------------------------------------
// createCardDefs 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createCardDefsImpl = null
function createCardDefsApi() {
  createCardDefsImpl ||= createCardDefs({
    ...commonDeps,
    ALL_ENEMIES,
    ALL_STORY_ASSETS,
    ALL_TREACHERIES,
    BASIC_WEAKNESSES,
    RANDOM_BASIC_WEAKNESS_CODE,
    campaignManifestFor,
    campaignRuleCodes,
    canSelectInvestigator,
    cardIdentityFields,
    contentRegistry,
    getAvailability,
    entryNeedsReactionPrompt,
    isAutomaticReward,
    isCardAvailable,
    nextInstanceId,
    playablePool,
    expandedPlayablePool,
  })
  return createCardDefsImpl
}
// createCardDefsApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function declarativeDisplayBonuses(...args) { return createCardDefsApi().declarativeDisplayBonuses(...args) } export function allCardDefs(...args) { return createCardDefsApi().allCardDefs(...args) } export function embeddedCardDefs(...args) { return createCardDefsApi().embeddedCardDefs(...args) }
export function corePlayerPool(...args) { return createCardDefsApi().corePlayerPool(...args) } export function availablePlayerPool(...args) { return createCardDefsApi().availablePlayerPool(...args) } export function basicWeaknessPool(...args) { return createCardDefsApi().basicWeaknessPool(...args) } export function newCardInstance(...args) { return createCardDefsApi().newCardInstance(...args) }
export function newPlayerAssetInstance(...args) { return createCardDefsApi().newPlayerAssetInstance(...args) } export function newEnemyId(...args) { return createCardDefsApi().newEnemyId(...args) } export function resolveAgendaDoomThresholds(...args) { return createCardDefsApi().resolveAgendaDoomThresholds(...args) }


// ---------------------------------------------------------------------------
// createHiddenRules 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createHiddenRulesImpl = null
function createHiddenRulesApi() {
  createHiddenRulesImpl ||= createHiddenRules({
    ...commonDeps,
    isTextBlankEnemy,
    privateInfo,
  })
  return createHiddenRulesImpl
}
// createHiddenRulesApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function hiddenDefinition(...args) { return createHiddenRulesApi().hiddenDefinition(...args) } export function hiddenRule(...args) { return createHiddenRulesApi().hiddenRule(...args) } export function hasHiddenCard(...args) { return createHiddenRulesApi().hasHiddenCard(...args) }
export function removeHiddenMarker(...args) { return createHiddenRulesApi().removeHiddenMarker(...args) } export function canDiscardFromHand(...args) { return createHiddenRulesApi().canDiscardFromHand(...args) } export function discardHiddenCard(...args) { return createHiddenRulesApi().discardHiddenCard(...args) }
export function placeHiddenCard(...args) { return createHiddenRulesApi().placeHiddenCard(...args) } export function activeHiddenRules(...args) { return createHiddenRulesApi().activeHiddenRules(...args) } export function playTypeBlocked(...args) { return createHiddenRulesApi().playTypeBlocked(...args) }
export function cannotTriggerFreeAbility(...args) { return createHiddenRulesApi().cannotTriggerFreeAbility(...args) }
export function hiddenFightBlocked(...args) { return createHiddenRulesApi().hiddenFightBlocked(...args) } export function movementError(...args) { return createHiddenRulesApi().movementError(...args) } export function currentInv(...args) { return createHiddenRulesApi().currentInv(...args) }
export function investigatorTextBlanked(...args) { return createHiddenRulesApi().investigatorTextBlanked(...args) } export function enemyTextBlanked(...args) { return createHiddenRulesApi().enemyTextBlanked(...args) } export function enemyCannotAttack(...args) { return createHiddenRulesApi().enemyCannotAttack(...args) }
export function enemyCannotBeAttacked(...args) { return createHiddenRulesApi().enemyCannotBeAttacked(...args) } export function aloofPreventsAttack(...args) { return createHiddenRulesApi().aloofPreventsAttack(...args) } export function enemyCanOpportunityAttack(...args) { return createHiddenRulesApi().enemyCanOpportunityAttack(...args) } export function enemyCanBeDefeated(...args) { return createHiddenRulesApi().enemyCanBeDefeated(...args) }
// P8：隐私牌「每轮最多投入 N 张」读点与计数（食梦者 06319–06321）。
export function hiddenCommitLimitReached(...args) { return createHiddenRulesApi().hiddenCommitLimitReached(...args) }
export function noteHiddenCommit(...args) { return createHiddenRulesApi().noteHiddenCommit(...args) }


// ---------------------------------------------------------------------------
// createTurnFlow 装配（Phase 6 拆分）：模块是本文件的依赖注入工厂。
// ---------------------------------------------------------------------------
let createTurnFlowImpl = null
function createTurnFlowApi() {
  createTurnFlowImpl ||= createTurnFlow({
    ...commonDeps,
    LITA_CHANDLER_CODE,
    abilityOfMove,
    abilityShim,
    actionKind,
    availableThreatAbilities,
    beginInvestigationPhase,
    blanksTraits,
    canSpendClues,
    cardKeyword,
    cardPlayFlag,
    createAbilityRulesApi,
    discardableHandCards,
    elderSignDescriptor,
    groupClues,
    hiddenRule,
    investigateExtraActionsFor,
    legacyReactionLimit,
    legalMoves,
    newEnemyId,
    nextSeat,
    playCostDelta,
    relicDiscountLocation,
    resolveCallOfTheUnknown,
    runBetweenInvestigationPhases,
    runThreatEndTurn,
    campaignPlayCostPreview,
    turnBeginningWindow,
    unpaidExtraActionThreats,
    useGoldPocketWatch,
  })
  return createTurnFlowImpl
}
// createTurnFlowApi() 的导出包装：每行 3 个（保持 function 声明，commonDeps 等可在模块初始化时提前引用）。
export function tryAquinnahRedirect(...args) { return createTurnFlowApi().tryAquinnahRedirect(...args) } export function codexSealedElderSign(...args) { return createTurnFlowApi().codexSealedElderSign(...args) } export function elderSignEffect(...args) { return createTurnFlowApi().elderSignEffect(...args) }
export function spawnStoryEnemy(...args) { return createTurnFlowApi().spawnStoryEnemy(...args) } export function processPlayerEnemyEntry(...args) { return createTurnFlowApi().processPlayerEnemyEntry(...args) } export function groupPayment(...args) { return createTurnFlowApi().groupPayment(...args) }
export function addVictory(...args) { return createTurnFlowApi().addVictory(...args) } export function descriptorReactionSpec(...args) { return createTurnFlowApi().descriptorReactionSpec(...args) } export function cannotPlayTypes(...args) { return createTurnFlowApi().cannotPlayTypes(...args) }
export function chooseEnemyFrom(...args) { return createTurnFlowApi().chooseEnemyFrom(...args) } export function sealRevealedChaosToken(...args) { return createTurnFlowApi().sealRevealedChaosToken(...args) } export function discardHandTo(...args) { return createTurnFlowApi().discardHandTo(...args) }
export function discardChosenCards(...args) { return createTurnFlowApi().discardChosenCards(...args) } export function advanceInvestigator(...args) { return createTurnFlowApi().advanceInvestigator(...args) } export function scenarioResignAvailable(...args) { return createTurnFlowApi().scenarioResignAvailable(...args) }
export function playCost(...args) { return createTurnFlowApi().playCost(...args) } export function itemDiscountAtLocation(...args) { return createTurnFlowApi().itemDiscountAtLocation(...args) } export function consumeItemDiscountAtLocation(...args) { return createTurnFlowApi().consumeItemDiscountAtLocation(...args) }
export function charlesPayCandidate(...args) { return createTurnFlowApi().charlesPayCandidate(...args) } export function tomeActionEligible(...args) { return createTurnFlowApi().tomeActionEligible(...args) } export function actionCost(...args) { return createTurnFlowApi().actionCost(...args) }
export function canParleyCultist(...args) { return createTurnFlowApi().canParleyCultist(...args) } export function litaControlled(...args) { return createTurnFlowApi().litaControlled(...args) } export function litaUncontrolled(...args) { return createTurnFlowApi().litaUncontrolled(...args) }
export function unique(...args) { return createTurnFlowApi().unique(...args) } export function evaluateCriteria(...args) { return createTurnFlowApi().evaluateCriteria(...args) } export function playConditionHelpers(...args) { return createTurnFlowApi().playConditionHelpers(...args) }

function copyableInvestigatorFronts(state, seat) {
  const owner = state.investigators[seat]
  if (!owner || owner.defeated || owner.resigned) return []
  const identities = new Set([...campaignInvestigatorRecords(state.campaign), ...state.investigators]
    .flatMap(record => [record.code, record.formOriginal?.code].filter(Boolean)).map(code => investigatorIdentity(code)))
  return SELECTABLE_INVESTIGATOR_CODES.filter(code => canSelectInvestigator(code, state.rulesMode || 'simplified')
    && !identities.has(investigatorIdentity(code)))
}

function hasImmediateAction(state, seat, options) {
  return withImmediateAction(state, seat, null, options, moves => moves.length > 0)
}

function performImmediateAction(state, seat, events, source, options = {}) {
  return withImmediateAction(state, seat, source, options, moves => {
    if (!moves.length) return false
    const id = requestChoice(state, { kind: 'action', source, seat, prompt: '立即进行一次行动（如同现在是你的回合）。',
      options: moves.map((move, index) => ({ id: String(index), label: move.label || move.action })) })
    executeAction(state, seat, moves[Number(id)], events)
    return true
  })
}

function withImmediateAction(state, seat, source, options = {}, resolve) {
  const inv = state.investigators[seat]
  if (!inv || inv.defeated || inv.resigned) return false
  const returnSeat = state.currentSeat
  const returnPhase = state.phase
  const actionsLeft = inv.actionsLeft
  const actionPaid = state._actionPaid
  const previous = state.immediateAction
  const restricted = { exploreOnlyActions: inv.exploreOnlyActions, spellOnlyActions: inv.spellOnlyActions, bountyOnlyActions: inv.bountyOnlyActions }
  state.currentSeat = seat
  state.phase = 'investigation'
  inv.actionsLeft = 1
  inv.exploreOnlyActions = 0; inv.spellOnlyActions = 0; inv.bountyOnlyActions = 0
  state.immediateAction = { seat, returnSeat, returnPhase, source }
  try {
    const excluded = new Set(options.excludeActionKinds || [])
    const moves = legalMoves(state).filter(move => move.action !== 'endTurn' && actionCost(state, inv, move) === 1 && !validateMove(state, seat, move)
      && (!options.basicOnly || ['fight','investigate','evade','move','engage','resource','draw'].includes(move.action)
        || (options.includeBasicPlay && move.action === 'play' && !playTimingSource(state, inv, cardDef(move.cardId), move.fastSourceId)))
      && !excluded.has(actionKind(state, inv, move))
      && !(excluded.has('activate') && ['ability', 'entityAbility'].includes(move.action))
      && !(excluded.has('play') && move.action === 'play')
      && (!options.actionKinds?.length || options.actionKinds.includes(actionKind(state, inv, move))
        || (options.actionKinds.includes('activate') && ['ability', 'entityAbility'].includes(move.action))
        || (options.actionKinds.includes('play') && move.action === 'play')))
    return resolve(moves)
  } finally {
    inv.actionsLeft = actionsLeft + inv.actionsLeft - 1
    for (const key of Object.keys(restricted)) {
      const amount = Number(inv[key]) || 0
      if (restricted[key] === undefined && !amount) delete inv[key]
      else inv[key] = (restricted[key] || 0) + amount
    }
    state.currentSeat = returnSeat
    state.phase = returnPhase
    if (actionPaid === undefined) delete state._actionPaid
    else state._actionPaid = actionPaid
    if (previous) state.immediateAction = previous
    else delete state.immediateAction
  }
}
