// 重返恶罪报应（returnToTheWagesOfSin · 54034）· 关卡数据。
//
// 参考：ReturnToTheWagesOfSin.hs + TheWagesOfSin.hs `whenReturnTo` 分支。
// 重返差异（54034 剧本卡）：
//   · 遭遇组替换：罪恶之城 → 诅咒之城（cityOfTheDamned）、在劫难逃 → 难言命运（unspeakableFate）、
//     冥界 → 惘界（unstableRealm）、被困的灵魂 → 嗜血魂灵（bloodthirstySpirits）、
//     巫法 → 邪术（hexcraft），并加入 `returnToTheWagesOfSin`；
//   · 将伊琳·麦考伊剧情支援（54041）放在一边；
//   · 若剧本日志记录「伊琳想要会面」（erynnWantsToMeet）：使用新场景 1a「追寻答案」（54035）
//     替换原场景 1a，且推进至场景 2 时同时使用原 05165 与新 54036「追寻彼岸」（达成 →R3）；
//   · 两版绞刑者河（05166 / 54037）随机选 1 张入场，另一张移出游戏；
//   · 2 张新版异端者/未了之事（54038/54038b、54039/54039b）加入原版 6 张异端者池，8 选 4 放一边；
//   · 新增诡计「独脚金」（54040 ×2）进入基础遭遇牌库；
//   · 附加规则 54034b：结算看守人的攫噬时幽灵看守人在攻击后不会横置。
import {
  scenario as baseScenario,
  HERETIC_FACES as BASE_HERETIC_FACES,
  SPECTRAL_WEB,
  SPECTRAL_WATCHER,
  WATCHERS_GRASP,
} from '../../../theCircleUndone/scenarios/theWagesOfSin/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck,
  spectralLocation, stages, storyCards, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'theWagesOfSin'
export const REFERENCE_CODE = '54034'
export const SCENARIO_ID = 'returnToTheWagesOfSin'
export const ERYNN_MACAOIDH = '54041'
export const ACT_IN_PURSUIT_OF_ANSWERS = '54035'
export const ACT_IN_PURSUIT_OF_THE_BEYOND = '54036'
export const HANGMANS_BROOK_RETURN = '54037'
export const HANGMANS_BROOK_RETURN_BACK = '54037b'
export const WITCHWEED = '54040'

export const RETURN_HERETIC_FACES = Object.freeze([
  ...BASE_HERETIC_FACES,
  { enemy: '54038', story: '54038b' },
  { enemy: '54039', story: '54039b' },
])
export const RETURN_HERETIC_ENEMY_CODES = Object.freeze(RETURN_HERETIC_FACES.map(f => f.enemy))
export const RETURN_UNFINISHED_BUSINESS_CODES = Object.freeze(RETURN_HERETIC_FACES.map(f => f.story))

export const GATHER_GROUPS = returnToGroups(
  ['theWagesOfSin', 'anettesCoven', 'cityOfSins', 'inexorableFate', 'realmOfDeath', 'trappedSpirits', 'witchcraft'],
  {
    replace: {
      cityOfSins: 'cityOfTheDamned',
      inexorableFate: 'unspeakableFate',
      realmOfDeath: 'unstableRealm',
      trappedSpirits: 'bloodthirstySpirits',
      witchcraft: 'hexcraft',
    },
    add: ['returnToTheWagesOfSin'],
  },
)

export const ENCOUNTER_GROUPS = Object.freeze([...GATHER_GROUPS, 'theWatcher'])

const SET_ASIDE_EXCLUDES = new Set([
  ...RETURN_HERETIC_ENEMY_CODES,
  SPECTRAL_WEB, SPECTRAL_WATCHER, WATCHERS_GRASP, ERYNN_MACAOIDH,
])
const gatheredAll = gather(GATHER_GROUPS)
const deckEligible = gatheredAll.filter(card => !SET_ASIDE_EXCLUDES.has(card.code))
const isSpectralCard = card => (card.traits || []).some(t => String(t).toLowerCase() === 'spectral')

export const RETURN_SPECTRAL_DECK_CODES = Object.freeze(
  encounterDeck(deckEligible.filter(card => isSpectralCard(card))),
)
export const RETURN_STANDARD_DECK_CODES = Object.freeze(
  encounterDeck(deckEligible.filter(card => !isSpectralCard(card))),
)

const hereticExtraRules = Object.fromEntries(RETURN_HERETIC_FACES.map(face => [face.enemy, {
  healthPerPlayerBonus: 2,
  faces: [
    { code: face.enemy, side: 'enemy' },
    { code: face.story, side: 'unfinishedBusiness' },
  ],
}]))

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  hangmansBrookReturn: spectralLocation('hangmansBrookReturn', HANGMANS_BROOK_RETURN, HANGMANS_BROOK_RETURN_BACK, {
    symbol: 'squiggle',
    links: ['circle', 'plus'],
    hauntedGroup: 'hangmansBrookReturn',
    resignAction: 'resignHangmansBrook',
  }),
}
linkSymbolLocations(locations)

export const RETURN_ACT_ONE = {
  ...stages([ACT_IN_PURSUIT_OF_ANSWERS], 'act')[0],
  id: 'act1Return',
  stage: '1a',
  reveal: { type: 'campaignRule' },
  objective: { type: 'clues', perInvestigator: 3 },
  advanceRule: 'inPursuitOfAnswers',
}

export const RETURN_ACT_TWO = {
  ...stages([ACT_IN_PURSUIT_OF_THE_BEYOND], 'act')[0],
  id: 'act2Return',
  stage: '2a',
  reveal: { type: 'campaignRule' },
  advanceRule: 'inPursuitOfTheBeyond',
}

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 恶罪报应',
  nameEn: 'Return to The Wages of Sin',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《恶罪报应》，将遭遇组替换为诅咒之城、难言命运、惘界、嗜血魂灵、邪术并加入重返恶罪报应组。'
    + '将伊琳·麦考伊（54041）剧情支援放在一边；若剧本日志记录「伊琳想要会面」，用新场景 1a「追寻答案」（54035）替换原场景 1a，'
    + '并同时启用两个版本的场景 2（05165 与 54036「追寻彼岸」）。两张绞刑者河（05166 / 54037）随机选 1 张入场；'
    + '2 张新版异端者（54038/54039）并入原版 6 张（8 选 4 放一边）。看守人的攫噬不横置幽灵看守人。',
  setupNote: '重返参考卡 54034：替换 5 个重返遭遇组，加入伊琳·麦考伊（54041）、双版场景 1/2、新版绞刑者河（54037）与 2 名新异端者（54038/54039）。',
  locations,
  storyAssets: {
    ...baseScenario.storyAssets,
    ...storyCards([ERYNN_MACAOIDH, '54038b', '54039b']),
  },
  encounterDeck: [...RETURN_STANDARD_DECK_CODES],
  resolutions: { ...baseScenario.resolutions },
}, [...gatheredAll, ALL_CARDS[SPECTRAL_WATCHER], ALL_CARDS[WATCHERS_GRASP]], { enemies: hereticExtraRules })

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, ERYNN_MACAOIDH,
  ACT_IN_PURSUIT_OF_ANSWERS, ACT_IN_PURSUIT_OF_THE_BEYOND,
  HANGMANS_BROOK_RETURN, HANGMANS_BROOK_RETURN_BACK, WITCHWEED,
  RETURN_HERETIC_ENEMY_CODES, RETURN_UNFINISHED_BUSINESS_CODES,
})
