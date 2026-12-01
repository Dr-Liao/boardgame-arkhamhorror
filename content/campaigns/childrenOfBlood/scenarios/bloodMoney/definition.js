// 第三章：血钱（Blood Money · 13068）· 章节数据定义。
//
// 参考：
//   Scenario/Scenarios/ChildrenOfBlood/BloodMoney.hs
//   Act|Agenda|Location|Enemy|Treachery/CardDefs/ChildrenOfBlood/BloodMoney.hs
//   frontend/src/locales/en/childrenOfBlood/scenarios/bloodMoney.json

import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../../../identities.js'
import {
  COB_BLOOD_TOKEN_STORY_CODE, COB_CARDS, COB_WEAKNESS_CODE,
  cobEncounterDefinitions, cobGroupDeck, cobIdentitiesFor, cobLocation, cobStage,
} from '../../card-data.js'

export const CHAPTER_ID = 'bloodMoney'
export const REFERENCE_CODE = '13068'
export const ENCOUNTER_CODE = 'blood_money'

export const ACT_CODES = Object.freeze(['13073', '13074', '13075'])
export const AGENDA_CODES_V1 = Object.freeze(['13069', '13070', '13072'])
export const AGENDA_CODES_V2 = Object.freeze(['13069', '13071', '13072'])
export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2'])

export const HOWARD_WILKES_FORMS = Object.freeze({
  easy: '13084',
  standard: '13085',
  hard: '13086',
  expert: '13086',
})

export const JULIA_BLOOD_MONEY_FORMS = Object.freeze({
  easy: '13087',
  standard: '13088',
  hard: '13089',
  expert: '13089',
})

export const FOYER_FACES = Object.freeze({
  boringParty: '13076',
  bloodyNight: '13076b',
})

export const START_LOCATION = 'foyer'

export const LOCATION_TABLE = Object.freeze([
  Object.freeze(['foyer', '13076', Object.freeze(['diningHall', 'study']), { revealed: true, resign: true }]),
  Object.freeze(['diningHall', '13077', Object.freeze(['foyer', 'study', 'masterBedroom', 'kitchen']), { revealed: true }]),
  Object.freeze(['study', '13078', Object.freeze(['foyer', 'diningHall', 'masterBedroom', 'office']), { revealed: true }]),
  Object.freeze(['masterBedroom', '13079', Object.freeze(['diningHall', 'study', 'balcony']), { hasVictory: true, victory: 1 }]),
  Object.freeze(['kitchen', '13080', Object.freeze(['diningHall']), { hasVictory: true, victory: 1 }]),
  Object.freeze(['office', '13081', Object.freeze(['study']), { hasVictory: true, victory: 1 }]),
  Object.freeze(['balcony', '13082', Object.freeze(['masterBedroom']), { hasVictory: true, victory: 1 }]),
])

export const LOCATION_COORDINATES = Object.freeze({
  masterBedroom: { x: 2, y: 0 },
  balcony: { x: 3, y: 0 },
  office: { x: 0, y: 1 },
  study: { x: 1, y: 1 },
  diningHall: { x: 2, y: 1 },
  kitchen: { x: 3, y: 1 },
  foyer: { x: 1, y: 2 },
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

// 核心包对应遭遇组（Arcane Lock → lockedDoors）+ 血之子专属遭遇组。
export const ENCOUNTER_GROUPS = Object.freeze([
  'bloodMoney', 'agentsOfZburamoarte', 'bloodBlight', 'bloodthirst', 'childrenOfBlood',
  'hunted', 'sanguineSecrets', 'afflicted', 'infected', 'friendsInLowPlaces', 'lockedDoors',
])

export const SET_ASIDE_CODES = Object.freeze([
  '13083',                   // Priscilla Thomas
  '13084', '13085', '13086', // Howard Wilkes 三形态
  '13087', '13088', '13089', // Julia Stern 三形态
  '13090',                   // Suspicious Guest
  '13091',                   // Child of Blood (Blood Money)
  '13092',                   // Sanguine Rebirth
  '13093a', '13093b',        // Chosen of Zburamoarte
  '13097',                   // Spawn of Zburamoarte
  '13103',                   // Child of Blood (Children of Blood)
  '13105',                   // Charlie Kane (Friends in Low Places)
  '13112', '13113',          // Sanguine Secrets enemies
  COB_WEAKNESS_CODE,         // 13118 The Blood Blight
  COB_BLOOD_TOKEN_STORY_CODE, // 13119 Blood Token
])

const BASE_DECK_GROUPS = Object.freeze([
  'agentsOfZburamoarte', 'bloodBlight', 'bloodthirst', 'childrenOfBlood',
  'hunted', 'lockedDoors',
])

const DECK_EXCLUDES = Object.freeze([
  '13097', '13103',
])

export const ENCOUNTER_DECK = Object.freeze(cobGroupDeck(BASE_DECK_GROUPS, DECK_EXCLUDES, ALL_CARDS))
export const ENCOUNTER_DECK_CODES = Object.freeze([...new Set(ENCOUNTER_DECK)])

const EXTRA_ENCOUNTER_CODES = Object.freeze([
  '13094', '13095', '13096', // Afflicted (3–4人)
])

export const ACTS = Object.freeze([
  cobStage('13073', { number: 1, objective: { type: 'custom', trigger: 'priscillaLeavesPlay' } }),
  cobStage('13074', { number: 2, objective: { type: 'custom', trigger: 'enterMasterBedroom' } }),
  cobStage('13075', { number: 3, objective: { type: 'custom', trigger: 'defeatWilkesOrResign' } }),
])

export const AGENDAS = Object.freeze([
  cobStage('13069', { number: 1, doom: 5 }),
  cobStage('13070', { number: 2, doom: 2 }),
  cobStage('13072', { number: 3, doom: 8 }),
])

export const ALT_AGENDA2 = cobStage('13071', { number: 2, doom: 3 })

export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...ACTS.map(act => [act.code, act]),
  ...AGENDAS.map(agenda => [agenda.code, agenda]),
  [ALT_AGENDA2.code, ALT_AGENDA2],
]))

export const TOKEN_MEANINGS = Object.freeze({
  easyStandard: Object.freeze({
    skull: '-X。X 为你调查员卡上封印的血印记数 +1。',
    cultist: '-2。若你在攻击或躲避[[怪物]]敌人时失败，往混乱袋加入 1 枚血印记。',
    tablet: '-3。若你失败且封印有血印记，将你的 1 个线索放置到你所在地点。',
    elderthing: '-4。若你失败，重整距离最近的已横置[[怪物]]敌人。',
    blood: '-1。额外揭示 1 枚混乱标记。若检定失败则将第 1 枚血印记封印在调查员卡上（上限 3 枚）。',
  }),
  hardExpert: Object.freeze({
    skull: '-X。X 为你调查员卡上封印的血印记数 +2。',
    cultist: '-3。若在攻击或躲避[[怪物]]敌人时揭示，检定后往混乱袋加入 1 枚血印记。',
    tablet: '-4。若你失败且封印有血印记，将你的 1 个线索放置到你所在地点。',
    elderthing: '-5。若你失败，重整距离最近的已横置[[怪物]]敌人。',
    blood: '-1。额外揭示 1 枚混乱标记。若检定失败则将第 1 枚血印记封印在调查员卡上（上限 3 枚）。',
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  heading: '第三章：血钱',
  intro: '霍华德·威尔克斯在北区新建的顶层公寓设宴，试图与波士顿商界名流普里西拉·托马斯达成腐化肉类的全州分销协议。借着查理·凯恩提供的宾客名单，你与盛装打扮的雷诺兹侦探步入门厅，必须趁血腥狂宴失控前说服托马斯小姐并揪出藏匿幕后的威尔克斯。',
  setupSteps: Object.freeze([
    { key: 'locations', text: '将门厅（沉闷晚宴面 13076）、宴会厅、书房、厨房、办公间放置入场；将主卧室（及简单/标准难度下的阳台）放到一边。每位调查员从门厅开始游戏。' },
    { key: 'guests', text: '在宴会厅生成普里西拉·托马斯（13083），按人数在书房/办公间/宴会厅生成 1–3 名可疑宾客（13090）。' },
    { key: 'agendaAndBosses', text: '若已击败兹布拉莫尔特则密谋 2 使用嗜血狂宴（版本 II · 13071），否则使用版本 I（13070）。按难度将对应形态的霍华德·威尔克斯（13084–13086）放到一边；若朱莉娅未被杀死，也将对应形态的她（13087–13089）放到一边。往混乱袋永久加入 1 枚[cultist]。' },
  ]),
  resolutions: Object.freeze({
    noResolution: '无结局（全员撤退或被击败）：晚宴化作失控的血色噩梦，你被迫逃入夜色。记录“调查员未能阻止血之子”，每位调查员承受 1 点肉体创伤与 1 点精神创伤。调查员输掉战役！',
    resolution1: '结局 1：你迈出顶层公寓，身后是倒下的霍华德·威尔克斯与溃散的猩红教团。阿卡姆警方接手现场，晨曦洒在米斯卡塔尼克河面。记录“调查员阻止了血之子”，每救出 1 名平民额外获 1 点经验；若有人持有血疫则解锁“兹布拉莫尔特之选”奖励卡（13093a）。调查员赢得战役！',
    resolution2: '结局 2：你带着救出的寥寥数名宾客逃离顶层公寓。记录“调查员未能阻止血之子”，每位调查员承受 1 点肉体创伤与 1 点精神创伤，每救出 1 名平民额外获 1 点经验；若有人持有血疫则解锁“兹布拉莫尔特之选”奖励卡（13093a）。调查员幸存并完成战役！',
  }),
})

const definitions = cobEncounterDefinitions([
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
], ALL_CARDS)

export const CARD_DATA = Object.freeze(Object.fromEntries([
  REFERENCE_CODE,
  ...ACT_CODES,
  ...AGENDA_CODES_V1,
  '13071',
  '13076', '13076b', '13077', '13078', '13079', '13080', '13081', '13082',
  ...ENCOUNTER_DECK_CODES,
  ...EXTRA_ENCOUNTER_CODES,
  ...SET_ASIDE_CODES,
].map(code => [code, COB_CARDS[code] || ALL_CARDS[code]])))

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '血钱 · Blood Money',
  nameEn: 'Blood Money',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '开局置入威尔克斯庄园 7 处地点并从门厅出发，视前两章记录决定霍华德·威尔克斯与朱莉娅·斯特恩形态。',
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
