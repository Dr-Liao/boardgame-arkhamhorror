// 《灰烬同袍会》· 第一章《烈火渐起》（Spreading Flames · 12105）· 章节数据。
//
// 权威参考：
//   Scenario/Scenarios/BrethrenOfAsh/SpreadingFlames.hs
//   Location/CardDefs/BrethrenOfAsh/{SpreadingFlames,MiskatonicUniversity}.hs
//   frontend/src/locales/{en,zh}/brethrenOfAsh/scenarios/spreadingFlames.json
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ARMITAGE_CODE, FIRE_CODE, NOXIOUS_SMOKE_CODE,
  bindIdentities, connectionsFromSymbols, encounterDefinitions, expandDeckByQuantity,
  location, stage,
} from '../../shared.js'

export const CHAPTER_ID = 'spreadingFlames'
export const REFERENCE_CODE = '12105'
export const ENCOUNTER_CODE = 'spreading_flames'
export const START_LOCATION = 'yourFriendsRoom'

// ---------------------------------------------------------------------------
// 幕 / 议程 / 关键卡号
// ---------------------------------------------------------------------------
export const ACT1_CODE = '12109' // Where There's Smoke...
export const ACT2_CODE = '12110' // Escape the Dorms
export const ACT3_CODE = '12111' // Searching for Dr. Armitage
export const ACT4_CODE = '12112' // Blaze of Glory
export const ACT_CODES = Object.freeze([ACT1_CODE, ACT2_CODE, ACT3_CODE, ACT4_CODE])

export const AGENDA1_CODE = '12106' // Past Curfew (doom 3)
export const AGENDA2_CODE = '12107' // Lit Up (doom 5)
export const AGENDA3_CODE = '12108' // Wild Flames (doom 10)
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE])

export const SERVANT_OF_FLAME_CODE = '12114' // Servant of Flame (Raging Fury)
export const BYSTANDER_CODE = '12123'
export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2', 'resolution3'])

// ---------------------------------------------------------------------------
// 地点（米斯卡塔尼克大学校园 · 12113 + 12116–12120）
// ---------------------------------------------------------------------------
export const LOCATION_ROWS = Object.freeze([
  Object.freeze({ id: 'yourFriendsRoom', code: '12113', symbol: 'spade', links: Object.freeze(['triangle']) }),
  Object.freeze({ id: 'miskatonicQuad', code: '12116', symbol: 'plus', links: Object.freeze(['triangle', 'hourglass', 'square', 'diamond']) }),
  Object.freeze({ id: 'dormitories', code: '12117', symbol: 'triangle', links: Object.freeze(['spade', 'plus']) }),
  Object.freeze({ id: 'scienceHall', code: '12118', symbol: 'hourglass', links: Object.freeze(['plus']) }),
  Object.freeze({ id: 'warrenObservatory', code: '12119', symbol: 'square', links: Object.freeze(['plus']) }),
  Object.freeze({ id: 'orneLibrary', code: '12120', symbol: 'diamond', links: Object.freeze(['plus']) }),
])

const CONNECTION_MAP = connectionsFromSymbols(LOCATION_ROWS)
export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({ id: row.id, code: row.code, symbol: row.symbol, links: row.links, connections: CONNECTION_MAP[row.id] }),
])))

export const LOCATION_COORDINATES = Object.freeze({
  orneLibrary: { x: 1, y: 0 },
  dormitories: { x: 0, y: 1 },
  miskatonicQuad: { x: 1, y: 1 },
  warrenObservatory: { x: 2, y: 1 },
  yourFriendsRoom: { x: 0, y: 2 },
  scienceHall: { x: 1, y: 2 },
})

export const SETUP_LOCATION_IDS = Object.freeze(['yourFriendsRoom'])
export const SET_ASIDE_LOCATION_IDS = Object.freeze([
  'miskatonicQuad', 'dormitories', 'scienceHall', 'warrenObservatory', 'orneLibrary',
])

// ---------------------------------------------------------------------------
// 遭遇组 / 遭遇牌库 / 放一边
// ---------------------------------------------------------------------------
export const ENCOUNTER_GROUPS = Object.freeze([
  'spreadingFlames',
  'ashenPilgrims',
  'bystanders',
  'cosmicEvils',
  'eldritchLore',
  'fireCh2',
  'hallucinations',
  'madScience',
  'miskatonicUniversity',
])

const ENCOUNTER_POOL = Object.freeze([
  '12121', // Cantor of Flame x2
  '12122', // Hellhound x2
  '12123', // Bystander x3
  '12124', // Cosmic Evils x3
  '12125', // Unspeakable Truths x2
  '12126', // Forbidden Secrets x2
  '12127', // Extraplanar Visions x2
  '12128', // Wild Compulsion x2
  NOXIOUS_SMOKE_CODE, // Noxious Smoke x2
  '12131', // Mutated! x2
  '12132', // Mutated Experiment x2
])

export const ENCOUNTER_DECK = expandDeckByQuantity(ENCOUNTER_POOL)

export const SET_ASIDE_ALIASES = Object.freeze([
  SERVANT_OF_FLAME_CODE,
  ARMITAGE_CODE,
  FIRE_CODE, FIRE_CODE, FIRE_CODE, FIRE_CODE, FIRE_CODE,
])

// ---------------------------------------------------------------------------
// 幕 / 议程阶段
// ---------------------------------------------------------------------------
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze(stage(ACT1_CODE, { number: 1, objective: { type: 'clues', perInvestigator: 2, timing: 'roundEnd' } })),
  [ACT2_CODE]: Object.freeze(stage(ACT2_CODE, { number: 2, objective: { type: 'custom' } })),
  [ACT3_CODE]: Object.freeze(stage(ACT3_CODE, { number: 3, objective: { type: 'clues', perInvestigator: 3, atLocation: 'orneLibrary', timing: 'roundEnd' } })),
  [ACT4_CODE]: Object.freeze(stage(ACT4_CODE, { number: 4, objective: { type: 'custom' } })),
})

export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 3 })),
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 5 })),
  [AGENDA3_CODE]: Object.freeze(stage(AGENDA3_CODE, { number: 3, doom: 10 })),
})

export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze({ ...ACT_STAGES, ...AGENDA_STAGES })

// ---------------------------------------------------------------------------
// 混乱标记说明
// ---------------------------------------------------------------------------
const TOKEN_MEANINGS = Object.freeze({
  easy: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为当前场景幕编号）' },
    tablet: { delta: -1, text: '-1。再揭示 1 个标记；若失败，受到 1 点伤害' },
    elderthing: { delta: -3, text: '-3。若失败且低于难度至少 2 点，从遭遇弃牌堆顶抽取 1 张「着火了！」' },
  }),
  standard: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为当前场景幕编号）' },
    tablet: { delta: -1, text: '-1。再揭示 1 个标记；若失败，受到 1 点伤害' },
    elderthing: { delta: -3, text: '-3。若失败且低于难度至少 2 点，从遭遇弃牌堆顶抽取 1 张「着火了！」' },
  }),
  hard: Object.freeze({
    skull: { delta: 'X+1', text: '-X（X 为当前场景幕编号 +1）' },
    tablet: { delta: -2, text: '-2。再揭示 1 个标记；若失败，受到 1 点伤害' },
    elderthing: { delta: -4, text: '-4。若失败，从遭遇弃牌堆顶抽取 1 张「着火了！」' },
  }),
  expert: Object.freeze({
    skull: { delta: 'X+1', text: '-X（X 为当前场景幕编号 +1）' },
    tablet: { delta: -2, text: '-2。再揭示 1 个标记；若失败，受到 1 点伤害' },
    elderthing: { delta: -4, text: '-4。若失败，从遭遇弃牌堆顶抽取 1 张「着火了！」' },
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (official Brethren of Ash locale)',
  heading: '冒险 I：烈火渐起',
  intro: '阿卡姆近来有些奇怪。一连串的火灾和骇人的「事故」让全城紧张不安。阿卡姆报社给出了牵强的解释，但你和你的伙伴无法认同。有人看到怪事现场周围有穿着长袍的身影，你们共同的朋友坚信就是这些家伙在捣鬼。你们约定在米斯卡塔尼克大学的朋友宿舍碰面共探究竟；但当你抵达时，朋友的房间空无一人，宿舍内寂静得诡异……',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集以下遭遇组：烈火渐起、灰烬朝圣者、旁人、宇宙恶魔、惊悚典籍、着火了！、幻象、疯狂科学、米斯卡塔尼克大学。' },
    { key: 'placeLocations', text: '将「朋友的房间」放置入场，其余 5 张米斯卡塔尼克校园地点放在一边（场外）。' },
    { key: 'startAt', text: '每位调查员从「朋友的房间」开始游戏。' },
    { key: 'setOutOfPlay', text: '将 5 张「着火了！」诡计、「亨利·阿米蒂奇博士」剧情支援和「烈焰仆从」敌人放在一边（场外）。' },
  ]),
  specialRules: Object.freeze([
    '火灾蔓延：当抽取「着火了！」时，将其附属到最近且未着火的地点。每个调查阶段结束时，着火地点的每张有生命值的非精英卡牌受到 1 点直接伤害。调查员可花费 1 个行动检定敏捷（3）来扑灭所在地的火灾。',
    '与旁人谈判：密谋 1–3 正面允许花费 1 个行动与所在地的「旁人」敌人谈判，检定智力（2），成功则弃掉该旁人敌人。',
    '亨利·阿米蒂奇博士：幕 3 推进后入场且本关不占盟友槽位；结局 1 后可由一名调查员永久加入牌组（不计入牌组张数）。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '未达成结局：你在校园边缘醒来，眼睁睁看着米斯卡塔尼克大学化为火海。记录「米斯卡塔尼克大学化为火海」，每位调查员承受 1 点精神创伤，并获得胜利区经验 + 2 点额外经验。',
    resolution1: '结局 1：你们击败了戴面具的烈焰仆从，阿米蒂奇博士在混乱中提出立刻动身追踪绑架犯。记录「调查员击败了戴面具的追兵」，由一名调查员持有「亨利·阿米蒂奇博士」，每位调查员获得胜利区经验 + 3 点额外经验，并选择留下来救火（→结局 2）或立刻撤离（→结局 3）。',
    resolution2: '结局 2：你们与学生们并肩灭火，撑到阿卡姆消防局赶到。记录「调查员拯救了米斯卡塔尼克大学」，每位调查员额外获得 1 点经验并承受 1 点肉体创伤。',
    resolution3: '结局 3：你随阿米蒂奇博士匆忙逃离校园，将米大留给了大火。记录「米斯卡塔尼克大学化为火海」，每位调查员承受 1 点精神创伤。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '记录「米斯卡塔尼克大学化为火海」；全员承受 1 点精神创伤；+2 额外经验。',
    resolution1: '记录「调查员击败了戴面具的追兵」；指派阿米蒂奇博士持有者；+3 额外经验；分支至结局 2 或结局 3。',
    resolution2: '记录「调查员拯救了米斯卡塔尼克大学」；+1 额外经验；全员承受 1 点肉体创伤。',
    resolution3: '记录「米斯卡塔尼克大学化为火海」；全员承受 1 点精神创伤。',
  }),
})

const CARD_CODES = Object.freeze([
  REFERENCE_CODE, ...ACT_CODES, ...AGENDA_CODES,
  ...LOCATION_ROWS.map(row => row.code),
  ...ENCOUNTER_POOL,
  SERVANT_OF_FLAME_CODE, ARMITAGE_CODE, FIRE_CODE,
])
export const CARD_DATA = Object.freeze(Object.fromEntries(CARD_CODES.map(code => [code, ALL_CARDS[code]])))

const definitions = encounterDefinitions([
  ...ENCOUNTER_POOL, SERVANT_OF_FLAME_CODE, ARMITAGE_CODE, FIRE_CODE,
])

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '烈火渐起 · Spreading Flames',
  nameEn: 'Spreading Flames',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '从「朋友的房间」出发，其余 5 张米斯卡塔尼克校园地点、5 张「着火了！」、阿米蒂奇博士与烈焰仆从放一边。',
  setupSteps: SCENARIO_TEXT.setupSteps,
  specialRules: Object.freeze([...SCENARIO_TEXT.specialRules]),
  rules: SCENARIO_TEXT.rules,
  tokens: SCENARIO_TEXT.tokens,
  tokenMeanings: TOKEN_MEANINGS,
  startLocation: START_LOCATION,
  locations: LOCATIONS,
  setAsideLocations: [...SET_ASIDE_LOCATION_IDS],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  acts: ACTS,
  agendas: AGENDAS,
  stageCards: STAGE_CARDS,
  scriptCards: { rules: {
    boaParleyBystander: { card: 'agenda', codes: AGENDA_CODES },
    boaAct4DealDamage: { card: 'act', codes: [ACT4_CODE] },
    boaAct4Resign: { card: 'act', codes: [ACT4_CODE] },
  } },
  ...definitions,
  encounterDeck: [...ENCOUNTER_DECK],
  resolutions: { ...SCENARIO_TEXT.resolutions },
  resolutionBranches: { ...SCENARIO_TEXT.resolutionBranches },
  textLanguage: SCENARIO_TEXT.textLanguage,
  textStatus: SCENARIO_TEXT.textStatus,
  cardData: CARD_DATA,
}

export const identities = bindIdentities(scenario)
export default scenario
