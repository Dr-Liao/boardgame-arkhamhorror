// 重返荒莽密林（returnToTheUntamedWilds · 印刷剧本参考卡 53016）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTheUntamedWilds.hs + TheForgottenAge/TheUntamedWilds.hs
//
// 重返差异（参考 53016 正反面）：
//   - 遭遇组替换：远征（expedition）→ 厄运远征（doomed_expedition）；
//   - 额外收集：重返荒莽密林（return_to_the_untamed_wilds）、重返雨林（return_to_the_rainforest）；
//   - 4 个重返雨林地点（53067 河畔神庙 / 53068 瀑布 / 53069 亡者之径 / 53070 云雾林）
//     与原版 4 个雨林地点按连接符号配对，每对随机留 1 张进探索牌库、另 4 张移出游戏；
//   - 新版探索规则：探索牌库初始仅放 5 张地点、不含诡计；每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库；
//   - 探险营地（04050）的「检查补给品」能力可在任意地点使用。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { scenario as baseScenario } from '../../../theForgottenAge/scenarios/theUntamedWilds/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  linkSymbolLocations, returnRainforestLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'theUntamedWilds'
export const REFERENCE_CODE = '53016'
export const SCENARIO_ID = 'returnToTheUntamedWilds'

export const ENCOUNTER_GROUPS = returnToGroups(
  ['wilds', 'rainforest', 'serpents', 'expedition', 'guardians_of_time', 'poison', 'ancient_evils'],
  {
    replace: { expedition: 'doomed_expedition' },
    add: ['return_to_the_untamed_wilds', 'return_to_the_rainforest'],
  },
)

const returnCards = gather(['doomed_expedition', 'return_to_the_untamed_wilds', 'return_to_the_rainforest'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => card.code !== '04102')
const setAsideCards = ['04051', '04052', '04102', '04083', '04084', '04085'].map(code => ALL_CARDS[code])

const locations = {
  ...structuredClone(baseScenario.locations),
  ...returnRainforestLocations(),
}
linkSymbolLocations(locations)

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 荒莽密林',
  nameEn: 'Return to The Untamed Wilds',
  intro: '你们跟随伊塔卡再次踏入无尽雨林。熟悉的小径已被藤蔓与遗迹吞没，这一次，丛林对远征队的敌意更加赤裸。',
  setup: '收齐“荒莽密林、雨林、重返雨林、蛇族、厄运远征、时间守卫者、毒素、远古恶魔、重返荒莽密林”遭遇组；把“伊格的使徒”、三处遗迹地点、伊塔卡、亚历山卓·维拉与 4 张“中毒”放在一边。从紫月/蓝三角/红方/橙心四对雨林地点中各随机保留 1 张，与河流峡谷组成 5 张纯地点探索牌库（不含诡计），其余 4 张移出游戏。从探险营地开始。探险营地的「检查补给品」可在任意地点使用；每次成功探索结束后，将遭遇牌库顶 1 张卡牌洗入探索牌库。',
  setupNote: '按重返参考卡 53016 布置：远征替换为厄运远征、混入 4 张重返雨林地点并采用新版探索规则。',
  locations,
  replaceLocations: true,
}, [...returnCards, ...setAsideCards])

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(gathered),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
