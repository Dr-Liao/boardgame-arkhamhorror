// 独立支线《仲冬晚会》（The Midwinter Gala · 71001）· 章节数据定义。
//
// 完整涵盖 8 处庄园地点（71007–71014）、2 张场景幕（71005–71006）、3 张密谋议程（71002–71004）、
// 五阵营故事/领袖/宾客/对手遭遇卡（71015–71044）、无血者（71045/71045b）、苍白灯笼（71046/71046b）、
// 梦境怪物与恶毒伏击（71047–71050）、德克兰·皮尔斯（71051）、萨纳斯之宝（71052）、基础遭遇牌库 23 张（71053–71062）。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ALL_ALLIED_STORY_CODES, ALL_GUEST_ASSET_CODES, ALL_LEADER_ASSET_CODES,
  ALL_LEADER_ENEMY_CODES, ALL_RIVAL_CARD_CODES, ALL_RIVAL_STORY_CODES,
  FACTIONS, FACTION_ORDER, REFERENCE_CODE, RESOLUTION_IDS, SCENARIO_ID,
  bindIdentities, encounterDefinitions, location, stage,
} from '../../shared.js'

export {
  FACTIONS, FACTION_ORDER, ALL_LEADER_ASSET_CODES, ALL_LEADER_ENEMY_CODES,
  ALL_RIVAL_STORY_CODES, ALL_ALLIED_STORY_CODES, ALL_RIVAL_CARD_CODES, ALL_GUEST_ASSET_CODES,
} from '../../shared.js'

export const CHAPTER_ID = SCENARIO_ID
export const ENCOUNTER_CODE = 'the_midwinter_gala'
export const START_LOCATION = 'lobby'

// ---------------------------------------------------------------------------
// 幕 / 议程 / 核心卡号
// ---------------------------------------------------------------------------
export const AGENDA1_CODE = '71002' // Masked Revelers (doom 4)
export const AGENDA2_CODE = '71003' // Unexpected Guests (doom 6)
export const AGENDA3_CODE = '71004' // A Killer Party (doom 6)
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE])

export const ACT1_CODE = '71005' // Meet and Greet (3[per_investigator] clues)
export const ACT2_CODE = '71006' // Finding the Jewel
export const ACT_CODES = Object.freeze([ACT1_CODE, ACT2_CODE])

export const BLOODLESS_SILENT_CODE = '71045'
export const BLOODLESS_UNLEASHED_CODE = '71045b'
export const PALE_LANTERN_HYPNOTIC_CODE = '71046'
export const PALE_LANTERN_BEGUILING_CODE = '71046b'
export const DECLAN_PEARCE_CODE = '71051'
export const JEWEL_OF_SARNATH_CODE = '71052'

export const MONSTER_CODES = Object.freeze(['71047', '71048', '71049'])
export const VICIOUS_AMBUSH_CODE = '71050'
export const AGENDA1B_MONSTER_PACK = Object.freeze([
  '71047', '71047', '71048', '71048', '71049', '71050', '71050',
])

export const RESOLUTION_KEYS = RESOLUTION_IDS

// ---------------------------------------------------------------------------
// 8 处庄园地点（71007–71014）
//   开局入场：门厅(lobby)、灯笼密室(lanternChamber) + 随机排布一排的一楼三房间
//   放一边：二楼三房间（幕 1 背面放置于门厅上方一排）
// ---------------------------------------------------------------------------
export const GROUND_FLOOR_IDS = Object.freeze(['artGallery', 'ballroom', 'barroom'])
export const SECOND_FLOOR_IDS = Object.freeze(['bedroom', 'library', 'parlor'])
export const PRIVATE_LOCATION_IDS = Object.freeze(['lanternChamber', 'bedroom', 'library', 'parlor'])
export const SETUP_LOCATION_IDS = Object.freeze(['lobby', 'lanternChamber', ...GROUND_FLOOR_IDS])
export const SET_ASIDE_LOCATION_IDS = Object.freeze([...SECOND_FLOOR_IDS])

export const LOCATION_ROWS = Object.freeze([
  Object.freeze({ id: 'lobby', code: '71007', setAside: false, connections: Object.freeze(['lanternChamber', 'artGallery', 'bedroom']) }),
  Object.freeze({ id: 'lanternChamber', code: '71008', setAside: false, connections: Object.freeze(['lobby']) }),
  Object.freeze({ id: 'artGallery', code: '71009', setAside: false, connections: Object.freeze(['lobby', 'ballroom']) }),
  Object.freeze({ id: 'ballroom', code: '71010', setAside: false, connections: Object.freeze(['artGallery', 'barroom']) }),
  Object.freeze({ id: 'barroom', code: '71011', setAside: false, connections: Object.freeze(['ballroom']) }),
  Object.freeze({ id: 'bedroom', code: '71012', setAside: true, connections: Object.freeze(['lobby', 'library']) }),
  Object.freeze({ id: 'library', code: '71013', setAside: true, connections: Object.freeze(['bedroom', 'parlor']) }),
  Object.freeze({ id: 'parlor', code: '71014', setAside: true, connections: Object.freeze(['library']) }),
])

export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({ id: row.id, code: row.code, connections: row.connections, setAside: row.setAside }),
])))

export const LOCATION_COORDINATES = Object.freeze({
  bedroom: { x: 0, y: 0 },
  library: { x: 1, y: 0 },
  parlor: { x: 2, y: 0 },
  lobby: { x: 0, y: 1 },
  artGallery: { x: 1, y: 1 },
  ballroom: { x: 2, y: 1 },
  barroom: { x: 3, y: 1 },
  lanternChamber: { x: 0, y: 2 },
})

// ---------------------------------------------------------------------------
// 基础遭遇牌库（23 张：71053–71062 按印刷张数展开）与放一边列表
// ---------------------------------------------------------------------------
export const BASE_ENCOUNTER_POOL = Object.freeze([
  '71053', // Lantern Club Member ×4
  '71054', // Bleeding Walls ×2
  '71055', // Entrap ×3
  '71056', // Inexplicable Cold ×1
  '71057', // Mind Extraction ×3
  '71058', // Noxious Fumes ×1
  '71059', // Pushed into the Beyond ×1
  '71060', // Secret Door ×2
  '71061', // Terror Gate ×4
  '71062', // Violent Commands ×2
])

export const ENCOUNTER_DECK = Object.freeze(BASE_ENCOUNTER_POOL.flatMap(code =>
  Array(Math.max(1, Number(ALL_CARDS[code]?.quantity) || 1)).fill(code)))

export const SET_ASIDE_CODES = Object.freeze([
  ...SECOND_FLOOR_IDS.map(id => LOCATIONS[id].code),
  ...MONSTER_CODES,
  VICIOUS_AMBUSH_CODE,
  DECLAN_PEARCE_CODE,
  JEWEL_OF_SARNATH_CODE,
  ...ALL_ALLIED_STORY_CODES,
  ...ALL_RIVAL_STORY_CODES,
  ...ALL_LEADER_ENEMY_CODES,
  ...ALL_RIVAL_CARD_CODES,
])
export const SET_ASIDE_ALIASES = Object.freeze([...new Set(SET_ASIDE_CODES)])
export const ENCOUNTER_GROUPS = Object.freeze(['theMidwinterGala'])

// ---------------------------------------------------------------------------
// 幕 / 议程阶段
// ---------------------------------------------------------------------------
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze({ ...stage(ACT1_CODE, { number: 1 }), objective: { type: 'custom' } }),
  [ACT2_CODE]: Object.freeze({ ...stage(ACT2_CODE, { number: 2 }), objective: { type: 'custom' } }),
})
export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 4 })),
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 6 })),
  [AGENDA3_CODE]: Object.freeze(stage(AGENDA3_CODE, { number: 3, doom: 6 })),
})
export const ACTS = Object.freeze(ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...Object.entries(ACT_STAGES),
  ...Object.entries(AGENDA_STAGES),
]))

// ---------------------------------------------------------------------------
// 混乱标记（71001 正反面：Standard vs Hard/Expert）
// ---------------------------------------------------------------------------
const TOKEN_MEANINGS = Object.freeze({
  standard: Object.freeze({
    skull: { delta: 'X', text: '-X（X = 当前密谋编号）' },
    cultist: { delta: 'X', text: '-X（X = 你所在地点的[[宾客]]支援数量，最多 5）' },
    tablet: { delta: -2, text: '-2（如果你位于[[私人]]地点，改为 -4）' },
    elderthing: { delta: -3, text: '-3；若检定失败或无血者在你所在地点，受到 1 点恐惧' },
  }),
  hard: Object.freeze({
    skull: { delta: 'X+1', text: '-X（X = 当前密谋编号 + 1）' },
    cultist: { delta: 'X', text: '-X（X = 你所在地点的剧情支援数量）' },
    tablet: { delta: -3, text: '-3（如果你位于[[私人]]地点，改为 -5）' },
    elderthing: { delta: -4, text: '-4；若检定失败或无血者在你所在地点，受到 1 点恐惧' },
  }),
  expert: Object.freeze({
    skull: { delta: 'X+1', text: '-X（X = 当前密谋编号 + 1）' },
    cultist: { delta: 'X', text: '-X（X = 你所在地点的剧情支援数量）' },
    tablet: { delta: -3, text: '-3（如果你位于[[私人]]地点，改为 -5）' },
    elderthing: { delta: -4, text: '-4；若检定失败或无血者在你所在地点，受到 1 点恐惧' },
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (mirrors printed English locale; bilingual guide source in content/scenario-guide-sources/theMidwinterGala.json)',
  heading: '仲冬晚会',
  intro: '微雪飘落，你们走下出租车，立于金斯波特老庄园斑驳沧桑的立面之前。'
    + '灯笼会总督德克兰·皮尔斯在舞厅正中揭开了传说中的「萨纳斯之宝」，声称只有今晚最尊贵或最慷慨的宾客才能捧起它。'
    + '人群后方，一道戴着骨白色面具的高大身影静静凝视着你们。'
    + '你们低声寻找那位暗中邀你们来夺取萨纳斯之宝的神秘联络人——是基金会、密斯卡托尼克大学、辛迪加、银暮秘社，还是金斯波特本地居民？',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集《仲冬晚会》遭遇组的全部卡牌。' },
    { key: 'placeLocations', text: '将 3 张二楼房间地点放到一边；将门厅与灯笼密室放入场，将 3 张一楼房间随机排成一排放在门厅右侧。每位调查员从门厅开始。' },
    { key: 'allied', text: '将所选结盟阵营的阵营剧情卡放到一边；该阵营领袖以支援面朝上放入调查员控制下；将其余 3 名同阵营宾客随机分别放至 3 间一楼房间；移除该阵营对手遭遇卡。' },
    { key: 'rival', text: '从其余 4 个阵营中随机选 1 个作为对手阵营，将其阵营剧情卡、领袖与对手遭遇卡放到一边，并移除其 3 名宾客支援。' },
    { key: 'guestDeck', text: '移除其余 3 个阵营的剧情卡、领袖与对手卡；将剩余 9 张宾客支援洗混组成宾客牌库，翻出顶 3 张分别放入 3 间一楼房间。' },
    { key: 'bloodlessMan', text: '将无血者（无声潜伏者）以横置状态放入灯笼密室，并将苍白灯笼（催眠微光面）附属在其上。' },
    { key: 'setAside', text: '将所有怪物敌人、两张恶毒伏击、德克兰·皮尔斯与萨纳斯之宝放到一边；将其余 23 张遭遇卡洗混组成遭遇牌库。' },
  ]),
  specialRules: Object.freeze([
    '宾客剧情支援：宾客支援不占用盟友槽位；调查员可通过谈判（技能检定 3）控制同地点的宾客支援，不能触发未控制宾客上的能力。',
    '咒缚：单面宾客支援将要离场时改为被咒缚（失去控制、翻至背面并治愈所有伤害与恐惧）；领袖支援将被咒缚时改为移出游戏。',
    '阵营竞逐：幕 1 推进时将二楼三间房间、对手阵营剧情卡/领袖/专属遭遇卡与己方阵营剧情卡放入场，并按所选结盟阵营结算「传说中的宝石」幕间布置。',
    '结局计分：本关结算 13 项晚会任务得分，每满 10 分额外奖励 1 点经验（最高 5 点）。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '无结局：你们在灯笼会庄园外的积雪中冻僵着醒来，只见漆黑的窗洞宛如狞笑骷髅的眼窝。记录「调查员在仲冬晚会中被击败」，并进入结局 7 结算得分。',
    resolution1: '结局 1：你们从萨纳斯之宝上抬起头，看见月光下站在庄园前的联络人。记录「调查员在仲冬晚会中生还」，每人可从控制中的单面宾客支援选择一张加入牌组，并可在后续冒险将萨纳斯之宝洗入遭遇牌库，随后按结盟阵营进入结局 2 至 6。',
    resolution2: '结局 2（基金会）：瓦莱里娅·安东诺娃探员擦去颊边黏液，同意暂时将萨纳斯之宝交由你们保管，等待上级进一步指示，随后进入结局 7 结算得分。',
    resolution3: '结局 3（密斯卡托尼克大学）：菲利普斯院长惊叹于宝石的奇异光彩，希望不要将其留在校园宿舍，而是请你们暂存并于下周带往办公室继续研究，随后进入结局 7 结算得分。',
    resolution4: '结局 4（辛迪加）：约翰尼·瓦隆吹着雪茄烟圈，坦言见识过庄园里的怪物后绝不想把这块石头带回阿卡姆，于是把宝石当作派对纪念品连同酬劳一起交给你们，随后进入结局 7 结算得分。',
    resolution5: '结局 5（银暮秘社）：看着卡尔·桑福德对手下咆哮索要宝石，你们决心不让秘社掌控这股力量，悄悄将萨纳斯之宝收入囊中溜进夜色，随后进入结局 7 结算得分。',
    resolution6: '结局 6（金斯波特居民）：威廉·班恩船长轻拍你们的肩膀，认为在你们手中这枚宝石或许能带来善果，将它按回你们掌心后消失在夜色中，随后进入结局 7 结算得分。',
    resolution7: '结局 7（计分与尾声）：出租车驶离庄园时，你们回望窗前无血者梦魇般的骨白面具，终于明白了金斯波特流传百年的诡秘传说。结算胜利区经验，并按晚会任务总分发放 0 至 5 点额外经验。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '调查员被击败或撤退 → 记录被击败，按得分发放奖励经验（结局 7）。',
    resolution1: '完成阵营目标生还 → 按结盟阵营进入结局 2–6，并解锁宾客与萨纳斯之宝奖励。',
    resolution2: '基金会结盟生还 → 瓦莱里娅·安东诺娃暂托萨纳斯之宝，结算得分。',
    resolution3: '密斯卡托尼克大学结盟生还 → 菲利普斯院长委托暂存研究，结算得分。',
    resolution4: '辛迪加结盟生还 → 约翰尼·瓦隆赠予宝石与酬劳，结算得分。',
    resolution5: '银暮秘社结盟生还 → 私下带走萨纳斯之宝远离桑福德，结算得分。',
    resolution6: '金斯波特居民结盟生还 → 威廉·班恩托付萨纳斯之宝，结算得分。',
    resolution7: '计分收束 → 结算 13 项晚会任务得分与 0–5 点额外经验。',
  }),
})

// ---------------------------------------------------------------------------
// 完整卡牌表与场景定义
// ---------------------------------------------------------------------------
const ALL_TMG_CODES = Object.freeze(Object.keys(ALL_CARDS)
  .filter(code => ALL_CARDS[code]?.pack === 'tmg' || /^710\d\d/.test(code))
  .sort())

export const CARD_DATA = Object.freeze(Object.fromEntries(ALL_TMG_CODES.map(code => [code, ALL_CARDS[code]])))

const definitions = encounterDefinitions([
  ...BASE_ENCOUNTER_POOL,
  ...MONSTER_CODES,
  VICIOUS_AMBUSH_CODE,
  BLOODLESS_SILENT_CODE,
  BLOODLESS_UNLEASHED_CODE,
  PALE_LANTERN_HYPNOTIC_CODE,
  PALE_LANTERN_BEGUILING_CODE,
  DECLAN_PEARCE_CODE,
  JEWEL_OF_SARNATH_CODE,
  ...ALL_ALLIED_STORY_CODES,
  ...ALL_RIVAL_STORY_CODES,
  ...ALL_LEADER_ASSET_CODES,
  ...ALL_LEADER_ENEMY_CODES,
  ...ALL_GUEST_ASSET_CODES,
  ...ALL_RIVAL_CARD_CODES,
])

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '仲冬晚会 · The Midwinter Gala',
  nameEn: 'The Midwinter Gala',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '依照剧本参考卡 71001 布置：五选一结盟阵营，随机抽取一名对手阵营；独立开局每人 2 XP，使用 Standard/Hard/Expert 三档混乱袋。',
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
  factions: FACTIONS,
  factionOrder: FACTION_ORDER,
  encounterDeck: [...ENCOUNTER_DECK],
  encounterGroups: [...ENCOUNTER_GROUPS],
  resolutions: { ...SCENARIO_TEXT.resolutions },
  resolutionBranches: { ...SCENARIO_TEXT.resolutionBranches },
  textLanguage: SCENARIO_TEXT.textLanguage,
  textStatus: SCENARIO_TEXT.textStatus,
  cardData: CARD_DATA,
}

export const identities = bindIdentities(scenario)
export default scenario
