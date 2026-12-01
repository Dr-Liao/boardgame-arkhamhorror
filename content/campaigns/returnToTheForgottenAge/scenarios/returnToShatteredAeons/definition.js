// 重返破碎永世（returnToShatteredAeons · 印刷剧本参考卡 53061）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToShatteredAeons.hs + TheForgottenAge/ShatteredAeons.hs
//
// 重返差异（参考 53061 正反面）：
//   - 遭遇组替换：时间洪流（flux）→ 时间猎手（temporal_hunters）；黑暗教团（dark_cult）→ 纳克特教团（cult_of_pnakotus）；
//   - 额外收集：重返破碎永世（return_to_shattered_aeons），含 2 张「不可知的过去」（53065）；
//   - 新增 1 处异界地点「塞拉伊诺大图书馆」（53062）加入探索牌库；
//   - 新增 2 处破碎地点「布宜诺斯艾利斯」（53063）与「极北之地」（53064）放在一边（随场景 2b 洗入探索牌库）；
//   - 新版探索规则：探索牌库初始仅含 4 张单面[[异界]]地点（不含诡计）；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, ALEJANDRO, FORMLESS_SPAWN, ICHTACA, NEXUS, POCKET,
  SET_ASIDE_LOCATIONS as BASE_SET_ASIDE_LOCATIONS,
  SHATTERED_LOCATIONS as BASE_SHATTERED_LOCATIONS,
} from '../../../theForgottenAge/scenarios/shatteredAeons/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  location, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'shatteredAeons'
export const REFERENCE_CODE = '53061'
export const SCENARIO_ID = 'returnToShatteredAeons'
export const UNKNOWABLE_PAST = '53065'
export const EXPLORATION_LOCATIONS = Object.freeze([
  'yuggoth', 'shoresOfRlyeh', 'cityOfTheUnseen', 'greatHallOfCeleano',
])
export const SHATTERED_LOCATIONS = Object.freeze([
  ...BASE_SHATTERED_LOCATIONS, 'buenosAires', 'ultimaThule',
])
export const SET_ASIDE_LOCATIONS = Object.freeze([
  ...BASE_SET_ASIDE_LOCATIONS, 'buenosAires', 'ultimaThule',
])
export { NEXUS, POCKET }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['shattered_aeons', 'pnakotic_brotherhood', 'flux', 'ancient_evils', 'agents_of_yig', 'darkCult'],
  {
    replace: { flux: 'temporal_hunters', darkCult: 'cult_of_pnakotus' },
    add: ['return_to_shattered_aeons'],
  },
)

const setAsideEnemies = new Set([ICHTACA, ALEJANDRO, FORMLESS_SPAWN])
const returnCards = gather(['temporal_hunters', 'cult_of_pnakotus', 'return_to_shattered_aeons'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !setAsideEnemies.has(card.code))
const extraCards = [ICHTACA, ALEJANDRO, FORMLESS_SPAWN].map(code => ALL_CARDS[code])

const locations = {
  ...structuredClone(baseScenario.locations),
  greatHallOfCeleano: location('greatHallOfCeleano', '53062', {
    symbol: 'droplet', links: ['diamond'],
  }),
  buenosAires: location('buenosAires', '53063', {
    symbol: 'equals', links: ['star'],
  }),
  ultimaThule: location('ultimaThule', '53064', {
    symbol: 'equals', links: ['star'],
  }),
}
linkSymbolLocations(locations)

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 破碎永世',
  nameEn: 'Return to Shattered Aeons',
  intro: '恩凯联结点在万千破碎时空的风暴中剧烈震颤。塞拉伊诺、布宜诺斯艾利斯与极北之地的残片也卷入了裂隙。',
  setup: '收齐“破碎永世、纳克特兄弟会、时间猎手、远古恶魔、伊格的使徒、纳克特教团、重返破碎永世”遭遇组；把古代遗物（时光涌流）、伊塔卡、亚历山卓·维拉、无形之子、时间之窗、全部 8 处「破碎」地点（含布宜诺斯艾利斯 53063 与极北之地 53064）以及场景 4a“失乐园”“锁定时间”放在一边。用 4 处单面「异界」地点（含塞拉伊诺大图书馆 53062）建立纯地点探索牌库（不含诡计），从恩凯联结点开始。每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库。',
  setupNote: '按重返参考卡 53061 布置：新增 3 处异界/破碎地点与「不可知的过去」（53065），采用 4 张纯地点探索牌库与新版探索规则。',
  locations,
  replaceLocations: true,
  setAsideLocations: [...SET_ASIDE_LOCATIONS],
}, [...returnCards, ...extraCards])

export const scenario = {
  ...definitionsScenario,
  // 探索牌库不再初始占用 3 张诡计，遭遇牌库保留完整份数。
  encounterDeck: deckFrom(gathered),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
