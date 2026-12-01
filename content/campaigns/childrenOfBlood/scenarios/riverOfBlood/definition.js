// 第一章：血河（River of Blood · 13001）· 章节数据定义。
//
// 参考：
//   Scenario/Scenarios/ChildrenOfBlood/RiverOfBlood.hs
//   Act|Agenda|Location|Enemy|Treachery/CardDefs/ChildrenOfBlood/RiverOfBlood.hs
//   frontend/src/locales/en/childrenOfBlood/scenarios/riverOfBlood.json

import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../../../identities.js'
import {
  COB_BLOOD_TOKEN_STORY_CODE, COB_CARDS, COB_WEAKNESS_CODE,
  cobEncounterDefinitions, cobGroupDeck, cobIdentitiesFor, cobLocation, cobStage,
} from '../../card-data.js'

export const CHAPTER_ID = 'riverOfBlood'
export const REFERENCE_CODE = '13001'
export const ENCOUNTER_CODE = 'river_of_blood'

export const AGENDA_CODES = Object.freeze(['13002', '13003', '13004', '13005'])
export const ACT_CODES = Object.freeze(['13006', '13007'])
export const RESOLUTION_KEYS = Object.freeze([
  'noResolution', 'resolution1', 'resolution2', 'resolution3', 'resolution4',
])

export const JULIA_STERN_FORMS = Object.freeze({
  easy: '13024',
  standard: '13025',
  hard: '13026',
  expert: '13026',
})

// 黎明（简单/标准）与黄昏（困难/专家）双面地点映射。
export const DAWN_DUSK_PAIRS = Object.freeze({
  waterStreet: Object.freeze({ dawn: '13008', dusk: '13009' }),
  garrisonStreet: Object.freeze({ dawn: '13010', dusk: '13011' }),
  riverDocks: Object.freeze({ dawn: '13012', dusk: '13013' }),
  mainStreet: Object.freeze({ dawn: '13014', dusk: '13015' }),
  erwinBridge: Object.freeze({ dawn: '13016', dusk: '13017' }),
  unvisitedIsle: Object.freeze({ dawn: '13018', dusk: '13019' }),
  waterfrontWarehouse: Object.freeze({ dawn: '13020', dusk: '13021' }),
  backAlley: Object.freeze({ dawn: '13022', dusk: '13023' }),
})

export const LAIR_LOCATION_IDS = Object.freeze(['unvisitedIsle', 'waterfrontWarehouse', 'backAlley'])
export const START_LOCATION = 'waterStreet'

export const LOCATION_TABLE = Object.freeze([
  Object.freeze(['waterStreet', '13008', Object.freeze(['erwinBridge', 'garrisonStreet', 'waterfrontWarehouse']), { revealed: true }]),
  Object.freeze(['garrisonStreet', '13010', Object.freeze(['erwinBridge', 'waterStreet', 'waterfrontWarehouse']), null]),
  Object.freeze(['riverDocks', '13012', Object.freeze(['erwinBridge', 'mainStreet', 'backAlley']), null]),
  Object.freeze(['mainStreet', '13014', Object.freeze(['erwinBridge', 'riverDocks', 'backAlley']), null]),
  Object.freeze(['erwinBridge', '13016', Object.freeze(['waterStreet', 'garrisonStreet', 'riverDocks', 'mainStreet']), null]),
  Object.freeze(['unvisitedIsle', '13018', Object.freeze(['riverDocks']), { hasVictory: true, victory: 2 }]),
  Object.freeze(['waterfrontWarehouse', '13020', Object.freeze(['waterStreet', 'garrisonStreet']), { hasVictory: true, victory: 2 }]),
  Object.freeze(['backAlley', '13022', Object.freeze(['riverDocks', 'mainStreet']), { hasVictory: true, victory: 2 }]),
])

export const LOCATION_COORDINATES = Object.freeze({
  waterfrontWarehouse: { x: 1, y: 0 },
  garrisonStreet: { x: 0, y: 1 },
  waterStreet: { x: 2, y: 1 },
  unvisitedIsle: { x: 0, y: 2 },
  erwinBridge: { x: 1, y: 2 },
  riverDocks: { x: 0, y: 3 },
  mainStreet: { x: 2, y: 3 },
  backAlley: { x: 1, y: 4 },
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

// 核心包对应遭遇组（Dead Ends → lockedDoors, Flying Terrors → nightgaunts）+ 血之子专属遭遇组。
export const ENCOUNTER_GROUPS = Object.freeze([
  'riverOfBlood', 'bloodBlight', 'bloodMoon', 'childrenOfBlood', 'hunted',
  'infected', 'misinformation', 'preyedUpon', 'vermin', 'agentsOfZburamoarte',
  'mongrels', 'afflicted', 'lockedDoors', 'nightgaunts',
])

export const SET_ASIDE_CODES = Object.freeze([
  '13024', '13025', '13026', // Julia Stern 三形态
  '13027',                   // Waterfront Civilian
  '13110',                   // Night Feeder
  '13097',                   // Spawn of Zburamoarte
  '13029',                   // Detective Reynolds
  '13030',                   // Fang of Zburamoarte
  COB_WEAKNESS_CODE,         // 13118 The Blood Blight
  COB_BLOOD_TOKEN_STORY_CODE, // 13119 Blood Token
])

const BASE_DECK_GROUPS = Object.freeze([
  'riverOfBlood', 'bloodBlight', 'bloodMoon', 'childrenOfBlood',
  'hunted', 'misinformation', 'preyedUpon', 'vermin', 'lockedDoors', 'nightgaunts',
])

const DECK_EXCLUDES = Object.freeze([
  '13024', '13025', '13026', '13027', '13110', '13097',
])

export const ENCOUNTER_DECK = Object.freeze(cobGroupDeck(BASE_DECK_GROUPS, DECK_EXCLUDES, ALL_CARDS))
export const ENCOUNTER_DECK_CODES = Object.freeze([...new Set(ENCOUNTER_DECK)])

const EXTRA_ENCOUNTER_CODES = Object.freeze([
  '13094', '13095', '13096', // Afflicted (3–4人)
  '13098',                   // Agents of Zburamoarte (困难/专家)
  '13109',                   // Mongrels (困难/专家)
])

export const ACTS = Object.freeze([
  cobStage('13006', { number: 1, objective: { type: 'custom', trigger: 'juliaEntersPlay' } }),
  cobStage('13007', { number: 2, objective: { type: 'custom', trigger: 'juliaLeavesPlay' } }),
])

export const AGENDAS = Object.freeze([
  cobStage('13002', { number: 1, doom: 4 }),
  cobStage('13003', { number: 2, doom: 5 }),
  cobStage('13004', { number: 3, doom: 4 }),
  cobStage('13005', { number: 4, doom: 5 }),
])

export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...ACTS.map(act => [act.code, act]),
  ...AGENDAS.map(agenda => [agenda.code, agenda]),
]))

export const TOKEN_MEANINGS = Object.freeze({
  easyStandard: Object.freeze({
    skull: '-X。X 为当前密谋序号。',
    tablet: '-2。若你检定失败且位于[[巢穴]]地点，受到 1 点恐惧。',
    elderthing: '-3。若你检定失败且调查员卡上封印有血印记，检定结算后释放 1 枚血印记并受到 1 点伤害。',
    blood: '-1。额外揭示 1 枚混乱标记。若本次检定失败，将本次揭示的第 1 枚血印记封印在你的调查员卡上（上限 3 枚）。',
  }),
  hardExpert: Object.freeze({
    skull: '-X。X 为当前密谋序号 +1。',
    tablet: '-3。若你位于[[巢穴]]地点，受到 1 点恐惧。',
    elderthing: '-4。若你调查员卡上封印有血印记，检定结算后释放 1 枚血印记并受到 1 点直接伤害。',
    blood: '-1。额外揭示 1 枚混乱标记。若本次检定失败，将本次揭示的第 1 枚血印记封印在你的调查员卡上（上限 3 枚）。',
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  heading: '第一章：血河',
  intro: '“无论你必须采取什么手段去阻止她——去阻止那个怪物，”克里斯托弗在你动身追查朱莉娅前低声叮嘱，“请务必做到。”你在滨水区彻夜搜寻却一无所获，只能带着不安迎来清晨。',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集血河、血疫蔓延、血月、血之子、猎物、感染、误导情报等遭遇组（简单/标准另加沦为猎物、血疫鼠群；困难/专家改为兹布拉莫尔特的爪牙、狂犬；3–4人另加受难者）。' },
    { key: 'placeLocations', text: '简单/标准难度放置所有[[黎明]]地点入场并移出[[黄昏]]地点；困难/专家难度放置所有[[黄昏]]地点入场并移出[[黎明]]地点。每位调查员从水街开始游戏。' },
    { key: 'civilians', text: '在主街生成 1 名滨水区平民（3–4人时另在驻军街生成 1 名）。' },
    { key: 'juliaAndLairs', text: '按难度将对应形态的朱莉娅·斯特恩放到一边，与遭遇牌库顶 2 张牌洗混后随机面朝下置于 3 个[[巢穴]]地点下方。将血印记故事卡（13119）置于剧本参考卡旁。' },
  ]),
  resolutions: Object.freeze({
    noResolution: '无结局（全员被击败）：夜色中的猎食者远不止朱莉娅一人。你在黎明刺眼的晨光中苏醒，记录“调查员未能阻止朱莉娅·斯特恩”，往混乱袋加入 1 枚血印记，每位调查员获得血疫弱点（13118）并获 3 点额外经验，跳转至结局 4。',
    resolution1: '结局 1：历经苦战你制服了朱莉娅，没有痛下杀手而是将她击昏，希望仍有救治之法；可等你折返时她已消失在暗影中。记录“调查员饶了朱莉娅·斯特恩一命”，跳转至结局 4。',
    resolution2: '结局 2：狩猎终于画上句号。为了守护滨水区的安宁，你亲手终结了朱莉娅的生命。记录“调查员杀死了朱莉娅·斯特恩”，从混乱袋永久移除 1 枚血印记，跳转至结局 4。',
    resolution3: '结局 3：朱莉娅过于狡猾迅捷，三夜追捕终究功亏一篑。记录“调查员未能阻止朱莉娅·斯特恩”，每位调查员获得 2 点额外经验，进入结局 4。',
    resolution4: '结局 4：回到雷诺兹侦探办公室后，线索全部指向朱莉娅工作的新地平线肉类加工厂。雷诺兹侦探（13029）加入调查；若发现了祭祀匕首，则获得兹布拉莫尔特之牙（13030）；结算血疫并归还全部封印血印记，前往第二章：新地平线。',
  }),
})

const definitions = cobEncounterDefinitions([
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
], ALL_CARDS)

export const CARD_DATA = Object.freeze(Object.fromEntries([
  REFERENCE_CODE,
  ...AGENDA_CODES,
  ...ACT_CODES,
  ...Object.values(DAWN_DUSK_PAIRS).flatMap(pair => [pair.dawn, pair.dusk]),
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
].map(code => [code, COB_CARDS[code] || ALL_CARDS[code]])))

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '血河 · River of Blood',
  nameEn: 'River of Blood',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '开局从主街（黎明）出发，密谋推进会触发黎明/黄昏全图翻面并引入血印记与捕食者规则。',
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
