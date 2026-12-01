// 第二章：新地平线（New Horizons · 13031）· 章节数据定义。
//
// 参考：
//   Scenario/Scenarios/ChildrenOfBlood/NewHorizons.hs
//   Act|Agenda|Location|Enemy|Treachery/CardDefs/ChildrenOfBlood/NewHorizons.hs
//   frontend/src/locales/en/childrenOfBlood/scenarios/newHorizons.json

import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../../../identities.js'
import {
  COB_BLOOD_TOKEN_STORY_CODE, COB_CARDS, COB_WEAKNESS_CODE,
  cobEncounterDefinitions, cobGroupDeck, cobIdentitiesFor, cobLocation, cobStage,
} from '../../card-data.js'

export const CHAPTER_ID = 'newHorizons'
export const REFERENCE_CODE = '13031'
export const ENCOUNTER_CODE = 'new_horizons'

export const DAY_AGENDA_CODES = Object.freeze(['13032', '13034'])
export const NIGHT_AGENDA_CODES = Object.freeze(['13033', '13035'])
export const ACT_CODES = Object.freeze(['13036', '13037', '13038'])
export const RESOLUTION_KEYS = Object.freeze([
  'noResolution', 'resolution1', 'resolution2', 'resolution3', 'resolution4', 'resolution5',
])

export const ZBURAMOARTE_FORMS = Object.freeze({
  easy: '13058',
  standard: '13059',
  hard: '13060',
  expert: '13060',
})

// 工厂白昼（版本 I）与黑夜（版本 II）双面地点。
export const FACTORY_DAY_NIGHT_PAIRS = Object.freeze({
  factoryFloorWest: Object.freeze({ day: '13039', night: '13044' }),
  factoryFloorEast: Object.freeze({ day: '13040', night: '13045' }),
  managersOffice: Object.freeze({ day: '13041', night: '13046' }),
  loadingDock: Object.freeze({ day: '13042', night: '13047' }),
  storage: Object.freeze({ day: '13043', night: '13048' }),
})

// 地下洞窟浅层隧道（简单/标准）与幽暗深窟（困难/专家）双面地点。
export const CAVE_DEPTH_PAIRS = Object.freeze({
  cavernEntrance: Object.freeze({ shallow: '13049', darkest: '13050' }),
  hiddenLaboratory: Object.freeze({ shallow: '13052', darkest: '13055' }),
  lockedChamber: Object.freeze({ shallow: '13053', darkest: '13056' }),
  secretChamber: Object.freeze({ shallow: '13054', darkest: '13057' }),
})

export const START_LOCATION = 'factoryFloorWest'
export const CAVE_LOCATION_IDS = Object.freeze([
  'cavernEntrance', 'hiddenLaboratory', 'lockedChamber', 'secretChamber', 'descendingTunnel',
])

export const LOCATION_TABLE = Object.freeze([
  Object.freeze(['factoryFloorWest', '13039', Object.freeze(['factoryFloorEast', 'loadingDock', 'managersOffice']), { revealed: true }]),
  Object.freeze(['factoryFloorEast', '13040', Object.freeze(['factoryFloorWest', 'loadingDock', 'storage']), { revealed: true }]),
  Object.freeze(['managersOffice', '13041', Object.freeze(['factoryFloorWest', 'loadingDock']), { hasVictory: true, victory: 1 }]),
  Object.freeze(['loadingDock', '13042', Object.freeze(['managersOffice', 'factoryFloorWest', 'factoryFloorEast', 'storage']), { resign: true }]),
  Object.freeze(['storage', '13043', Object.freeze(['loadingDock', 'factoryFloorEast', 'cavernEntrance']), { hasVictory: true, victory: 1 }]),
  Object.freeze(['cavernEntrance', '13049', Object.freeze(['storage', 'hiddenLaboratory', 'lockedChamber', 'secretChamber']), null]),
  Object.freeze(['hiddenLaboratory', '13052', Object.freeze(['cavernEntrance']), { hasVictory: true, victory: 2 }]),
  Object.freeze(['lockedChamber', '13053', Object.freeze(['cavernEntrance']), { hasVictory: true, victory: 2 }]),
  Object.freeze(['secretChamber', '13054', Object.freeze(['cavernEntrance', 'descendingTunnel']), null]),
  Object.freeze(['descendingTunnel', '13051', Object.freeze(['secretChamber']), null]),
])

export const LOCATION_COORDINATES = Object.freeze({
  factoryFloorWest: { x: 1, y: 0 },
  factoryFloorEast: { x: 3, y: 0 },
  managersOffice: { x: 0, y: 1 },
  loadingDock: { x: 2, y: 1 },
  storage: { x: 4, y: 1 },
  cavernEntrance: { x: 2, y: 2 },
  hiddenLaboratory: { x: 0, y: 3 },
  lockedChamber: { x: 2, y: 3 },
  secretChamber: { x: 4, y: 3 },
  descendingTunnel: { x: 2, y: 4 },
})

export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_TABLE.map(([id, code, connections, extra]) => [
  id,
  cobLocation({
    id,
    code,
    connections,
    ...(extra || {}),
  }),
])))

// 核心包对应遭遇组（Flying Terrors → nightgaunts, Reeking Decay → chillingCold）+ 血之子专属遭遇组。
export const ENCOUNTER_GROUPS = Object.freeze([
  'newHorizons', 'afflicted', 'bloodBlight', 'bloodthirst', 'hunted', 'infected',
  'sanguineSecrets', 'vermin', 'childrenOfBlood', 'preyedUpon', 'stalked',
  'nightgaunts', 'chillingCold',
])

export const SET_ASIDE_CODES = Object.freeze([
  '13058', '13059', '13060', // Zburamoarte 三形态
  '13061',                   // Javier Rivera
  '13062',                   // Night Watchman
  '13064',                   // Blighted Worker
  '13065',                   // Echoing in Darkness
  '13066',                   // Sanguine Song
  '13067',                   // Forged Permit
  COB_WEAKNESS_CODE,         // 13118 The Blood Blight
  COB_BLOOD_TOKEN_STORY_CODE, // 13119 Blood Token
])

const BASE_DECK_GROUPS = Object.freeze([
  'newHorizons', 'afflicted', 'bloodBlight', 'bloodthirst',
  'hunted', 'sanguineSecrets', 'vermin', 'nightgaunts',
])

const DECK_EXCLUDES = Object.freeze([
  '13058', '13059', '13060', '13061', '13062', '13063', '13064', '13065',
])

export const ENCOUNTER_DECK = Object.freeze(cobGroupDeck(BASE_DECK_GROUPS, DECK_EXCLUDES, ALL_CARDS))
export const ENCOUNTER_DECK_CODES = Object.freeze([...new Set(ENCOUNTER_DECK)])

const EXTRA_ENCOUNTER_CODES = Object.freeze([
  '13063',                   // Factory Worker (Day setup in play)
  '13103', '13104',          // Children of Blood (Night)
  '13110', '13111',          // Preyed Upon (Night)
  '13115', '13116',          // Stalked (Night)
])

export const ACTS = Object.freeze([
  cobStage('13036', { number: 1, objective: { type: 'custom', trigger: 'cluesAtStorage' } }),
  cobStage('13037', { number: 2, objective: { type: 'custom', cluesOnAct: 2 } }),
  cobStage('13038', { number: 3, objective: { type: 'custom', trigger: 'zburamoarteDefeated' } }),
])

export const AGENDAS = Object.freeze([
  cobStage('13032', { number: 1, doom: 5 }),
  cobStage('13034', { number: 2, doom: 12 }),
])

export const ALT_AGENDAS = Object.freeze([
  cobStage('13033', { number: 1, doom: 6 }),
  cobStage('13035', { number: 2, doom: 14 }),
])

export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...ACTS.map(act => [act.code, act]),
  ...AGENDAS.map(agenda => [agenda.code, agenda]),
  ...ALT_AGENDAS.map(agenda => [agenda.code, agenda]),
]))

export const TOKEN_MEANINGS = Object.freeze({
  easyStandard: Object.freeze({
    skull: '-X。X 为当前幕序号。',
    cultist: '-1。若你调查员卡上封印有血印记，额外揭示 1 枚混乱标记；检定后释放 1 枚血印记。',
    tablet: '-3（若你封印有血印记改为 -5，并在检定后释放 1 枚血印记）。',
    elderthing: '-4。若你检定失败且封印有血印记，受到 1 点伤害并释放 1 枚血印记。',
    blood: '-1。额外揭示 1 枚混乱标记。若检定失败则将第 1 枚血印记封印在调查员卡上（上限 3 枚）。',
  }),
  hardExpert: Object.freeze({
    skull: '-X。X 为当前幕序号 +1。',
    cultist: '-2。若你调查员卡上封印有血印记，额外揭示 1 枚混乱标记。',
    tablet: '-3（若你封印有血印记改为自动失败）。',
    elderthing: '-4。检定结算后，若你封印有血印记，受到 1 点伤害并释放 1 枚血印记。',
    blood: '-1。额外揭示 1 枚混乱标记。若检定失败则将第 1 枚血印记封印在调查员卡上（上限 3 枚）。',
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  heading: '第二章：新地平线',
  intro: '你与雷诺兹侦探来到滨水区的新地平线肉类加工厂。侦探提出两个方案：趁着白昼持搜查令明察（需要周旋谈判），或者等到夜幕降临撬锁潜入（准备好硬碰硬）。无论如何，先往混乱袋永久加入 1 枚[cultist]标记。',
  setupSteps: Object.freeze([
    { key: 'dayOrNight', text: '选择白昼潜入（版本 I：放置白昼工厂地点与工厂工人，密谋用繁忙白昼/深入险境 v.I）或黑夜潜入（版本 II：放置黑夜工厂地点，密谋用寂静长夜/深入险境 v.II）。' },
    { key: 'caves', text: '简单/标准难度将浅层隧道洞窟地点放到一边；困难/专家难度将幽暗深窟洞窟地点放到一边。' },
    { key: 'zburamoarte', text: '按难度将对应形态的兹布拉莫尔特（13058/13059/13060）与放一边剧情资产猩红之歌（13066）、伪造许可证（13067）置于场外。' },
  ]),
  resolutions: Object.freeze({
    noResolution: '无结局（全员被击败）：你在清晨听见雷诺兹侦探的声音醒来，浑身酸痛。往混乱袋永久加入 1 枚血印记，跳转至结局 5。',
    resolution1: '结局 1：你狼狈逃出肉类加工厂，虽未彻底查清地下异教徒的秘密，却获知幕后主使霍华德·威尔克斯之名。记录“调查员未能完成搜查”与“调查员放走了兹布拉莫尔特”，跳转至结局 5。',
    resolution2: '结局 2：你查明了工厂地底的血腥勾当，虽放走了深窟中的怪物，却已锁定幕后黑手霍华德·威尔克斯。记录“调查员完成了搜查”与“调查员放走了兹布拉莫尔特”，跳转至结局 5。',
    resolution3: '结局 3：历经惨烈激战，你终于斩杀了血疫之源兹布拉莫尔特！记录“调查员完成了搜查”与“调查员击败了兹布拉莫尔特”，从混乱袋永久移除 1 枚血印记，跳转至结局 5。',
    resolution4: '结局 4：狂热教徒将你拖入深窟举行仪式，直至次日清晨你才在车间地板苏醒。记录“调查员落入异教徒之手”，往混乱袋永久加入 2 枚血印记，尚未持有血疫的调查员均获得血疫（13118），进入结局 5。',
    resolution5: '结局 5：与雷诺兹侦探重聚后，你们准备直面霍华德·威尔克斯。若找到奥术符号手稿则获得猩红之歌（13066）；若找到伪造许可证则获得伪造许可证（13067）；封印至少 2 枚血印记者获得血疫（13118）；释放全部封印血印记，前往幕间：暗处之友。',
  }),
})

const definitions = cobEncounterDefinitions([
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
], ALL_CARDS)

export const CARD_DATA = Object.freeze(Object.fromEntries([
  REFERENCE_CODE,
  ...DAY_AGENDA_CODES,
  ...NIGHT_AGENDA_CODES,
  ...ACT_CODES,
  ...Object.values(FACTORY_DAY_NIGHT_PAIRS).flatMap(p => [p.day, p.night]),
  ...Object.values(CAVE_DEPTH_PAIRS).flatMap(p => [p.shallow, p.darkest]),
  '13051',
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
].map(code => [code, COB_CARDS[code] || ALL_CARDS[code]])))

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '新地平线 · New Horizons',
  nameEn: 'New Horizons',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '开局置入 6 处工厂白昼地点并永久向混乱袋加入 1 枚异教徒，推进后切入黑夜与地下洞窟。',
  setupSteps: SCENARIO_TEXT.setupSteps,
  specialRules: Object.freeze([]),
  tokens: TOKEN_MEANINGS,
  tokenMeanings: TOKEN_MEANINGS,
  startLocation: START_LOCATION,
  locations: LOCATIONS,
  acts: [...ACTS],
  agendas: [...AGENDAS],
  stageCards: STAGE_CARDS,
  ...definitions,
  encounterDeck: [...ENCOUNTER_DECK],
  resolutions: { ...SCENARIO_TEXT.resolutions },
  setAsideAliases: [...SET_ASIDE_CODES],
}

export const identities = cobIdentitiesFor(scenario)
bindScenarioIdentities(scenario, identities)

export default scenario
