// 独立支线《时运与愚行》第一部分：踩点筹备（Fortune and Folly, Part I · 88001 / 88023）· 章节数据。
//
// 权威参考：
//   Scenario/Scenarios/FortuneAndFolly.hs（FortuneAndFolly Setup / 混乱标记 / Part I R1 & R2）
//   Location/CardDefs/FortuneAndFolly.hs（公共区 7 张 Calm Night 入场，员工禁区 7 张放一边）
//   frontend/src/locales/en/standalone/fortuneAndFolly.json
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ABARRAN_RUBY_RING_CODE, ACT1_CODE, ACT2_CODE, ACT3_CODE,
  AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE,
  CASH_CART_CODE, CASINO_GUARD_CODES, DECK_OF_POSSIBILITIES_CODE,
  ENCOUNTER_GROUPS, FORTUNES_CHOSEN_CODES, FORTUNES_DISFAVOR_CODES,
  FORTUNE_AND_FOLLY_ENCOUNTER_CODES, GAME_LOCATION_IDS,
  ISAMARA_INCONSPICUOUS_CODE, ISAMARA_TORCH_SINGER_CODE,
  LOCATION_COORDINATES, PART1_TASK_KEYS, PLAN_IN_SHAMBLES_CODES,
  PUBLIC_LOCATION_IDS, REFERENCE_CODE, RESTRICTED_LOCATION_IDS,
  ROLE_PRACTICED_CODES, ROLE_UNPRACTICED_CODES, STAKEOUT_STORY_CODE,
  TOKEN_MEANINGS, UNIFORM_STORY_CODE, WELLSPRING_STABLE_CODE,
  bindIdentities, buildLocationRows, connectionsFromSymbols,
  encounterDefinitions, location, stage,
} from '../../shared.js'

export {
  ABARRAN_RUBY_RING_CODE, ACT1_CODE, AGENDA1_CODE,
  CASH_CART_CODE, CASINO_GUARD_CODES, DECK_OF_POSSIBILITIES_CODE,
  ENCOUNTER_GROUPS, FORTUNES_CHOSEN_CODES, FORTUNES_DISFAVOR_CODES,
  FORTUNE_AND_FOLLY_ENCOUNTER_CODES, GAME_LOCATION_IDS,
  ISAMARA_INCONSPICUOUS_CODE, ISAMARA_TORCH_SINGER_CODE,
  LOCATION_COORDINATES, PART1_TASK_KEYS, PLAN_IN_SHAMBLES_CODES,
  PUBLIC_LOCATION_IDS, REFERENCE_CODE, RESTRICTED_LOCATION_IDS,
  ROLE_PRACTICED_CODES, ROLE_UNPRACTICED_CODES, STAKEOUT_STORY_CODE,
  UNIFORM_STORY_CODE, WELLSPRING_STABLE_CODE,
} from '../../shared.js'

export const CHAPTER_ID = 'fortuneAndFollyPartI'
export const ENCOUNTER_CODE = 'fortune_and_folly'
export const START_LOCATION = 'casinoFloor'

export const ACT_CODES = Object.freeze([ACT1_CODE])
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE])
export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2'])
export const SETUP_LOCATION_IDS = Object.freeze([...PUBLIC_LOCATION_IDS])
export const SET_ASIDE_LOCATION_IDS = Object.freeze([...RESTRICTED_LOCATION_IDS])

// 地点（公共区平静之夜 + 放一边的员工禁区）
export const LOCATION_ROWS = buildLocationRows({ busyNight: false })
const CONNECTION_MAP = connectionsFromSymbols(LOCATION_ROWS)
export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({
    id: row.id,
    code: row.code,
    symbol: row.symbol,
    links: row.links,
    connections: CONNECTION_MAP[row.id],
    extra: row.extra || {},
  }),
])))

// 初始遭遇牌库（fortune_and_folly 主遭遇组 24 张）
export const ENCOUNTER_DECK = Object.freeze([...FORTUNE_AND_FOLLY_ENCOUNTER_CODES])

// 放一边卡（不含 SET_ASIDE_LOCATION_IDS，避免与 scenarioManifest 的 zones.setAside 重复计数）
export const SET_ASIDE_ALIASES = Object.freeze([
  AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE,
  ACT2_CODE, ACT3_CODE,
  ...FORTUNES_DISFAVOR_CODES,
  CASH_CART_CODE,
  DECK_OF_POSSIBILITIES_CODE,
  ISAMARA_TORCH_SINGER_CODE,
  ...FORTUNES_CHOSEN_CODES,
  ...PLAN_IN_SHAMBLES_CODES,
])

// 幕 / 议程
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze({ ...stage(ACT1_CODE, { number: 1 }), objective: { type: 'custom' } }),
})
export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 8 })),
})
export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...Object.entries(ACT_STAGES),
  ...Object.entries(AGENDA_STAGES),
]))

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (mirrors fortuneAndFolly.json Part I; guide source is authoritative)',
  heading: '时运与愚行（第一部分：踩点筹备）',
  intro: '蒙特卡洛「轮盘之惑」赌场接连发生离奇的暴富与横祸。歌姬伊萨玛拉·奥多涅斯暗中约你们在街角咖啡馆相见，'
    + '揭露赌场老板阿巴兰·阿里戈里亚加是秘密教团「时运选民」的首领，金库深处藏着能扭曲概率的遗物「时运泉源」。'
    + '正式动手前，你们必须趁平日夜色先潜入赌场公共区踩点筹备、试探守备并隐藏装备。',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集《时运与愚行》主遭遇组全部卡牌；将《时运选民》与《计划泡汤》遭遇组放到一边。' },
    { key: 'agendaAndActDecks', text: '仅使用议程 1「警觉的庄家（88002）」与幕 1「编织计划（88006）」组成牌库，将其余议程与幕放到一边。' },
    { key: 'placeLocations', text: '将赌场大厅、赌场交谊厅、高注赌桌（均为平静之夜面）以及扑克赌桌、轮盘赌桌、百家乐、拉霸机共 7 张公共区地点放入场；将 7 张员工禁区地点放到一边。' },
    { key: 'theStakeout', text: '将「事前准备（88023）」故事卡置于赌场大厅旁；每位调查员从赌场大厅开始游戏。' },
    { key: 'npcsAndEnemies', text: '将伊萨玛拉·奥多涅斯（88032）放在百家乐；将阿巴兰（88034a）生成在高注赌桌；在轮盘赌桌生成 1 名赌场警卫并附属「制服合身的话……（88024）」。' },
    { key: 'roles', text: '每位调查员选择 1 张生疏面角色卡（万人迷 88028 / 打手 88029 / 神偷 88030 / 老千 88031）；单人游玩时额外再选 1 张。' },
    { key: 'wellspringAndAlarm', text: '将「时运泉源（88045）」稳定面朝上放在幕牌库旁并放置 7×调查员人数 个线索；每位调查员的初始警戒等级设为 1。' },
  ]),
  specialRules: Object.freeze([
    '警戒等级：每位调查员拥有 1–10 级警戒等级（初始 1）。当调查员警戒等级达到 6 或更高时，其所在地点的所有[[赌场]]敌人失去冷漠关键字。警戒等级标记不计入议程毁灭阈值。',
    '巡逻：带巡逻关键字的未横置、未交战敌人会在敌人阶段沿所在区块（公共区或禁区）顺时针或逆时针移动一格。',
    '游戏图标：赌桌与部分遭遇效果会从遭遇牌库顶弃牌并检查扑克花色（红/黑）、点数（4–K，J/Q/K 计 10）与顺子/同花/对子组合。',
    '事前准备：当调查员退场（撤退或被击败）时，将其携带的所有线索移到「事前准备」故事卡上，供检查点换取降警戒或角色老练化加成。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '未达成结局（全员被击败）：视为直接结算结局 1。',
    resolution1: '结局 1：你们引来了过多注意，被保安强行请出赌场。每位未撤退的调查员警戒等级 +2；记录所有筹备成果与警戒状态，不得花费经验或改动牌组，进入「检查点：计划」。',
    resolution2: '结局 2：你们在未引起额外怀疑的情况下全身而退。记录所有筹备成果与警戒状态，不得花费经验或改动牌组，进入「检查点：计划」。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '所有调查员均被击败，直接转入结局 1 结算。',
    resolution1: '未撤退者警戒等级 +2；将警戒、角色、筹备任务、藏匿支援与时运泉源线索写入战役记录后进入检查点。',
    resolution2: '全员顺利撤离；将警戒、角色、筹备任务、藏匿支援与时运泉源线索写入战役记录后进入检查点。',
  }),
})

const CARD_CODES = Object.freeze([
  REFERENCE_CODE,
  ...ACT_CODES, ...AGENDA_CODES,
  ...LOCATION_ROWS.map(row => row.code),
  STAKEOUT_STORY_CODE, UNIFORM_STORY_CODE,
  ...ROLE_UNPRACTICED_CODES, ...ROLE_PRACTICED_CODES,
  ISAMARA_INCONSPICUOUS_CODE, ABARRAN_RUBY_RING_CODE,
  WELLSPRING_STABLE_CODE,
  ...ENCOUNTER_DECK,
  ...SET_ASIDE_ALIASES,
])
export const CARD_DATA = Object.freeze(Object.fromEntries(
  [...new Set(CARD_CODES)].map(code => [code, ALL_CARDS[code]]),
))

const definitions = encounterDefinitions([
  ...ENCOUNTER_DECK,
  ABARRAN_RUBY_RING_CODE,
  ISAMARA_INCONSPICUOUS_CODE,
  CASH_CART_CODE,
  DECK_OF_POSSIBILITIES_CODE,
  ISAMARA_TORCH_SINGER_CODE,
  WELLSPRING_STABLE_CODE,
  STAKEOUT_STORY_CODE,
  UNIFORM_STORY_CODE,
  ...FORTUNES_DISFAVOR_CODES,
  ...ROLE_UNPRACTICED_CODES,
  ...ROLE_PRACTICED_CODES,
  ...FORTUNES_CHOSEN_CODES,
  ...PLAN_IN_SHAMBLES_CODES,
])

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '时运与愚行（第一部分：踩点筹备）',
  nameEn: 'Fortune and Folly, Part I',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '第一部分踩点筹备：7 张公共区地点（平静之夜）入场；初始警戒等级 1；时运泉源放 7×调查员人数 线索；结束后经检查点继承至第二部分。',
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
