// 重返久远腹地（上）（returnToHeartOfTheEldersPart1 · 印刷剧本参考卡 53045）· 章节数据。
//
// 参考（权威）：
//   ReturnToTheForgottenAge/ReturnToHeartOfTheEldersPart1.hs + TheForgottenAge/HeartOfTheElders.hs
//
// 重返差异（参考 53045 正反面）：
//   - 遭遇组替换：远征（expedition）→ 厄运远征（doomed_expedition）；
//   - 额外收集：重返审判之柱（return_to_pillars_of_judgment）、重返雨林（return_to_the_rainforest）；
//   - 场景 1a 替换为 53046「熟悉的图案」（背面 53046b 新版羽翼蛇族）；新增 2 张鲜翎蛇族（53047）；
//   - 4 对雨林地点（原版 + 53067–53070）按连接符号各随机留 1 张、移出另 4 张；
//   - 新版探索规则：探索牌库初始仅含地点（不含诡计）；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库；
//   - 昆扬之口的「检查补给品（指南针）」可在任意地点使用；无结局时可选择重玩或直通结局 2。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  scenario as baseScenario, PILLARS_TO_OPEN, POISONED_WEAKNESS, RUINS_CANDIDATES,
} from '../../../theForgottenAge/scenarios/heartOfTheEldersPart1/definition.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, deckFrom, stages,
  linkSymbolLocations, returnRainforestLocations, RETURN_HARBINGER, returnHarbingerDefinition,
} from '../../scenario-utils.js'

export const BASE_ID = 'heartOfTheEldersPart1'
export const REFERENCE_CODE = '53045'
export const SCENARIO_ID = 'returnToHeartOfTheEldersPart1'
export const RETURN_WINGED_SERPENT = '53046b'
export const FEATHERED_SERPENT = '53047'
export { PILLARS_TO_OPEN, POISONED_WEAKNESS, RUINS_CANDIDATES, RETURN_HARBINGER }

export const ENCOUNTER_GROUPS = returnToGroups(
  ['pillars_of_judgment', 'heart_of_the_elders', 'rainforest', 'serpents', 'expedition', 'poison'],
  {
    replace: { expedition: 'doomed_expedition' },
    add: ['return_to_pillars_of_judgment', 'return_to_the_rainforest'],
  },
)

const DECK_EXCLUDED = new Set(['04102', '04209b', RETURN_WINGED_SERPENT])
const returnCards = gather(['doomed_expedition', 'return_to_pillars_of_judgment', 'return_to_the_rainforest'])
const gathered = gather(ENCOUNTER_GROUPS)
const deckCards = gathered.filter(card => !DECK_EXCLUDED.has(card.code))
const extraCards = [ALL_CARDS['04102'], ALL_CARDS[RETURN_WINGED_SERPENT], ALL_CARDS[RETURN_HARBINGER]]

const locations = {
  ...structuredClone(baseScenario.locations),
  ...returnRainforestLocations(),
}
linkSymbolLocations(locations)

const acts = stages(['53046', '04210'], 'act').map((act, index) => ({
  ...act,
  reveal: { type: 'campaignRule' },
  ...(index === 0 ? { objective: { type: 'clues', perInvestigator: 2 } } : {}),
}))

const definitionsScenario = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返失落的时代 · 久远腹地（上）',
  nameEn: 'Return to Heart of the Elders, Part 1',
  intro: '六根石柱矗立在巨大洞口之前，这一次，石柱上的纹路似乎更加诡谲，羽翼蛇族的影子盘旋在林冠上方。',
  setup: '收齐“审判之柱、久远腹地、雨林、重返雨林、蛇族、厄运远征、毒素、重返审判之柱”遭遇组；把未入牌组的中毒与新版瓦卢西亚的预示者（53018）放一边。移除原版场景 1a，改用 53046「熟悉的图案」。从 4 对雨林地点中各随机留 1 张，与错时林地、河流峡谷（以及未摸清道路时的 1 处随机遗迹）组成纯地点探索牌库（不含诡计）。昆扬之口的检查补给品可在任意地点使用；每次成功探索后将遭遇牌库顶 1 张洗入探索牌库。',
  setupNote: '按重返参考卡 53045 布置：替换场景 1a 为 53046、加入鲜翎蛇族（53047）与重返雨林地点并启用新版探索规则。',
  locations,
  replaceLocations: true,
  acts,
  enemies: {
    [RETURN_WINGED_SERPENT]: {
      ...baseScenario.enemies['04209b'],
      code: RETURN_WINGED_SERPENT,
      originalCode: RETURN_WINGED_SERPENT,
      name: ALL_CARDS[RETURN_WINGED_SERPENT]?.nameZh || '羽翼蛇族',
      fight: 4,
      evade: 4,
      health: null,
      cannotBeDefeated: true,
      noOpportunityAttack: true,
      spawnAt: 'mouthOfKnyan',
    },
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
