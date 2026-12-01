// 独立支线《致命电影》（Film Fatale · 72001，pack `film_fatale`）共享数据。
//
// 参考（权威）：
//   Scenario/Scenarios/FilmFatale.hs + Scenarios/FilmFatale/Helpers.hs
//   Act|Agenda|Location/CardDefs/FilmFatale.hs
//   frontend/src/arkham/data/side-stories.json（72001：xp 3 / Standard,Hard）
//   frontend/src/locales/en/standalone/filmFatale.json
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../identities.js'

export const CAMPAIGN_ID = 'filmFatale'
export const SCENARIO_ID = 'filmFatale'
export const PACK_ID = 'filmFataleCampaign'
export const REFERENCE_CODE = '72001'
export const OPENING_EXPERIENCE = 3

// side-stories.json（72001）两档混乱袋：Standard 14 枚 / Hard 13 枚。
export const CHAOS_BAGS = Object.freeze({
  standard: Object.freeze([
    '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
    'skull', 'skull', 'autofail', 'eldersign',
  ]),
  hard: Object.freeze([
    '0', '0', '-1', '-1', '-1', '-2', '-3', '-4', '-6',
    'skull', 'skull', 'autofail', 'eldersign',
  ]),
})

// 核心剧情与道具卡号
export const HELIOS_TELESCOPE_CODE = '72005'
export const STAFF_OF_THE_SERPENT_CODE = '72006'
export const ACCURSED_CAPE_CODE = '72007'
export const PROP_CODES = Object.freeze([
  HELIOS_TELESCOPE_CODE,
  STAFF_OF_THE_SERPENT_CODE,
  ACCURSED_CAPE_CODE,
])
export const ERIKA_STRAND_CODE = '72022'
export const ANDRE_PATEL_CODE = '72024'

// 三大片场分支定义：
//   · cosmicJourney      太空片场（72025–72036b）
//   · forgottenIsland    丛林片场（72037–72047）
//   · abominableContessa 哥特片场（72048–72059）
export const BRANCH_KEYS = Object.freeze([
  'cosmicJourney',
  'forgottenIsland',
  'abominableContessa',
])

export const FEATURE_FILMS = Object.freeze({
  cosmicJourney: Object.freeze({
    id: 'cosmicJourney',
    name: '宇宙之旅',
    nameEn: 'A Cosmic Journey',
    encounterGroupId: 'cosmicJourney',
    encounterCode: 'cosmic_journey',
    propCode: HELIOS_TELESCOPE_CODE,
    setLocationId: 'spaceSet',
    act2Code: '72025',
    act3Code: '72026',
    actCodes: Object.freeze(['72025', '72026']),
    locationIds: Object.freeze([
      'highRulersBastion',
      'teetawnPassage',
      'ritualSiteTeetawn',
      'tothisBarrens',
      'ritualSiteTothis',
    ]),
    encounterLocationId: 'lostAsteroid',
    encounterLocationCode: '72034',
    bossCode: '72032',
    bossBackCode: '72032b',
    bossSpawnLocationId: 'highRulersBastion',
    vehicleCode: '72036',
    vehicleBackCode: '72036b',
    // 单面遭遇卡（进入本分支遭遇牌库或作为其它分支的胶片牌库）：
    // 72033 x2 土星人劳工民兵、72034 x2 迷失的小行星、72035 x2 天体骤雨。
    encounterDeckCodes: Object.freeze([
      '72033', '72033', '72034', '72034', '72035', '72035',
    ]),
    addedTokens: Object.freeze(['tablet', 'tablet']),
    victoryResolution: 'resolution2',
    failureResolution: 'resolution1',
  }),
  forgottenIsland: Object.freeze({
    id: 'forgottenIsland',
    name: '被遗忘的岛屿',
    nameEn: 'The Forgotten Island',
    encounterGroupId: 'forgottenIsland',
    encounterCode: 'forgotten_island',
    propCode: STAFF_OF_THE_SERPENT_CODE,
    setLocationId: 'jungleSet',
    act2Code: '72037',
    act3Code: '72038',
    actCodes: Object.freeze(['72037', '72038']),
    locationIds: Object.freeze([
      'westernRidge',
      'tarPit',
      'easternRidge',
      'jungleRiver',
      'ruinsOfTheSerpentKing',
    ]),
    bossCode: '72044',
    bossBackCode: '72044b',
    bossSpawnLocationId: 'jungleRiver',
    // 单面遭遇卡：72045 x3 伤齿龙、72046 x2 原初恐惧、72047 x2 意外变形。
    encounterDeckCodes: Object.freeze([
      '72045', '72045', '72045', '72046', '72046', '72047', '72047',
    ]),
    addedTokens: Object.freeze(['elderthing', 'elderthing']),
    victoryResolution: 'resolution3',
  }),
  abominableContessa: Object.freeze({
    id: 'abominableContessa',
    name: '可憎的伯爵夫人',
    nameEn: 'The Abominable Contessa',
    encounterGroupId: 'abominableContessa',
    encounterCode: 'abominable_contessa',
    propCode: ACCURSED_CAPE_CODE,
    setLocationId: 'gothicSet',
    act2Code: '72048',
    act3Code: '72049',
    actCodes: Object.freeze(['72048', '72049']),
    locationIds: Object.freeze([
      'castleHallways',
      'catacombs',
      'clockTower',
      'moonlitGarden',
      'throneOfBlood',
    ]),
    bossCode: '72055',
    bossBackCode: '72055b',
    bossSpawnLocationId: 'throneOfBlood',
    // 单面遭遇卡：72056 x2 吸血鬼仆从、72057 x1 狼人、72058 x2 地狱之火、72059 x2 吸血鬼之吻。
    encounterDeckCodes: Object.freeze([
      '72056', '72056', '72057', '72058', '72058', '72059', '72059',
    ]),
    addedTokens: Object.freeze(['cultist', 'cultist']),
    victoryResolution: 'resolution4',
  }),
})

export const BRANCH_BY_PROP = Object.freeze({
  [HELIOS_TELESCOPE_CODE]: 'cosmicJourney',
  [STAFF_OF_THE_SERPENT_CODE]: 'forgottenIsland',
  [ACCURSED_CAPE_CODE]: 'abominableContessa',
})

// 战役日志字段（含所选/主导片场 featureFilm、拍摄与结局记录、遗物/道具奖励等）
export const RECORD_TYPES = Object.freeze({
  featureFilm: 'string',
  theInvestigatorsMadeTheirCallTime: 'boolean',
  andrePatelJoinedTheInvestigators: 'boolean',
  andrePatelDisappearedOnLotC: 'boolean',
  cosmicJourneyCompleted: 'boolean',
  forgottenIslandCompleted: 'boolean',
  abominableContessaCompleted: 'boolean',
  lotCFellToMadness: 'boolean',
  earnedRelicProps: 'string[]',
})

export const RECORD_LABELS = Object.freeze({
  featureFilm: '主导片场电影',
  theInvestigatorsMadeTheirCallTime: '调查员完成了报到',
  andrePatelJoinedTheInvestigators: '安德烈·帕特尔加入了调查员',
  andrePatelDisappearedOnLotC: '安德烈·帕特尔在 C 片场失踪',
  cosmicJourneyCompleted: '《宇宙之旅》片场危机已化解',
  forgottenIslandCompleted: '《被遗忘的岛屿》片场危机已化解',
  abominableContessaCompleted: '《可憎的伯爵夫人》片场危机已化解',
  lotCFellToMadness: 'C 片场陷入了疯狂',
  earnedRelicProps: '获得的电影遗物道具',
})

// ---------------------------------------------------------------------------
// 卡面数据助手（权威数据来自 cards-data）
// ---------------------------------------------------------------------------
export function printed(code) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Film Fatale card: ${code}`)
  return {
    code, originalCode: code,
    name: card.nameZh || card.name, nameEn: card.name,
    subname: card.subnameZh || card.subname || '', subnameEn: card.subname || '',
    text: card.textZh || card.text || '', textEn: card.text || '',
    backText: card.backTextZh || card.backText || '', backTextEn: card.backText || '',
    backName: card.backNameZh || card.backName || '', backNameEn: card.backName || '',
    type: card.type, traits: [...(card.traits || [])],
    ...(card.victory != null ? { victory: card.victory } : {}),
    ...(card.health != null ? { health: card.health } : {}),
    ...(card.healthPerInvestigator ? { healthPerInvestigator: true } : {}),
    ...(card.sanity != null ? { sanity: card.sanity } : {}),
    ...(card.fight != null ? { fight: card.fight } : {}),
    ...(card.evade != null ? { evade: card.evade } : {}),
    ...(card.shroud != null ? { shroud: card.shroud } : {}),
    ...(card.clues != null ? { clues: card.clues } : {}),
    ...(card.cluesFixed ? { cluesFixed: true } : {}),
    ...(card.doom != null ? { doom: card.doom } : {}),
    ...(card.stage != null ? { stage: card.stage } : {}),
    ...(card.cost != null ? { cost: card.cost } : {}),
    ...(card.slot ? { slot: card.slot } : {}),
  }
}

export function location({ id, code, linkedCode = null, connections = [], symbol = null, links = [], extra = {} }) {
  const data = printed(code)
  const card = ALL_CARDS[code]
  return {
    ...data,
    id,
    code,
    ...(linkedCode ? { linkedOriginalCode: linkedCode } : {}),
    shroud: card.shroud,
    connections: [...connections],
    ...(symbol ? { symbols: { front: { symbol, links: [...links] } } } : {}),
    ...extra,
  }
}

export function stage(code, { number, doom = null } = {}) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Film Fatale stage: ${code}`)
  const data = printed(code)
  return {
    ...data,
    id: `${card.type}${code}`,
    type: card.type,
    stage: `${number ?? card.stage ?? 1}a`,
    reveal: { type: 'campaignRule' },
    // 《致命电影》两张议程均为固定毁灭阈值（Static 5 / Static 13）。
    ...(card.type === 'agenda' ? { doomThreshold: Number(doom ?? card.doom) || 5 } : {}),
  }
}

export function encounterDefinitions(codes) {
  const enemies = {}
  const treacheries = {}
  const storyAssets = {}
  for (const code of new Set(codes)) {
    const card = ALL_CARDS[code]
    if (!card) throw new RangeError(`Unknown Film Fatale encounter definition: ${code}`)
    const base = printed(code)
    if (card.type === 'enemy') {
      const keywords = String(card.text || '')
      enemies[code] = {
        ...base,
        fight: card.fight ?? null,
        evade: card.evade ?? null,
        health: card.health ?? null,
        healthPerInvestigator: Boolean(card.healthPerInvestigator),
        damage: card.damage || 0,
        horror: card.horror || 0,
        ...(card.victory != null ? { victory: card.victory } : {}),
        ...Object.fromEntries(['Hunter', 'Aloof', 'Massive', 'Retaliate', 'Alert', 'Elusive']
          .filter(keyword => new RegExp(`\\b${keyword}\\.`).test(keywords))
          .map(keyword => [keyword.toLowerCase(), true])),
        elite: (card.traits || []).includes('Elite'),
      }
    } else if (card.type === 'treachery') {
      treacheries[code] = {
        ...base,
        entryRevelation: true,
        surge: /^Surge\./m.test(card.text || ''),
        peril: /^Peril\./m.test(card.text || ''),
      }
    } else if (card.type === 'asset' || card.type === 'story') {
      storyAssets[code] = {
        ...base,
        global: true,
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
    ...(value.linkedOriginalCode ? { linkedOriginalCode: value.linkedOriginalCode } : {}),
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

// 通用只读/状态读写工具
export const codeOf = value => String(value?.originalCode || value?.code || '')
export const activeInvestigators = state => (state.investigators || []).filter(inv => inv && !inv.defeated && !inv.resigned)
export const investigatorCount = state => Number(state?.numInvestigators) || (state?.investigators || []).length || 1
export const isHardSide = state => state.difficulty === 'hard' || state.difficulty === 'expert'
export const flagsFor = state => (state.scenarioFlags ||= {})
export const filmStateOf = state => (flagsFor(state).filmFatale || {})
export const setFilmState = (state, patch) => {
  flagsFor(state).filmFatale = { ...filmStateOf(state), ...patch }
  return flagsFor(state).filmFatale
}
export const locationOf = (state, id) => (state?.locations || []).find(item => item.id === id) || null
export const shuffleWith = (api, list) => {
  if (typeof api?.shuffle === 'function') return api.shuffle([...list])
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}
