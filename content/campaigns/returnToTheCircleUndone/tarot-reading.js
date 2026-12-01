// 重返万象无终（Return to The Circle Undone）· 通用塔罗占卜系统。
//
// 复用 `src/engine/tarot.js` 的 22 张大阿卡纳与正/逆位原语（`MAJOR_ARCANA`、`TAROT_ORIENTATIONS`、
// `buildTarotDeck`、`drawTarot`、`tarotOrientation`、`tarotInfo`、`tarotChoiceOption`），
// 在战役内容层定义：
//   1. 全部 22 张大阿卡纳（0 愚者 … 21 世界）的正位（upright）与逆位（reverse）通用占卜效果；
//   2. 四种官方占卜牌阵模式：
//      · `single`（单张命运 / Choice·单张）：关前抽 1 张大阿卡纳，随机决定正/逆位；
//      · `balance`（平衡 / Balance）：关前抽 2 张大阿卡纳，固定 1 张正位 + 1 张逆位；
//      · `chaos`（混沌 / Chaos）：关前抽 3 张大阿卡纳，每张各自随机正/逆位；
//      · `destiny`（战役命运 / Campaign Destiny）：为 8 章主线预占 8 张牌（可采用《巫异时刻》的
//        8 张固定占卜顺序或随机 8 张），后续进入每章时自动取出该章的命运牌结算；
//   3. 与原版《暮色庄园失踪事件》/《巫异时刻》剧情塔罗的无冲突衔接：
//      · 序章《重返暮色庄园失踪事件》：保留原剧情塔罗抽牌（每位故事调查员 1 张正位牌写命运记录
//        与遗留证据），通用占卜绝不重建/覆盖 `state.scenarioDecks.tarot`，只从未抽出的剩余大阿卡纳
//        中抽取或记录共存状态（`storyTarotCoexistence: 'prologuePreserved'`），保证不重复、不冲突；
//      · 《重返巫异时刻》：保留安娜·卡斯洛的引言分支与 8 张固定战役占卜（`WITCHING_HOUR_DIVINATION`），
//        将其桥接到 `state.campaign.tarotDestiny`（映射到 8 个 `returnTo*` 章节 ID），同时记录本章
//        通用塔罗结算（`storyTarotCoexistence: 'witchingHourBridged'`）；
//      · 其余 7 章：开局自动结算关前通用塔罗占卜（若存在 `campaign.tarotDestiny` 则优先按战役命运取出
//        本章对应牌，否则按配置的牌阵模式抽取），并把正/逆位效果落实到真实引擎状态。
import {
  MAJOR_ARCANA,
  TAROT_ORIENTATIONS,
  arcanaById,
  buildTarotDeck,
  drawTarot,
  normalizeOrientation,
  tarotChoiceOption,
  tarotInfo,
  tarotOrientation,
} from '../../../src/engine/tarot.js'
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { WITCHING_HOUR_DIVINATION } from '../theCircleUndone/tarot.js'
import { SCENARIO_ID_MAP } from './manifest.js'

export { MAJOR_ARCANA, TAROT_ORIENTATIONS, arcanaById, normalizeOrientation, tarotChoiceOption, tarotInfo }

// 四种通用塔罗占卜牌阵模式。
export const TAROT_READING_MODES = Object.freeze({
  single: Object.freeze({
    id: 'single',
    name: '单张命运',
    nameEn: 'Single Fate (Choice)',
    count: 1,
    description: '关前抽取 1 张大阿卡纳并决定正位或逆位，本场冒险期间对全队生效。',
  }),
  balance: Object.freeze({
    id: 'balance',
    name: '平衡',
    nameEn: 'Balance',
    count: 2,
    description: '关前抽取 2 张大阿卡纳，其中 1 张正位、1 张逆位，本场冒险期间同时生效。',
  }),
  chaos: Object.freeze({
    id: 'chaos',
    name: '混沌',
    nameEn: 'Chaos',
    count: 3,
    description: '关前抽取 3 张大阿卡纳，每张各自随机决定正位或逆位，本场冒险期间全部生效。',
  }),
  destiny: Object.freeze({
    id: 'destiny',
    name: '战役命运',
    nameEn: 'Campaign Destiny',
    count: 8,
    description: '为整场战役的 8 个主线章节各分配 1 张大阿卡纳（可沿用《巫异时刻》固定 8 张占卜表），抵达对应章节时自动揭示生效。',
  }),
})

export const TAROT_READING_MODE_IDS = Object.freeze(Object.keys(TAROT_READING_MODES))

// 22 张大阿卡纳正/逆位通用占卜效果表（逐张对照 Arkham Horror LCG《重返万象无终》规则书与 Arkham/Scenario.hs）。
// `timing` 标明主要生效阶段：setup / ongoing / firstTest / gameBegin / chaos / resolution / endOfGame。
export const UNIVERSAL_TAROT_EFFECTS = Object.freeze({
  0: Object.freeze({
    arcana: 0,
    key: 'TheFool0',
    name: '愚者·0',
    nameEn: 'The Fool · 0',
    timing: 'resolution',
    upright: Object.freeze({
      summary: '每位未被击败的调查员在冒险结束时额外获得 2 点经验。',
      summaryEn: 'Each investigator not defeated earns +2 bonus experience.',
      effect: Object.freeze({ kind: 'xpBonus', amount: 2, whenDefeated: false }),
    }),
    reverse: Object.freeze({
      summary: '每位被击败的调查员在冒险结束时少获得 2 点经验（最低为 0）。',
      summaryEn: 'Each defeated investigator earns -2 experience (to a minimum of 0).',
      effect: Object.freeze({ kind: 'xpBonus', amount: -2, whenDefeated: true }),
    }),
  }),
  1: Object.freeze({
    arcana: 1,
    key: 'TheMagicianI',
    name: '魔术师·I',
    nameEn: 'The Magician · I',
    timing: 'setup',
    upright: Object.freeze({
      summary: '每位调查员开局额外获得 3 点资源。',
      summaryEn: 'Each investigator begins the game with 3 additional resources.',
      effect: Object.freeze({ kind: 'startingResources', amount: 3 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员开局减少 3 点资源，且第 1 轮期间不能获得资源。',
      summaryEn: 'Each investigator begins with 3 fewer resources and cannot gain resources during turn 1.',
      effect: Object.freeze({ kind: 'startingResources', amount: -3, noGainTurn1: true }),
    }),
  }),
  2: Object.freeze({
    arcana: 2,
    key: 'TheHighPriestessII',
    name: '女祭司·II',
    nameEn: 'The High Priestess · II',
    timing: 'firstTest',
    upright: Object.freeze({
      summary: '每位调查员每回合首次进行的智力检定获得 +1 智力。',
      summaryEn: 'Each investigator gets +1 intellect during the first intellect test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'intellect', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员每回合首次进行的智力检定获得 -1 智力。',
      summaryEn: 'Each investigator gets -1 intellect during the first intellect test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'intellect', amount: -1 }),
    }),
  }),
  3: Object.freeze({
    arcana: 3,
    key: 'TheEmpressIII',
    name: '女皇·III',
    nameEn: 'The Empress · III',
    timing: 'firstTest',
    upright: Object.freeze({
      summary: '每位调查员每回合首次进行的敏捷检定获得 +1 敏捷。',
      summaryEn: 'Each investigator gets +1 agility during the first agility test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'agility', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员每回合首次进行的敏捷检定获得 -1 敏捷。',
      summaryEn: 'Each investigator gets -1 agility during the first agility test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'agility', amount: -1 }),
    }),
  }),
  4: Object.freeze({
    arcana: 4,
    key: 'TheEmperorIV',
    name: '皇帝·IV',
    nameEn: 'The Emperor · IV',
    timing: 'firstTest',
    upright: Object.freeze({
      summary: '每位调查员每回合首次进行的战力检定获得 +1 战力。',
      summaryEn: 'Each investigator gets +1 combat during the first combat test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'combat', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员每回合首次进行的战力检定获得 -1 战力。',
      summaryEn: 'Each investigator gets -1 combat during the first combat test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'combat', amount: -1 }),
    }),
  }),
  5: Object.freeze({
    arcana: 5,
    key: 'TheHierophantV',
    name: '教皇·V',
    nameEn: 'The Hierophant · V',
    timing: 'firstTest',
    upright: Object.freeze({
      summary: '每位调查员每回合首次进行的意志检定获得 +1 意志。',
      summaryEn: 'Each investigator gets +1 willpower during the first willpower test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'willpower', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员每回合首次进行的意志检定获得 -1 意志。',
      summaryEn: 'Each investigator gets -1 willpower during the first willpower test they perform each turn.',
      effect: Object.freeze({ kind: 'firstSkillTest', skill: 'willpower', amount: -1 }),
    }),
  }),
  6: Object.freeze({
    arcana: 6,
    key: 'TheLoversVI',
    name: '恋人·VI',
    nameEn: 'The Lovers · VI',
    timing: 'gameBegin',
    upright: Object.freeze({
      summary: '游戏开始时，每位调查员从牌库查找 1 张盟友支援并抽取之，然后混洗牌库。',
      summaryEn: 'When the game begins, each investigator searches their deck for an Ally asset, draws it, and shuffles.',
      effect: Object.freeze({ kind: 'searchAlly', mode: 'draw' }),
    }),
    reverse: Object.freeze({
      summary: '游戏开始时，每位调查员从牌库查找 1 张盟友支援并将其从游戏中移除，然后混洗牌库。',
      summaryEn: 'When the game begins, each investigator searches their deck for an Ally asset, removes it from the game, and shuffles.',
      effect: Object.freeze({ kind: 'searchAlly', mode: 'remove' }),
    }),
  }),
  7: Object.freeze({
    arcana: 7,
    key: 'TheChariotVII',
    name: '战车·VII',
    nameEn: 'The Chariot · VII',
    timing: 'setup',
    upright: Object.freeze({
      summary: '每位调查员起始手牌额外多抽 2 张卡牌。',
      summaryEn: 'Each investigator draws 2 additional cards in their opening hand.',
      effect: Object.freeze({ kind: 'startingHand', amount: 2 }),
    }),
    reverse: Object.freeze({
      summary: '每位调查员起始手牌少抽 2 张卡牌，且第 1 轮期间不能抽牌。',
      summaryEn: 'Each investigator draws 2 fewer cards in their opening hand and cannot draw cards during turn 1.',
      effect: Object.freeze({ kind: 'startingHand', amount: -2, noDrawTurn1: true }),
    }),
  }),
  8: Object.freeze({
    arcana: 8,
    key: 'StrengthVIII',
    name: '力量·VIII',
    nameEn: 'Strength · VIII',
    timing: 'gameBegin',
    upright: Object.freeze({
      summary: '游戏开始时，每位调查员可以以降低 2 点资源费用打出手中 1 张支援。',
      summaryEn: 'When the game begins, each investigator may play 1 asset from hand at -2 cost.',
      effect: Object.freeze({ kind: 'turn1AssetRule', costReduction: 2 }),
    }),
    reverse: Object.freeze({
      summary: '第 1 轮期间，每位调查员不能打出支援卡牌。',
      summaryEn: 'During the first round, investigators cannot play assets.',
      effect: Object.freeze({ kind: 'turn1AssetRule', blockAssetsTurn1: true }),
    }),
  }),
  9: Object.freeze({
    arcana: 9,
    key: 'TheHermitIX',
    name: '隐士·IX',
    nameEn: 'The Hermit · IX',
    timing: 'ongoing',
    upright: Object.freeze({
      summary: '本场冒险期间，每位调查员手牌上限 +3。',
      summaryEn: 'Increase each investigator max hand size by 3.',
      effect: Object.freeze({ kind: 'handSize', amount: 3 }),
    }),
    reverse: Object.freeze({
      summary: '本场冒险期间，每位调查员手牌上限 -3。',
      summaryEn: 'Reduce each investigator max hand size by 3.',
      effect: Object.freeze({ kind: 'handSize', amount: -3 }),
    }),
  }),
  10: Object.freeze({
    arcana: 10,
    key: 'WheelOfFortuneX',
    name: '命运之轮·X',
    nameEn: 'Wheel of Fortune · X',
    timing: 'chaos',
    upright: Object.freeze({
      summary: '本场冒险限一次，当你揭示自动失败标记时，可以取消该标记并重新抽取。',
      summaryEn: 'Once per game, when you reveal an auto-fail token, cancel it and draw another.',
      effect: Object.freeze({ kind: 'wheelTokenSwap', triggerToken: 'autofail', benefit: true }),
    }),
    reverse: Object.freeze({
      summary: '本场冒险限一次，当你揭示旧印标记时，取消其效果并视为自动失败。',
      summaryEn: 'Once per game, when you reveal an elder sign token, cancel it and treat it as auto-fail.',
      effect: Object.freeze({ kind: 'wheelTokenSwap', triggerToken: 'eldersign', benefit: false }),
    }),
  }),
  11: Object.freeze({
    arcana: 11,
    key: 'JusticeXI',
    name: '正义·XI',
    nameEn: 'Justice · XI',
    timing: 'ongoing',
    upright: Object.freeze({
      summary: '团队每场限一次，取消将要放置到最终密谋上的 1 个毁灭标记。',
      summaryEn: 'Once per game, cancel the first doom placed on the final agenda.',
      effect: Object.freeze({ kind: 'finalAgendaDoom', amount: -1 }),
    }),
    reverse: Object.freeze({
      summary: '最终密谋入场时，在其上额外放置 1 个毁灭标记。',
      summaryEn: 'When the final agenda enters play, place 1 doom on it.',
      effect: Object.freeze({ kind: 'finalAgendaDoom', amount: 1 }),
    }),
  }),
  12: Object.freeze({
    arcana: 12,
    key: 'TheHangedManXII',
    name: '倒吊人·XII',
    nameEn: 'The Hanged Man · XII',
    timing: 'setup',
    upright: Object.freeze({
      summary: '设置期间，每位调查员可以额外执行一次起始手牌重抽。',
      summaryEn: 'During setup, each investigator may perform 1 additional mulligan.',
      effect: Object.freeze({ kind: 'mulliganRule', extraMulligans: 1 }),
    }),
    reverse: Object.freeze({
      summary: '设置期间，调查员不能重抽起始手牌，也不能替换起始弱点。',
      summaryEn: 'During setup, investigators cannot mulligan or replace opening weaknesses.',
      effect: Object.freeze({ kind: 'mulliganRule', cannotMulligan: true }),
    }),
  }),
  13: Object.freeze({
    arcana: 13,
    key: 'DeathXIII',
    name: '死神·XIII',
    nameEn: 'Death · XIII',
    timing: 'ongoing',
    upright: Object.freeze({
      summary: '本场冒险期间，每位调查员最大生命值 +1。',
      summaryEn: 'Each investigator gets +1 health.',
      effect: Object.freeze({ kind: 'vitalsMod', stat: 'health', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '本场冒险期间，每位调查员最大生命值 -1。',
      summaryEn: 'Each investigator gets -1 health.',
      effect: Object.freeze({ kind: 'vitalsMod', stat: 'health', amount: -1 }),
    }),
  }),
  14: Object.freeze({
    arcana: 14,
    key: 'TemperanceXIV',
    name: '节制·XIV',
    nameEn: 'Temperance · XIV',
    timing: 'ongoing',
    upright: Object.freeze({
      summary: '本场冒险期间，每位调查员最大神智值 +1。',
      summaryEn: 'Each investigator gets +1 sanity.',
      effect: Object.freeze({ kind: 'vitalsMod', stat: 'sanity', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '本场冒险期间，每位调查员最大神智值 -1。',
      summaryEn: 'Each investigator gets -1 sanity.',
      effect: Object.freeze({ kind: 'vitalsMod', stat: 'sanity', amount: -1 }),
    }),
  }),
  15: Object.freeze({
    arcana: 15,
    key: 'TheDevilXV',
    name: '恶魔·XV',
    nameEn: 'The Devil · XV',
    timing: 'gameBegin',
    upright: Object.freeze({
      summary: '游戏开始时，每位调查员选择一种槽位类型并获得 1 个对应额外槽位。',
      summaryEn: 'Each investigator chooses a slot type and gains 1 additional slot of that type.',
      effect: Object.freeze({ kind: 'slotMod', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '游戏开始时，每位调查员最多失去 3 个不同类型的槽位容量限制（每类至多 1 个）。',
      summaryEn: 'Each investigator loses up to 3 different slot types for this scenario.',
      effect: Object.freeze({ kind: 'slotMod', amount: -1, maxTypes: 3 }),
    }),
  }),
  16: Object.freeze({
    arcana: 16,
    key: 'TheTowerXVI',
    name: '高塔·XVI',
    nameEn: 'The Tower · XVI',
    timing: 'setup',
    upright: Object.freeze({
      summary: '开局时，每位调查员从牌库中查找 1 张基础弱点并在本场冒险期间移出游戏。',
      summaryEn: 'Each investigator removes 1 basic weakness from their deck for the scenario.',
      effect: Object.freeze({ kind: 'weaknessMod', mode: 'removeOne' }),
    }),
    reverse: Object.freeze({
      summary: '开局时，每位调查员将 1 张额外随机基础弱点洗入牌库，持续至本场冒险结束。',
      summaryEn: 'Each investigator shuffles 1 random basic weakness into their deck for the scenario.',
      effect: Object.freeze({ kind: 'weaknessMod', mode: 'addOne' }),
    }),
  }),
  17: Object.freeze({
    arcana: 17,
    key: 'TheStarXVII',
    name: '星星·XVII',
    nameEn: 'The Star · XVII',
    timing: 'chaos',
    upright: Object.freeze({
      summary: '你在技能检定中揭示旧印标记后，治愈 1 点伤害或 1 点恐惧。',
      summaryEn: 'After you reveal an elder sign during a skill test, heal 1 damage or 1 horror.',
      effect: Object.freeze({ kind: 'tokenHarmOrHeal', triggerToken: 'eldersign', mode: 'heal', amount: 1 }),
    }),
    reverse: Object.freeze({
      summary: '你在技能检定中揭示自动失败标记后，受到 1 点伤害或 1 点恐惧。',
      summaryEn: 'After you reveal an auto-fail token during a skill test, take 1 damage or 1 horror.',
      effect: Object.freeze({ kind: 'tokenHarmOrHeal', triggerToken: 'autofail', mode: 'harm', amount: 1 }),
    }),
  }),
  18: Object.freeze({
    arcana: 18,
    key: 'TheMoonXVIII',
    name: '月亮·XVIII',
    nameEn: 'The Moon · XVIII',
    timing: 'gameBegin',
    upright: Object.freeze({
      summary: '每人每场限一次，当你的牌库将要耗尽时，将弃牌堆底 10 张牌洗回牌库并免受空牌库恐惧。',
      summaryEn: 'Once per game, when your deck would run out, shuffle the bottom 10 cards of your discard back in.',
      effect: Object.freeze({ kind: 'deckMillOrRescue', mode: 'rescueBottom10' }),
    }),
    reverse: Object.freeze({
      summary: '游戏开始时，每位调查员弃掉牌库顶 5 张牌，并将其中的弱点洗回牌库。',
      summaryEn: 'When the game begins, each investigator discards the top 5 cards of their deck, shuffling back weaknesses.',
      effect: Object.freeze({ kind: 'deckMillOrRescue', mode: 'discardTop5' }),
    }),
  }),
  19: Object.freeze({
    arcana: 19,
    key: 'TheSunXIX',
    name: '太阳·XIX',
    nameEn: 'The Sun · XIX',
    timing: 'setup',
    upright: Object.freeze({
      summary: '第 1 轮期间，每位调查员获得 2 个额外行动。',
      summaryEn: 'During their first turn, each investigator may take 2 additional actions.',
      effect: Object.freeze({ kind: 'turn1Actions', amount: 2 }),
    }),
    reverse: Object.freeze({
      summary: '第 1 轮期间，每位调查员减少 2 个行动（最少保留 1 个）。',
      summaryEn: 'During their first turn, each investigator has 2 fewer actions.',
      effect: Object.freeze({ kind: 'turn1Actions', amount: -2 }),
    }),
  }),
  20: Object.freeze({
    arcana: 20,
    key: 'JudgementXX',
    name: '审判·XX',
    nameEn: 'Judgement · XX',
    timing: 'setup',
    upright: Object.freeze({
      summary: '本场冒险期间，将混乱袋中的 1 枚骷髅标记替换为 1 枚 0 标记。',
      summaryEn: 'For this scenario, swap 1 skull token in the chaos bag for a 0 token.',
      effect: Object.freeze({ kind: 'chaosSwap', mode: 'skullToZero' }),
    }),
    reverse: Object.freeze({
      summary: '本场冒险期间，将混乱袋中数值最高的非负标记替换为 1 枚骷髅标记。',
      summaryEn: 'For this scenario, swap the highest non-negative token in the chaos bag for a skull token.',
      effect: Object.freeze({ kind: 'chaosSwap', mode: 'highestToSkull' }),
    }),
  }),
  21: Object.freeze({
    arcana: 21,
    key: 'TheWorldXXI',
    name: '世界·XXI',
    nameEn: 'The World · XXI',
    timing: 'endOfGame',
    upright: Object.freeze({
      summary: '冒险结束时，每位拥有创伤的调查员可以治愈 1 点物理创伤或 1 点精神创伤。',
      summaryEn: 'At the end of the scenario, each investigator may heal 1 physical or mental trauma.',
      effect: Object.freeze({ kind: 'traumaEndMod', mode: 'healOne' }),
    }),
    reverse: Object.freeze({
      summary: '冒险结束时，每位被击败的调查员额外承受 1 点物理或精神创伤。',
      summaryEn: 'At the end of the scenario, each defeated investigator suffers 1 additional trauma.',
      effect: Object.freeze({ kind: 'traumaEndMod', mode: 'sufferOne' }),
    }),
  }),
})

export function universalTarotEffect(arcana, orientation = 'upright') {
  const id = Number(arcana)
  const card = UNIVERSAL_TAROT_EFFECTS[id]
  if (!card) throw new RangeError(`未知的大阿卡纳编号：${JSON.stringify(arcana)}`)
  const facing = normalizeOrientation(orientation)
  const branch = card[facing]
  return {
    arcana: id,
    key: card.key,
    name: card.name,
    nameEn: card.nameEn,
    orientation: facing,
    timing: card.timing,
    summary: branch.summary,
    summaryEn: branch.summaryEn,
    effect: { ...branch.effect },
  }
}

function deterministicRandom(state, api) {
  if (typeof api?.random === 'function') return () => api.random()
  if (typeof api?.randomValue === 'function') return () => api.randomValue(state)
  return () => 0.5
}

function deterministicShuffle(state, api) {
  if (typeof api?.shuffle === 'function') {
    return list => api.shuffle([...list])
  }
  const rnd = deterministicRandom(state, api)
  return list => {
    const copy = [...list]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }
}

// 为重返万象无终 8 章主线构造「战役命运」牌阵（默认沿用《巫异时刻》官方 8 张固定正位占卜表，
// 也可传入 random: true 从 22 张大阿卡纳中随机抽取 8 张不重复牌）。
export function buildCampaignDestinyReading(state, api = null, { fixed = true, orientation = 'upright' } = {}) {
  const rnd = deterministicRandom(state, api)
  const shuffle = deterministicShuffle(state, api)
  let entries
  if (fixed) {
    entries = WITCHING_HOUR_DIVINATION.map(entry => {
      const returnScenarioId = SCENARIO_ID_MAP[entry.scenarioId] || entry.scenarioId
      const facing = orientation === 'random' ? tarotOrientation('random', rnd) : normalizeOrientation(orientation)
      return {
        scenarioId: returnScenarioId,
        baseScenarioId: entry.scenarioId,
        scenarioName: entry.scenarioName,
        arcana: entry.arcana,
        orientation: facing,
        ...universalTarotEffect(entry.arcana, facing),
      }
    })
  } else {
    const orderedIds = shuffle(MAJOR_ARCANA.map(card => card.id)).slice(0, WITCHING_HOUR_DIVINATION.length)
    entries = WITCHING_HOUR_DIVINATION.map((slot, index) => {
      const returnScenarioId = SCENARIO_ID_MAP[slot.scenarioId] || slot.scenarioId
      const arcana = orderedIds[index]
      const facing = orientation === 'random' ? tarotOrientation('random', rnd) : normalizeOrientation(orientation)
      return {
        scenarioId: returnScenarioId,
        baseScenarioId: slot.scenarioId,
        scenarioName: slot.scenarioName,
        arcana,
        orientation: facing,
        ...universalTarotEffect(arcana, facing),
      }
    })
  }
  if (state?.campaign) {
    state.campaign.tarotDestiny = Object.fromEntries(entries.map(item => [item.scenarioId, {
      arcana: item.arcana,
      orientation: item.orientation,
      scenarioId: item.scenarioId,
      scenarioName: item.scenarioName,
    }]))
  }
  return entries
}

// 抽牌辅助：绝不破坏序章已抽出的剧情塔罗！若 `state.scenarioDecks.tarot` 已有牌堆，
// 直接从剩余牌库抽取并标注 `source: 'universalReading'`，保证 22 张大阿卡纳无重复。
function drawFromTarotPool(state, api, { count = 1, orientation = 'random', presetCards = null } = {}) {
  const rnd = deterministicRandom(state, api)
  const shuffle = deterministicShuffle(state, api)
  if (!state.scenarioDecks?.tarot) {
    if (typeof api?.tarot?.build === 'function') api.tarot.build()
    else buildTarotDeck(state, { shuffle })
  }
  const pile = state.scenarioDecks.tarot
  if (Array.isArray(presetCards) && presetCards.length) {
    const picked = []
    for (const preset of presetCards) {
      const id = Number(preset.arcana)
      const facing = normalizeOrientation(preset.orientation || 'upright')
      const idx = pile.deck.indexOf(id)
      if (idx >= 0) pile.deck.splice(idx, 1)
      const alreadyDrawn = pile.drawn.some(entry => entry.arcana === id && entry.source === 'universalReading')
      if (!alreadyDrawn) {
        const entry = { arcana: id, orientation: facing, source: 'universalReading' }
        pile.drawn.push(entry)
        picked.push(entry)
      }
    }
    return picked
  }
  const drawn = drawTarot(state, { count, orientation, random: rnd, source: 'universalReading' })
  return drawn
}

// 关前通用塔罗占卜主入口。
// 参数：
//   mode: 'single' | 'balance' | 'chaos' | 'destiny'（默认优先读取 campaign.tarotMode 或 destiny 匹配，否则 'single'）
//   storyTarotRole: 'prologue' | 'witchingHour' | 'standard'
//   presetCards: 测试/固定复盘时可注入 [{ arcana, orientation }]
export function performUniversalTarotReading(state, api = null, {
  scenarioId = state?.scenario?.id || null,
  mode = null,
  orientation = 'random',
  storyTarotRole = 'standard',
  presetCards = null,
} = {}) {
  const flags = (state.scenarioFlags ||= {})
  if (flags.universalTarotReading?.performed) return flags.universalTarotReading

  const rnd = deterministicRandom(state, api)
  const destinySlot = scenarioId ? state?.campaign?.tarotDestiny?.[scenarioId] : null
  const requestedMode = mode
    || state?.campaign?.tarotReadingMode
    || (destinySlot ? 'destiny' : 'single')
  if (!TAROT_READING_MODES[requestedMode]) {
    throw new Error(`未知通用塔罗占卜模式：${requestedMode}`)
  }

  // 记录与原版剧情塔罗的协作口径：
  //   · prologue：保留序章故事调查员的剧情塔罗（source === 'prologue'），通用占卜从剩余牌库抽牌不覆盖；
  //   · witchingHour：保留巫异时刻引言与 8 张固定战役占卜，并把占卜结果桥接到 campaign.tarotDestiny；
  //   · standard：标准重返章节自动结算关前通用塔罗。
  let storyTarotCoexistence = 'standardAutomatic'
  if (storyTarotRole === 'prologue') {
    storyTarotCoexistence = 'prologuePreserved'
  } else if (storyTarotRole === 'witchingHour') {
    storyTarotCoexistence = 'witchingHourBridged'
    if (Array.isArray(flags.campaignReading) && flags.campaignReading.length && !state.campaign?.tarotDestiny) {
      buildCampaignDestinyReading(state, api, { fixed: true, orientation: 'upright' })
    }
  }

  let rawCards = []
  if (Array.isArray(presetCards) && presetCards.length) {
    rawCards = drawFromTarotPool(state, api, { presetCards })
  } else if (requestedMode === 'destiny') {
    const slot = state?.campaign?.tarotDestiny?.[scenarioId]
      || buildCampaignDestinyReading(state, api, { fixed: true, orientation: 'upright' })
        .find(entry => entry.scenarioId === scenarioId)
    if (slot) {
      rawCards = drawFromTarotPool(state, api, {
        presetCards: [{ arcana: slot.arcana, orientation: slot.orientation || 'upright' }],
      })
    } else {
      rawCards = drawFromTarotPool(state, api, { count: 1, orientation })
    }
  } else if (requestedMode === 'balance') {
    // 平衡牌阵：2 张牌，严格 1 正 1 逆（若未指定顺序，由随机源决定哪张正位、哪张逆位）。
    const pair = drawFromTarotPool(state, api, { count: 2, orientation: 'upright' })
    const firstUpright = rnd() < 0.5
    if (pair[0]) pair[0].orientation = firstUpright ? 'upright' : 'reverse'
    if (pair[1]) pair[1].orientation = firstUpright ? 'reverse' : 'upright'
    rawCards = pair
  } else if (requestedMode === 'chaos') {
    rawCards = drawFromTarotPool(state, api, { count: 3, orientation: 'random' })
  } else {
    rawCards = drawFromTarotPool(state, api, { count: 1, orientation })
  }

  const cards = rawCards.map(entry => universalTarotEffect(entry.arcana, entry.orientation))
  const prologueStoryCards = (state.scenarioDecks?.tarot?.drawn || [])
    .filter(entry => entry.source === 'prologue')
    .map(entry => ({ arcana: entry.arcana, orientation: entry.orientation }))

  const reading = {
    performed: true,
    scenarioId,
    mode: requestedMode,
    modeName: TAROT_READING_MODES[requestedMode].name,
    storyTarotCoexistence,
    prologueStoryCards,
    cards,
    setupApplied: false,
    firstTestUsed: {},
    wheelUsed: false,
    justiceUsed: false,
    moonRescueUsed: {},
  }
  flags.universalTarotReading = reading
  api?.info?.(`🔮 通用塔罗占卜（${reading.modeName}）：${cards.map(c => `${c.name}${c.orientation === 'reverse' ? '（逆位）' : '（正位）'}`).join('、')}。`)
  return reading
}

// 关前静态/开局效果落地（在 afterChaosBagSetup 阶段调用：此时调查员、手牌、资源、混乱袋均已初始化）。
export function applyUniversalTarotSetupEffects(state, api = null) {
  const reading = state?.scenarioFlags?.universalTarotReading
  if (!reading || reading.setupApplied) return []
  reading.setupApplied = true
  const applied = []
  const investigators = state.investigators || []

  for (const card of reading.cards || []) {
    const { effect, orientation, arcana } = card
    if (!effect) continue

    if (effect.kind === 'startingResources') {
      for (const inv of investigators) {
        inv.resources = Math.max(0, Number(inv.resources || 0) + effect.amount)
      }
      if (effect.noGainTurn1) state.scenarioFlags.tarotNoResourceTurn1 = true
      applied.push({ arcana, orientation, kind: effect.kind, amount: effect.amount })
    } else if (effect.kind === 'startingHand') {
      for (const inv of investigators) {
        if (effect.amount > 0) {
          for (let i = 0; i < effect.amount && (inv.deck || []).length > 0; i++) {
            inv.hand ||= []
            inv.hand.push(inv.deck.pop())
          }
        } else if (effect.amount < 0) {
          const drop = Math.min(Math.abs(effect.amount), (inv.hand || []).length)
          for (let i = 0; i < drop; i++) {
            const removed = inv.hand.pop()
            if (removed) (inv.deck ||= []).unshift(removed)
          }
        }
      }
      if (effect.noDrawTurn1) state.scenarioFlags.tarotNoDrawTurn1 = true
      applied.push({ arcana, orientation, kind: effect.kind, amount: effect.amount })
    } else if (effect.kind === 'handSize') {
      for (const inv of investigators) {
        inv.handLimitMod = Number(inv.handLimitMod || 0) + effect.amount
      }
      applied.push({ arcana, orientation, kind: effect.kind, amount: effect.amount })
    } else if (effect.kind === 'vitalsMod') {
      for (const inv of investigators) {
        if (effect.stat === 'health') inv.health = Math.max(1, Number(inv.health || 5) + effect.amount)
        if (effect.stat === 'sanity') inv.sanity = Math.max(1, Number(inv.sanity || 5) + effect.amount)
      }
      applied.push({ arcana, orientation, kind: effect.kind, stat: effect.stat, amount: effect.amount })
    } else if (effect.kind === 'turn1Actions') {
      for (const inv of investigators) {
        inv.actionsLeft = Math.max(1, Number(inv.actionsLeft ?? 3) + effect.amount)
      }
      applied.push({ arcana, orientation, kind: effect.kind, amount: effect.amount })
    } else if (effect.kind === 'chaosSwap') {
      const bag = state.chaosBag
      if (Array.isArray(bag) && bag.length) {
        if (effect.mode === 'skullToZero') {
          const idx = bag.indexOf('skull')
          if (idx >= 0) bag[idx] = '0'
        } else if (effect.mode === 'highestToSkull') {
          const priority = ['+2', '+1', '0']
          for (const token of priority) {
            const idx = bag.indexOf(token)
            if (idx >= 0) {
              bag[idx] = 'skull'
              break
            }
          }
        }
      }
      applied.push({ arcana, orientation, kind: effect.kind, mode: effect.mode })
    } else if (effect.kind === 'searchAlly') {
      for (const inv of investigators) {
        const deck = inv.deck || []
        const idx = deck.findIndex(code => {
          const def = ALL_CARDS[code]
          return def?.type === 'asset' && (def.traits || []).some(t => String(t).toLowerCase() === 'ally')
        })
        if (idx >= 0) {
          const [found] = deck.splice(idx, 1)
          if (effect.mode === 'draw') (inv.hand ||= []).push(found)
          else (state.removedFromGame ||= []).push(found)
        }
      }
      applied.push({ arcana, orientation, kind: effect.kind, mode: effect.mode })
    } else if (effect.kind === 'weaknessMod') {
      if (effect.mode === 'removeOne') {
        for (const inv of investigators) {
          const deck = inv.deck || []
          const idx = deck.findIndex(code => ALL_CARDS[code]?.subtype === 'basicweakness')
          if (idx >= 0) {
            const [removed] = deck.splice(idx, 1)
            ;(state.removedFromGame ||= []).push(removed)
          }
        }
      }
      applied.push({ arcana, orientation, kind: effect.kind, mode: effect.mode })
    } else if (effect.kind === 'deckMillOrRescue' && effect.mode === 'discardTop5') {
      for (const inv of investigators) {
        const deck = inv.deck || []
        const weaknesses = []
        for (let i = 0; i < 5 && deck.length > 0; i++) {
          const top = deck.pop()
          const def = ALL_CARDS[top]
          if (def && ['weakness', 'basicweakness'].includes(def.subtype)) weaknesses.push(top)
          else (inv.discard ||= []).push(top)
        }
        if (weaknesses.length) deck.unshift(...weaknesses)
      }
      applied.push({ arcana, orientation, kind: effect.kind, mode: effect.mode })
    } else if (effect.kind === 'turn1AssetRule') {
      if (effect.blockAssetsTurn1) state.scenarioFlags.tarotBlockAssetsTurn1 = true
      if (effect.costReduction) state.scenarioFlags.tarotOpeningAssetDiscount = effect.costReduction
      applied.push({ arcana, orientation, kind: effect.kind })
    } else if (effect.kind === 'slotMod') {
      state.scenarioFlags.tarotSlotMod = { amount: effect.amount, maxTypes: effect.maxTypes || 1 }
      applied.push({ arcana, orientation, kind: effect.kind, amount: effect.amount })
    } else {
      // ongoing / firstTest / chaos / resolution / endOfGame 效果由动态钩子读取。
      applied.push({ arcana, orientation, kind: effect.kind, deferred: true })
    }
  }

  reading.appliedEffects = applied
  if (applied.length) {
    api?.info?.(`✨ 通用塔罗效果已生效（${applied.length} 项）。`)
  }
  return applied
}

// 技能修正读点（2 女祭司 / 3 女皇 / 4 皇帝 / 5 教皇：每回合首次对应技能检定 +/-1）。
export function tarotSkillModifier(state, inv, skill) {
  const reading = state?.scenarioFlags?.universalTarotReading
  if (!reading?.cards?.length || !inv || !skill) return 0
  const round = Number(state.round || 1)
  const key = `${inv.seat}:${round}:${skill}`
  if (reading.firstTestUsed?.[key]) return 0
  let delta = 0
  for (const card of reading.cards) {
    if (card.effect?.kind === 'firstSkillTest' && card.effect.skill === skill) {
      delta += Number(card.effect.amount || 0)
    }
  }
  return delta
}

// 检定结算后钩子：标记每回合首次技能检定已消耗，并结算 17 星星（旧印治愈 / 自动失败受 1 伤或恐）。
export function tarotAfterTest(state, inv, result, api = null) {
  const reading = state?.scenarioFlags?.universalTarotReading
  if (!reading?.cards?.length || !inv || !result) return
  if (result.skill) {
    reading.firstTestUsed ||= {}
    reading.firstTestUsed[`${inv.seat}:${Number(state.round || 1)}:${result.skill}`] = true
  }
  for (const card of reading.cards) {
    if (card.effect?.kind !== 'tokenHarmOrHeal') continue
    if (result.token !== card.effect.triggerToken) continue
    if (card.effect.mode === 'heal') {
      if ((inv.damage || 0) > 0) api?.healDamage?.(inv.seat, 1)
      else if ((inv.horror || 0) > 0) api?.healHorror?.(inv.seat, 1)
    } else if (card.effect.mode === 'harm') {
      api?.horror?.(inv.seat, 1)
    }
  }
}

// 结局经验修正（0 愚者：正位未击败 +2 XP；逆位击败 -2 XP）。
export function tarotResolutionBonus(state, baseResult = null) {
  const reading = state?.scenarioFlags?.universalTarotReading
  if (!reading?.cards?.length) return baseResult
  const fool = reading.cards.find(card => card.arcana === 0)
  if (!fool) return baseResult
  const anyUndefeated = (state.investigators || []).some(inv => !inv.defeated)
  const anyDefeated = (state.investigators || []).some(inv => inv.defeated)
  let xpDelta = 0
  if (fool.orientation === 'upright' && anyUndefeated) xpDelta += 2
  if (fool.orientation === 'reverse' && anyDefeated) xpDelta -= 2
  if (!xpDelta) return baseResult
  const merged = { ...(baseResult || { award: true, bonus: 0 }) }
  merged.bonus = Math.max(0, Number(merged.bonus || 0) + xpDelta)
  merged.tarotXpDelta = xpDelta
  return merged
}

// 牌桌/日志摘要文本（纯只读）。
export function describeUniversalTarot(state) {
  const reading = state?.scenarioFlags?.universalTarotReading
  if (!reading?.cards?.length) return []
  const labels = reading.cards.map(card =>
    `${card.name}${card.orientation === 'reverse' ? '（逆位）' : '（正位）'}：${card.summary}`)
  return [`通用塔罗占卜（${reading.modeName}）：${labels.join('；')}`]
}

// 自检：22 张大阿卡纳必须完整覆盖 0–21，且每张均含正/逆位说明与效果对象。
export function validateUniversalTarotTable() {
  const ids = Object.keys(UNIVERSAL_TAROT_EFFECTS).map(Number).sort((a, b) => a - b)
  if (ids.length !== 22) throw new Error(`通用塔罗表必须包含 22 张大阿卡纳（实际 ${ids.length}）`)
  for (let i = 0; i < 22; i++) {
    if (ids[i] !== i) throw new Error(`通用塔罗表缺少大阿卡纳 ${i}`)
    const entry = UNIVERSAL_TAROT_EFFECTS[i]
    for (const facing of TAROT_ORIENTATIONS) {
      if (!entry[facing]?.summary || !entry[facing]?.effect?.kind) {
        throw new Error(`大阿卡纳 ${i} 缺少 ${facing} 效果定义`)
      }
    }
  }
  return { count: ids.length, modes: TAROT_READING_MODE_IDS.length }
}
