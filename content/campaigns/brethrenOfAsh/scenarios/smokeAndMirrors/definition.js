// 《灰烬同袍会》· 第二章《迷烟重重》（Smoke and Mirrors · 12133）· 章节数据。
//
// 权威参考：
//   Scenario/Scenarios/BrethrenOfAsh/SmokeAndMirrors.hs
//   Location/CardDefs/BrethrenOfAsh/Arkham.hs
//   frontend/src/locales/{en,zh}/brethrenOfAsh/scenarios/smokeAndMirrors.json
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  MARK_OF_ELOKOSS_CODE, PEOPLE_OF_ARKHAM_CODES,
  bindIdentities, connectionsFromSymbols, encounterDefinitions, expandDeckByQuantity,
  location, stage,
} from '../../shared.js'

export const CHAPTER_ID = 'smokeAndMirrors'
export const REFERENCE_CODE = '12133'
export const ENCOUNTER_CODE = 'smoke_and_mirrors'
export const START_LOCATION = 'miskatonicUniversityQuietCampus'

// ---------------------------------------------------------------------------
// 幕 / 议程 / 关键卡号
// ---------------------------------------------------------------------------
export const ACT1_CODE = '12136' // Augurs of Flame
export const ACT_CODES = Object.freeze([ACT1_CODE])

export const AGENDA1_CODE = '12134' // Arkham Alive (doom 10)
export const AGENDA2_CODE = '12135' // Emergent Evils (doom 8)
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE, AGENDA2_CODE])

export const SERVANT_OF_FLAME_CODE = '12138' // Servant of Flame (On the Run)
export const DAVID_RENFIELD_CODE = '12139'
export const CORNELIA_AKELY_CODE = '12140'
export const NAOMI_OBANNION_CODE = '12141'
export const SGT_EARL_MONROE_CODE = '12142'
export const ABIGAIL_FOREMAN_CODE = '12143'
export const MARGARET_LIU_CODE = '12144'
export const WHIPPOORWILL_CODE = '12166'
export const EAGER_FOR_DEATH_CODE = '12167'
export { MARK_OF_ELOKOSS_CODE, PEOPLE_OF_ARKHAM_CODES }

export const RESOLUTION_KEYS = Object.freeze(['noResolution', 'resolution1', 'resolution2'])

// ---------------------------------------------------------------------------
// 地点（双版本阿卡姆街区 12145–12156）
// ---------------------------------------------------------------------------
export const DOWNTOWN_IDS = Object.freeze(['downtownFirstBank', 'downtownSanatorium'])
export const UPTOWN_IDS = Object.freeze(['uptownHospital', 'uptownMagickShoppe'])
export const MISKATONIC_IDS = Object.freeze(['miskatonicUniversityInFlames', 'miskatonicUniversityQuietCampus'])
export const FIXED_ARKHAM_IDS = Object.freeze([
  'northside', 'easttown', 'merchantDistrict', 'waterfrontDistrict', 'southside', 'frenchHill',
])

export const LOCATION_ROWS = Object.freeze([
  Object.freeze({ id: 'downtownFirstBank', code: '12145', symbol: 'triangle', links: Object.freeze(['moon', 't']) }),
  Object.freeze({ id: 'downtownSanatorium', code: '12146', symbol: 'triangle', links: Object.freeze(['moon', 't']) }),
  Object.freeze({ id: 'uptownHospital', code: '12147', symbol: 'plus', links: Object.freeze(['diamond', 'square']) }),
  Object.freeze({ id: 'uptownMagickShoppe', code: '12148', symbol: 'plus', links: Object.freeze(['diamond', 'square']) }),
  Object.freeze({ id: 'northside', code: '12149', symbol: 't', links: Object.freeze(['diamond', 'triangle']) }),
  Object.freeze({ id: 'easttown', code: '12150', symbol: 'moon', links: Object.freeze(['circle', 'triangle', 'spade']) }),
  Object.freeze({ id: 'merchantDistrict', code: '12151', symbol: 'circle', links: Object.freeze(['moon', 'diamond', 'square', 'spade']) }),
  Object.freeze({ id: 'waterfrontDistrict', code: '12152', symbol: 'spade', links: Object.freeze(['circle', 'moon']) }),
  Object.freeze({ id: 'southside', code: '12153', symbol: 'square', links: Object.freeze(['plus', 'hourglass', 'circle']) }),
  Object.freeze({ id: 'frenchHill', code: '12154', symbol: 'hourglass', links: Object.freeze(['square']) }),
  Object.freeze({ id: 'miskatonicUniversityInFlames', code: '12155', symbol: 'diamond', links: Object.freeze(['t', 'plus', 'circle']) }),
  Object.freeze({ id: 'miskatonicUniversityQuietCampus', code: '12156', symbol: 'diamond', links: Object.freeze(['t', 'plus', 'circle']) }),
])

const CONNECTION_MAP = connectionsFromSymbols(LOCATION_ROWS)
export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({ id: row.id, code: row.code, symbol: row.symbol, links: row.links, connections: CONNECTION_MAP[row.id] }),
])))

export const LOCATION_COORDINATES = Object.freeze({
  northside: { x: 0, y: 0 },
  downtownFirstBank: { x: 1, y: 0 },
  downtownSanatorium: { x: 1, y: 0 },
  easttown: { x: 2, y: 0 },
  miskatonicUniversityInFlames: { x: 0, y: 1 },
  miskatonicUniversityQuietCampus: { x: 0, y: 1 },
  merchantDistrict: { x: 1, y: 1 },
  waterfrontDistrict: { x: 2, y: 1 },
  uptownHospital: { x: 0, y: 2 },
  uptownMagickShoppe: { x: 0, y: 2 },
  southside: { x: 1, y: 2 },
  frenchHill: { x: 2, y: 2 },
})

export const SET_ASIDE_LOCATION_IDS = Object.freeze([])

// ---------------------------------------------------------------------------
// 遭遇组 / 遭遇牌库 / 放一边
// ---------------------------------------------------------------------------
export const ENCOUNTER_GROUPS = Object.freeze([
  'smokeAndMirrors',
  'arcaneLock',
  'arkhamCh2',
  'badWeather',
  'deadEnds',
  'flyingTerrors',
  'gangsOfArkham',
  'peopleOfArkham',
  'whippoorwillsCh2',
])

const ENCOUNTER_POOL = Object.freeze([
  '12157', // Arcane Lock x2
  '12158', // Downpour x2
  '12159', // Flash Flood x2
  '12160', // Raising Suspicions x2
  '12161', // Red Herring x2
  '12162', // Bat Horror x2
  '12163', // Aerial Pursuit x2
  '12164', // Rogue Gangster x2
  '12165', // Crossfire x2
  WHIPPOORWILL_CODE, // Whippoorwill x3（重印复用）
  EAGER_FOR_DEATH_CODE, // Eager for Death x2（重印复用）
])

export const ENCOUNTER_DECK = expandDeckByQuantity(ENCOUNTER_POOL)

export const SET_ASIDE_ALIASES = Object.freeze([
  MARK_OF_ELOKOSS_CODE, MARK_OF_ELOKOSS_CODE, MARK_OF_ELOKOSS_CODE, MARK_OF_ELOKOSS_CODE,
  SERVANT_OF_FLAME_CODE,
  ...PEOPLE_OF_ARKHAM_CODES,
])

// ---------------------------------------------------------------------------
// 幕 / 议程阶段
// ---------------------------------------------------------------------------
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze(stage(ACT1_CODE, { number: 1, objective: { type: 'custom' } })),
})

export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 10 })),
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 8 })),
})

export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze({ ...ACT_STAGES, ...AGENDA_STAGES })

// ---------------------------------------------------------------------------
// 混乱标记说明
// ---------------------------------------------------------------------------
const TOKEN_MEANINGS = Object.freeze({
  easy: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为胜利区与场景底下精英敌人总数）' },
    cultist: { delta: -1, text: '-1。若检定对象为精英敌人，再揭示 1 个标记' },
    tablet: { delta: -3, text: '-3。若检定失败，将你 1 个线索放置于所在地点' },
    elderthing: { delta: '-clues', text: '你每控制 1 个线索，-1' },
  }),
  standard: Object.freeze({
    skull: { delta: 'X', text: '-X（X 为胜利区与场景底下精英敌人总数）' },
    cultist: { delta: -1, text: '-1。若检定对象为精英敌人，再揭示 1 个标记' },
    tablet: { delta: -3, text: '-3。若检定失败，将你 1 个线索放置于所在地点' },
    elderthing: { delta: '-clues', text: '你每控制 1 个线索，-1' },
  }),
  hard: Object.freeze({
    skull: { delta: 'X+2', text: '-X（X 为胜利区与场景底下精英敌人总数 +2）' },
    cultist: { delta: -3, text: '-3。若检定对象为精英敌人，再揭示 1 个标记' },
    tablet: { delta: -4, text: '-4。若检定失败，将你 1 个线索放置于所在地点' },
    elderthing: { delta: '-2*clues', text: '你每控制 1 个线索，-2' },
  }),
  expert: Object.freeze({
    skull: { delta: 'X+2', text: '-X（X 为胜利区与场景底下精英敌人总数 +2）' },
    cultist: { delta: -3, text: '-3。若检定对象为精英敌人，再揭示 1 个标记' },
    tablet: { delta: -4, text: '-4。若检定失败，将你 1 个线索放置于所在地点' },
    elderthing: { delta: '-2*clues', text: '你每控制 1 个线索，-2' },
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (official Brethren of Ash locale)',
  heading: '冒险 II：迷烟重重',
  intro: '你跟着阿米蒂奇博士回到了他的公寓。黑烟笼罩星月，烘热的风将灰烬吹过阿卡姆熟悉的街道。阿米蒂奇告诉你，你的朋友曾列出多名参加「灰烬同袍会」神秘集会的市民名单，并警告今晚将有一场所有信徒齐聚的集会。你们决心在午夜前调查名单上的嫌疑人，并于东城区的维尔玛小餐馆碰头。往混乱袋永久加入 2 个异教徒标记。',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集以下遭遇组：迷烟重重、奥术锁、阿卡姆、坏天气、死路、飞天恐怖、阿卡姆帮派、阿卡姆居民、夜鹰。' },
    { key: 'placeLocations', text: '在两张「商业区」和两张「住宅区」中各随机选 1 张入场（移出另一张）；放置北区、东城区、商人区、滨水区、南区、法兰西山入场。' },
    { key: 'setOutOfPlay', text: '从 6 名「阿卡姆居民」中随机暗置 1 名于场外作为俄洛寇斯的使者；其余 5 名与「烈焰仆从」混洗后，暗置于北区、商业区、南区、法兰西山、住宅区与滨水区底下各 1 张。' },
    { key: 'checkCampaignLog', text: '检查战役日志：若米大化为火海，置入「米斯卡塔尼克大学（一片火海）」；若拯救了米大，置入「米斯卡塔尼克大学（宁静校园）」并在密谋放置 1 个毁灭标记。每名调查员都在米斯卡塔尼克大学开局，并按调查员人数在密谋放置等量毁灭标记。' },
    { key: 'bearerOfDrHenryArmitage', text: '若某名调查员持有「亨利·阿米蒂奇博士」，将其搜寻并放置入场（本关不占盟友槽）。将 4 张「俄洛寇斯印记」弱点放在一边。' },
  ]),
  specialRules: Object.freeze([
    '搜查嫌疑人：在场景 1a 上，调查员可花费 1 个行动并共同花费 2[per_investigator] 线索，抽取所在地点底下暗置的卡牌并生成该敌人。',
    '六位阿卡姆市民抄本（1–6）：每位嫌疑人既可以战斗击败（送入胜利区），也可以通过其独特抄本条件（调查/躲避/贿赂/搏斗谈判/智力谈判/高成功度检定）累计 1[per_investigator] 迹象后置于场景底下。',
    '烈焰仆从（抄本 Φ）：击败烈焰仆从时可二选一——将其加入胜利区（全员抽 3 张牌），或将其置于场景底下留待审问（全员获 1 线索，但关末触发结局 2 逃脱）。',
    '俄洛寇斯印记：密谋 1 推进时每位调查员抽取 1 张俄洛寇斯印记置于威胁区并加入牌组；回合结束时受 1 点伤害（优先分配给支援），可花 2 行动弃置。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '未达成结局：在前往维尔玛小餐馆的车上，你们翻阅零散的头绪。揭示暗置的俄洛寇斯使者并与残余在场/地点底下的精英敌人混洗抽 1 张：若抽到使者则记录「调查员发现了教派的藏身之处」，否则记录「调查员搜查失败」。结算胜利区经验与场景底下每名敌人 +1 经验。',
    resolution1: '结局 1：你们揪出了教派背后的真正幕后黑手。记录「调查员发现了教派的藏身之处」以及俄洛寇斯使者的身份；若烈焰仆从在胜利区则记录杀死烈焰仆从；若 6 名精英在场景底下记录「搜遍阿卡姆寻找答案」，若 6 名精英在胜利区记录「捅了篓子」。结算胜利区经验与场景底下每名敌人 +1 经验。',
    resolution2: '结局 2：你们绕道查看关押烈焰仆从的安全屋，只见焦黑的地板与被砸断的手铐——有人帮它逃脱了。记录「烈焰仆从逃离」，每位调查员额外获得 1 点经验。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '揭示俄洛寇斯使者并随机抽检是否发现藏身处；结算场景底下敌人额外经验；若烈焰仆从在场景底下则继续结算结局 2。',
    resolution1: '记录发现教派藏身处与使者身份；按 6 名精英去向记录搜遍阿卡姆或捅了篓子；若烈焰仆从在场景底下则继续结算结局 2。',
    resolution2: '记录「烈焰仆从逃离」，每位调查员额外获得 1 点经验。',
  }),
})

const CARD_CODES = Object.freeze([
  REFERENCE_CODE, ...ACT_CODES, ...AGENDA_CODES,
  ...LOCATION_ROWS.map(row => row.code),
  ...ENCOUNTER_POOL,
  MARK_OF_ELOKOSS_CODE, SERVANT_OF_FLAME_CODE, ...PEOPLE_OF_ARKHAM_CODES,
])
export const CARD_DATA = Object.freeze(Object.fromEntries(CARD_CODES.map(code => [code, ALL_CARDS[code]])))

const definitions = encounterDefinitions([
  ...ENCOUNTER_POOL, MARK_OF_ELOKOSS_CODE, SERVANT_OF_FLAME_CODE, ...PEOPLE_OF_ARKHAM_CODES,
])

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '迷烟重重 · Smoke and Mirrors',
  nameEn: 'Smoke and Mirrors',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '双版本阿卡姆街区按随机与第一章记录布置；6 位市民中的 1 位暗置场外作为俄洛寇斯使者，其余 5 位与烈焰仆从暗置于 6 个街区底下。',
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
  scriptCards: { rules: { boaDrawBeneathLocation: { card: 'act', codes: ACT_CODES },
    boaSmokeResign: { card: 'agenda', codes: AGENDA_CODES } } },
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
