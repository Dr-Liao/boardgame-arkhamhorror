// 重返崇高利益（returnToForTheGreaterGood · 54042）· 关卡数据。
//
// 参考：ReturnToForTheGreaterGood.hs + ForTheGreaterGood.hs `whenReturnTo` 分支。
// 重返差异（54042 剧本卡）：
//   · 遭遇组替换：罪恶之城 → 诅咒之城（cityOfTheDamned）、远古恶魔 → 迫近之邪（impendingEvils），
//     并加入 `returnToForTheGreaterGood`；
//   · 两张休息室地点（05210 / 54043）随机二选一入场，另一张移出游戏；
//   · 新增两个放在一边的地点：遗物储藏室（54044，未揭示面为秘密通道）、隐秘档案室（54045，未揭示面为圣堂门廊）；
//   · 附加规则 54042b：场景 3a 目标可选；4 把符号钥匙耗尽后以未使用的（+/-）混乱标记充当溢出钥匙，
//     冒险结束时每位调查员控制的每枚溢出混乱标记计入胜利区（各值胜利 1）。
import {
  scenario as baseScenario,
  LOCATIONS as BASE_LOCATIONS,
  NATHAN_WICK_INITIATION,
  NATHAN_WICK_INDOCTRINATION,
  SUMMONED_BEAST,
  KNIGHT_INNER_CIRCLE,
} from '../../../theCircleUndone/scenarios/forTheGreaterGood/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'forTheGreaterGood'
export const REFERENCE_CODE = '54042'
export const SCENARIO_ID = 'returnToForTheGreaterGood'
export const LOUNGE_RETURN = '54043'
export const RELIC_STORAGE = '54044'
export const SHROUDED_ARCHIVE = '54045'

export const ENCOUNTER_GROUPS = returnToGroups(
  ['forTheGreaterGood', 'cityOfSins', 'silverTwilightLodge', 'ancientEvils', 'pentagram', 'lockedDoors'],
  {
    replace: {
      cityOfSins: 'cityOfTheDamned',
      ancientEvils: 'impendingEvils',
    },
    add: ['returnToForTheGreaterGood'],
  },
)

const setAside = new Set([NATHAN_WICK_INITIATION, NATHAN_WICK_INDOCTRINATION, SUMMONED_BEAST])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !setAside.has(card.code))
const extraDefs = [...setAside].map(code => ALL_CARDS[code])

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  loungeReturn: location('loungeReturn', LOUNGE_RETURN, {
    symbol: 'moon',
    links: ['circle', 'heart', 'plus'],
    connections: ['relicStorage'],
  }),
  relicStorage: location('relicStorage', RELIC_STORAGE, {
    connections: ['lounge', 'loungeReturn', BASE_LOCATIONS.lodgeCatacombs],
    unrevealed: { name: '秘密通道', subname: '', traits: ['秘社'] },
  }),
  shroudedArchive: location('shroudedArchive', SHROUDED_ARCHIVE, {
    symbol: 'star',
    links: ['squiggle'],
    unrevealed: { name: '圣堂门廊', subname: '', symbol: 'star', links: ['squiggle'], traits: ['秘社', '圣堂'] },
  }),
}
if (locations.lounge) {
  locations.lounge.explicitConnections = [...new Set([...(locations.lounge.explicitConnections || []), 'relicStorage'])]
}
if (locations.lobbyWeve) {
  locations.lobbyWeve.explicitConnections = [...new Set([...(locations.lobbyWeve.explicitConnections || []), 'loungeReturn'])]
}
linkSymbolLocations(locations)

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 崇高利益',
  nameEn: 'Return to For the Greater Good',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《崇高利益》，将遭遇组替换为诅咒之城、迫近之邪并加入重返崇高利益组。'
    + '随机在两张休息室（05210 / 54043）中选择一张入场，移除另一张；把新版秘密通道（遗物储藏室 54044）与圣堂门廊（隐秘档案室 54045）放在一边。'
    + '本场冒险期间，场景 3a 目标可选，溢出钥匙改用未使用（+/-）混乱标记，关末每枚计胜利 1。',
  setupNote: '重返参考卡 54042：替换诅咒之城与迫近之邪，休息室二选一，新增遗物储藏室（54044）与隐秘档案室（54045）。',
  locations,
  setAsideLocations: [
    ...baseScenario.setAsideLocations,
    'relicStorage',
    'shroudedArchive',
  ],
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...gathered, ...extraDefs])

if (derived.enemies[SUMMONED_BEAST]) Object.assign(derived.enemies[SUMMONED_BEAST], { healthPerInvestigator: 6 })
if (derived.enemies[KNIGHT_INNER_CIRCLE]) Object.assign(derived.enemies[KNIGHT_INNER_CIRCLE], { prey: 'mostKeys' })

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, LOUNGE_RETURN, RELIC_STORAGE, SHROUDED_ARCHIVE,
})
