// 重返巫异时刻（returnToTheWitchingHour · 54017）· 关卡数据。
//
// 参考：ReturnToTheWitchingHour.hs + TheWitchingHour.hs `whenReturnTo` 分支。
// 重返差异（54017 剧本卡）：
//   · 遭遇组替换：罪恶之城 → 诅咒之城（cityOfTheDamned）、巫法 → 邪术（hexcraft）、
//     远古恶魔 → 迫近之邪（impendingEvils），并加入 `returnToTheWitchingHour`；
//   · 移除核心包阿卡姆密林（静谧空地 01155）；
//   · 2 张新版女巫作祟之林加入随机池（巫树 54019、无名墓地 54020），从 9 张中随机放 5 张；
//   · 3 张新版阿卡姆密林放在一边（隐秘路径 54021、力量之地 54022、私酿活动 54023）；
//   · 双版本场景 4：同时使用 05056 与新版 54018（未毁之环，支持通过横置女巫达成结局 5）。
import {
  scenario as baseScenario,
  WOODS as BASE_WOODS,
  ARKHAM_WOODS as BASE_ARKHAM_WOODS,
  ANETTE_MASON,
  PIPER_OF_AZATHOTH,
  DAEMONIC_PIPING,
  GOAT_SPAWN,
  RELENTLESS_DARK_YOUNG,
} from '../../../theCircleUndone/scenarios/theWitchingHour/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, stages, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'theWitchingHour'
export const REFERENCE_CODE = '54017'
export const SCENARIO_ID = 'returnToTheWitchingHour'
export const RETURN_ACT_FOUR = '54018'

export const RETURN_WOODS = Object.freeze([
  ...BASE_WOODS,
  { id: 'witchTree', code: '54019' },
  { id: 'unmarkedGraveyard', code: '54020' },
])

// 移除静谧空地（01155），加入 3 张新版阿卡姆密林（54021–54023）。
export const RETURN_ARKHAM_WOODS = Object.freeze([
  ...BASE_ARKHAM_WOODS.filter(entry => entry.code !== '01155'),
  { id: 'arkhamWoodsHiddenPath', code: '54021' },
  { id: 'arkhamWoodsPlaceOfPower', code: '54022' },
  { id: 'arkhamWoodsBootleggingOperation', code: '54023' },
])

export const ENCOUNTER_GROUPS = returnToGroups(
  ['theWitchingHour', 'anettesCoven', 'cityOfSins', 'witchcraft', 'ancientEvils', 'strikingFear'],
  {
    replace: {
      cityOfSins: 'cityOfTheDamned',
      witchcraft: 'hexcraft',
      ancientEvils: 'impendingEvils',
    },
    add: ['returnToTheWitchingHour'],
  },
)

const SET_ASIDE_CODES = new Set([ANETTE_MASON, PIPER_OF_AZATHOTH, DAEMONIC_PIPING, GOAT_SPAWN, RELENTLESS_DARK_YOUNG])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !SET_ASIDE_CODES.has(card.code))
const extraDefs = [...SET_ASIDE_CODES].map(code => ALL_CARDS[code])

function unrevealedWood(code) {
  const card = ALL_CARDS[code]
  return {
    nameZh: card.nameZh || card.name,
    subnameZh: card.subnameZh || card.subname || '',
    traits: [...(card.traitsZh || card.traits || [])],
    symbol: 'squiggle',
    links: ['squiggle', 'plus'],
  }
}

const baseLocations = Object.fromEntries(
  Object.entries(baseScenario.locations)
    .filter(([id]) => id !== 'arkhamWoodsQuietGlade')
    .map(([id, def]) => [id, structuredClone(def)]),
)

const locations = {
  ...baseLocations,
  witchTree: location('witchTree', '54019', {
    symbol: 'squiggle', links: ['squiggle', 'plus'], subname: '', unrevealed: unrevealedWood('54019'),
  }),
  unmarkedGraveyard: location('unmarkedGraveyard', '54020', {
    symbol: 'squiggle', links: ['squiggle', 'plus'], subname: '', unrevealed: unrevealedWood('54020'),
  }),
  arkhamWoodsHiddenPath: location('arkhamWoodsHiddenPath', '54021', {
    subname: ALL_CARDS['54021']?.subnameZh || '隐秘路径', connections: ['arkhamWoodsTangledThicket', 'arkhamWoodsPlaceOfPower'],
  }),
  arkhamWoodsPlaceOfPower: location('arkhamWoodsPlaceOfPower', '54022', {
    subname: ALL_CARDS['54022']?.subnameZh || '力量之地', connections: ['arkhamWoodsHiddenPath', 'arkhamWoodsBootleggingOperation'],
  }),
  arkhamWoodsBootleggingOperation: location('arkhamWoodsBootleggingOperation', '54023', {
    subname: ALL_CARDS['54023']?.subnameZh || '私酿活动', connections: ['arkhamWoodsPlaceOfPower'],
  }),
}
// 清理与已移除静谧空地的旧邻接，再接上新版阿卡姆密林。
for (const loc of Object.values(locations)) {
  if (Array.isArray(loc.connections)) {
    loc.connections = loc.connections.filter(id => id !== 'arkhamWoodsQuietGlade')
  }
  if (Array.isArray(loc.explicitConnections)) {
    loc.explicitConnections = loc.explicitConnections.filter(id => id !== 'arkhamWoodsQuietGlade')
  }
}
if (locations.arkhamWoodsTangledThicket) {
  locations.arkhamWoodsTangledThicket.explicitConnections = [
    ...(locations.arkhamWoodsTangledThicket.explicitConnections || []),
    'arkhamWoodsHiddenPath',
  ]
}
linkSymbolLocations(locations)

const returnActFour = {
  ...stages([RETURN_ACT_FOUR], 'act')[0],
  id: 'act4Return',
  stage: '4a',
  reveal: { type: 'campaignRule' },
  objectiveRule: 'returnACircleUnbroken',
}

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 巫异时刻',
  nameEn: 'Return to The Witching Hour',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《巫异时刻》，将遭遇组替换为诅咒之城、邪术、迫近之邪并加入重返巫异时刻组；'
    + '移除阿卡姆密林（静谧空地）；将巫树（54019）与无名墓地（54020）并入女巫作祟之林随机池（9 选 5）；'
    + '将隐秘路径、力量之地与私酿活动加入放在一边的阿卡姆密林；场景 4 同时使用 05056 与 54018（双版未毁之环）。',
  setupNote: '重返参考卡 54017：9 张女巫作祟之林抽 5、移除静谧空地并新增 3 张阿卡姆密林、双版本场景 4（05056 + 54018）。',
  locations,
  setAsideLocations: ['witchesCircle', ...RETURN_ARKHAM_WOODS.map(entry => entry.id)],
  acts: [...baseScenario.acts, returnActFour],
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...gathered, ...extraDefs])

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, RETURN_ACT_FOUR,
  RETURN_WOODS, RETURN_ARKHAM_WOODS,
})
