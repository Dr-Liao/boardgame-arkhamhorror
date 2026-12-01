// 独立支线《时运与愚行》（Fortune and Folly · 88001 · pack fof）共享数据与规则助手。
//
// 权威参考：
//   Scenario/Scenarios/FortuneAndFolly.hs（双章 Setup / 警戒等级 / 巡逻方向 / 游戏图标 / 混乱标记 / 检查点 / 结局与额外奖励）
//   Location/CardDefs/FortuneAndFolly.hs（14 张地点：7 公共区 + 7 员工禁区符号连接图）
//   frontend/src/arkham/data/side-stories.json（88001：xp 3 / Standard 17 枚, Hard 17 枚）
//   frontend/src/locales/en/standalone/fortuneAndFolly.json
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { bindScenarioIdentities } from '../../identities.js'

export const CAMPAIGN_ID = 'fortuneAndFolly'
export const CHAPTER_IDS = Object.freeze(['fortuneAndFollyPartI', 'fortuneAndFollyPartII'])
export const PACK_ID = 'fofCampaign'
export const REFERENCE_CODE = '88001'
export const ENCOUNTER_GROUPS = Object.freeze(['fortuneAndFolly', 'fortunesChosen', 'planInShambles'])

// side-stories.json 88001 的混乱袋（Standard 17 枚 / Hard 17 枚）。
export const CHAOS_BAGS = Object.freeze({
  standard: Object.freeze([
    '+1', '0', '0', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
    'skull', 'skull', 'cultist', 'tablet', 'elderthing', 'autofail', 'eldersign',
  ]),
  hard: Object.freeze([
    '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-6', '-7',
    'skull', 'skull', 'cultist', 'tablet', 'elderthing', 'autofail', 'eldersign',
  ]),
})

// 战役记录 schema（支持 Part I → Checkpoint → Part II 完整跨章继承与结局归档）。
export const RECORD_TYPES = Object.freeze({
  alarmLevel: 'number',
  alarmLevelsBySeat: 'string[]',
  checkpointAlarmReduction: 'number',
  completedTasks: 'string[]',
  inspectedRooms: 'string[]',
  assignedRoles: 'string[]',
  assignedRolesBySeat: 'string[]',
  practicedRoles: 'string[]',
  stashedCards: 'string[]',
  wellspringClues: 'number',
  stakeoutClues: 'number',
  investigatorsNeedTimeToRest: 'boolean',
  skippedPartI: 'boolean',
  partICompleted: 'boolean',
  casinoAlarmRaised: 'boolean',
  checkpointResolved: 'boolean',
  // Part I 6 项事前准备任务
  foundAVent: 'boolean',
  impersonatedAHighRoller: 'boolean',
  convincedIsamaraToParticipateInTheHeist: 'boolean',
  obtainedAnEmployeeUniform: 'boolean',
  stoleAbarransKeys: 'boolean',
  cleanedOutTheHouse: 'boolean',
  // Part II 状态与 8 项劫案任务
  theVentIsOpen: 'boolean',
  wonACultistMedallion: 'boolean',
  observedTheStaff: 'boolean',
  foundAbarransSigil: 'boolean',
  obtainedASchematic: 'boolean',
  impersonatedAGuard: 'boolean',
  stayedOutOfSight: 'boolean',
  deliveredADecoyPackage: 'boolean',
  isamaraMesmerizedTheGuardsWithHerSong: 'boolean',
  heistTasksCompleted: 'number',
  isamaraInPlayAtEnd: 'boolean',
  // 劫案结局记录
  theCellMeddledInAbarransAffairs: 'boolean',
  stoleTheWellspringOfFortune: 'boolean',
  escapedWithoutWellspring: 'boolean',
  abarranRetainedTheWellspring: 'boolean',
  fortunesChosenBoundWithBadLuck: 'boolean',
  wellspringBearer: 'string',
})

export const RECORD_LABELS = Object.freeze({
  alarmLevel: '当前警戒等级',
  alarmLevelsBySeat: '各席位警戒等级',
  checkpointAlarmReduction: '检查点警戒降级次数',
  completedTasks: '已完成的筹备与劫案任务',
  inspectedRooms: '已查明房间',
  assignedRoles: '已分配角色卡',
  assignedRolesBySeat: '各席位角色分配',
  practicedRoles: '已熟练化的角色卡',
  stashedCards: '藏匿于赌场大厅的支援',
  wellspringClues: '时运泉源剩余线索',
  stakeoutClues: '事前准备故事卡上的线索',
  investigatorsNeedTimeToRest: '调查员需要时间休整',
  skippedPartI: '跳过第一部分踩点筹备',
  partICompleted: '已完成第一部分踩点筹备',
  casinoAlarmRaised: '赌场已发出警报',
  checkpointResolved: '已完成检查点计划整备',
  foundAVent: '找到通风管道',
  impersonatedAHighRoller: '冒充豪客',
  convincedIsamaraToParticipateInTheHeist: '说服伊萨玛拉参与劫案',
  obtainedAnEmployeeUniform: '取得员工制服',
  stoleAbarransKeys: '偷走阿巴兰的钥匙',
  cleanedOutTheHouse: '赢空庄家',
  theVentIsOpen: '通风管道已开启',
  wonACultistMedallion: '赢得教徒徽章',
  observedTheStaff: '掌握员工巡逻规律',
  foundAbarransSigil: '发现阿巴兰的印记',
  obtainedASchematic: '获取金库蓝图',
  impersonatedAGuard: '假扮赌场警卫',
  stayedOutOfSight: '始终隐蔽行踪',
  deliveredADecoyPackage: '投递诱饵包裹',
  isamaraMesmerizedTheGuardsWithHerSong: '伊萨玛拉的歌声迷住了守卫',
  heistTasksCompleted: '已完成的劫案任务数',
  isamaraInPlayAtEnd: '结局时伊萨玛拉仍在场上',
  theCellMeddledInAbarransAffairs: '小队插手了阿巴兰的事务',
  stoleTheWellspringOfFortune: '成功窃取时运泉源',
  escapedWithoutWellspring: '空手逃离赌场',
  abarranRetainedTheWellspring: '阿巴兰保住了时运泉源',
  fortunesChosenBoundWithBadLuck: '时运选民向你们施加了厄运',
  wellspringBearer: '时运泉源持有者',
})

// ---------------------------------------------------------------------------
// 核心卡号常量
// ---------------------------------------------------------------------------
export const AGENDA1_CODE = '88002' // 警觉的庄家
export const AGENDA2_CODE = '88003' // 掀开底牌
export const AGENDA3_CODE = '88004' // 转折点
export const AGENDA4_CODE = '88005' // 梭哈
export const ACT1_CODE = '88006' // 编织计划
export const ACT2_CODE = '88007' // 好戏上场
export const ACT3_CODE = '88008' // 出口

export const STAKEOUT_STORY_CODE = '88023' // 事前准备 / 好戏劫案
export const UNIFORM_STORY_CODE = '88024' // 制服合身的话…… / 投递包裹
export const FORTUNES_DISFAVOR_CODES = Object.freeze(['88025', '88026', '88027'])

// 四张双面角色卡（生疏面 / 老练面）
export const ROLE_PAIRS = Object.freeze({
  88028: Object.freeze({ unpracticed: '88028', practiced: '88028b', name: '万人迷', nameEn: 'The Face' }),
  88029: Object.freeze({ unpracticed: '88029', practiced: '88029b', name: '打手', nameEn: 'The Muscle' }),
  88030: Object.freeze({ unpracticed: '88030', practiced: '88030b', name: '神偷', nameEn: 'The Thief' }),
  88031: Object.freeze({ unpracticed: '88031', practiced: '88031b', name: '老千', nameEn: 'The Grifter' }),
})
export const ROLE_UNPRACTICED_CODES = Object.freeze(['88028', '88029', '88030', '88031'])
export const ROLE_PRACTICED_CODES = Object.freeze(['88028b', '88029b', '88030b', '88031b'])

export const ISAMARA_INCONSPICUOUS_CODE = '88032'
export const ISAMARA_CREW_CODE = '88032b'
export const CASH_CART_CODE = '88033'
export const ABARRAN_RUBY_RING_CODE = '88034a'
export const ABARRAN_UNLEASHED_CODE = '88034b'
export const DECK_OF_POSSIBILITIES_CODE = '88043'
export const DECK_OF_POSSIBILITIES_BACK_CODE = '88043b'
export const ISAMARA_TORCH_SINGER_CODE = '88044'
export const WELLSPRING_STABLE_CODE = '88045'
export const WELLSPRING_UNSTABLE_CODE = '88045b'
export const DIMENSIONAL_SHAMBLER_CODE = '88048'

export const CASINO_GUARD_CODES = Object.freeze(['88035a', '88035b', '88035c'])
export const HOUSE_DEALER_CODES = Object.freeze(['88036a', '88036b'])
export const SECURITY_PATROL_CODES = Object.freeze(['88037a', '88037b', '88037c'])

// 主遭遇组 fortune_and_folly 24 张可进入遭遇牌库的遭遇卡
export const FORTUNE_AND_FOLLY_ENCOUNTER_CODES = Object.freeze([
  '88035a', '88035b', '88035c',
  '88036a', '88036b',
  '88037a', '88037b', '88037c',
  '88038a', '88038b', '88038c', '88038d',
  '88039a', '88039b', '88039c',
  '88040a', '88040b', '88040c',
  '88041a', '88041b', '88041c',
  '88042a', '88042b', '88042c',
])

// 放到一边的附加遭遇组：时运选民（4 张）与计划泡汤（13 张，含异空间漫步者 88048）
export const FORTUNES_CHOSEN_CODES = Object.freeze(['88046a', '88046b', '88047a', '88047b'])
export const PLAN_IN_SHAMBLES_DECK_CODES = Object.freeze([
  '88049a', '88049b',
  '88050a', '88050b',
  '88051a', '88051b', '88051c',
  '88052a', '88052b', '88052c',
  '88053a', '88053b',
])
export const PLAN_IN_SHAMBLES_CODES = Object.freeze([DIMENSIONAL_SHAMBLER_CODE, ...PLAN_IN_SHAMBLES_DECK_CODES])

export const PART1_TASK_KEYS = Object.freeze([
  'foundAVent',
  'impersonatedAHighRoller',
  'convincedIsamaraToParticipateInTheHeist',
  'obtainedAnEmployeeUniform',
  'stoleAbarransKeys',
  'cleanedOutTheHouse',
])

export const PART2_TASK_KEYS = Object.freeze([
  'wonACultistMedallion',
  'observedTheStaff',
  'foundAbarransSigil',
  'obtainedASchematic',
  'impersonatedAGuard',
  'stayedOutOfSight',
  'deliveredADecoyPackage',
  'isamaraMesmerizedTheGuardsWithHerSong',
])

// 地点 ID 集合与坐标（对照 FortuneAndFolly.hs part2Layout）
export const PUBLIC_LOCATION_IDS = Object.freeze([
  'casinoFloor', 'pokerTable', 'rouletteWheel', 'baccaratTable',
  'slotMachines', 'highRollersTable', 'casinoLounge',
])
export const RESTRICTED_LOCATION_IDS = Object.freeze([
  'staffAccessHallway', 'securityOffice', 'guardRoom', 'ownersOffice',
  'countingRoom', 'vaultDoor', 'relicRoom',
])
export const GAME_LOCATION_IDS = Object.freeze([
  'pokerTable', 'rouletteWheel', 'baccaratTable', 'slotMachines', 'highRollersTable',
])

export const LOCATION_COORDINATES = Object.freeze({
  relicRoom: { x: 1, y: 0 },
  ownersOffice: { x: 0, y: 1 },
  vaultDoor: { x: 1, y: 1 },
  countingRoom: { x: 2, y: 1 },
  securityOffice: { x: 0, y: 2 },
  staffAccessHallway: { x: 1, y: 2 },
  guardRoom: { x: 2, y: 2 },
  highRollersTable: { x: 0, y: 3 },
  casinoLounge: { x: 2, y: 3 },
  baccaratTable: { x: 0, y: 4 },
  rouletteWheel: { x: 2, y: 4 },
  pokerTable: { x: 0, y: 5 },
  casinoFloor: { x: 1, y: 5 },
  slotMachines: { x: 2, y: 5 },
})

// 顺时针 / 逆时针巡逻环（对照 FortuneAndFolly.hs clockwiseMap / counterClockwiseMap）
export const CLOCKWISE_LOCATION = Object.freeze({
  casinoFloor: 'pokerTable',
  pokerTable: 'baccaratTable',
  baccaratTable: 'highRollersTable',
  highRollersTable: 'casinoLounge',
  casinoLounge: 'rouletteWheel',
  rouletteWheel: 'slotMachines',
  slotMachines: 'casinoFloor',
  staffAccessHallway: 'securityOffice',
  securityOffice: 'ownersOffice',
  ownersOffice: 'vaultDoor',
  vaultDoor: 'countingRoom',
  countingRoom: 'guardRoom',
  guardRoom: 'staffAccessHallway',
})

export const COUNTER_CLOCKWISE_LOCATION = Object.freeze(Object.fromEntries(
  Object.entries(CLOCKWISE_LOCATION).map(([from, to]) => [to, from]),
))

export const PATROL_DIRECTION_BY_CODE = Object.freeze({
  '88034a': 'clockwise',
  '88035a': 'counterclockwise',
  '88035b': 'counterclockwise',
  '88035c': 'clockwise',
  '88036a': 'clockwise',
  '88036b': 'counterclockwise',
  '88037a': 'clockwise',
  '88037b': 'clockwise',
  '88037c': 'counterclockwise',
  '88046a': 'counterclockwise',
  '88046b': 'clockwise',
  '88047a': 'counterclockwise',
  '88047b': 'clockwise',
})

// ---------------------------------------------------------------------------
// 游戏图标（扑克花色/点数/红黑）解析与赌博检定工具
// ---------------------------------------------------------------------------
const RANK_ORDER = Object.freeze(['4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'])
const RANK_VALUE = Object.freeze({
  4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 10, Q: 10, K: 10, A: 11,
})
const SUIT_INFO = Object.freeze({
  '♥': Object.freeze({ suit: 'hearts', color: 'red', label: '红桃' }),
  '♦': Object.freeze({ suit: 'diamonds', color: 'red', label: '方块' }),
  '♣': Object.freeze({ suit: 'clubs', color: 'black', label: '梅花' }),
  '♠': Object.freeze({ suit: 'spades', color: 'black', label: '黑桃' }),
})

export function parseGameIcon(code) {
  const text = String(ALL_CARDS[code]?.text || '')
  const match = text.match(/([♥♦♣♠])\s*(10|[4-9JQKA])\b/)
  if (!match) return null
  const suitChar = match[1]
  const rank = match[2]
  const suitMeta = SUIT_INFO[suitChar]
  return {
    code,
    symbol: `${suitChar}${rank}`,
    suitChar,
    suit: suitMeta.suit,
    color: suitMeta.color,
    rank,
    rankIndex: RANK_ORDER.indexOf(rank),
    value: RANK_VALUE[rank] ?? 0,
  }
}

export const GAME_ICONS = Object.freeze(Object.fromEntries(
  [...FORTUNE_AND_FOLLY_ENCOUNTER_CODES, ...FORTUNES_CHOSEN_CODES, ...PLAN_IN_SHAMBLES_CODES, ABARRAN_RUBY_RING_CODE, ABARRAN_UNLEASHED_CODE]
    .map(code => [code, parseGameIcon(code)])
    .filter(([, icon]) => Boolean(icon)),
))

export function isSequentialRanks(icons) {
  if (!icons.length) return false
  const indices = icons.map(item => item.rankIndex).sort((a, b) => a - b)
  for (let i = 1; i < indices.length; i += 1) {
    if (indices[i] !== indices[i - 1] + 1) return false
  }
  return true
}

export function maxSameRankCount(icons) {
  const counts = new Map()
  for (const icon of icons) counts.set(icon.rank, (counts.get(icon.rank) || 0) + 1)
  return Math.max(0, ...counts.values())
}

export function allSameSuit(icons) {
  if (!icons.length) return false
  return icons.every(icon => icon.suit === icons[0].suit)
}

/**
 * 从遭遇牌库顶弃牌并检查指定数量的游戏图标；若牌库耗尽则将本次已弃牌暂放一边，
 * 把弃牌堆余牌洗回牌库后再继续抽取，最后把暂放卡放入弃牌堆。
 */
export function checkGameIcons(state, count, api = {}) {
  state.encounterDeck ||= []
  state.encounterDiscard ||= []
  const drawnCodes = []
  const icons = []
  let guard = 0
  while (icons.length < count && guard < 120) {
    guard += 1
    if (!state.encounterDeck.length) {
      if (!state.encounterDiscard.length) break
      state.encounterDeck = shuffleWith(api, state.encounterDiscard)
      state.encounterDiscard = []
    }
    const cardCode = state.encounterDeck.shift()
    if (!cardCode) break
    drawnCodes.push(cardCode)
    const icon = parseGameIcon(cardCode)
    if (icon) icons.push(icon)
  }
  state.encounterDiscard.push(...drawnCodes)
  return { drawnCodes, icons }
}

// ---------------------------------------------------------------------------
// 卡面数据与地点构造助手
// ---------------------------------------------------------------------------
export function printed(code) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Fortune and Folly card: ${code}`)
  return {
    code, originalCode: code,
    name: card.nameZh || card.name, nameEn: card.name,
    subname: card.subnameZh || card.subname || '', subnameEn: card.subname || '',
    text: card.textZh || card.text || '', textEn: card.text || '',
    backText: card.backTextZh || card.backText || '', backTextEn: card.backText || '',
    backName: card.backNameZh || card.backName || '', backNameEn: card.backName || '',
    type: card.type, traits: [...(card.traits || [])],
    ...(card.victory != null ? { victory: card.victory } : {}),
    ...(card.health != null ? { health: card.health } : {}),
    ...(card.fight != null ? { fight: card.fight } : {}),
    ...(card.evade != null ? { evade: card.evade } : {}),
    ...(card.shroud != null ? { shroud: card.shroud } : {}),
    ...(card.clues != null ? { clues: card.clues } : {}),
    ...(card.doom != null ? { doom: card.doom } : {}),
    ...(card.stage != null ? { stage: card.stage } : {}),
  }
}

export function location({ id, code, connections = [], symbol = null, links = [], extra = {} }) {
  const data = printed(code)
  const card = ALL_CARDS[code]
  const rawShroud = Number(card.shroud)
  return {
    ...data, id, code,
    shroud: Number.isFinite(rawShroud) && rawShroud >= 0 ? rawShroud : 0,
    ...(rawShroud < 0 ? { dynamicShroud: 'highestAlarm' } : {}),
    connections: [...connections],
    ...(symbol ? { symbols: { front: { symbol, links: [...links] } } } : {}),
    ...extra,
  }
}

export function stage(code, { number, doom = null } = {}) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Fortune and Folly stage: ${code}`)
  const data = printed(code)
  const threshold = Number(doom ?? card.doom)
  return {
    ...data,
    id: `${card.type}${code}`,
    type: card.type,
    stage: `${number ?? card.stage ?? 1}a`,
    reveal: { type: 'campaignRule' },
    ...(card.type === 'agenda' && Number.isFinite(threshold) ? { doomThreshold: threshold } : {}),
  }
}

export function connectionsFromSymbols(rows) {
  const bySymbol = new Map()
  for (const row of rows) {
    if (!row.symbol) continue
    if (!bySymbol.has(row.symbol)) bySymbol.set(row.symbol, [])
    bySymbol.get(row.symbol).push(row.id)
  }
  const connections = Object.fromEntries(rows.map(row => [row.id, new Set()]))
  for (const row of rows) {
    for (const link of row.links || []) {
      for (const target of bySymbol.get(link) || []) {
        if (target === row.id) continue
        connections[row.id].add(target)
        connections[target].add(row.id)
      }
    }
  }
  return Object.fromEntries(Object.entries(connections).map(([id, set]) => [id, [...set].sort()]))
}

export function buildLocationRows({ busyNight = false } = {}) {
  return Object.freeze([
    Object.freeze({ id: 'casinoFloor', code: busyNight ? '88009b' : '88009', symbol: 'circle', links: Object.freeze(['square', 'diamond']), extra: { resign: true } }),
    Object.freeze({ id: 'pokerTable', code: '88010', symbol: 'square', links: Object.freeze(['plus', 'circle']) }),
    Object.freeze({ id: 'rouletteWheel', code: '88011', symbol: 'triangle', links: Object.freeze(['diamond', 't', 'plus']) }),
    Object.freeze({ id: 'baccaratTable', code: '88012', symbol: 'plus', links: Object.freeze(['squiggle', 'square', 'triangle']) }),
    Object.freeze({ id: 'slotMachines', code: '88013', symbol: 'diamond', links: Object.freeze(['circle', 'triangle']) }),
    Object.freeze({ id: 'highRollersTable', code: busyNight ? '88014b' : '88014', symbol: 'squiggle', links: Object.freeze(['t', 'plus', 'hourglass']) }),
    Object.freeze({ id: 'casinoLounge', code: busyNight ? '88015b' : '88015', symbol: 't', links: Object.freeze(['triangle', 'squiggle', 'hourglass']) }),
    Object.freeze({ id: 'staffAccessHallway', code: '88016', symbol: 'hourglass', links: Object.freeze(['moon', 'equals', 'squiggle', 't']) }),
    Object.freeze({ id: 'securityOffice', code: '88017', symbol: 'moon', links: Object.freeze(['heart', 'hourglass', 'equals']) }),
    Object.freeze({ id: 'guardRoom', code: '88018', symbol: 'equals', links: Object.freeze(['hourglass', 'star', 'moon']) }),
    Object.freeze({ id: 'ownersOffice', code: '88019', symbol: 'heart', links: Object.freeze(['star', 'moon', 'droplet']) }),
    Object.freeze({ id: 'countingRoom', code: '88020', symbol: 'star', links: Object.freeze(['equals', 'heart', 'droplet']) }),
    Object.freeze({ id: 'vaultDoor', code: '88021', symbol: 'droplet', links: Object.freeze(['star', 'heart', 'trefoil']) }),
    Object.freeze({ id: 'relicRoom', code: '88022', symbol: 'trefoil', links: Object.freeze(['droplet']) }),
  ])
}

export function encounterDefinitions(codes) {
  const enemies = {}
  const treacheries = {}
  const storyAssets = {}
  for (const code of new Set(codes)) {
    const card = ALL_CARDS[code]
    if (!card) throw new RangeError(`Unknown Fortune and Folly encounter definition: ${code}`)
    const base = printed(code)
    if (card.type === 'enemy') {
      const keywords = String(card.text || '')
      enemies[code] = {
        ...base,
        fight: card.fight ?? null, evade: card.evade ?? null,
        health: card.health ?? null, damage: card.damage || 0, horror: card.horror || 0,
        ...(card.victory != null ? { victory: card.victory } : {}),
        ...Object.fromEntries(['Hunter', 'Aloof', 'Massive', 'Retaliate', 'Alert']
          .filter(keyword => new RegExp(`\\b${keyword}\\.`).test(keywords)).map(keyword => [keyword.toLowerCase(), true])),
        ...(PATROL_DIRECTION_BY_CODE[code] ? { patrol: PATROL_DIRECTION_BY_CODE[code] } : {}),
        elite: (card.traits || []).includes('Elite'),
      }
    } else if (card.type === 'treachery') {
      treacheries[code] = { ...base, entryRevelation: true, surge: /^Surge\./m.test(card.text || '') }
    } else if (card.type === 'asset' || card.type === 'story' || card.type === 'key') {
      storyAssets[code] = { ...base, global: true, ...(card.health != null ? { health: card.health } : {}) }
    }
  }
  return { enemies, treacheries, storyAssets }
}

export function identitiesFor(scenarioData) {
  const identity = value => ({ originalCode: value.originalCode || value.code, artCode: value.originalCode || value.code })
  return Object.fromEntries(['locations', 'enemies', 'treacheries', 'storyAssets', 'acts', 'agendas']
    .map(category => [category, Object.fromEntries(Object.values(scenarioData[category] || {})
      .map(value => [value.id || value.code, identity(value)]))]))
}

export function bindIdentities(scenarioData) {
  const identities = identitiesFor(scenarioData)
  bindScenarioIdentities(scenarioData, identities)
  return identities
}

// ---------------------------------------------------------------------------
// 通用运行时状态工具（警戒等级、巡逻、混乱标记、角色与任务读写）
// ---------------------------------------------------------------------------
export const codeOf = value => String(value?.originalCode || value?.code || '')
export const labelOf = code => ALL_CARDS[code]?.nameZh || ALL_CARDS[code]?.name || String(code || '')
export const activeInvestigators = state => (state?.investigators || []).filter(inv => inv && !inv.defeated && !inv.resigned)
export const investigatorCount = state => Number(state?.numInvestigators) || (state?.investigators || []).length || 1
export const isHardSide = state => state?.difficulty === 'hard' || state?.difficulty === 'expert'
export const flagsFor = state => (state.scenarioFlags ||= {})
export const fofOf = state => (flagsFor(state).fof || {})
export const setFof = (state, patch) => {
  flagsFor(state).fof = { ...fofOf(state), ...patch }
  return flagsFor(state).fof
}
export const locationOf = (state, id) => (state?.locations || []).find(item => item.id === id) || null
export const isCasinoEnemy = enemy => (enemy?.traits || []).some(trait => String(trait).toLowerCase() === 'casino')

export function shuffleWith(api, list) {
  if (typeof api?.shuffle === 'function') return api.shuffle([...list])
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

export const clampAlarm = value => Math.max(1, Math.min(10, Math.round(Number(value) || 1)))

export function getAlarmLevel(state, seatOrInv) {
  const seat = typeof seatOrInv === 'object' ? seatOrInv?.seat : seatOrInv
  const levels = fofOf(state).alarmLevels || {}
  if (seat != null && Object.hasOwn(levels, seat)) return clampAlarm(levels[seat])
  return clampAlarm(fofOf(state).alarmLevel ?? 1)
}

export function highestAlarmLevel(state, locationId = null) {
  const pool = (state?.investigators || []).filter(inv => inv && !inv.defeated && !inv.resigned
    && (!locationId || inv.location === locationId))
  if (!pool.length) return clampAlarm(fofOf(state).alarmLevel ?? 1)
  return Math.max(...pool.map(inv => getAlarmLevel(state, inv.seat)))
}

export function syncAloofByAlarm(state) {
  const forceAllLoseAloof = fofOf(state).exitPhase === true
  for (const enemy of state?.enemies || []) {
    if (!isCasinoEnemy(enemy)) continue
    if (forceAllLoseAloof) {
      enemy.aloof = false
      enemy.hunter = true
      continue
    }
    const baseAloof = Boolean((state?.scenario?.enemies?.[codeOf(enemy)])?.aloof)
    const highAlarmHere = (state?.investigators || []).some(inv =>
      inv && !inv.defeated && !inv.resigned && inv.location === enemy.location && getAlarmLevel(state, inv.seat) >= 6)
    enemy.aloof = baseAloof && !highAlarmHere
  }
  // 老板办公室（88019）隐藏值 = 此处调查员最高警戒等级
  const office = locationOf(state, 'ownersOffice')
  if (office) office.shroud = highestAlarmLevel(state, 'ownersOffice')
}

export function adjustAlarmLevel(state, seat, delta, api = {}) {
  const current = fofOf(state)
  const levels = { ...(current.alarmLevels || {}) }
  const before = clampAlarm(levels[seat] ?? 1)
  const after = clampAlarm(before + Number(delta || 0))
  levels[seat] = after
  const maxAlarm = Math.max(1, ...Object.values(levels).map(clampAlarm))
  setFof(state, { alarmLevels: levels, alarmLevel: maxAlarm })
  syncAloofByAlarm(state)
  if (after !== before) {
    const inv = (state?.investigators || []).find(item => item.seat === seat)
    const name = inv?.name || `席位 ${seat}`
    api?.info?.(`🚨 ${name} 的警戒等级变为 ${after}（原 ${before}）。`)
  }
  return after
}

export function encodeSeatMap(entries) {
  return Object.entries(entries || {})
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([seat, value]) => `${seat}:${value}`)
}

export function decodeSeatNumberMap(list) {
  const out = {}
  for (const raw of list || []) {
    const [seatText, valueText] = String(raw || '').split(':')
    const seat = Number(seatText)
    const value = Number(valueText)
    if (Number.isInteger(seat) && Number.isFinite(value)) out[seat] = value
  }
  return out
}

export function encodeSeatRoleList(rolesBySeat) {
  const list = []
  for (const [seat, codes] of Object.entries(rolesBySeat || {})) {
    for (const code of codes || []) list.push(`${seat}:${code}`)
  }
  return list
}

export function decodeSeatRoleList(list) {
  const out = {}
  for (const raw of list || []) {
    const [seatText, code] = String(raw || '').split(':')
    const seat = Number(seatText)
    if (!Number.isInteger(seat) || !code) continue
    out[seat] ||= []
    if (!out[seat].includes(code)) out[seat].push(code)
  }
  return out
}

export function rememberTask(state, taskKey, api = {}) {
  const current = fofOf(state)
  const tasks = new Set(current.completedTasks || [])
  if (tasks.has(taskKey)) return false
  tasks.add(taskKey)
  setFof(state, { completedTasks: [...tasks] })
  api?.info?.(`✅ 完成任务并记住：「${RECORD_LABELS[taskKey] || taskKey}」。`)
  return true
}

export function hasRememberedTask(state, taskKey) {
  return (fofOf(state).completedTasks || []).includes(taskKey)
}

export function patrolStep(state, enemy, api = {}) {
  if (!enemy || enemy.exhausted || enemy.engagedSeat != null) return false
  if (fofOf(state).exitPhase === true) return false
  const code = codeOf(enemy)
  const baseDir = enemy.patrolDirection || PATROL_DIRECTION_BY_CODE[code]
  if (!baseDir) return false
  const reversed = Boolean(enemy.reversePatrolThisTurn)
  const effectiveDir = reversed ? (baseDir === 'clockwise' ? 'counterclockwise' : 'clockwise') : baseDir
  const nextLoc = effectiveDir === 'clockwise' ? CLOCKWISE_LOCATION[enemy.location] : COUNTER_CLOCKWISE_LOCATION[enemy.location]
  delete enemy.reversePatrolThisTurn
  if (!nextLoc || !locationOf(state, nextLoc)) return false
  enemy.location = nextLoc
  if (SECURITY_PATROL_CODES.includes(code)) {
    for (const inv of activeInvestigators(state)) {
      if (inv.location === nextLoc) adjustAlarmLevel(state, inv.seat, 1, api)
    }
  }
  syncAloofByAlarm(state)
  return true
}

export function moveNearestEnemyToward(state, inv, api = {}) {
  if (!inv) return null
  const enemies = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.engagedSeat == null)
  if (!enemies.length) return null
  const here = locationOf(state, inv.location)
  const connected = new Set(here?.connections || [])
  const target = enemies.find(enemy => enemy.location === inv.location)
    || enemies.find(enemy => connected.has(enemy.location))
    || enemies[0]
  if (target.location === inv.location) return target
  if (connected.has(target.location)) {
    target.location = inv.location
  } else {
    const loc = locationOf(state, target.location)
    const step = (loc?.connections || []).find(id => id === inv.location || connected.has(id)) || loc?.connections?.[0]
    if (step) target.location = step
  }
  syncAloofByAlarm(state)
  api?.info?.(`👣 最近的敌人「${target.name || labelOf(codeOf(target))}」向 ${inv.name} 移动了一步。`)
  return target
}

// ---------------------------------------------------------------------------
// 共享混乱标记（88001 正反面：普通/困难）
// ---------------------------------------------------------------------------
export const TOKEN_MEANINGS = Object.freeze({
  standard: Object.freeze({
    skull: Object.freeze({ delta: 'ceil(alarm/2)', text: '-X（X 为你当前警戒等级的一半，向上取整）。' }),
    cultist: Object.freeze({ delta: 0, drawAnother: true, text: '再揭示一个混乱标记；若本次检定失败，你的警戒等级 +1。' }),
    tablet: Object.freeze({ delta: -3, text: '-3；若本次检定失败，最近的敌人向你移动一次。' }),
    elderthing: Object.freeze({ delta: -5, text: '-5；你可以改为让你的警戒等级 +1 来自动成功。' }),
  }),
  hard: Object.freeze({
    skull: Object.freeze({ delta: 'alarm', text: '-X（X 为你当前的警戒等级）。' }),
    cultist: Object.freeze({ delta: 0, drawAnother: true, text: '再揭示一个混乱标记；若本次检定失败，你的警戒等级 +1。' }),
    tablet: Object.freeze({ delta: -4, text: '-4；最近的敌人向你移动一次。' }),
    elderthing: Object.freeze({ delta: -6, text: '-6；你可以改为让你的警戒等级 +1 来自动成功。' }),
  }),
})

export function resolveFortuneChaosToken(state, inv, token) {
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  const alarm = getAlarmLevel(state, inv)
  if (face === 'skull') {
    return { delta: -(hard ? alarm : Math.ceil(alarm / 2)), drawAnother: false, onDraw: [], onFail: [] }
  }
  if (face === 'cultist') {
    return {
      delta: 0,
      drawAnother: true,
      onDraw: [],
      onFail: [{ type: 'scenarioToken', token: 'cultist', mode: 'raiseAlarm' }],
    }
  }
  if (face === 'tablet') {
    const effect = { type: 'scenarioToken', token: 'tablet', mode: 'nearestEnemyMoves' }
    return {
      delta: hard ? -4 : -3,
      drawAnother: false,
      onDraw: hard ? [effect] : [],
      onFail: hard ? [] : [effect],
    }
  }
  if (face === 'elderthing') {
    return {
      delta: hard ? -6 : -5,
      drawAnother: false,
      onDraw: [{ type: 'scenarioToken', token: 'elderthing', mode: 'alarmAutoSuccess' }],
      onFail: [],
    }
  }
  return null
}

export function applyFortuneTokenEffect(state, inv, effect = {}, api = {}) {
  const seat = inv?.seat ?? 0
  if (effect.mode === 'raiseAlarm') {
    adjustAlarmLevel(state, seat, 1, api)
    return true
  }
  if (effect.mode === 'nearestEnemyMoves') {
    moveNearestEnemyToward(state, inv, api)
    return true
  }
  if (effect.mode === 'alarmAutoSuccess') {
    const choice = typeof api?.choose === 'function'
      ? api.choose({
        kind: 'choice', source: 'fofElderThing', seat,
        prompt: '[elder_thing]：是否将你的警戒等级提高 1 级，改为本次技能检定自动成功？',
        options: [
          { id: 'skip', label: '保持常规结算（不提高警戒等级）' },
          { id: 'raiseAlarm', label: '警戒等级 +1 并自动成功' },
        ],
      })
      : 'skip'
    if (choice === 'raiseAlarm') {
      adjustAlarmLevel(state, seat, 1, api)
      if (typeof api?.passSkillTest === 'function') api.passSkillTest()
      api?.info?.(`[elder_thing]：${inv?.name || '调查员'} 提高 1 级警戒等级，本次检定自动成功。`)
    }
    return true
  }
  return false
}
