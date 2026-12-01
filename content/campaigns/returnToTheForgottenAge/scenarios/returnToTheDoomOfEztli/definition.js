// 重返埃兹特里的覆灭（returnToTheDoomOfEztli · 印刷剧本参考卡 53017）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTheDoomOfEztli.hs + TheForgottenAge/TheDoomOfEztli.hs
//
// 重返差异（参考 53017 正反面）：
//   - 遭遇组替换：伊格的毒液（venom）→ 剧毒仇恨（venomous_hate）；时间洪流（flux）→ 时间猎手（temporal_hunters）；
//   - 额外收集：重返埃兹特里的覆灭（return_to_the_doom_of_eztli）+ 蛇族 3 张蝮蛇（04078）放一边；
//   - 移除原版 04060/04063–04068 七处地点与原版预示者 04062；
//   - 改用新版 9 处地点（53019–53027）与新版瓦卢西亚的预示者（53018 沉睡者归来）；
//   - 新版探索规则：探索牌库仅含 7 张地点（53020–53026），不含诡计；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { scenario as baseScenario, RELIC_OF_AGES, POISONED } from '../../../theForgottenAge/scenarios/theDoomOfEztli/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  RETURN_HARBINGER, returnHarbingerDefinition, returnEztliLocations, RETURN_EZTLI_EXPLORATION_LOCATIONS,
} from '../../scenario-utils.js'

export const BASE_ID = 'theDoomOfEztli'
export const REFERENCE_CODE = '53017'
export const SCENARIO_ID = 'returnToTheDoomOfEztli'
export const PIT_VIPER = '04078'
export const EXPLORATION_LOCATIONS = RETURN_EZTLI_EXPLORATION_LOCATIONS
export { RELIC_OF_AGES, POISONED, RETURN_HARBINGER }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['eztli', 'agents_of_yig', 'venom', 'flux', 'traps', 'ruins', 'poison', 'chilling_cold'],
  {
    replace: { venom: 'venomous_hate', flux: 'temporal_hunters' },
    add: ['return_to_the_doom_of_eztli'],
  },
)

const EXCLUDE_FROM_DECK = new Set([RELIC_OF_AGES, '04062', RETURN_HARBINGER, POISONED])
const returnCards = gather(['venomous_hate', 'temporal_hunters', 'return_to_the_doom_of_eztli'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !EXCLUDE_FROM_DECK.has(card.code))
const extraCards = [ALL_CARDS[RELIC_OF_AGES], ALL_CARDS[RETURN_HARBINGER], ALL_CARDS[PIT_VIPER], ALL_CARDS[POISONED]]

const locations = returnEztliLocations()

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 埃兹特里的覆灭',
  nameEn: 'Return to The Doom of Eztli',
  intro: '神庙的大门在你们身后缓缓闭合。石室的排布似乎已被时间扭曲，而深处潜伏的远古预示者也已苏醒。',
  setup: '收齐“埃兹特里的覆灭、伊格的使徒、剧毒仇恨、时间猎手、致命陷阱、被遗忘的遗迹、毒素、地窖寒风、重返埃兹特里的覆灭”遭遇组；从蛇族遭遇组找出 3 张蝮蛇放一边。移除原版 7 处地点与原版瓦卢西亚的预示者，改用 53019–53027 新版地点与新版瓦卢西亚的预示者（53018）。从新版遗迹入口（53019）开始；用 7 处新版遗迹地点（53020–53026）组成纯地点探索牌库（不含诡计）；时间石室（53027）、古代遗物、新版预示者、3 张蝮蛇与未入牌组的中毒放一边。每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库。',
  setupNote: '按重返参考卡 53017 布置：替换 9 处遗迹地点与新版预示者，采用 7 张纯地点探索牌库与新版探索规则。',
  locations,
  replaceLocations: true,
  setAsideLocations: ['chamberOfTime'],
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
  },
}, [...returnCards, ...extraCards])

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(gathered),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
