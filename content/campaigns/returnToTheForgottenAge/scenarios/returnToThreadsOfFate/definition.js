// 重返命运之线（returnToThreadsOfFate · 印刷剧本参考卡 53028）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToThreadsOfFate.hs + TheForgottenAge/ThreadsOfFate.hs
//
// 重返差异（参考 53028 正反面）：
//   - 遭遇组替换：黑暗教团（pentagram）→ 纳克特教团（cult_of_pnakotus）；
//   - 额外收集：重返命运之线（return_to_threads_of_fate）；
//   - 新增第四条「g/h」幕牌库（53029–53036）：布置时在「寻找新闻来源（53030）」与「寻找问题根源（53029）」间二选一；
//   - 新增双面幕背面地点：黑斯廷斯庄园（53029b）、装货码头（53034b）；
//   - 新增双面幕背面旁人资产：默尔·加文（53030b）、克林顿·弗里曼（53032b）；
//   - 新增放在一边的剧情支援：薇达·惠茨利（53037）与新版瓦卢西亚的预示者（53018）。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, ACTS_TABLE as BASE_ACTS_TABLE, ACT_BACK_ENEMIES,
  START_LOCATIONS, SET_ASIDE_LOCATIONS,
} from '../../../theForgottenAge/scenarios/threadsOfFate/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  location, stages, storyCards, linkSymbolLocations, RETURN_HARBINGER, returnHarbingerDefinition,
} from '../../scenario-utils.js'

export const BASE_ID = 'threadsOfFate'
export const REFERENCE_CODE = '53028'
export const SCENARIO_ID = 'returnToThreadsOfFate'
export const VEDA_WHITSLEY = '53037'
export const THREAD_IDS = Object.freeze(['ab', 'cd', 'ef', 'gh'])
export { START_LOCATIONS, SET_ASIDE_LOCATIONS, RETURN_HARBINGER }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['threads_of_fate', 'pnakotic_brotherhood', 'locked_doors', 'nightgaunts', 'pentagram'],
  {
    replace: { pentagram: 'cult_of_pnakotus' },
    add: ['return_to_threads_of_fate'],
  },
)

const returnCards = gather(['cult_of_pnakotus', 'return_to_threads_of_fate'])
const gathered = gather(ENCOUNTER_GROUPS)
const midnightExtras = ['01135', '01136'].map(code => ({ ...ALL_CARDS[code], quantity: 1 }))
const deckCards = [
  ...gathered.filter(card => !ACT_BACK_ENEMIES.includes(card.code)),
  ...midnightExtras,
]

// 第四条「g/h」幕牌库（53029–53036）。
export const RETURN_GH_ACTS_TABLE = Object.freeze([
  { code: '53029', thread: 'gh', stage: 1, at: 'rivertown', per: 1, next: 'deck' },
  { code: '53030', thread: 'gh', stage: 1, at: 'northside', per: 1, next: 'deck' },
  { code: '53031', thread: 'gh', stage: 2, at: 'theHastingsEstate', per: 2, next: '53036' },
  { code: '53032', thread: 'gh', stage: 2, at: 'theHastingsEstate', per: 2, next: '53035' },
  { code: '53033', thread: 'gh', stage: 2, next: '53036' },
  { code: '53034', thread: 'gh', stage: 2, next: '53035' },
  { code: '53035', thread: 'gh', stage: 3, next: null },
  { code: '53036', thread: 'gh', stage: 3, next: null },
])

export const ACTS_TABLE = Object.freeze([...BASE_ACTS_TABLE, ...RETURN_GH_ACTS_TABLE])
export const ACTS_BY_CODE = Object.freeze(Object.fromEntries(ACTS_TABLE.map(entry => [entry.code, entry])))

const ghActs = stages(RETURN_GH_ACTS_TABLE.map(entry => entry.code), 'act').map((act, index) => {
  const table = RETURN_GH_ACTS_TABLE[index]
  return {
    ...act,
    id: `actGh${index + 1}`,
    stage: `${table.stage}g`,
    thread: 'gh',
    threadStage: table.stage,
    next: table.next,
    reveal: { type: 'campaignRule' },
    objective: table.at
      ? { type: 'clues', perInvestigator: table.per, atLocation: table.at }
      : { type: 'actRule' },
  }
})

// 新增两个双面幕背面地点（53029b 黑斯廷斯庄园、53034b 装货码头）。
const locations = {
  ...structuredClone(baseScenario.locations),
  theHastingsEstate: location('theHastingsEstate', '53029b', {
    symbol: 'square', links: ['diamond', 'circle'],
  }),
  loadingDocks: location('loadingDocks', '53034b', {
    symbol: 'squiggle', links: ['circle'],
  }),
}
linkSymbolLocations(locations)
// 保留基础无符号双向连接。
const REVERSE_LINKS = {
  velmasDiner: 'easttown',
  curiositieShoppe: 'northside',
  townHall: 'downtown',
  arkhamPoliceStation: 'easttown',
  trainTracks: 'northside',
}
for (const [id, target] of Object.entries(REVERSE_LINKS)) {
  if (!locations[id].connections.includes(target)) locations[id].connections.push(target)
  if (!locations[target].connections.includes(id)) locations[target].connections.push(id)
}

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 命运之线',
  nameEn: 'Return to Threads of Fate',
  intro: '阿卡姆的暗流比你们记忆中更加错综复杂：除了遗物、亚历山卓与伊塔卡的三条线索，《广告商报》的一则异闻又牵出了另一支探险队的行踪。',
  setup: '收齐“命运之线、纳克特兄弟会、锁住的门、夜魇、纳克特教团、重返命运之线”遭遇组，再取“追猎鬼影”“错误指示”各 1 张。把市政厅、伊塔卡、探险日志、亚历山卓·维拉、古代遗物、薇达·惠茨利（53037）与新版瓦卢西亚的预示者（53018）放在一边。按战役记录与布置选择组成四本幕牌库（A/B、C/D、E/F 与新增 G/H 线）。调查员从河岸城开始。',
  setupNote: '按重返参考卡 53028 布置：黑暗教团替换为纳克特教团，新增第四条「g/h」幕牌库与薇达·惠茨利剧情支援。',
  locations,
  replaceLocations: true,
  acts: [...baseScenario.acts, ...ghActs],
  storyAssets: {
    ...baseScenario.storyAssets,
    ...storyCards(['53030b', '53032b', VEDA_WHITSLEY]),
  },
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
  },
}, [...returnCards, ...midnightExtras, ALL_CARDS[RETURN_HARBINGER]])

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(deckCards),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
