// 重返界限彼端（returnToTheBoundaryBeyond · 印刷剧本参考卡 53038）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTheBoundaryBeyond.hs + TheForgottenAge/TheBoundaryBeyond.hs
//
// 重返差异（参考 53038 正反面）：
//   - 遭遇组替换：时间洪流（flux）→ 时间猎手（temporal_hunters）；
//     条件遭遇组中 黑暗教团 → 纳克特教团（cult_of_pnakotus）、伊格的毒液 → 剧毒仇恨（venomous_hate）；
//   - 额外收集：重返界限彼端（return_to_the_boundary_beyond）；
//   - 6 处新版现代墨西哥城地点（53039–53044）与原版 6 处配对，每处随机保留 1 张、移出另 1 张；
//   - 瓦卢西亚的预示者改用新版 53018（沉睡者归来）；
//   - 探索牌库仅包含 12 张单面[[古代]]地点，不再初始洗入 4 张诡计。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, PRESENT_LOCATIONS, ANCIENT_LOCATIONS,
  EXPLORATION_LOCATIONS, PLAYER_SET_ASIDE, POISON_CODE,
} from '../../../theForgottenAge/scenarios/theBoundaryBeyond/definition.js'
import {
  deriveScenario, finishScenario, gather, deckFrom, location,
  RETURN_HARBINGER, returnHarbingerDefinition,
} from '../../scenario-utils.js'

export const BASE_ID = 'theBoundaryBeyond'
export const REFERENCE_CODE = '53038'
export const SCENARIO_ID = 'returnToTheBoundaryBeyond'
export { PRESENT_LOCATIONS, ANCIENT_LOCATIONS, EXPLORATION_LOCATIONS, PLAYER_SET_ASIDE, POISON_CODE, RETURN_HARBINGER }

export const RETURN_PRESENT_CODES = Object.freeze({
  templeRuins: '53039',
  metropolitanCathedral: '53040',
  chapultepecPark: '53041',
  zocalo: '53042',
  xochimilco: '53043',
  coyoacan: '53044',
})

export const BASE_GROUPS = Object.freeze(['the_boundary_beyond', 'temporal_hunters', 'poison', 'return_to_the_boundary_beyond'])
export const BROTHERHOOD_GROUPS = Object.freeze(['pnakotic_brotherhood', 'cult_of_pnakotus'])
export const TIME_GROUPS = Object.freeze(['venomous_hate', 'guardians_of_time'])
export const FALLBACK_GROUPS = Object.freeze(['pnakotic_brotherhood', 'guardians_of_time'])

export const ENCOUNTER_GROUPS = Object.freeze([
  ...BASE_GROUPS, ...BROTHERHOOD_GROUPS, ...TIME_GROUPS,
])

const SET_ASIDE_ONLY = new Set(['04102', '04186'])
const baseDeckCards = gather(BASE_GROUPS).filter(card => !SET_ASIDE_ONLY.has(card.code))
const allReturnCards = gather(['temporal_hunters', 'cult_of_pnakotus', 'venomous_hate', 'return_to_the_boundary_beyond'])

export const CONDITIONAL_DECKS = Object.freeze({
  brotherhood: deckFrom(gather(BROTHERHOOD_GROUPS)),
  time: deckFrom(gather(TIME_GROUPS)),
  fallback: deckFrom(gather(FALLBACK_GROUPS)),
})

const locationVariants = Object.fromEntries(
  Object.entries(PRESENT_LOCATIONS).map(([id, spec]) => [
    id,
    [
      location(id, spec.code, { symbol: spec.symbol, links: spec.links }),
      location(id, RETURN_PRESENT_CODES[id], { symbol: spec.symbol, links: spec.links }),
    ],
  ]),
)

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 界限彼端',
  nameEn: 'Return to The Boundary Beyond',
  intro: '墨西哥城在银白闪电中再度撕开裂隙。街角的石墙忽而在现代与五百年前的特诺奇蒂特兰之间交错闪烁。',
  setup: '收齐“界限彼端、时间猎手、毒素、重返界限彼端”遭遇组；按混乱袋异教徒/石板标记条件加收纳克特兄弟会与纳克特教团，或剧毒仇恨与时间守卫者（均不满 2 时收纳克特兄弟会与时间守卫者）。将 6 处新版现代地点（53039–53044）与原版 6 处配对，每处随机移出 1 张、放置剩余 6 处入场。探索牌库仅使用 12 张单面古代地点（不含诡计）。新版瓦卢西亚的预示者（53018）放一边。',
  setupNote: '按重返参考卡 53038 布置：现代地点从原版/重返版各随机 1 张，探索牌库仅含 12 张古代地点。',
  locationVariants,
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
  },
}, [...allReturnCards, ALL_CARDS[RETURN_HARBINGER]])

export const scenario = {
  ...definitionsScenario,
  // 探索牌库不再初始扣除 4 张诡计，遭遇牌库保留完整份数。
  encounterDeck: deckFrom(baseDeckCards),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
