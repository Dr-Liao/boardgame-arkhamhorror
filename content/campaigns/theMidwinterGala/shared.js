// 独立支线《仲冬晚会》（The Midwinter Gala · 71001 · pack tmg）共享定义。
//
// 参考（权威）：
//   Scenario/Scenarios/TheMidwinterGala.hs
//   frontend/src/arkham/data/side-stories.json（71001：xp 2 / Standard,Hard,Expert）
//   frontend/src/locales/en/standalone/theMidwinterGala.json + zh/standalone/theMidwinterGala.json
//   src/cards/cards-data.js（pack === 'tmg'，71001–71062，74 张）
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../identities.js'

export const CAMPAIGN_ID = 'theMidwinterGala'
export const SCENARIO_ID = 'theMidwinterGala'
export const PACK_ID = 'tmgCampaign'
export const REFERENCE_CODE = '71001'
export const OPENING_EXPERIENCE = 2

// side-stories.json 71001 difficultyLevels（Standard / Hard / Expert 三档，每档 17 枚）。
export const CHAOS_BAGS = Object.freeze({
  standard: Object.freeze([
    '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
    'skull', 'skull', 'cultist', 'tablet', 'elderthing', 'autofail', 'eldersign',
  ]),
  hard: Object.freeze([
    '0', '0', '-1', '-1', '-1', '-2', '-3', '-4', '-6',
    'skull', 'skull', 'cultist', 'tablet', 'elderthing', 'elderthing', 'autofail', 'eldersign',
  ]),
  expert: Object.freeze([
    '0', '-1', '-1', '-2', '-3', '-4', '-5', '-6', '-8',
    'skull', 'skull', 'cultist', 'tablet', 'elderthing', 'elderthing', 'autofail', 'eldersign',
  ]),
})

// 五大阵营完整映射（故事正反面 / 领袖支援与敌对化敌人 / 三名宾客支援 / 对手专属遭遇卡 / 对应结局与谈判技能）。
export const FACTION_ORDER = Object.freeze([
  'theFoundation',
  'miskatonicUniversity',
  'theSyndicate',
  'theSilverTwilightLodge',
  'localsOfKingsport',
])

export const FACTIONS = Object.freeze({
  theFoundation: Object.freeze({
    id: 'theFoundation',
    klass: 'guardian',
    name: '基金会',
    nameEn: 'The Foundation',
    storyAllied: '71015',
    storyRival: '71015b',
    leaderAsset: '71016',
    leaderEnemy: '71016b',
    leaderName: '瓦莱里娅·安东诺娃',
    guests: Object.freeze(['71017', '71018', '71019']),
    rivalCard: '71020',
    rivalParleySkill: 'combat',
    rivalParleyDifficulty: 3,
    advanceCluesPerInvestigator: 2,
    resolution: 'resolution2',
    rewardSummary: '瓦莱里娅·安东诺娃将萨纳斯之宝暂留给你们保管，并认可你们协助基金会调查灯笼会。',
  }),
  miskatonicUniversity: Object.freeze({
    id: 'miskatonicUniversity',
    klass: 'seeker',
    name: '密斯卡托尼克大学',
    nameEn: 'Miskatonic University',
    storyAllied: '71021',
    storyRival: '71021b',
    leaderAsset: '71022',
    leaderEnemy: '71022b',
    leaderName: '考德威尔·菲利普斯',
    guests: Object.freeze(['71023', '71024', '71025']),
    rivalCard: '71026',
    rivalParleySkill: 'intellect',
    rivalParleyDifficulty: 3,
    advanceCluesPerInvestigator: 0,
    resolution: 'resolution3',
    rewardSummary: '菲利普斯院长委托你们暂时保管萨纳斯之宝，并邀请你们日后带回密斯卡托尼克大学进一步研究。',
  }),
  theSyndicate: Object.freeze({
    id: 'theSyndicate',
    klass: 'rogue',
    name: '辛迪加',
    nameEn: 'The Syndicate',
    storyAllied: '71027',
    storyRival: '71027b',
    leaderAsset: '71028',
    leaderEnemy: '71028b',
    leaderName: '约翰尼·瓦隆',
    guests: Object.freeze(['71029', '71030', '71031']),
    rivalCard: '71032',
    rivalParleySkill: 'agility',
    rivalParleyDifficulty: 3,
    advanceCluesPerInvestigator: 4,
    resolution: 'resolution4',
    rewardSummary: '约翰尼·瓦隆把萨纳斯之宝当作派对纪念品留给了你们，并附上一笔丰厚酬劳。',
  }),
  theSilverTwilightLodge: Object.freeze({
    id: 'theSilverTwilightLodge',
    klass: 'mystic',
    name: '银暮秘社',
    nameEn: 'The Silver Twilight Lodge',
    storyAllied: '71033',
    storyRival: '71033b',
    leaderAsset: '71034',
    leaderEnemy: '71034b',
    leaderName: '卡尔·桑福德',
    guests: Object.freeze(['71035', '71036', '71037']),
    rivalCard: '71038',
    rivalParleySkill: 'willpower',
    rivalParleyDifficulty: 3,
    advanceCluesPerInvestigator: 5,
    resolution: 'resolution5',
    rewardSummary: '你们并未将萨纳斯之宝交到卡尔·桑福德手中，而是私下带走了宝石，希望能克制它的力量。',
  }),
  localsOfKingsport: Object.freeze({
    id: 'localsOfKingsport',
    klass: 'survivor',
    name: '金斯波特居民',
    nameEn: 'Locals of Kingsport',
    storyAllied: '71039',
    storyRival: '71039b',
    leaderAsset: '71040',
    leaderEnemy: '71040b',
    leaderName: '威廉·班恩',
    guests: Object.freeze(['71041', '71042', '71043']),
    rivalCard: '71044',
    rivalParleySkill: 'any',
    rivalParleyDifficulty: 4,
    advanceCluesPerInvestigator: 3,
    resolution: 'resolution6',
    rewardSummary: '威廉·班恩船长相信萨纳斯之宝在你们手中或许能行善，将宝石郑重交还给你们。',
  }),
})

export const FACTION_BY_RESOLUTION = Object.freeze(Object.fromEntries(
  FACTION_ORDER.map(id => [FACTIONS[id].resolution, id]),
))
export const ALL_LEADER_ASSET_CODES = Object.freeze(FACTION_ORDER.map(id => FACTIONS[id].leaderAsset))
export const ALL_LEADER_ENEMY_CODES = Object.freeze(FACTION_ORDER.map(id => FACTIONS[id].leaderEnemy))
export const ALL_RIVAL_STORY_CODES = Object.freeze(FACTION_ORDER.map(id => FACTIONS[id].storyRival))
export const ALL_ALLIED_STORY_CODES = Object.freeze(FACTION_ORDER.map(id => FACTIONS[id].storyAllied))
export const ALL_RIVAL_CARD_CODES = Object.freeze(FACTION_ORDER.map(id => FACTIONS[id].rivalCard))
export const ALL_GUEST_ASSET_CODES = Object.freeze(FACTION_ORDER.flatMap(id => FACTIONS[id].guests))

export const RESOLUTION_IDS = Object.freeze([
  'noResolution',
  'resolution1',
  'resolution2',
  'resolution3',
  'resolution4',
  'resolution5',
  'resolution6',
  'resolution7',
])

// 战役日志记录结构（涵盖所选阵营、对手阵营、萨纳斯之宝归属、各阵营结局与奖励、计分明细）。
export const RECORD_TYPES = Object.freeze({
  alliedFaction: 'string',
  rivalFaction: 'string',
  jewelOfSarnathOwner: 'string',
  jewelOfSarnathEarned: 'boolean',
  theInvestigatorsSurvivedTheMidwinterGala: 'boolean',
  theInvestigatorsWereDefeatedAtTheMidwinterGala: 'boolean',
  factionEnding: 'string',
  factionRewardNote: 'string',
  guestRewardsEarned: 'string[]',
  midwinterScore: 'number',
  midwinterBonusXp: 'number',
})

export const RECORD_LABELS = Object.freeze({
  alliedFaction: '结盟阵营',
  rivalFaction: '对手阵营',
  jewelOfSarnathOwner: '萨纳斯之宝归属',
  jewelOfSarnathEarned: '获得萨纳斯之宝（后续冒险可洗入遭遇牌库）',
  theInvestigatorsSurvivedTheMidwinterGala: '调查员在仲冬晚会中生还',
  theInvestigatorsWereDefeatedAtTheMidwinterGala: '调查员在仲冬晚会中被击败',
  factionEnding: '阵营结局分支',
  factionRewardNote: '阵营结局与奖励纪要',
  guestRewardsEarned: '可带走的宾客支援奖励',
  midwinterScore: '仲冬晚会结算得分',
  midwinterBonusXp: '仲冬晚会得分奖励经验',
})

// ---------------------------------------------------------------------------
// 卡面数据助手（权威数据来自 cards-data.js）
// ---------------------------------------------------------------------------
export function printed(code) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown The Midwinter Gala card: ${code}`)
  return {
    code,
    originalCode: code,
    name: card.nameZh || card.name,
    nameEn: card.name,
    subname: card.subnameZh || card.subname || '',
    subnameEn: card.subname || '',
    text: card.textZh || card.text || '',
    textEn: card.text || '',
    backText: card.backTextZh || card.backText || '',
    backTextEn: card.backText || '',
    backName: card.backNameZh || card.backName || '',
    backNameEn: card.backName || '',
    type: card.type,
    traits: [...(card.traits || [])],
    ...(card.victory != null ? { victory: card.victory } : {}),
    ...(card.health != null ? { health: card.health } : {}),
    ...(card.healthPerInvestigator ? { healthPerInvestigator: true } : {}),
    ...(card.sanity != null ? { sanity: card.sanity } : {}),
    ...(card.fight != null ? { fight: card.fight } : {}),
    ...(card.evade != null ? { evade: card.evade } : {}),
    ...(card.shroud != null ? { shroud: card.shroud } : {}),
    ...(card.clues != null ? { clues: card.clues } : {}),
    ...(card.doom != null ? { doom: card.doom } : {}),
    ...(card.stage != null ? { stage: card.stage } : {}),
  }
}

export function location({ id, code, connections = [], setAside = false, extra = {} }) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown The Midwinter Gala location: ${code}`)
  return {
    ...printed(code),
    id,
    code,
    shroud: card.shroud ?? 0,
    cluesPerInvestigator: card.clues ?? 0,
    connections: [...connections],
    ...(setAside ? { setAside: true } : {}),
    ...extra,
  }
}

export function stage(code, { number, doom = null, extra = {} } = {}) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown The Midwinter Gala stage: ${code}`)
  return {
    ...printed(code),
    id: `${card.type}${code}`,
    type: card.type,
    stage: `${number ?? card.stage ?? 1}a`,
    reveal: { type: 'campaignRule' },
    ...(card.type === 'agenda' ? { doomThreshold: Number(doom ?? card.doom) || 4 } : {}),
    ...extra,
  }
}

export function encounterDefinitions(codes) {
  const enemies = {}
  const treacheries = {}
  const storyAssets = {}
  for (const code of new Set(codes)) {
    const card = ALL_CARDS[code]
    if (!card) throw new RangeError(`Unknown The Midwinter Gala encounter card: ${code}`)
    const base = printed(code)
    const text = String(card.text || '')
    if (card.type === 'enemy') {
      enemies[code] = {
        ...base,
        fight: card.fight ?? null,
        evade: card.evade ?? null,
        health: card.health ?? null,
        ...(card.healthPerInvestigator ? { healthPerInvestigator: true } : {}),
        damage: card.damage || 0,
        horror: card.horror || 0,
        ...(card.victory != null ? { victory: card.victory } : {}),
        ...Object.fromEntries(['Hunter', 'Aloof', 'Massive', 'Retaliate', 'Alert', 'Patrol']
          .filter(keyword => new RegExp(`\\b${keyword}\\b`).test(text))
          .map(keyword => [keyword.toLowerCase(), true])),
        elite: (card.traits || []).includes('Elite'),
      }
    } else if (card.type === 'treachery') {
      treacheries[code] = {
        ...base,
        entryRevelation: true,
        surge: /^Surge\./m.test(text),
      }
    } else if (card.type === 'asset' || card.type === 'story') {
      storyAssets[code] = {
        ...base,
        global: card.type === 'story',
        ...(card.health != null ? { health: card.health } : {}),
        ...(card.sanity != null ? { sanity: card.sanity } : {}),
      }
    }
  }
  return { enemies, treacheries, storyAssets }
}

export function identitiesFor(scenarioData) {
  const identity = value => ({
    originalCode: value.originalCode || value.code,
    artCode: value.originalCode || value.code,
  })
  return Object.fromEntries(['locations', 'enemies', 'treacheries', 'storyAssets', 'acts', 'agendas']
    .map(category => [category, Object.fromEntries(Object.values(scenarioData[category] || {})
      .map(value => [value.id || value.code, identity(value)]))]))
}

export function bindIdentities(scenarioData) {
  const identities = identitiesFor(scenarioData)
  bindScenarioIdentities(scenarioData, identities)
  return identities
}

// ---------------------------------------------------------------------------
// 通用只读/辅助工具
// ---------------------------------------------------------------------------
export const codeOf = value => String(value?.originalCode || value?.code || '')
export const activeInvestigators = state => (state?.investigators || []).filter(inv => inv && !inv.defeated && !inv.resigned)
export const investigatorCount = state => Number(state?.numInvestigators) || (state?.investigators || []).length || 1
export const isHardSide = state => state?.difficulty === 'hard' || state?.difficulty === 'expert'
export const flagsFor = state => (state.scenarioFlags ||= {})
export const galaOf = state => (flagsFor(state).gala || {})
export const setGala = (state, patch) => {
  flagsFor(state).gala = { ...galaOf(state), ...patch }
  return flagsFor(state).gala
}
export const locationOf = (state, id) => (state?.locations || []).find(item => item.id === id) || null
export const factionDef = id => FACTIONS[id] || FACTIONS.theFoundation
export const shuffleWith = (api, list) => {
  if (typeof api?.shuffle === 'function') return api.shuffle([...list])
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}
