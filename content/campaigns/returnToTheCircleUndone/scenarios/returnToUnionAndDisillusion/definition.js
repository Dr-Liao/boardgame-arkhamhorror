// 重返聚合幻灭（returnToUnionAndDisillusion · 54046）· 关卡数据。
//
// 参考：ReturnToUnionAndDisillusion.hs + UnionAndDisillusion.hs `whenReturnTo` 分支。
// 重返差异（54046 剧本卡）：
//   · 遭遇组替换：在劫难逃 → 难言命运（unspeakableFate）、冥界 → 惘界（unstableRealm）、
//     远古恶魔 → 迫近之邪（impendingEvils）、寒冷刺骨 → 寒意迷雾（chillingMists），
//     并加入 `returnToUnionAndDisillusion`；
//   · 新增场景 3a「迷雾彼端（版本五）」（54047）：若调查员支持秘社且「伊琳加入了调查员」，
//     使用新版场景 3（54047）与场景 4「咒缚仪式」（05247），背面生成带有 2/人伤害的安妮特·梅森；
//   · 新增诡计「火盆附魔」（54048 ×2）：放置于密谋牌库旁，地点阵法行动检定难度 +2；
//   · 附加规则 54046b：结算看守人的攫噬时，幽灵看守人在攻击后不会横置。
import {
  scenario as baseScenario,
  ACT_UNVISITED_ISLE,
  ACT_FATED_SOULS,
  ACT_BINDING_RITE,
  ACT_DECKS as BASE_ACT_DECKS,
  TREACHERY_CODES,
  FATE_ENEMIES,
  FATE_LIST,
  THE_SPECTRAL_WATCHER,
  ANETTE_MASON,
  JOSEF_MEIGER,
  COVEN_INITIATE,
  LODGE_NEOPHYTE,
  KEEPER_OF_SECRETS,
  SPECTRAL_RAVEN,
} from '../../../theCircleUndone/scenarios/unionAndDisillusion/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, stages,
} from '../../scenario-utils.js'

export const BASE_ID = 'unionAndDisillusion'
export const REFERENCE_CODE = '54046'
export const SCENARIO_ID = 'returnToUnionAndDisillusion'
export const ACT_BEYOND_V5 = '54047'
export const BRAZIER_ENCHANTMENT = '54048'

export const DECK_GROUPS = returnToGroups(
  ['unionAndDisillusion', 'inexorableFate', 'realmOfDeath', 'spectralPredators', 'ancientEvils', 'chillingCold'],
  {
    replace: {
      inexorableFate: 'unspeakableFate',
      realmOfDeath: 'unstableRealm',
      ancientEvils: 'impendingEvils',
      chillingCold: 'chillingMists',
    },
    add: ['returnToUnionAndDisillusion'],
  },
)

export const ENCOUNTER_GROUPS = Object.freeze([
  ...DECK_GROUPS,
  'anettesCoven',
  'silverTwilightLodge',
  'theWatcher',
])

const setAsideCodes = new Set([
  TREACHERY_CODES.watchersGaze,
  FATE_ENEMIES.加弗瑞拉.enemy,
  FATE_ENEMIES.杰罗姆.enemy,
  FATE_ENEMIES.佩妮.enemy,
  FATE_ENEMIES.瓦伦蒂诺.enemy,
])
const gathered = gather(DECK_GROUPS).filter(card => !setAsideCodes.has(card.code))
const extraDefs = [
  ...[...setAsideCodes].map(code => ALL_CARDS[code]),
  ...[THE_SPECTRAL_WATCHER, ANETTE_MASON, JOSEF_MEIGER, COVEN_INITIATE, LODGE_NEOPHYTE, KEEPER_OF_SECRETS]
    .map(code => ALL_CARDS[code]),
]

const actStage = (code, index) => {
  const [stage] = stages([code], 'act')
  return {
    ...stage,
    id: `act${index + 1}`,
    stage: `${index + 1}a`,
    reveal: { type: 'campaignRule' },
    ...(index === 0 ? { objective: { type: 'clues', perInvestigator: 3 } } : {}),
    ...(index === 1 ? { objective: { type: 'clues', perInvestigator: 2 } } : {}),
  }
}

export const RETURN_ACT_DECK_V5 = Object.freeze([
  actStage(ACT_UNVISITED_ISLE, 0),
  actStage(ACT_FATED_SOULS, 1),
  actStage(ACT_BEYOND_V5, 2),
  actStage(ACT_BINDING_RITE, 3),
])

export const ACT_DECKS = Object.freeze({
  ...BASE_ACT_DECKS,
  v5: RETURN_ACT_DECK_V5,
})

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 聚合幻灭',
  nameEn: 'Return to Union and Disillusion',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《聚合幻灭》，将遭遇组替换为难言命运、惘界、迫近之邪、寒意迷雾并加入重返聚合幻灭组。'
    + '若调查员支持秘社且「伊琳加入了调查员」，使用新版场景 3a「迷雾彼端（版本五）」（54047）与场景 4「咒缚仪式」（05247）。'
    + '遭遇牌库加入「火盆附魔」（54048 ×2）；看守人的攫噬不横置幽灵看守人。',
  setupNote: '重返参考卡 54046：替换 4 个重返遭遇组，新增场景 3a 版本五（54047）与诡计火盆附魔（54048）。',
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...gathered, ...extraDefs])

if (derived.enemies[SPECTRAL_RAVEN]) Object.assign(derived.enemies[SPECTRAL_RAVEN], { prey: 'lowestIntellect' })
for (const fate of FATE_LIST) {
  if (derived.enemies[fate.enemy]) Object.assign(derived.enemies[fate.enemy], { victory: 0 })
}
if (derived.enemies['05263b']) Object.assign(derived.enemies['05263b'], { horror: 1 })
if (derived.enemies['05264b']) Object.assign(derived.enemies['05264b'], { horror: 2 })
if (derived.enemies['05265b']) Object.assign(derived.enemies['05265b'], { horror: 1 })
if (derived.enemies[THE_SPECTRAL_WATCHER]) Object.assign(derived.enemies[THE_SPECTRAL_WATCHER], { spectral: true })

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, ACT_BEYOND_V5, BRAZIER_ENCHANTMENT,
})
