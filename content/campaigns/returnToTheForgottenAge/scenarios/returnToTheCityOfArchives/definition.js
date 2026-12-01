// 重返天机之城（returnToTheCityOfArchives · 印刷剧本参考卡 53053）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTheCityOfArchives.hs + TheForgottenAge/TheCityOfArchives.hs
//
// 重返差异（参考 53053 正反面）：
//   - 额外收集：重返天机之城（return_to_the_city_of_archives），含 2 张被奴役的实验体（53058）；
//   - 开局额外放置纳克特廊道（南翼通道，53055）入场；
//   - 巨石密库（53056）与异星培育所（53057）放在一边，随场景 1b 一并入场；
//   - 场景 2a 替换为 53054「自由通行」（任务总数由 6 项扩展为 8 项，新增“阅读了关于地球的知识”与“看到了熟悉的样本”）。
import {
  scenario as baseScenario, CUSTODIAN_CODE, HALLS_SLOTS as BASE_HALLS_SLOTS,
  REMEMBERED_TASKS as BASE_TASKS, ROOM_CODES, ROOM_SLOTS,
  SET_ASIDE_LOCATIONS as BASE_SET_ASIDE_LOCATIONS, TASK_LABELS as BASE_TASK_LABELS,
} from '../../../theForgottenAge/scenarios/theCityOfArchives/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  location, stages, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'theCityOfArchives'
export const REFERENCE_CODE = '53053'
export const SCENARIO_ID = 'returnToTheCityOfArchives'
export const CAPTIVE_SUBJECTS = '53058'
export const HALLS_SLOTS = Object.freeze([...BASE_HALLS_SLOTS, 'hallsSouthern'])
export const SET_ASIDE_LOCATIONS = Object.freeze([
  ...BASE_SET_ASIDE_LOCATIONS, 'cyclopeanVaults', 'alienConservatory',
])
export const REMEMBERED_TASKS = Object.freeze([
  ...BASE_TASKS, 'readAboutEarth', 'sawAFamiliarSpecimen',
])
export const TASK_LABELS = Object.freeze({
  ...BASE_TASK_LABELS,
  readAboutEarth: '阅读了关于地球的知识',
  sawAFamiliarSpecimen: '看到了熟悉的样本',
})
export { CUSTODIAN_CODE, ROOM_CODES, ROOM_SLOTS }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['the_city_of_archives', 'agents_of_yog', 'locked_doors', 'chilling_cold', 'striking_fear'],
  { add: ['return_to_the_city_of_archives'] },
)

const returnCards = gather(['return_to_the_city_of_archives'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => card.code !== '04264')

const locations = {
  ...structuredClone(baseScenario.locations),
  hallsSouthern: location('hallsSouthern', '53055', {
    symbol: 'plus', links: ['square', 'diamond', 'heart', 'hourglass'],
  }),
  cyclopeanVaults: location('cyclopeanVaults', '53056', {
    symbol: 'hourglass', links: ['plus', 'heart'], victory: 1,
  }),
  alienConservatory: location('alienConservatory', '53057', {
    symbol: 'heart', links: ['plus', 'hourglass'],
  }),
}
linkSymbolLocations(locations)

const acts = stages(['04241', '53054', '04243'], 'act').map((act, index) => ({
  ...act,
  reveal: { type: 'campaignRule' },
  ...(index === 0 ? { objective: { type: 'clues', perInvestigator: 2 } } : {}),
}))

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 天机之城',
  nameEn: 'Return to The City of Archives',
  intro: '你们再次在纳克特的金属廊道中苏醒。除了熟悉的北、东、西三翼之外，南翼通道深处还隐约传来异星实验体的低鸣。',
  setup: '收齐“天机之城、约格·索托斯的使徒、锁住的门、刺骨严寒、骇人恐惧、重返天机之城”遭遇组。移除原版场景 2a，改用 53054「自由通行」。开局除原版 6 处地点外，将纳克特廊道（南翼通道，53055）放置入场；将巨石密库（53056）与异星培育所（53057）连同原版 5 处地点、看管人与 4 张离体体验放在一边（于场景 1b 一并入场）。',
  setupNote: '按重返参考卡 53053 布置：新增南翼廊道、巨石密库、异星培育所与 8 项任务版场景 2a「自由通行」。',
  locations,
  replaceLocations: true,
  setAsideLocations: [...SET_ASIDE_LOCATIONS],
  acts,
}, returnCards)

if (definitionsScenario.enemies[CAPTIVE_SUBJECTS]) {
  Object.assign(definitionsScenario.enemies[CAPTIVE_SUBJECTS], { spawn: 'alienConservatory' })
}

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(gathered),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
