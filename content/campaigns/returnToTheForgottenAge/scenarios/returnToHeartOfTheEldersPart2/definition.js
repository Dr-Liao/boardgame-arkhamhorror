// 重返久远腹地（下）（returnToHeartOfTheEldersPart2 · 印刷剧本参考卡 53048）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToHeartOfTheEldersPart2.hs + TheForgottenAge/HeartOfTheElders.hs
//
// 重返差异（参考 53048 正反面）：
//   - 遭遇组替换：伊格的毒液（venom）→ 剧毒仇恨（venomous_hate）；
//   - 额外收集：重返昆扬（return_to_knyan）；
//   - 4 个重返昆扬地点（53049 昆扬遗迹 / 53050 地下沼泽 / 53051 钻地魔虫深渊 / 53052 险恶坡道）
//     与原版 4 处古代地点按紫月/蓝三角/红方/绿菱配对，每对随机留 1 张、移出另 4 张；
//   - 瓦卢西亚的预示者改用新版 53018（沉睡者归来）；
//   - 新版探索规则：探索牌库初始仅含 5 张地点（不含诡计）；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库；
//   - 昆扬之口的检查补给品能力可在任意地点使用，且可弃掉敌人或诡计。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, DESCENT_TO_YOTH,
} from '../../../theForgottenAge/scenarios/heartOfTheEldersPart2/definition.js'
import { bindScenarioIdentities } from '../../../../identities.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  location, linkSymbolLocations, identitiesFor, RETURN_HARBINGER, returnHarbingerDefinition,
} from '../../scenario-utils.js'

export const BASE_ID = 'heartOfTheEldersPart2'
export const REFERENCE_CODE = '53048'
export const SCENARIO_ID = 'returnToHeartOfTheEldersPart2'
export { DESCENT_TO_YOTH, RETURN_HARBINGER }

export const KNYAN_PAIRS = Object.freeze([
  ['darkHollow', 'ruinsOfKnYan'],             // triangle: 04224 / 53049
  ['hallOfIdolatry', 'chthonianDepths'],      // square:   04223 / 53051
  ['perilousGulch', 'subterraneanSwamp'],     // diamond:  04225 / 53050
  ['crystalPillars', 'treacherousDescent'],   // moon:     04226 / 53052
])

export const ENCOUNTER_GROUPS = returnToGroups(
  ['knyan', 'heart_of_the_elders', 'agents_of_yig', 'venom', 'ruins', 'traps', 'poison'],
  {
    replace: { venom: 'venomous_hate' },
    add: ['return_to_knyan'],
  },
)

const returnCards = gather(['venomous_hate', 'return_to_knyan'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => card.code !== '04102')
const extraCards = [ALL_CARDS['04102'], ALL_CARDS[RETURN_HARBINGER]]

const locations = {
  ...structuredClone(baseScenario.locations),
  ruinsOfKnYan: location('ruinsOfKnYan', '53049', {
    symbol: 'triangle', links: ['equals', 'circle', 'square'], victory: 1,
  }),
  subterraneanSwamp: location('subterraneanSwamp', '53050', {
    symbol: 'diamond', links: ['equals', 'circle', 'moon'], victory: 1,
  }),
  chthonianDepths: location('chthonianDepths', '53051', {
    symbol: 'square', links: ['heart', 'triangle', 'circle'], victory: 1,
  }),
  treacherousDescent: location('treacherousDescent', '53052', {
    symbol: 'moon', links: ['heart', 'diamond', 'circle'], victory: 1,
  }),
}
linkSymbolLocations(locations)

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 久远腹地（下）',
  nameEn: 'Return to Heart of the Elders, Part 2',
  intro: '穿过石门，昆扬地底的古老洞窟在幽暗红光中延展。地下的沼泽、险坡与未知裂谷正等待探险队的脚步。',
  setup: '收齐“昆扬、久远腹地、伊格的使徒、剧毒仇恨、被遗忘的遗迹、致命陷阱、毒素、重返昆扬”遭遇组；把深入幽嘶、新版瓦卢西亚的预示者（53018）与未入牌组的中毒放一边；将“丛林在注视”列出的卡牌放进胜利区。从 4 对昆扬地点（原版 + 53049–53052）中各随机保留 1 张、移出另 4 张，与宽阔步道组成 5 张纯地点探索牌库（不含诡计）。昆扬之口（深藏其下）的检查补给品可在任意地点使用且可弃敌人与诡计；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库。',
  setupNote: '按重返参考卡 53048 布置：毒液替换为剧毒仇恨、混入 4 处重返昆扬地点并启用新版探索规则。',
  locations,
  replaceLocations: true,
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
  },
}, [...returnCards, ...extraCards])

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(gathered),
}

export const identities = identitiesFor(scenario)
identities.locations.mouthOfKnYan.linkedOriginalCode ||= '04206'
bindScenarioIdentities(scenario, identities)
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
