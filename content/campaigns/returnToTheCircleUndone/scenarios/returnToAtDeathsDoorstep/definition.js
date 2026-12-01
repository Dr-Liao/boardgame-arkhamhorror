// 重返死亡门前（returnToAtDeathsDoorstep · 54024）· 关卡数据。
//
// 参考：ReturnToAtDeathsDoorstep.hs + AtDeathsDoorstep.hs `whenReturnTo` 分支。
// 重返差异（54024 剧本卡）：
//   · 遭遇组替换：被困的灵魂 → 嗜血魂灵（bloodthirstySpirits）、在劫难逃 → 难言命运（unspeakableFate）、
//     寒冷刺骨 → 寒意迷雾（chillingMists）、冥界（放一边）→ 惘界（unstableRealm，放一边并于幕 1b 洗入），
//     并加入 `returnToAtDeathsDoorstep`；
//   · 新增敌人：纳撒尼尔·罗兹参议员（54025，开局生成于入口大厅带 1/人线索）、
//     德米特里·康斯坦丁诺夫（54026，进入遭遇牌库）；
//   · 新增双面地点：酒窖（54027，入场连接维多利亚式宴会厅）与幽灵版酒窖（54028，放一边并作为背面）；
//   · 附加规则 54024b：结算看守人的攫噬时，幽灵看守人在攻击后不会横置。
import {
  scenario as baseScenario,
  JOSEF,
  SPECTRAL_WATCHER,
  WATCHERS_GRASP,
  SPECTRAL_LOCATION_CODES,
} from '../../../theCircleUndone/scenarios/atDeathsDoorstep/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, printed, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'atDeathsDoorstep'
export const REFERENCE_CODE = '54024'
export const SCENARIO_ID = 'returnToAtDeathsDoorstep'
export const SENATOR_NATHANIEL_RHODES = '54025'
export const DMITRI_KONSTANTINOV = '54026'
export const WINE_CELLAR_NORMAL = '54027'
export const WINE_CELLAR_SPECTRAL = '54028'
export const UNSTABLE_REALM_CODES = Object.freeze(['54068', '54068', '54069', '54069'])

export const DECK_GROUPS = returnToGroups(
  ['atDeathsDoorstep', 'silverTwilightLodge', 'spectralPredators', 'trappedSpirits', 'inexorableFate', 'chillingCold'],
  {
    replace: {
      trappedSpirits: 'bloodthirstySpirits',
      inexorableFate: 'unspeakableFate',
      chillingCold: 'chillingMists',
    },
    add: ['returnToAtDeathsDoorstep'],
  },
)

export const ENCOUNTER_GROUPS = Object.freeze([
  ...DECK_GROUPS,
  'theWatcher',
  'unstableRealm',
])

// 纳撒尼尔参议员开局生成在入口大厅，不进遭遇牌库；惘界（54068×2, 54069×2）与看守人组放一边。
const SET_ASIDE_CODES = [
  JOSEF, SPECTRAL_WATCHER, WATCHERS_GRASP, WATCHERS_GRASP,
  ...UNSTABLE_REALM_CODES,
  ...Object.values(SPECTRAL_LOCATION_CODES),
  WINE_CELLAR_SPECTRAL,
]
const excludeFromDeck = new Set([JOSEF, SPECTRAL_WATCHER, WATCHERS_GRASP, SENATOR_NATHANIEL_RHODES, '54068', '54069'])
const gathered = gather(DECK_GROUPS).filter(card => !excludeFromDeck.has(card.code))
const extraDefs = [
  JOSEF, SPECTRAL_WATCHER, WATCHERS_GRASP, SENATOR_NATHANIEL_RHODES, '54068', '54069',
].map(code => ALL_CARDS[code])

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  wineCellar: location('wineCellar', WINE_CELLAR_NORMAL, {
    connections: ['victorianHalls'],
    back: {
      code: WINE_CELLAR_SPECTRAL,
      name: printed(WINE_CELLAR_SPECTRAL).name,
    },
  }),
}
locations.victorianHalls.explicitConnections = [...new Set([
  ...(locations.victorianHalls.explicitConnections || []),
  'wineCellar',
])]
linkSymbolLocations(locations)

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 死亡门前',
  nameEn: "Return to At Death's Doorstep",
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《死亡门前》，将遭遇组替换为嗜血魂灵、难言命运、寒意迷雾并加入重返死亡门前组；'
    + '把惘界组（替换冥界组）、幽灵版酒窖（54028）连同其余幽灵面地点与看守人组放在一边。'
    + '放置酒窖（54027）入场（与维多利亚式宴会厅相连），在入口大厅生成纳撒尼尔·罗兹参议员（54025）并放置 1/人个线索。'
    + '本场冒险期间，结算「看守人的攫噬」时幽灵看守人在攻击后不会横置。',
  setupNote: '重返参考卡 54024：替换 4 个重返遭遇组（含放一边的惘界组），置入酒窖（54027/54028）与纳撒尼尔参议员（54025）。',
  locations,
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...gathered, ...extraDefs])

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, SET_ASIDE_CODES,
  SENATOR_NATHANIEL_RHODES, DMITRI_KONSTANTINOV, WINE_CELLAR_NORMAL, WINE_CELLAR_SPECTRAL,
})
