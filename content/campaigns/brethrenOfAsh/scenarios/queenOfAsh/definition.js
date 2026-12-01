// 《灰烬同袍会》· 第三章《灰烬女王》（Queen of Ash · 12168）· 章节数据。
//
// 权威参考：
//   Scenario/Scenarios/BrethrenOfAsh/QueenOfAsh.hs
//   Location/CardDefs/BrethrenOfAsh/QueenOfAsh.hs
//   frontend/src/locales/{en,zh}/brethrenOfAsh/scenarios/queenOfAsh.json
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ASHEN_REBIRTH_CODE, COLLECTOR_CODE, FIRE_CODE, NOXIOUS_SMOKE_CODE,
  bindIdentities, connectionsFromSymbols, encounterDefinitions, expandDeckByQuantity,
  location, stage,
} from '../../shared.js'

export const CHAPTER_ID = 'queenOfAsh'
export const REFERENCE_CODE = '12168'
export const ENCOUNTER_CODE = 'queen_of_ash'
export const START_LOCATION = 'sewerCulvert'

// ---------------------------------------------------------------------------
// 幕 / 议程 / 关键卡号
// ---------------------------------------------------------------------------
export const ACT1_CODE = '12172' // Search the Sewers
export const ACT2_CODE = '12173' // Stop the Rite
export const ACT_CODES = Object.freeze([ACT1_CODE, ACT2_CODE])

export const AGENDA1_CODE = '12169' // A Gathering (doom 6)
export const AGENDA2_CODE = '12170' // A Ritual (doom 10)
export const AGENDA3_CODE = '12171' // Brethren of Ash (special agenda 3a, no doom threshold)
export const SPECIAL_ACT_ID = 'brethrenOfAshSpecialAct'
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE])

export { ASHEN_REBIRTH_CODE }
export const QUEENS_KNIGHT_CODE = '12177'
export const HERALD_OF_FLAME_CODE = '12178'
export const ELOKOSS_FAINT_CODE = '12179' // Elokoss (Faint Embers)
export const ELOKOSS_MOTHER_CODE = '12179b' // Elokoss (Mother of Flame)
export const SERVANT_OF_FLAME_CODE = '12180' // Servant of Flame (A Willing Sacrifice)
export { COLLECTOR_CODE }

export const CULTIST_ENEMY_CODES = Object.freeze(['12121', '12188', '12189'])
export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2', 'resolution3'])

// ---------------------------------------------------------------------------
// 地点（下水道 12182–12187 + 地下水库 12174 + 水闸控制台 12175）
// ---------------------------------------------------------------------------
export const SEWER_TUNNEL_IDS = Object.freeze([
  'sewerTunnelsInfestedPipes',
  'sewerTunnelsOvergrownTunnels',
  'sewerTunnelsFloodedCrypt',
  'sewerTunnelsSmugglersCache',
  'sewerTunnelsToxicWastePit',
])

export const LOCATION_ROWS = Object.freeze([
  Object.freeze({ id: 'sewerCulvert', code: '12182', symbol: 'hourglass', links: Object.freeze(['spade', 'square', 'star', 'trefoil', 'equals']) }),
  Object.freeze({ id: 'sewerTunnelsInfestedPipes', code: '12183', symbol: 'spade', links: Object.freeze(['hourglass', 'circle']) }),
  Object.freeze({ id: 'sewerTunnelsOvergrownTunnels', code: '12184', symbol: 'square', links: Object.freeze(['hourglass']) }),
  Object.freeze({ id: 'sewerTunnelsFloodedCrypt', code: '12185', symbol: 'star', links: Object.freeze(['hourglass', 'circle']) }),
  Object.freeze({ id: 'sewerTunnelsSmugglersCache', code: '12186', symbol: 'trefoil', links: Object.freeze(['hourglass']) }),
  Object.freeze({ id: 'sewerTunnelsToxicWastePit', code: '12187', symbol: 'equals', links: Object.freeze(['hourglass', 'circle']) }),
  Object.freeze({ id: 'undergroundCistern', code: '12174', symbol: 'circle', links: Object.freeze(['plus', 'spade', 'star', 'equals']) }),
  Object.freeze({ id: 'sluiceControl', code: '12175', symbol: 'plus', links: Object.freeze(['circle']) }),
])

const CONNECTION_MAP = connectionsFromSymbols(LOCATION_ROWS)
export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({ id: row.id, code: row.code, symbol: row.symbol, links: row.links, connections: CONNECTION_MAP[row.id] }),
])))

export const LOCATION_COORDINATES = Object.freeze({
  sluiceControl: { x: 2, y: 0 },
  undergroundCistern: { x: 2, y: 1 },
  sewerTunnelsInfestedPipes: { x: 0, y: 2 },
  sewerTunnelsOvergrownTunnels: { x: 1, y: 2 },
  sewerTunnelsFloodedCrypt: { x: 2, y: 2 },
  sewerTunnelsSmugglersCache: { x: 3, y: 2 },
  sewerTunnelsToxicWastePit: { x: 4, y: 2 },
  sewerCulvert: { x: 2, y: 3 },
})

export const SETUP_LOCATION_IDS = Object.freeze(['sewerCulvert', 'undergroundCistern', ...SEWER_TUNNEL_IDS])
export const SET_ASIDE_LOCATION_IDS = Object.freeze(['sluiceControl'])

// ---------------------------------------------------------------------------
// 遭遇组 / 遭遇牌库 / 放一边
// ---------------------------------------------------------------------------
export const ENCOUNTER_GROUPS = Object.freeze([
  'queenOfAsh',
  'ashenPilgrims',
  'cosmicEvils',
  'cultistsCh2',
  'fireCh2',
  'hallucinations',
  'reekingDecay',
  'arkhamSewers',
  'torment',
])

const ENCOUNTER_POOL = Object.freeze([
  '12121', // Cantor of Flame x2
  '12122', // Hellhound x2
  '12124', // Cosmic Evils x3
  '12127', // Extraplanar Visions x2
  '12128', // Wild Compulsion x2
  NOXIOUS_SMOKE_CODE, // Noxious Smoke x2
  ASHEN_REBIRTH_CODE, // Ashen Rebirth x2
  '12188', // Zealot x3
  '12189', // Dark Magician x1
  '12190', // Blasphemous Invocation x2
  '12191', // Unnatural Decay x2
  '12192', // Putrid Vapors x2
  '12193', // Langour x2
  '12194', // Dissonance x2
  '12195', // Torment x2
])

export const ENCOUNTER_DECK = expandDeckByQuantity(ENCOUNTER_POOL)

export const SET_ASIDE_ALIASES = Object.freeze([
  FIRE_CODE, FIRE_CODE, FIRE_CODE, FIRE_CODE, FIRE_CODE,
  QUEENS_KNIGHT_CODE,
  HERALD_OF_FLAME_CODE,
  ELOKOSS_FAINT_CODE,
  SERVANT_OF_FLAME_CODE,
  COLLECTOR_CODE, COLLECTOR_CODE,
])

// ---------------------------------------------------------------------------
// 幕 / 议程阶段
// ---------------------------------------------------------------------------
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze(stage(ACT1_CODE, { number: 1, objective: { type: 'enterLocation', location: 'undergroundCistern' } })),
  [ACT2_CODE]: Object.freeze(stage(ACT2_CODE, { number: 2, objective: { type: 'custom' } })),
})

export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 6 })),
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 10 })),
  [AGENDA3_CODE]: Object.freeze(stage(AGENDA3_CODE, { number: 3, doom: null, objective: { type: 'allDefeated' } })),
})

export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze({
  ...ACT_STAGES, ...AGENDA_STAGES,
  [SPECIAL_ACT_ID]: Object.freeze({
    ...AGENDA_STAGES[AGENDA3_CODE], id: SPECIAL_ACT_ID, type: 'act', objective: { type: 'custom' },
  }),
})

// ---------------------------------------------------------------------------
// 混乱标记说明
// ---------------------------------------------------------------------------
const TOKEN_MEANINGS = Object.freeze({
  easy: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为场上「着火了！」诡计的数量）' },
    cultist: { delta: -2, text: '-2。若本次为针对异教徒敌人的攻击或躲避检定，再揭示 1 个标记' },
    tablet: { delta: -2, text: '-2（如果你位于仪式地，改为 -4）' },
    elderthing: { delta: -3, text: '-3。若检定失败，抽取遭遇弃牌堆顶的 1 张「着火了！」' },
  }),
  standard: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为场上「着火了！」诡计的数量）' },
    cultist: { delta: -2, text: '-2。若本次为针对异教徒敌人的攻击或躲避检定，再揭示 1 个标记' },
    tablet: { delta: -2, text: '-2（如果你位于仪式地，改为 -4）' },
    elderthing: { delta: -3, text: '-3。若检定失败，抽取遭遇弃牌堆顶的 1 张「着火了！」' },
  }),
  hard: Object.freeze({
    skull: { delta: '2X', text: '-X（X 为场上「着火了！」诡计数量的两倍）' },
    cultist: { delta: -3, text: '-3。若本次为针对异教徒敌人的攻击或躲避检定，再揭示 1 个标记' },
    tablet: { delta: -4, text: '-4（如果你位于仪式地，改为你自动失败）' },
    elderthing: { delta: -5, text: '-5。若检定失败，抽取遭遇弃牌堆顶的 1 张「着火了！」' },
  }),
  expert: Object.freeze({
    skull: { delta: '2X', text: '-X（X 为场上「着火了！」诡计数量的两倍）' },
    cultist: { delta: -3, text: '-3。若本次为针对异教徒敌人的攻击或躲避检定，再揭示 1 个标记' },
    tablet: { delta: -4, text: '-4（如果你位于仪式地，改为你自动失败）' },
    elderthing: { delta: -5, text: '-5。若检定失败，抽取遭遇弃牌堆顶的 1 张「着火了！」' },
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (official Brethren of Ash locale)',
  heading: '冒险 III：灰烬女王',
  intro: '在维尔玛小餐馆，阿米蒂奇博士揭示了灰烬同袍会的真相：他们全是远古火焰女神「俄洛寇斯」的奴仆，将在今夜于阿卡姆下水道举行她的辉煌重生仪式。你们根据难度向混乱袋加入额外标记，并决定把下水道翻个底朝天以营救朋友、阻止仪式。',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集以下遭遇组：灰烬女王、灰烬朝圣者、宇宙恶魔、异教徒、着火了！、幻象、恶臭腐败、下水道、折磨。' },
    { key: 'placeLocations', text: '将「地下水库」、「下水道涵洞」与洗混的 5 张未揭示「下水道隧道」放置入场；将「水闸控制台」放在一边。每位调查员从「下水道涵洞」开局。' },
    { key: 'checkCampaignLog', text: '检查战役日志：若搜遍阿卡姆寻找答案，全员开局带 1 线索；若捅了篓子，在随机下水道隧道放置 1[per_investigator] 名异教徒敌人；若杀死了烈焰仆从，将其从游戏中移除（否则放一边）；若未发现教派藏身处或有 3–4 名玩家，按规则在密谋上放置毁灭标记。' },
    { key: 'setOutOfPlay', text: '将 5 张「着火了！」、2 张「收藏家」奖励支援、俄洛寇斯、女王的骑士与烈焰兆使放在一边（场外）。' },
  ]),
  specialRules: Object.freeze([
    '烈焰屏障（密谋 1–2）：所在地点附属了「着火了！」的每个敌人不能受到伤害。场景 2a 允许团队花费 1[per_investigator] 线索快速扑灭所在地的火灾。',
    '俄洛寇斯双面终战：进入地下水库后生成「俄洛寇斯（余烬黯淡 12179）」，可战斗击败（→结局 1）或放置 5 个线索中断仪式（→结局 2）。密谋 2 推进后，她将翻面为「俄洛寇斯（烈焰主母 12179b）」并进入特殊密谋 3a「灰烬同袍会」（此后所有放置毁灭改为全员受 1 点直接伤害）。',
    '水闸控制台（12175）：支付 1[per_investigator] 线索进入后，可消耗 1 行动检定敏捷或战斗（5）强行开闸淹没下水道，击败所有敌人并牺牲未撤退调查员以达成结局 3。',
    '女王的骑士与烈焰兆使：女王的骑士每次受伤都会对俄洛寇斯造成 1 点伤害；烈焰兆使每次攻击后都会治愈同地点每个敌人 1 点伤害。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '无结局：阿米蒂奇博士仅以身免，失控的烈火席卷东城区三天三夜。记录「俄洛寇斯重生」，每位调查员阵亡，调查员输掉战役。',
    resolution1: '结局 1：你们排除万难摧毁了俄洛寇斯的容器并救出朋友。记录「调查员击败了俄洛寇斯和灰烬同袍会」，获得胜利区经验 + 5 点额外经验，解锁「收藏家」战役奖励，全员承受 2 点肉体创伤与 2 点精神创伤，赢得战役！',
    resolution2: '结局 2：阿米蒂奇博士吟诵逆转仪式的咒语，燃烧巨树化为齑粉。记录「调查员阻止了俄洛寇斯的辉煌重生」，获得胜利区经验 + 5 点额外经验，解锁「收藏家」战役奖励，全员承受 2 点肉体创伤与 2 点精神创伤，赢得战役！',
    resolution3: '结局 3：老旧的水闸轰然开启，恶臭洪流吞没了整个下水道仪式。记录「调查员淹没了灰烬同袍会的召唤仪式」，未撤退调查员阵亡，撤退调查员获得胜利区经验 + 3 点额外经验并承受 3 点精神创伤，解锁「收藏家」战役奖励，调查员惨胜战役。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '记录「俄洛寇斯重生」；全员阵亡；战役失败。',
    resolution1: '记录「调查员击败了俄洛寇斯和灰烬同袍会」；+5 额外经验；解锁收藏家；各受 2 肉体与 2 精神创伤；战役胜利。',
    resolution2: '记录「调查员阻止了俄洛寇斯的辉煌重生」；+5 额外经验；解锁收藏家；各受 2 肉体与 2 精神创伤；战役胜利。',
    resolution3: '记录「调查员淹没了灰烬同袍会的召唤仪式」；未撤退者阵亡；撤退者 +3 额外经验并受 3 精神创伤；解锁收藏家；战役胜利。',
  }),
})

const CARD_CODES = Object.freeze([
  REFERENCE_CODE, ...ACT_CODES, ...AGENDA_CODES,
  ...LOCATION_ROWS.map(row => row.code),
  ...ENCOUNTER_POOL,
  FIRE_CODE, QUEENS_KNIGHT_CODE, HERALD_OF_FLAME_CODE,
  ELOKOSS_FAINT_CODE, ELOKOSS_MOTHER_CODE, SERVANT_OF_FLAME_CODE, COLLECTOR_CODE,
])
export const CARD_DATA = Object.freeze(Object.fromEntries(CARD_CODES.map(code => [code, ALL_CARDS[code]])))

const definitions = encounterDefinitions([
  ...ENCOUNTER_POOL, FIRE_CODE, QUEENS_KNIGHT_CODE, HERALD_OF_FLAME_CODE,
  ELOKOSS_FAINT_CODE, ELOKOSS_MOTHER_CODE, SERVANT_OF_FLAME_CODE, COLLECTOR_CODE,
])
definitions.enemies[ELOKOSS_FAINT_CODE] = {
  ...definitions.enemies[ELOKOSS_FAINT_CODE], healthPerPlayerBonus: 5, immobile: true,
}
definitions.enemies[ELOKOSS_MOTHER_CODE] = {
  ...definitions.enemies[ELOKOSS_MOTHER_CODE], healthPerPlayerBonus: 5,
}

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '灰烬女王 · Queen of Ash',
  nameEn: 'Queen of Ash',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '从下水道涵洞出发，穿过洗混的 5 张下水道隧道进入地下水库，迎战双面 Boss 俄洛寇斯或开启水闸淹没仪式。',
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
  scriptCards: { rules: { boaAct2ExtinguishFire: { card: 'act', codes: [ACT2_CODE] } } },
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
