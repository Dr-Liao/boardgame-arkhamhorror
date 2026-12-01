// 重返幽嘶深渊（returnToTheDepthsOfYoth · 印刷剧本参考卡 53059）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToTheDepthsOfYoth.hs + TheForgottenAge/TheDepthsOfYoth.hs
//
// 重返差异（参考 53059 正反面）：
//   - 遭遇组替换：伊格的毒液（venom）→ 剧毒仇恨（venomous_hate）；远征（expedition）→ 厄运远征（doomed_expedition）；
//   - 额外收集：重返幽嘶深渊（return_to_the_depths_of_yoth），含诡计「幽嘶险境」（53060）；
//   - 瓦卢西亚的预示者改用新版 53018（沉睡者归来）；
//   - 「幽嘶险境」（53060）在布置时直接洗入探索牌库（不进遭遇牌库），且每次在场景 1b 创建新探索牌库后都会重新洗入探索牌库。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, DEPTH_LOCATIONS, STEPS_OF_YOTH, RELIC_OF_AGES, YIG, PIT_WARDEN,
  agendaCodesFor,
} from '../../../theForgottenAge/scenarios/theDepthsOfYoth/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom,
  RETURN_HARBINGER, returnHarbingerDefinition,
} from '../../scenario-utils.js'

export const BASE_ID = 'theDepthsOfYoth'
export const REFERENCE_CODE = '53059'
export const SCENARIO_ID = 'returnToTheDepthsOfYoth'
export const PERILS_OF_YOTH = '53060'
export { DEPTH_LOCATIONS, STEPS_OF_YOTH, RELIC_OF_AGES, YIG, PIT_WARDEN, RETURN_HARBINGER, agendaCodesFor }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['the_depths_of_yoth', 'agents_of_yig', 'venom', 'expedition', 'ruins', 'poison'],
  {
    replace: { venom: 'venomous_hate', expedition: 'doomed_expedition' },
    add: ['return_to_the_depths_of_yoth'],
  },
)

const returnCards = gather(['venomous_hate', 'doomed_expedition', 'return_to_the_depths_of_yoth'])
// 53060 幽嘶险境直接洗入探索牌库，不进入遭遇牌库；04102 中毒与 04296 伊格同理排除。
const EXCLUDED = new Set(['04102', '04296', PERILS_OF_YOTH])
const deckCards = gather(ENCOUNTER_GROUPS).filter(card => !EXCLUDED.has(card.code))
const extraCards = [ALL_CARDS[RETURN_HARBINGER], ALL_CARDS[PERILS_OF_YOTH]]

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 幽嘶深渊',
  nameEn: 'Return to The Depths of Yoth',
  intro: '红光在无底深渊的阶梯下翻涌。你们每向幽嘶深处迈进一步，脚下的危险便愈发致命。',
  setup: '收齐“幽嘶深渊、伊格的使徒、剧毒仇恨、厄运远征、被遗忘的遗迹、毒素、重返幽嘶深渊”遭遇组；把古代遗物、新版瓦卢西亚的预示者（53018）、伊格与未入牌组的中毒放一边。建立探索牌库后将「幽嘶险境」（53060）洗入探索牌库；每当场景 1b 创建新探索牌库时，重新将幽嘶险境洗入探索牌库。',
  setupNote: '按重返参考卡 53059 布置：替换为剧毒仇恨与厄运远征，每层探索牌库均洗入「幽嘶险境」（53060）。',
  enemies: {
    [RETURN_HARBINGER]: returnHarbingerDefinition(),
  },
}, [...returnCards, ...extraCards])

export const scenario = {
  ...definitionsScenario,
  encounterDeck: deckFrom(deckCards),
}

const finished = finishScenario(scenario)
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
})
