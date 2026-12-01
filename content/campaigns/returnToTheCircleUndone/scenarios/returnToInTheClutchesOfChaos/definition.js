// 重返混沌魔掌（returnToInTheClutchesOfChaos · 54049）· 关卡数据。
//
// 参考：ReturnToInTheClutchesOfChaos.hs + InTheClutchesOfChaos.hs `whenReturnTo` 分支。
// 重返差异（54049 剧本卡）：
//   · 遭遇组替换（受诅咒的歌声分支）：罪恶之城 → 诅咒之城（cityOfTheDamned）、
//     巫法 → 邪术（hexcraft），并加入 `returnToInTheClutchesOfChaos`；
//   · 阿卡姆 6 大街区全部新增第 3 版地点：
//     法兰西山（54050）、河岸城（54051）、南区（54052）、住宅区（54053）、南区教堂（54054）、商人区（54055）；
//   · 开局时每个街区从 3 个版本（A/B/C）中随机选 1 张入场、其余 2 张移出游戏。
import {
  scenario as baseScenario,
  BOSS_CODES,
  PIPER,
  MIDNIGHT_MASKS,
  VARIANT as BASE_VARIANT,
} from '../../../theCircleUndone/scenarios/inTheClutchesOfChaos/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, encounterDeck, location, linkSymbolLocations, camelToSnake,
} from '../../scenario-utils.js'

export const BASE_ID = 'inTheClutchesOfChaos'
export const REFERENCE_CODE = '54049'
export const SCENARIO_ID = 'returnToInTheClutchesOfChaos'

export const RETURN_LOCATION_TRIPLES = Object.freeze([
  { ids: ['frenchHillA', 'frenchHillB', 'frenchHillC'], symbol: 't', links: ['circle', 'square', 'star'] },
  { ids: ['rivertownA', 'rivertownB', 'rivertownC'], symbol: 'circle', links: ['square', 'triangle', 't'] },
  { ids: ['southsideA', 'southsideB', 'southsideC'], symbol: 'square', links: ['circle', 'triangle', 'plus', 't', 'diamond'] },
  { ids: ['uptownA', 'uptownB', 'uptownC'], symbol: 'plus', links: ['square', 'triangle', 'moon'] },
  { ids: ['southChurchA', 'southChurchB', 'southChurchC'], symbol: 'diamond', links: ['square'] },
  { ids: ['merchantDistrictA', 'merchantDistrictB', 'merchantDistrictC'], symbol: 'triangle', links: ['circle', 'square', 'plus'] },
])

export const BASE_GROUPS = Object.freeze([
  'inTheClutchesOfChaos', 'agentsOfAzathoth', 'nightgaunts', 'returnToInTheClutchesOfChaos',
])

export const VARIANT_GROUPS = Object.freeze({
  music: ['musicOfTheDamned', 'anettesCoven', 'cityOfTheDamned', 'hexcraft'],
  secrets: ['secretsOfTheUniverse', 'silverTwilightLodge', 'strikingFear'],
})

export const ENCOUNTER_GROUPS = Object.freeze([
  ...BASE_GROUPS,
  ...VARIANT_GROUPS.music,
  ...VARIANT_GROUPS.secrets,
])

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  frenchHillC: location('frenchHillC', '54050', { symbol: 't', links: ['circle', 'square', 'star'] }),
  rivertownC: location('rivertownC', '54051', { symbol: 'circle', links: ['square', 'triangle', 't'] }),
  southsideC: location('southsideC', '54052', { symbol: 'square', links: ['circle', 'triangle', 'plus', 't', 'diamond'] }),
  uptownC: location('uptownC', '54053', { symbol: 'plus', links: ['square', 'triangle', 'moon'] }),
  southChurchC: location('southChurchC', '54054', { symbol: 'diamond', links: ['square'] }),
  merchantDistrictC: location('merchantDistrictC', '54055', { symbol: 'triangle', links: ['circle', 'square', 'plus'] }),
}
linkSymbolLocations(locations)

const deckPool = Object.freeze([
  ...gather(ENCOUNTER_GROUPS),
  ...MIDNIGHT_MASKS.map(code => ALL_CARDS[code]),
])
const sideCodes = new Set([...BOSS_CODES, PIPER])
const gathered = deckPool.filter(card => !sideCodes.has(card.code))
const extraDefs = [
  ...BOSS_CODES.map(code => ALL_CARDS[code]),
  ALL_CARDS[PIPER],
]

export function returnDeckCodesForVariant(variantId) {
  const variantGroups = VARIANT_GROUPS[variantId] || VARIANT_GROUPS.music
  const allowedGroups = new Set([...BASE_GROUPS, ...variantGroups].map(camelToSnake))
  return encounterDeck(deckPool.filter(card => {
    if (sideCodes.has(card.code)) return false
    if (MIDNIGHT_MASKS.includes(card.code)) return variantId === 'secrets'
    return allowedGroups.has(card.encounterCode)
  }))
}

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 混沌魔掌',
  nameEn: 'Return to In the Clutches of Chaos',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《混沌魔掌》，在受诅咒的歌声分支将罪恶之城与巫法替换为诅咒之城与邪术，'
    + '并加入重返混沌魔掌遭遇组。法兰西山（54050）、河岸城（54051）、南区（54052）、住宅区（54053）、'
    + '南区教堂（54054）与商人区（54055）均从 3 个版本中随机选择 1 张入场、其余 2 张移出游戏。',
  setupNote: '重返参考卡 54049：替换诅咒之城与邪术，6 大街区全部扩展为三选一（新增 54050–54055）。',
  locations,
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...deckPool, ...extraDefs])

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, RETURN_LOCATION_TRIPLES, BASE_VARIANT,
})
