// 重返时间倒流（returnToTurnBackTime · 印刷剧本参考卡 53066）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTurnBackTime.hs + TheForgottenAge/TurnBackTime.hs
//
// 重返差异（参考 53066 正反面）：
//   - 遭遇组替换：伊格的毒液（venom）→ 剧毒仇恨（venomous_hate）；时间洪流（flux）→ 时间猎手（temporal_hunters）；
//   - 额外收集：重返时间倒流（return_to_turn_back_time）、重返埃兹特里的覆灭（return_to_the_doom_of_eztli）+ 3 张蝮蛇（04078）放一边；
//   - 移除原版 7 处埃兹特里地点与原版预示者（04062），改用 53019–53027 新版遗迹地点与新版预示者（53018）；
//   - 新版探索规则：探索牌库仅含 7 处新版遗迹地点（53020–53026），不含诡计；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, RELIC_OF_AGES, YIG, CHAMBER_OF_TIME,
} from '../../../theForgottenAge/scenarios/turnBackTime/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  RETURN_HARBINGER, returnHarbingerDefinition, returnEztliLocations, RETURN_EZTLI_EXPLORATION_LOCATIONS,
} from '../../scenario-utils.js'

export const BASE_ID = 'turnBackTime'
export const REFERENCE_CODE = '53066'
export const SCENARIO_ID = 'returnToTurnBackTime'
export const PIT_VIPER = '04078'
export const EXPLORATION_LOCATIONS = RETURN_EZTLI_EXPLORATION_LOCATIONS
export { RELIC_OF_AGES, YIG, CHAMBER_OF_TIME, RETURN_HARBINGER }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['eztli', 'agents_of_yig', 'venom', 'flux', 'traps', 'ruins', 'poison', 'chilling_cold'],
  {
    replace: { venom: 'venomous_hate', flux: 'temporal_hunters' },
    add: ['return_to_turn_back_time', 'return_to_the_doom_of_eztli'],
  },
)

const EXCLUDED = new Set(['04062', '04102', RETURN_HARBINGER])
const returnCards = gather(['venomous_hate', 'temporal_hunters', 'return_to_turn_back_time', 'return_to_the_doom_of_eztli'])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !EXCLUDED.has(card.code))
const extraCards = [ALL_CARDS[RETURN_HARBINGER], ALL_CARDS[YIG], ALL_CARDS[PIT_VIPER], ALL_CARDS['04102']]

const locations = returnEztliLocations()

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 时间倒流',
  nameEn: 'Return to Turn Back Time',
  intro: '时间再次倒转至神庙未毁之前。重排后的埃兹特里石室与沉睡归来的预示者挡在你们与伊格之间。',
  setup: '收齐“埃兹特里的覆灭、伊格的使徒、剧毒仇恨、时间猎手、致命陷阱、被遗忘的遗迹、毒素、地窖寒风、重返埃兹特里的覆灭、重返时间倒流”遭遇组，并从蛇族中找出 3 张蝮蛇放一边。移除原版 7 处遗迹地点与原版预示者，改用 53019–53027 新版遗迹地点与新版瓦卢西亚的预示者（53018）。从新版遗迹入口（53019）开始；用 7 处新版遗迹地点（53020–53026）建立纯地点探索牌库（不含诡计）；混乱袋额外加入 1 个旧神标记。每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库。',
  setupNote: '按重返参考卡 53066 布置：沿用新版埃兹特里 9 处地点与新版预示者，采用 7 张纯地点探索牌库与新版探索规则。',
  locations,
  replaceLocations: true,
  setAsideLocations: [CHAMBER_OF_TIME],
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
    [YIG]: { ...baseScenario.enemies[YIG], healthPerPlayerBonus: 6 },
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
