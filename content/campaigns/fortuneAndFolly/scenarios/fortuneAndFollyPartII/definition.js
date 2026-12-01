// 独立支线《时运与愚行》第二部分：正式劫案（Fortune and Folly, Part II · 88001 / 88023b）· 章节数据。
//
// 权威参考：
//   Scenario/Scenarios/FortuneAndFolly.hs（FortuneAndFollyPart2 Setup / 跨章继承 / 结局 R1–R3 / 额外奖励）
//   Location/CardDefs/FortuneAndFolly.hs（全部 14 张地点入场：公共区繁忙之夜 + 员工禁区）
//   frontend/src/locales/en/standalone/fortuneAndFolly.json
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ABARRAN_UNLEASHED_CODE, ACT1_CODE, ACT2_CODE, ACT3_CODE,
  AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE,
  CASH_CART_CODE, CASINO_GUARD_CODES, DECK_OF_POSSIBILITIES_CODE,
  DIMENSIONAL_SHAMBLER_CODE, ENCOUNTER_GROUPS, FORTUNES_CHOSEN_CODES,
  FORTUNES_DISFAVOR_CODES, FORTUNE_AND_FOLLY_ENCOUNTER_CODES,
  GAME_LOCATION_IDS, ISAMARA_CREW_CODE, ISAMARA_TORCH_SINGER_CODE,
  LOCATION_COORDINATES, PART2_TASK_KEYS, PLAN_IN_SHAMBLES_CODES,
  PLAN_IN_SHAMBLES_DECK_CODES, PUBLIC_LOCATION_IDS, REFERENCE_CODE,
  RESTRICTED_LOCATION_IDS, ROLE_PRACTICED_CODES, ROLE_UNPRACTICED_CODES,
  SECURITY_PATROL_CODES, STAKEOUT_STORY_CODE, TOKEN_MEANINGS,
  UNIFORM_STORY_CODE, WELLSPRING_STABLE_CODE,
  bindIdentities, buildLocationRows, connectionsFromSymbols,
  encounterDefinitions, location, stage,
} from '../../shared.js'

export {
  ABARRAN_UNLEASHED_CODE, ACT2_CODE, ACT3_CODE,
  AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE,
  CASH_CART_CODE, CASINO_GUARD_CODES, DECK_OF_POSSIBILITIES_CODE,
  DIMENSIONAL_SHAMBLER_CODE, ENCOUNTER_GROUPS, FORTUNES_CHOSEN_CODES,
  FORTUNES_DISFAVOR_CODES, FORTUNE_AND_FOLLY_ENCOUNTER_CODES,
  GAME_LOCATION_IDS, ISAMARA_CREW_CODE, ISAMARA_TORCH_SINGER_CODE,
  LOCATION_COORDINATES, PART2_TASK_KEYS, PLAN_IN_SHAMBLES_CODES,
  PLAN_IN_SHAMBLES_DECK_CODES, PUBLIC_LOCATION_IDS, REFERENCE_CODE,
  RESTRICTED_LOCATION_IDS, ROLE_PRACTICED_CODES, ROLE_UNPRACTICED_CODES,
  SECURITY_PATROL_CODES, STAKEOUT_STORY_CODE, UNIFORM_STORY_CODE,
  WELLSPRING_STABLE_CODE,
} from '../../shared.js'

export const CHAPTER_ID = 'fortuneAndFollyPartII'
export const ENCOUNTER_CODE = 'fortune_and_folly'
export const START_LOCATION = 'casinoFloor'

export const ACT_CODES = Object.freeze([ACT2_CODE, ACT3_CODE])
export const AGENDA_CODES = Object.freeze([AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE])
export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2', 'resolution3'])
export const SETUP_LOCATION_IDS = Object.freeze([...PUBLIC_LOCATION_IDS, ...RESTRICTED_LOCATION_IDS])
export const SET_ASIDE_LOCATION_IDS = Object.freeze([])

// 全部 14 张地点（公共区为繁忙之夜面，员工禁区全部进场待揭示）
export const LOCATION_ROWS = buildLocationRows({ busyNight: true })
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

// 初始遭遇牌库（fortune_and_folly 主遭遇组 24 张；fortunes_chosen 与 plan_in_shambles 放一边待洗入）
export const ENCOUNTER_DECK = Object.freeze([...FORTUNE_AND_FOLLY_ENCOUNTER_CODES])

export const SET_ASIDE_ALIASES = Object.freeze([
  AGENDA1_CODE, ACT1_CODE,
  ...FORTUNES_DISFAVOR_CODES,
  UNIFORM_STORY_CODE,
  DECK_OF_POSSIBILITIES_CODE,
  ISAMARA_TORCH_SINGER_CODE,
  ABARRAN_UNLEASHED_CODE,
  ISAMARA_CREW_CODE,
  CASH_CART_CODE,
  ...FORTUNES_CHOSEN_CODES,
  ...PLAN_IN_SHAMBLES_CODES,
])

// 幕 2–3 / 议程 2–4
export const ACT_STAGES = Object.freeze({
  [ACT2_CODE]: Object.freeze({ ...stage(ACT2_CODE, { number: 2 }), objective: { type: 'custom' } }),
  [ACT3_CODE]: Object.freeze({ ...stage(ACT3_CODE, { number: 3 }), objective: { type: 'custom' } }),
})
export const AGENDA_STAGES = Object.freeze({
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 5 })),
  [AGENDA3_CODE]: Object.freeze(stage(AGENDA3_CODE, { number: 3, doom: 3 })),
  [AGENDA4_CODE]: Object.freeze(stage(AGENDA4_CODE, { number: 4, doom: 12 })),
})
export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...Object.entries(ACT_STAGES),
  ...Object.entries(AGENDA_STAGES),
]))

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (mirrors fortuneAndFolly.json Part II; guide source is authoritative)',
  heading: '时运与愚行（第二部分：正式劫案）',
  intro: '周六夜晚如期而至，「轮盘之惑」人声鼎沸，正是实施劫案的最佳时机。你们必须借助踩点阶段留下的情报、'
    + '藏匿的装备与分工默契，穿过员工禁区、完成至少四项劫案任务以破解金库大门，从遗物室夺走「时运泉源」，'
    + '并在阿巴兰与异界猎手彻底封锁赌场之前全身而退。',
  setupSteps: Object.freeze([
    { key: 'stashAndGather', text: '在抽起始手牌前取回第一部分藏匿在赌场大厅下方的支援并加入手牌；收集《时运与愚行》主遭遇组；将《时运选民》与《计划泡汤》放到一边。' },
    { key: 'agendaAndActDecks', text: '用议程 2–4（88003–88005）组成议程牌库，用幕 2–3（88007–88008）组成幕牌库；若「调查员需要时间休整」，在议程 2a 放置 1 个毁灭标记。' },
    { key: 'rolesAndAlarm', text: '按第一部分与检查点记录继承每位调查员的角色卡（含老练面）与警戒等级；若跳过第一部分，则初始警戒等级为 1 并自选生疏面角色卡。' },
    { key: 'placeLocations', text: '将赌场大厅、赌场交谊厅、高注赌桌（繁忙之夜面）与其余 11 张地点全部放入场；每位调查员从赌场大厅开始。' },
    { key: 'vaultAndWellspring', text: '将「劫案（88023 背面）」置于金库大门旁；将「时运泉源（88045）」稳定面附属到遗物室，并放置第一部分记录的剩余线索数。' },
    { key: 'partIRewards', text: '若已说服伊萨玛拉参与劫案，将伊萨玛拉（88032b）放入赌场交谊厅；若已赢空庄家，将现金推车（88033）放入高注赌桌。' },
    { key: 'spawnEnemies', text: '从遭遇牌库找出 1 名赌场警卫生成在高注赌桌，找出 1 名巡逻保全生成在赌场交谊厅；将失控的阿巴兰（88034b）与 3 张时运不济故事卡放到一边。' },
  ]),
  specialRules: Object.freeze([
    '进入禁区：进入员工通道需团队支付 4×调查员人数 个线索（或经赌场交谊厅通风管道潜入）；揭示员工通道后立即在老板办公室生成「失控的阿巴兰（88034b）」并将《时运选民》遭遇组洗入遭遇牌库。',
    '金库大门与遗物室：必须完成至少 4 项劫案任务才能进入金库大门；在金库大门检定意志或敏捷(4)并支付 4×调查员人数 个线索可揭示遗物室，将时运泉源上的全部线索移至遗物室。',
    '计划泡汤与时运不济：议程 2 推进时在轮盘赌桌生成「异空间漫步者（88048）」并将《计划泡汤》遭遇组洗入遭遇牌库；议程 3 推进时随机揭示 1 张「时运不济（88025–88027）」故事卡。',
    '额外奖励：按完成的劫案任务数（跳过第一部分则视为 +2）结算额外经验；完成 ≥5 项且伊萨玛拉在场可获得伊萨玛拉（88044），完成 ≥6 项可获得命运牌库（88043），结局 1 可保留时运泉源（88045）。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '未达成结局：若有至少一名调查员撤退，改为结算结局 2；否则改为结算结局 3。',
    resolution1: '结局 1：你们与伊萨玛拉带着「时运泉源」成功逃离蒙特卡洛。小队插手了阿巴兰的事务，获得胜利区与额外任务经验，并可选择领取时运泉源、伊萨玛拉与命运牌库奖励。',
    resolution2: '结局 2：你们从混乱的赌场逃出生天，但没能带走时运泉源。阿巴兰携遗物销声匿迹，时运选民向你们施加了厄运；按完成任务数结算经验与额外奖励。',
    resolution3: '结局 3：醒来时赌场早已人去楼空，时运泉源与阿巴兰无影无踪。时运选民向你们施加了厄运；按完成任务数结算经验与额外奖励。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '有撤退者则转结局 2，全员被击败则转结局 3。',
    resolution1: '成功窃取时运泉源（88045）；发放胜利点与任务加成经验；关间奖励选择 88043 / 88044 / 88045。',
    resolution2: '空手脱身；阿巴兰保留时运泉源，时运选民施加厄运；发放胜利点与任务加成经验；符合条件仍可领取 88043 / 88044。',
    resolution3: '全员失手；阿巴兰保留时运泉源，时运选民施加厄运；发放胜利点与任务加成经验；符合条件仍可领取 88043 / 88044。',
  }),
})

const CARD_CODES = Object.freeze([
  REFERENCE_CODE,
  ...ACT_CODES, ...AGENDA_CODES,
  ...LOCATION_ROWS.map(row => row.code),
  STAKEOUT_STORY_CODE,
  ...ROLE_UNPRACTICED_CODES, ...ROLE_PRACTICED_CODES,
  WELLSPRING_STABLE_CODE,
  ...ENCOUNTER_DECK,
  ...SET_ASIDE_ALIASES,
])
export const CARD_DATA = Object.freeze(Object.fromEntries(
  [...new Set(CARD_CODES)].map(code => [code, ALL_CARDS[code]]),
))

const definitions = encounterDefinitions([
  ...ENCOUNTER_DECK,
  ABARRAN_UNLEASHED_CODE,
  ISAMARA_CREW_CODE,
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
  name: '时运与愚行（第二部分：正式劫案）',
  nameEn: 'Fortune and Folly, Part II',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '第二部分正式劫案：从战役记录继承第一部分警戒等级、筹备任务、角色分配、藏匿支援与时运泉源线索；进入禁区洗入时运选民，议程推进洗入计划泡汤。',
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
