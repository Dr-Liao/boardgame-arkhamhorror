// 独立支线《致命电影》（Film Fatale · 72001）· 关卡数据定义。
//
// 结构总览：
//   · 开场片场（4 地点）：中央片场（72008 / 背面模糊 72008b）、太空布景（72009）、丛林布景（72010）、哥特布景（72011）。
//   · 幕 1：安德烈的请求（72004）→ 调查中央片场下方的 3 件道具资产（72005/72006/72007），随后按未进胜利区或
//     玩家选定放一边的道具进入三大片场分支之一，并动态载入对应幕 2–3、地点、遭遇组、Boss 与胶片牌库。
//   · 议程 1–2：演艺事业一如往常（72002，5 毁灭）→ 现实碰撞（72003，13 毁灭）。
//   · 三大片场专属地点：
//       太空片场（6）：至尊统治者堡垒 72027、提托恩通道 72028、提托恩仪式地 72029、托西斯荒原 72030、
//                      托西斯仪式地 72031、迷失的小行星 72034（单面遭遇地点 x2）；
//       丛林片场（5）：西侧山脊 72039、焦油坑 72040、东侧山脊 72041、丛林河 72042、巨蛇王遗迹 72043；
//       哥特片场（5）：城堡走廊 72050、地下墓穴 72051、钟楼 72052、月光花园 72053、鲜血王座 72054。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ACCURSED_CAPE_CODE, ANDRE_PATEL_CODE, BRANCH_BY_PROP, BRANCH_KEYS, ERIKA_STRAND_CODE,
  FEATURE_FILMS, HELIOS_TELESCOPE_CODE, PROP_CODES, REFERENCE_CODE, SCENARIO_ID,
  STAFF_OF_THE_SERPENT_CODE, bindIdentities, encounterDefinitions, location, stage,
} from '../../shared.js'

export {
  ACCURSED_CAPE_CODE, ANDRE_PATEL_CODE, BRANCH_BY_PROP, BRANCH_KEYS, ERIKA_STRAND_CODE,
  FEATURE_FILMS, HELIOS_TELESCOPE_CODE, PROP_CODES, REFERENCE_CODE, STAFF_OF_THE_SERPENT_CODE,
} from '../../shared.js'

export const CHAPTER_ID = SCENARIO_ID
export const ENCOUNTER_CODE = 'film_fatale'
export const START_LOCATION = 'centralLot'

// ---------------------------------------------------------------------------
// 幕 / 议程 / 结局
// ---------------------------------------------------------------------------
export const AGENDA1_CODE = '72002' // Showbusiness As Usual
export const AGENDA2_CODE = '72003' // Colliding Realities
export const AGENDA_CODES = Object.freeze([AGENDA1_CODE, AGENDA2_CODE])

export const ACT1_CODE = '72004' // André's Request
export const COSMIC_ACT2_CODE = '72025' // A Cosmic Journey
export const COSMIC_ACT3_CODE = '72026' // From Whence They Came
export const JUNGLE_ACT2_CODE = '72037' // The Forgotten Island
export const JUNGLE_ACT3_CODE = '72038' // Destroy the Source
export const GOTHIC_ACT2_CODE = '72048' // The Abominable Contessa
export const GOTHIC_ACT3_CODE = '72049' // Bloodbath

export const ALL_ACT_CODES = Object.freeze([
  ACT1_CODE,
  COSMIC_ACT2_CODE, COSMIC_ACT3_CODE,
  JUNGLE_ACT2_CODE, JUNGLE_ACT3_CODE,
  GOTHIC_ACT2_CODE, GOTHIC_ACT3_CODE,
])
export const INITIAL_ACT_CODES = Object.freeze([ACT1_CODE])
export const RESOLUTION_KEYS = Object.freeze([
  'noResolution', 'resolution1', 'resolution2', 'resolution3', 'resolution4', 'resolution5',
])

// 关键角色与 Boss 卡号
export const CENTRAL_LOT_CODE = '72008'
export const CENTRAL_LOT_BLURRED_CODE = '72008b'
export const BLEEDING_REALITY_CODE = '72016'
export const POSSESSED_EXTRA_CODES = Object.freeze(['72019', '72020', '72021'])
export const GHOST_LIGHT_CODE = '72023'
export const SATURNITE_MONARCH_CODE = '72032'
export const SATURNITE_MONARCH_BACK_CODE = '72032b'
export const ROCKET_SHIP_CODE = '72036'
export const CURIOUS_MOON_CODE = '72036b'
export const ALLOSAURUS_CODE = '72044'
export const ALLOSAURUS_BACK_CODE = '72044b'
export const CONTESSA_CODE = '72055'
export const CONTESSA_BACK_CODE = '72055b'

// ---------------------------------------------------------------------------
// 地点（按各自片场精确连接，避免跨片场符号冲突）
// 参考：Location/CardDefs/FilmFatale.hs
// ---------------------------------------------------------------------------
export const SETUP_LOCATION_IDS = Object.freeze([
  'centralLot', 'spaceSet', 'jungleSet', 'gothicSet',
])
export const COSMIC_LOCATION_IDS = FEATURE_FILMS.cosmicJourney.locationIds
export const JUNGLE_LOCATION_IDS = FEATURE_FILMS.forgottenIsland.locationIds
export const GOTHIC_LOCATION_IDS = FEATURE_FILMS.abominableContessa.locationIds

export const SET_ASIDE_LOCATION_IDS = Object.freeze([
  ...COSMIC_LOCATION_IDS,
  ...JUNGLE_LOCATION_IDS,
  ...GOTHIC_LOCATION_IDS,
])

export const LOCATION_ROWS = Object.freeze([
  // 核心 C 片场
  Object.freeze({
    id: 'centralLot', code: CENTRAL_LOT_CODE, linkedCode: CENTRAL_LOT_BLURRED_CODE,
    symbol: 'circle', links: Object.freeze(['moon', 'diamond', 'triangle']),
    connections: Object.freeze(['spaceSet', 'jungleSet', 'gothicSet']),
  }),
  Object.freeze({
    id: 'spaceSet', code: '72009',
    symbol: 'moon', links: Object.freeze(['circle']),
    connections: Object.freeze(['centralLot']),
  }),
  Object.freeze({
    id: 'jungleSet', code: '72010',
    symbol: 'diamond', links: Object.freeze(['circle', 'droplet']),
    connections: Object.freeze(['centralLot', 'westernRidge']),
  }),
  Object.freeze({
    id: 'gothicSet', code: '72011',
    symbol: 'triangle', links: Object.freeze(['circle', 'heart', 'hourglass', 'trefoil', 'square', 'equals']),
    connections: Object.freeze(['centralLot', 'castleHallways', 'catacombs', 'clockTower', 'moonlitGarden', 'throneOfBlood']),
  }),

  // 太空片场（Cosmic Journey · 72027–72031 + 72034）
  Object.freeze({
    id: 'highRulersBastion', code: '72027',
    symbol: null, links: Object.freeze([]),
    connections: Object.freeze([]),
  }),
  Object.freeze({
    id: 'teetawnPassage', code: '72028',
    symbol: 'droplet', links: Object.freeze(['squiggle']),
    connections: Object.freeze(['ritualSiteTeetawn']),
  }),
  Object.freeze({
    id: 'ritualSiteTeetawn', code: '72029',
    symbol: 'squiggle', links: Object.freeze(['droplet']),
    connections: Object.freeze(['teetawnPassage']),
  }),
  Object.freeze({
    id: 'tothisBarrens', code: '72030',
    symbol: 't', links: Object.freeze(['star']),
    connections: Object.freeze(['ritualSiteTothis']),
  }),
  Object.freeze({
    id: 'ritualSiteTothis', code: '72031',
    symbol: 'star', links: Object.freeze(['t']),
    connections: Object.freeze(['tothisBarrens']),
  }),
  Object.freeze({
    id: 'lostAsteroid', code: '72034',
    symbol: null, links: Object.freeze([]),
    connections: Object.freeze([]),
  }),

  // 丛林片场（Forgotten Island · 72039–72043）
  Object.freeze({
    id: 'westernRidge', code: '72039',
    symbol: 'droplet', links: Object.freeze(['diamond', 't', 'plus']),
    connections: Object.freeze(['jungleSet', 'tarPit', 'jungleRiver']),
  }),
  Object.freeze({
    id: 'tarPit', code: '72040',
    symbol: 't', links: Object.freeze(['droplet', 'hourglass']),
    connections: Object.freeze(['westernRidge', 'easternRidge']),
  }),
  Object.freeze({
    id: 'easternRidge', code: '72041',
    symbol: 'hourglass', links: Object.freeze(['t', 'plus']),
    connections: Object.freeze(['tarPit', 'jungleRiver']),
  }),
  Object.freeze({
    id: 'jungleRiver', code: '72042',
    symbol: 'plus', links: Object.freeze(['droplet', 'hourglass', 'squiggle']),
    connections: Object.freeze(['westernRidge', 'easternRidge', 'ruinsOfTheSerpentKing']),
  }),
  Object.freeze({
    id: 'ruinsOfTheSerpentKing', code: '72043',
    symbol: 'squiggle', links: Object.freeze(['plus']),
    connections: Object.freeze(['jungleRiver']),
  }),

  // 哥特片场（Abominable Contessa · 72050–72054）
  Object.freeze({
    id: 'castleHallways', code: '72050',
    symbol: 'heart', links: Object.freeze(['triangle', 'square']),
    connections: Object.freeze(['gothicSet', 'moonlitGarden']),
  }),
  Object.freeze({
    id: 'catacombs', code: '72051',
    symbol: 'hourglass', links: Object.freeze(['triangle', 'trefoil']),
    connections: Object.freeze(['gothicSet', 'clockTower']),
  }),
  Object.freeze({
    id: 'clockTower', code: '72052',
    symbol: 'trefoil', links: Object.freeze(['triangle', 'hourglass']),
    connections: Object.freeze(['gothicSet', 'catacombs']),
  }),
  Object.freeze({
    id: 'moonlitGarden', code: '72053',
    symbol: 'square', links: Object.freeze(['triangle', 'heart']),
    connections: Object.freeze(['gothicSet', 'castleHallways']),
  }),
  Object.freeze({
    id: 'throneOfBlood', code: '72054',
    symbol: 'equals', links: Object.freeze(['triangle']),
    connections: Object.freeze(['gothicSet']),
  }),
])

export const LOCATIONS = Object.freeze(Object.fromEntries(LOCATION_ROWS.map(row => [
  row.id,
  location({
    id: row.id,
    code: row.code,
    linkedCode: row.linkedCode || null,
    symbol: row.symbol,
    links: row.links,
    connections: row.connections,
  }),
])))

export const LOCATION_COORDINATES = Object.freeze({
  // 开场 C 片场（中下为中央片场，上方为三大布景）
  jungleSet: { x: 1, y: 1 },
  spaceSet: { x: 3, y: 1 },
  gothicSet: { x: 5, y: 1 },
  centralLot: { x: 3, y: 2 },
  // 太空片场（上方延伸）
  teetawnPassage: { x: 2, y: 0 },
  ritualSiteTeetawn: { x: 1, y: 0 },
  highRulersBastion: { x: 3, y: 0 },
  tothisBarrens: { x: 4, y: 0 },
  ritualSiteTothis: { x: 5, y: 0 },
  lostAsteroid: { x: 3, y: 3 },
  // 丛林片场（左侧延伸）
  westernRidge: { x: 0, y: 1 },
  tarPit: { x: 0, y: 0 },
  easternRidge: { x: 0, y: 3 },
  jungleRiver: { x: 1, y: 2 },
  ruinsOfTheSerpentKing: { x: 1, y: 3 },
  // 哥特片场（右侧延伸）
  moonlitGarden: { x: 6, y: 0 },
  castleHallways: { x: 6, y: 1 },
  throneOfBlood: { x: 7, y: 1 },
  clockTower: { x: 6, y: 2 },
  catacombs: { x: 6, y: 3 },
})

// ---------------------------------------------------------------------------
// 遭遇牌库与场外放一边
// ---------------------------------------------------------------------------
const BASE_ENCOUNTER_POOL = Object.freeze([
  '72012', '72013', '72014', '72015', '72016', '72017', '72018',
  ...POSSESSED_EXTRA_CODES,
  ERIKA_STRAND_CODE,
  GHOST_LIGHT_CODE,
])
export const ENCOUNTER_DECK = Object.freeze(BASE_ENCOUNTER_POOL.flatMap(code =>
  Array(Math.max(1, Number(ALL_CARDS[code]?.quantity) || 1)).fill(code)))

// 场外放一边（非地点实体卡 + 迷失的小行星 x2 遭遇卡；15 张片场地图地点由 setAsideLocations 计账，不重复计入）
export const SET_ASIDE_ALIASES = Object.freeze([
  ...PROP_CODES,
  ANDRE_PATEL_CODE,
  ROCKET_SHIP_CODE,
  SATURNITE_MONARCH_CODE,
  ALLOSAURUS_CODE,
  CONTESSA_CODE,
  ...FEATURE_FILMS.cosmicJourney.encounterDeckCodes,
  ...FEATURE_FILMS.forgottenIsland.encounterDeckCodes,
  ...FEATURE_FILMS.abominableContessa.encounterDeckCodes,
])

export const ENCOUNTER_GROUPS = Object.freeze([
  'filmFatale',
  'cosmicJourney',
  'forgottenIsland',
  'abominableContessa',
])

// ---------------------------------------------------------------------------
// 幕 / 议程阶段数据
// ---------------------------------------------------------------------------
export const ACT_STAGES = Object.freeze({
  [ACT1_CODE]: Object.freeze({ ...stage(ACT1_CODE, { number: 1 }), objective: { type: 'custom' } }),
  [COSMIC_ACT2_CODE]: Object.freeze({ ...stage(COSMIC_ACT2_CODE, { number: 2 }), objective: { type: 'custom' } }),
  [COSMIC_ACT3_CODE]: Object.freeze({ ...stage(COSMIC_ACT3_CODE, { number: 3 }), objective: { type: 'custom' } }),
  [JUNGLE_ACT2_CODE]: Object.freeze({ ...stage(JUNGLE_ACT2_CODE, { number: 2 }), objective: { type: 'custom' } }),
  [JUNGLE_ACT3_CODE]: Object.freeze({ ...stage(JUNGLE_ACT3_CODE, { number: 3 }), objective: { type: 'custom' } }),
  [GOTHIC_ACT2_CODE]: Object.freeze({ ...stage(GOTHIC_ACT2_CODE, { number: 2 }), objective: { type: 'custom' } }),
  [GOTHIC_ACT3_CODE]: Object.freeze({ ...stage(GOTHIC_ACT3_CODE, { number: 3 }), objective: { type: 'custom' } }),
})

export const AGENDA_STAGES = Object.freeze({
  [AGENDA1_CODE]: Object.freeze(stage(AGENDA1_CODE, { number: 1, doom: 5 })),
  [AGENDA2_CODE]: Object.freeze(stage(AGENDA2_CODE, { number: 2, doom: 13 })),
})

// 开场幕牌库仅包含幕 1；幕 2–3 在幕 1 背面按主导片场动态装入 state.acts。
export const ACTS = Object.freeze(INITIAL_ACT_CODES.map(code => structuredClone(ACT_STAGES[code])))
export const AGENDAS = Object.freeze(AGENDA_CODES.map(code => structuredClone(AGENDA_STAGES[code])))
export const STAGE_CARDS = Object.freeze(Object.fromEntries([
  ...Object.entries(ACT_STAGES),
  ...Object.entries(AGENDA_STAGES),
]))

// ---------------------------------------------------------------------------
// 混乱标记说明
// ---------------------------------------------------------------------------
const TOKEN_MEANINGS = Object.freeze({
  standard: Object.freeze({
    skull: { delta: '-(agenda+1)', text: '-X（X 为当前密谋编号 + 1）' },
    cultist: { delta: -3, text: '-3（你所在地点有[[怪物]]敌人时改为 -5）' },
    tablet: { delta: -3, text: '-3（你所在地点有[[土星人]]敌人时再揭示 1 个标记）' },
    elderthing: { delta: -3, text: '-3（检定失败且你所在地点有[[恐龙]]敌人时，重整该敌人并攻击你）' },
  }),
  hard: Object.freeze({
    skull: { delta: '-(agenda+2)', text: '-X（X 为当前密谋编号 + 2）' },
    cultist: { delta: -4, text: '-4（你所在地点有[[怪物]]敌人时改为 -6）' },
    tablet: { delta: -4, text: '-4（你所在地点有[[土星人]]敌人时再揭示 1 个标记）' },
    elderthing: { delta: -4, text: '-4（检定失败且你所在地点有[[恐龙]]敌人时，重整该敌人并攻击你）' },
  }),
})

export const SCENARIO_TEXT = Object.freeze({
  textLanguage: 'zh',
  textStatus: 'authored-zh (mirrors printed English locale; guide source is authoritative)',
  heading: '致命电影',
  intro: '你应默片明星安德烈·帕特尔的邀请来到好莱坞。C 片场接连发生道具失窃与古怪事故，甚至有一名剧组成员离奇身亡。'
    + '穿过喧闹的片场，太空电影《宇宙之旅》、丛林冒险《被遗忘的岛屿》与哥特恐怖《可憎的伯爵夫人》三座布景正同时开拍。'
    + '安德烈拜托你暗中调查三件传言遭到诅咒的核心道具，找出究竟是谁在幕后作祟。',
  setupSteps: Object.freeze([
    { key: 'gatherSets', text: '收集《致命电影》遭遇组的全部卡牌。' },
    { key: 'placeLocations', text: '将中央片场（片场静场面朝上）、太空布景、丛林布景和哥特布景放置入场。每名调查员从中央片场开始游戏。' },
    { key: 'props', text: '找出三件[[道具]]支援（赫利俄斯望远镜、巨蛇之杖、受诅咒的斗篷），洗混后面朝下叠放在中央片场下方。' },
    { key: 'setOutOfPlay', text: '将安德烈·帕特尔剧情支援与火箭飞船放到一边，位于场外。' },
    { key: 'setSetsOutOfPlay', text: '将《宇宙之旅》、《被遗忘的岛屿》和《可憎的伯爵夫人》三个遭遇组放到一边，位于场外。' },
    { key: 'note', text: '作为独立支线游玩时，本剧本期间使用《致命电影》独立混乱袋，并在杀青后恢复原战役混乱袋。' },
  ]),
  specialRules: Object.freeze([
    '受诅咒的道具：中央片场下方叠放着三件核心电影道具。在中央片场共同花费 1[per_investigator] 个线索可将最上方道具加入胜利区；'
      + '未进入胜利区或最后被移出胜利区的那件道具，决定你们坠入哪一座电影片场。',
    '三大片场分支：进入《宇宙之旅》（太空）、《被遗忘的岛屿》（丛林）或《可憎的伯爵夫人》（哥特）后，将动态载入对应幕 2–3、'
      + '专属地点、遭遇牌库与头目，同时将其余两部电影的单面遭遇卡洗成「胶片牌库」。',
    '胶片牌库：进入密谋 2《现实碰撞》后，每轮首次抽到《流血的现实》并结算完毕时，必须额外抽取胶片牌库顶的 1 张卡牌。',
    '报到时间奖励：若在密谋 1 推进前已完成幕 1，密谋 1 背面将记录「调查员完成了报到」，杀青时全员额外获得 1 点经验。',
  ]),
  rules: Object.freeze({}),
  tokens: TOKEN_MEANINGS,
  resolutions: Object.freeze({
    noResolution: '无结局：笼罩 C 片场的疯狂也吞噬了你们。你们再也分不清自己究竟是本人，还是银幕里的角色；片尾字幕缓缓升起。'
      + '每位调查员获得一张随机基础[[疯狂]]或[[缺陷]]弱点加入牌组，随后进入「剧终」。',
    resolution1: '结局 1：暴怒的土星人君主挥舞赫利俄斯望远镜向布景与临演疯狂扫射。撤离时你回头看见安德烈在万花筒般的光束中消失，'
      + 'C 片场深处回荡着诡异的咔哒笑声。将安德烈·帕特尔移出游戏，随后进入「剧终」。',
    resolution2: '结局 2：安德烈长舒一口气拍了拍你的肩膀。你握着已归于沉寂的赫利俄斯望远镜，回想着土星、异星生灵与无垠深空——'
      + '你们不必等《宇宙之旅》上映了，因为你们已亲身经历过它。随后进入「结局 5」。',
    resolution3: '结局 3：「那些庞然大物！」安德烈惊叹不已，「你们的表现简直无可挑剔！」破碎的巨蛇之杖宝石散落脚边，'
      + '你暗自嘀咕自己或许真的不适合好莱坞。随后进入「结局 5」。',
    resolution4: '结局 4：安德烈拍去背心上的墓土，轻转手杖：「看来《可憎的伯爵夫人》失去了她的女主角。我至今没弄懂前因后果，但幸好有你们帮忙。」'
      + '随后进入「结局 5」。',
    resolution5: '结局 5：数小时后，你们陪安德烈看望刚恢复清醒的制片人埃丽卡·斯特兰德。安德烈为她端上热茶并讲述今日奇遇，随后拿起礼帽与手杖起身告辞，'
      + '临出门前回眸一笑：「后会有期，我的朋友。」随后进入「剧终」。',
  }),
  resolutionBranches: Object.freeze({
    noResolution: '全员陷入疯狂，每人获得一张随机[[疯狂]]或[[缺陷]]基础弱点；结算胜利点经验与报到奖励。',
    resolution1: '安德烈·帕特尔在 C 片场失踪并移出游戏；结算胜利点经验与报到奖励。',
    resolution2: '驱逐土星人君主完成《宇宙之旅》；可领取安德烈·帕特尔或赫利俄斯望远镜，结算经验。',
    resolution3: '击碎巨蛇之杖完成《被遗忘的岛屿》；可领取安德烈·帕特尔或巨蛇之杖，结算经验。',
    resolution4: '击败伯爵夫人完成《可憎的伯爵夫人》；可领取安德烈·帕特尔或受诅咒的斗篷，结算经验。',
    resolution5: '埃丽卡·斯特兰德苏醒，安德烈优雅告别；若安德烈在场则可加入牌组，结算经验。',
  }),
})

// ---------------------------------------------------------------------------
// 卡牌与遭遇定义装配
// ---------------------------------------------------------------------------
const ALL_ENCOUNTER_ENTITY_CODES = Object.freeze([
  ...BASE_ENCOUNTER_POOL,
  ...PROP_CODES,
  ANDRE_PATEL_CODE,
  ROCKET_SHIP_CODE,
  CURIOUS_MOON_CODE,
  SATURNITE_MONARCH_CODE,
  SATURNITE_MONARCH_BACK_CODE,
  ALLOSAURUS_CODE,
  ALLOSAURUS_BACK_CODE,
  CONTESSA_CODE,
  CONTESSA_BACK_CODE,
  ...FEATURE_FILMS.cosmicJourney.encounterDeckCodes.filter(code => code !== '72034'),
  ...FEATURE_FILMS.forgottenIsland.encounterDeckCodes,
  ...FEATURE_FILMS.abominableContessa.encounterDeckCodes,
])

const CARD_CODES = Object.freeze([...new Set([
  REFERENCE_CODE,
  ...AGENDA_CODES,
  ...ALL_ACT_CODES,
  CENTRAL_LOT_CODE,
  CENTRAL_LOT_BLURRED_CODE,
  ...LOCATION_ROWS.map(row => row.code),
  ...ALL_ENCOUNTER_ENTITY_CODES,
])])

export const CARD_DATA = Object.freeze(Object.fromEntries(CARD_CODES.map(code => [code, ALL_CARDS[code]])))
const definitions = encounterDefinitions(ALL_ENCOUNTER_ENTITY_CODES)

export const scenario = {
  id: CHAPTER_ID,
  originalCode: REFERENCE_CODE,
  referenceCode: REFERENCE_CODE,
  name: '致命电影 · Film Fatale',
  nameEn: 'Film Fatale',
  encounterCode: ENCOUNTER_CODE,
  intro: SCENARIO_TEXT.intro,
  setup: SCENARIO_TEXT.setupSteps.map(step => step.text).join('\n\n'),
  setupNote: '依照剧本参考卡 72001 布置：中央片场（片场静场）与三座布景入场；3 件道具洗混压在中央片场下方；'
    + '安德烈·帕特尔与三大片场遭遇组放一边；独立开局每人 3 XP。',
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
  featureFilms: FEATURE_FILMS,
  propCodes: [...PROP_CODES],
  encounterDeck: [...ENCOUNTER_DECK],
  resolutions: { ...SCENARIO_TEXT.resolutions },
  resolutionBranches: { ...SCENARIO_TEXT.resolutionBranches },
  textLanguage: SCENARIO_TEXT.textLanguage,
  textStatus: SCENARIO_TEXT.textStatus,
  cardData: CARD_DATA,
}

export const identities = bindIdentities(scenario)
export default scenario
