// 独立支线《时运与愚行》第二部分：正式劫案（fortuneAndFollyPartII · 88001 / 88023b）· 引擎钩子。
//
// 引擎读点：
//   preScenarioSetup / startLocation / setupLocations / locationPlaced / afterDeckSetup
//     （完整继承 Part I + Checkpoint 记录：警戒等级、角色卡老练面、已完成任务、已揭示地点、藏匿支援、时运泉源线索、休整毁灭）
//   actions / performAction（8 项劫案任务、进入员工通道/打开通风口、破解金库大门、揭示遗物室、夺取时运泉源、撤离）
//   actReveal（Act 2b 失控阿巴兰追击/落石；Act 3b 撤离结算 R1）
//   agendaReveal（Agenda 2b 异空间漫步者+洗入计划泡汤；Agenda 3b 时运不济；Agenda 4b 全员败退 R3）
//   checkObjectives / allResigned / enemyDefeated / enemyPhaseStart
//   resolveChaosToken / applyTokenEffect / tokenMeanings / resolution
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ABARRAN_UNLEASHED_CODE, ACT2_CODE, ACT3_CODE,
  AGENDA2_CODE, AGENDA3_CODE, AGENDA4_CODE,
  CASH_CART_CODE, CASINO_GUARD_CODES, DIMENSIONAL_SHAMBLER_CODE,
  FORTUNES_CHOSEN_CODES, FORTUNES_DISFAVOR_CODES, ISAMARA_CREW_CODE,
  PART1_TASK_KEYS, PART2_TASK_KEYS, PLAN_IN_SHAMBLES_DECK_CODES,
  PUBLIC_LOCATION_IDS, RESTRICTED_LOCATION_IDS, ROLE_UNPRACTICED_CODES,
  SECURITY_PATROL_CODES, TOKEN_MEANINGS, WELLSPRING_STABLE_CODE,
  activeInvestigators, adjustAlarmLevel, allSameSuit, applyFortuneTokenEffect,
  checkGameIcons, clampAlarm, codeOf, decodeSeatNumberMap, decodeSeatRoleList,
  encodeSeatMap, encodeSeatRoleList, fofOf, getAlarmLevel, hasRememberedTask,
  highestAlarmLevel, investigatorCount, isCasinoEnemy, isSequentialRanks,
  labelOf, locationOf, maxSameRankCount, patrolStep, rememberTask,
  resolveFortuneChaosToken, setFof, shuffleWith, syncAloofByAlarm,
} from '../../shared.js'
import {
  CHAPTER_ID, ENCOUNTER_DECK, LOCATIONS, SCENARIO_TEXT,
  SET_ASIDE_ALIASES, SET_ASIDE_LOCATION_IDS, SETUP_LOCATION_IDS, START_LOCATION,
} from './definition.js'

const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])
const recordOf = (state, key) => state?.campaign?.records?.[key]
const groupCluesAt = (state, locationId) => activeInvestigators(state)
  .filter(inv => inv.location === locationId)
  .reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
const groupResourcesAt = (state, locationId) => activeInvestigators(state)
  .filter(inv => inv.location === locationId)
  .reduce((sum, inv) => sum + (Number(inv.resources) || 0), 0)

function spendGroupCluesAt(state, locationId, required) {
  if (groupCluesAt(state, locationId) < required) return false
  let remaining = required
  for (const inv of activeInvestigators(state)) {
    if (inv.location !== locationId || remaining <= 0) continue
    const spend = Math.min(Number(inv.clues) || 0, remaining)
    inv.clues -= spend
    remaining -= spend
  }
  return remaining === 0
}

function spendGroupResourcesAt(state, locationId, required) {
  if (groupResourcesAt(state, locationId) < required) return false
  let remaining = required
  for (const inv of activeInvestigators(state)) {
    if (inv.location !== locationId || remaining <= 0) continue
    const spend = Math.min(Number(inv.resources) || 0, remaining)
    inv.resources -= spend
    remaining -= spend
  }
  return remaining === 0
}

function defaultRolesFor(state) {
  const seats = (state.investigators || []).map(inv => inv.seat)
  if (seats.length <= 1) {
    const seat = seats[0] ?? 0
    return { [seat]: ['88028', '88031'] }
  }
  const map = {}
  seats.forEach((seat, index) => {
    map[seat] = [ROLE_UNPRACTICED_CODES[index % ROLE_UNPRACTICED_CODES.length]]
  })
  return map
}

function spawnEnemyInstance(state, code, locationId, api = {}, extra = {}) {
  const existing = (state.enemies || []).find(enemy => codeOf(enemy) === code)
  if (existing) return existing
  if (typeof api?.spawn === 'function') {
    const spawned = api.spawn(code, locationId, extra)
    if (spawned) {
      Object.assign(spawned, extra)
      return spawned
    }
  }
  state.enemies ||= []
  const def = (state.scenario?.enemies || {})[code] || {}
  const enemy = {
    id: `${code}-${state.round || 1}-${state.enemies.length + 1}`,
    code,
    originalCode: code,
    name: labelOf(code),
    fight: def.fight ?? null,
    evade: def.evade ?? null,
    health: def.health ?? null,
    damage: def.damage || 0,
    horror: def.horror || 0,
    damageTaken: 0,
    doom: 0,
    location: locationId,
    engagedSeat: null,
    exhausted: false,
    aloof: Boolean(def.aloof),
    hunter: Boolean(def.hunter),
    traits: [...(def.traits || [])],
    ...extra,
  }
  state.enemies.push(enemy)
  return enemy
}

function completedHeistTaskCount(state) {
  const tasks = fofOf(state).completedTasks || []
  return PART2_TASK_KEYS.filter(key => tasks.includes(key)).length
}

function reduceWellspringClues(state, amount, api = {}) {
  const current = fofOf(state)
  if (current.relicRoomRevealed) return 0
  const before = Number(current.wellspringClues) || 0
  const after = Math.max(0, before - amount)
  setFof(state, { wellspringClues: after })
  if (after !== before) info(api, `🪙 时运泉源上的线索减少 ${before - after} 个（剩余 ${after}）。`)
  return after
}

function pullFromEncounterDeck(state, candidates) {
  state.encounterDeck ||= []
  const picked = candidates.find(code => state.encounterDeck.includes(code)) || candidates[0]
  const index = state.encounterDeck.indexOf(picked)
  if (index >= 0) state.encounterDeck.splice(index, 1)
  return picked
}

/** 揭示员工通道（88016）：生成失控的阿巴兰并将《时运选民》遭遇组洗入遭遇牌库。 */
export function revealStaffAccessHallway(state, api = {}) {
  const current = fofOf(state)
  const hallway = locationOf(state, 'staffAccessHallway')
  if (hallway) hallway.revealed = true
  if (current.fortunesChosenShuffled) return false
  spawnEnemyInstance(state, ABARRAN_UNLEASHED_CODE, 'ownersOffice', api, { aloof: false })
  state.encounterDeck ||= []
  state.encounterDiscard ||= []
  state.encounterDeck = shuffleWith(api, [
    ...state.encounterDeck,
    ...state.encounterDiscard,
    ...FORTUNES_CHOSEN_CODES,
  ])
  state.encounterDiscard = []
  setFof(state, { fortunesChosenShuffled: true, abarranSpawned: true })
  syncAloofByAlarm(state)
  info(api, '🚪 员工通道已揭示：失控的阿巴兰（88034b）现身于老板办公室，《时运选民》遭遇组与遭遇弃牌堆已洗入遭遇牌库！')
  return true
}

// ---------------------------------------------------------------------------
// 布置与跨章继承（Part I + Checkpoint → Part II）
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (fofOf(state).setup && fofOf(state).part === 2) return fofOf(state)
  const playedPartI = Boolean(recordOf(state, 'partICompleted'))
  const per = investigatorCount(state)
  const seats = (state.investigators || []).map(inv => inv.seat)
  const seatList = seats.length ? seats : [0]

  // 1. 继承警戒等级（含检查点降级）
  const recordedAlarms = decodeSeatNumberMap(recordOf(state, 'alarmLevelsBySeat'))
  const alarmReduction = Number(recordOf(state, 'checkpointAlarmReduction')) || 0
  const fallbackAlarm = playedPartI ? clampAlarm(recordOf(state, 'alarmLevel') ?? 1) : 1
  const alarmLevels = {}
  for (const seat of seatList) {
    const raw = playedPartI ? (recordedAlarms[seat] ?? fallbackAlarm) : 1
    alarmLevels[seat] = clampAlarm(raw - alarmReduction)
  }
  const maxAlarm = Math.max(1, ...Object.values(alarmLevels))

  // 2. 继承角色卡分配与老练面升级
  const recordedRoles = decodeSeatRoleList(recordOf(state, 'assignedRolesBySeat'))
  const practicedSet = new Set(recordOf(state, 'practicedRoles') || [])
  let rolesBySeat
  if (playedPartI && Object.keys(recordedRoles).length) {
    rolesBySeat = {}
    for (const [seatKey, codes] of Object.entries(recordedRoles)) {
      rolesBySeat[Number(seatKey)] = codes.map(code => {
        const practicedCode = code.endsWith('b') ? code : `${code}b`
        return practicedSet.has(practicedCode) ? practicedCode : code
      })
    }
  } else {
    rolesBySeat = defaultRolesFor(state)
  }

  // 3. 继承第一部分筹备任务与已查明地点
  const completedTasks = playedPartI
    ? [...new Set([
      ...(recordOf(state, 'completedTasks') || []),
      ...PART1_TASK_KEYS.filter(key => Boolean(recordOf(state, key))),
    ])]
    : []
  const inspectedRooms = [...new Set(recordOf(state, 'inspectedRooms') || [])]

  // 4. 继承时运泉源线索与藏匿支援
  const recordedWellspring = Number(recordOf(state, 'wellspringClues'))
  const wellspringClues = playedPartI && Number.isFinite(recordedWellspring) ? Math.max(0, recordedWellspring) : 7 * per
  const stashedCards = [...(recordOf(state, 'stashedCards') || [])]
  const needRest = playedPartI && Boolean(recordOf(state, 'investigatorsNeedTimeToRest'))

  const convincedIsamara = completedTasks.includes('convincedIsamaraToParticipateInTheHeist')
  const cleanedOut = completedTasks.includes('cleanedOutTheHouse')

  const setup = {
    setup: true,
    part: 2,
    playedPartI,
    skippedPartI: !playedPartI,
    alarmLevel: maxAlarm,
    alarmLevels,
    rolesBySeat,
    roleExhausted: {},
    completedTasks,
    inspectedRooms,
    wellspringClues,
    wellspringControllerSeat: null,
    stashedCards,
    stashDelivered: false,
    needRest,
    restDoomPlaced: false,
    isamaraInPlay: convincedIsamara,
    isamaraLocation: convincedIsamara ? 'casinoLounge' : null,
    isamaraControllerSeat: null,
    isamaraSongUsed: false,
    cashCartInPlay: cleanedOut,
    cashCartLocation: cleanedOut ? 'highRollersTable' : null,
    cashCartDamage: 0,
    ventOpen: false,
    packageDeliveredUsed: false,
    packageEnemyId: null,
    fortunesChosenShuffled: false,
    planInShamblesShuffled: false,
    abarranSpawned: false,
    abarranDefeated: false,
    activeDisfavor: null,
    vaultUnlocked: false,
    relicRoomRevealed: false,
    exitPhase: false,
  }
  setFof(state, setup)
  info(api, `💎 时运与愚行（第二部分）：${playedPartI ? '继承第一部分记录' : '独立跳过第一部分'}；`
    + `警戒等级 ${maxAlarm}；时运泉源线索 ${wellspringClues}；继承任务 ${completedTasks.length} 项。`)
  return fofOf(state)
}

export function preScenarioSetup(state, events, helperOrApi = {}) {
  void events
  const api = helperOrApi?.api || helperOrApi || {}
  return prepareScenario(state, api)
}

export function startLocation() {
  return START_LOCATION
}

export function setupLocations(state, events, helper = {}) {
  void events
  const api = helper?.api || {}
  prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATION_IDS]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  info(api, `💎 第二部分布置：全部 14 张赌场与禁区地点入场；遭遇牌库 ${state.encounterDeck.length} 张。`)
  return [...SETUP_LOCATION_IDS]
}

export function locationPlaced(state, location, api = {}, seat = null) {
  void api
  void seat
  if (!location) return
  const isPublic = PUBLIC_LOCATION_IDS.includes(location.id)
  location.revealed = isPublic
  const card = ALL_CARDS[codeOf(location)] || {}
  const perPlayer = Number(location.cluesPerInvestigator)
  if (Number.isFinite(perPlayer)) location.clues = perPlayer * investigatorCount(state)
  else if (Number.isFinite(Number(card.clues))) location.clues = Number(card.clues) * investigatorCount(state)
}

export function afterDeckSetup(state, events = null, helper = {}) {
  void events
  const api = helper?.api || {}
  const current = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside ||= [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations ||= [...SET_ASIDE_LOCATION_IDS]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]

  // 1. 交付第一部分藏匿在赌场大厅下方的支援到手牌
  if (!current.stashDelivered && (current.stashedCards || []).length) {
    for (const entry of current.stashedCards) {
      const [seatText, code] = String(entry).split(':')
      const seat = Number(seatText)
      const inv = (state.investigators || []).find(item => item.seat === seat)
      if (!inv || !code) continue
      inv.hand ||= []
      if (!inv.hand.includes(code)) {
        const deckIdx = (inv.deck || []).indexOf(code)
        if (deckIdx >= 0) inv.deck.splice(deckIdx, 1)
        inv.hand.push(code)
      }
    }
    setFof(state, { stashDelivered: true })
    info(api, `🎒 已将第一部分藏匿的 ${current.stashedCards.length} 张支援加入起始手牌。`)
  }

  // 2. 若调查员需要时间休整，议程 2a 放置 1 个毁灭标记
  if (current.needRest && !current.restDoomPlaced) {
    state.doom = (Number(state.doom) || 0) + 1
    setFof(state, { restDoomPlaced: true })
    info(api, '⏳ 调查员需要时间休整：在议程 2a 上放置 1 个毁灭标记。')
  }

  // 3. 从遭遇牌库生成 1 名赌场警卫（高注赌桌）与 1 名巡逻保全（赌场交谊厅）
  if (!(state.enemies || []).some(enemy => CASINO_GUARD_CODES.includes(codeOf(enemy)))) {
    const guardCode = pullFromEncounterDeck(state, CASINO_GUARD_CODES)
    spawnEnemyInstance(state, guardCode, 'highRollersTable', api, { aloof: true })
  }
  if (!(state.enemies || []).some(enemy => SECURITY_PATROL_CODES.includes(codeOf(enemy)))) {
    const patrolCode = pullFromEncounterDeck(state, SECURITY_PATROL_CODES)
    spawnEnemyInstance(state, patrolCode, 'casinoLounge', api, { aloof: true })
  }

  syncAloofByAlarm(state)
  info(api, '💎 第二部分准备就绪：赌场警卫位于高注赌桌，巡逻保全位于赌场交谊厅，金库大门与遗物室已就位。')
  return {
    alarmLevel: fofOf(state).alarmLevel,
    wellspringClues: fofOf(state).wellspringClues,
    rolesBySeat: clone(fofOf(state).rolesBySeat),
    completedTasks: [...(fofOf(state).completedTasks || [])],
  }
}

/** 单测/直调入口（不经大厅）。 */
export function setupScenario(state, api = {}) {
  state.locations = []
  state.enemies = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.fof
  const report = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATION_IDS]
  for (const id of SETUP_LOCATION_IDS) {
    const instance = { ...clone(LOCATIONS[id]), clues: 0, revealed: PUBLIC_LOCATION_IDS.includes(id), connections: [...LOCATIONS[id].connections] }
    state.locations.push(instance)
    locationPlaced(state, instance, api)
  }
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = START_LOCATION
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(location => location.id) }
}

// ---------------------------------------------------------------------------
// 行动（进入禁区、8 项劫案任务、金库大门、遗物室、夺取时运泉源）
// ---------------------------------------------------------------------------
export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = fofOf(state)
  const here = locationOf(state, inv.location)
  const per = investigatorCount(state)
  const resources = Number(inv.resources) || 0

  // 进入员工通道（从高注赌桌或赌场交谊厅支付 4×P 线索）
  if ((inv.location === 'highRollersTable' || inv.location === 'casinoLounge') && !current.fortunesChosenShuffled) {
    const cost = 4 * per
    moves.push({
      action: 'scenarioAction', rule: 'fofEnterStaffHallway', locationId: inv.location, actions: 1,
      label: `潜入员工通道：团队支付 ${cost} 个线索，揭示员工通道并进入员工禁区`,
      reason: groupCluesAt(state, inv.location) >= cost ? null : `同地点团队需要 ${cost} 个线索`,
    })
  }

  // 赌场交谊厅（繁忙之夜）：若找到通风管道，花 2×P 线索直通守卫室并揭示员工通道
  if (inv.location === 'casinoLounge' && hasRememberedTask(state, 'foundAVent') && !current.ventOpen) {
    const cost = 2 * per
    moves.push({
      action: 'scenarioAction', rule: 'fofOpenVent', locationId: 'casinoLounge', actions: 1,
      label: `开启通风管道：团队支付 ${cost} 个线索，移动到守卫室并揭示员工通道`,
      reason: groupCluesAt(state, 'casinoLounge') >= cost ? null : `同地点团队需要 ${cost} 个线索`,
    })
  }

  // 劫案任务 1：高注赌桌（繁忙之夜）赢得教徒徽章（wonACultistMedallion）
  if (inv.location === 'highRollersTable') {
    moves.push({
      action: 'scenarioAction', rule: 'fofHeistHighRollers', locationId: 'highRollersTable', actions: 1,
      label: '高注赌桌：花费 4 资源检查 5 张游戏图标，赢牌得 8 资源并记住「赢得教徒徽章」',
      reason: resources >= 4 ? null : '需要 4 点资源',
    })
  }

  // 劫案任务 2：监控室掌握员工巡逻规律（observedTheStaff）
  if (inv.location === 'securityOffice' && !hasRememberedTask(state, 'observedTheStaff')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofObserveStaff', locationId: 'securityOffice', actions: 1,
      label: '监控室：弃遭遇牌库顶 1–3 张，若匹配在场敌人点数则记住「掌握员工巡逻规律」',
      reason: null,
    })
  }

  // 劫案任务 3：老板办公室发现阿巴兰的印记（foundAbarransSigil）
  if (inv.location === 'ownersOffice' && !hasRememberedTask(state, 'foundAbarransSigil')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofFindAbarransSigil', locationId: 'ownersOffice', actions: 1,
      label: '搜查老板办公室：无剩余线索时记住「发现阿巴兰的印记」',
      reason: (Number(here?.clues) || 0) === 0 ? null : '老板办公室仍有线索',
    })
  }

  // 劫案任务 4：会计室获取金库蓝图（obtainedASchematic）
  if (inv.location === 'countingRoom' && !hasRememberedTask(state, 'obtainedASchematic')) {
    const cost = (hasRememberedTask(state, 'foundAVent') ? 5 : 10) * per
    moves.push({
      action: 'scenarioAction', rule: 'fofObtainSchematic', locationId: 'countingRoom', actions: 1,
      label: `会计室：团队支付 ${cost} 点资源，记住「获取金库蓝图」`,
      reason: groupResourcesAt(state, 'countingRoom') >= cost ? null : `同地点团队需要 ${cost} 点资源`,
    })
  }

  // 劫案任务 5：守卫室假扮赌场警卫（impersonatedAGuard）
  if (inv.location === 'guardRoom' && !hasRememberedTask(state, 'impersonatedAGuard')) {
    const noEnemies = !(state.enemies || []).some(enemy => !enemy.defeated && enemy.location === 'guardRoom')
    const noClues = (Number(here?.clues) || 0) === 0
    const hasUniform = hasRememberedTask(state, 'obtainedAnEmployeeUniform')
    moves.push({
      action: 'scenarioAction', rule: 'fofImpersonateGuard', locationId: 'guardRoom', actions: 1,
      label: '守卫室：无敌人无线索且已取得员工制服时，记住「假扮赌场警卫」',
      reason: (noEnemies && noClues && hasUniform) ? null : (!hasUniform ? '尚未取得员工制服' : (!noEnemies ? '守卫室仍有敌人' : '守卫室仍有线索')),
    })
  }

  // 劫案任务 6：现金推车始终隐蔽行踪（stayedOutOfSight）
  if (current.cashCartInPlay && inv.location === current.cashCartLocation && !hasRememberedTask(state, 'stayedOutOfSight')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofUseCashCart', locationId: inv.location, actions: 0,
      label: `躲进现金推车：对推车造成 1 点伤害避开敌人（累计 3 伤后记住「始终隐蔽行踪」，当前 ${current.cashCartDamage}/3）`,
      reason: null,
    })
  }

  // 劫案任务 7：赌场大厅投递诱饵包裹（deliveredADecoyPackage）
  if (inv.location === 'casinoFloor' && !current.packageDeliveredUsed
    && hasRememberedTask(state, 'impersonatedAHighRoller')) {
    const okAlarm = getAlarmLevel(state, inv.seat) <= 6
    moves.push({
      action: 'scenarioAction', rule: 'fofDeliverPackage', locationId: 'casinoFloor', actions: 1,
      label: '投递诱饵包裹：警戒 ≤6 时花费 2 资源安排赌场人员送货至金库大门，记住「投递诱饵包裹」',
      reason: (okAlarm && resources >= 2) ? null : (!okAlarm ? '警戒等级需 ≤6' : '需要 2 点资源'),
    })
  }

  // 劫案任务 8：伊萨玛拉歌声迷住守卫（isamaraMesmerizedTheGuardsWithHerSong）
  if (current.isamaraInPlay && !current.isamaraSongUsed) {
    if (current.isamaraControllerSeat == null && inv.location === current.isamaraLocation) {
      moves.push({
        action: 'scenarioAction', rule: 'fofRecruitIsamara', locationId: inv.location, actions: 1,
        label: '与伊萨玛拉会合：谈判并控制伊萨玛拉·奥多涅斯（88032b）',
        reason: null,
      })
    } else if (current.isamaraControllerSeat === inv.seat) {
      moves.push({
        action: 'scenarioAction', rule: 'fofIsamaraSong', locationId: inv.location, actions: 1,
        label: '伊萨玛拉献唱：自动躲避同地点全部赌场敌人；若在禁区躲避 ≥1 名敌人则记住「伊萨玛拉的歌声迷住了守卫」',
        reason: null,
      })
    }
  }

  // 解锁并进入金库大门（88021）：需要至少完成 4 项劫案任务
  const taskCount = completedHeistTaskCount(state)
  if ((inv.location === 'ownersOffice' || inv.location === 'countingRoom') && !current.vaultUnlocked) {
    moves.push({
      action: 'scenarioAction', rule: 'fofEnterVaultDoor', locationId: inv.location, actions: 1,
      label: `解锁并进入金库大门（需完成至少 4 项劫案任务，当前 ${taskCount}/4）`,
      reason: taskCount >= 4 ? null : `仅完成 ${taskCount}/4 项劫案任务`,
    })
  }

  // 在金库大门（88021）揭示遗物室（88022）
  if (inv.location === 'vaultDoor' && !current.relicRoomRevealed) {
    const cost = 4 * per
    moves.push({
      action: 'scenarioAction', rule: 'fofUnlockRelicRoom', locationId: 'vaultDoor', actions: 1,
      label: `打开遗物室：意志或敏捷检定(4)并由团队支付 ${cost} 个线索，揭示遗物室并将时运泉源线索移至遗物室`,
      reason: groupCluesAt(state, 'vaultDoor') >= cost ? null : `金库大门处团队需要 ${cost} 个线索`,
    })
  }

  // 在遗物室（88022）夺取时运泉源（88045）
  if (inv.location === 'relicRoom' && current.relicRoomRevealed && current.wellspringControllerSeat == null) {
    const clear = (Number(here?.clues) || 0) === 0
    moves.push({
      action: 'scenarioAction', rule: 'fofTakeWellspring', locationId: 'relicRoom', actions: 1,
      label: '夺取时运泉源：遗物室无线索时控制「时运泉源（88045）」并推进幕 2',
      reason: clear ? null : `遗物室仍有 ${here?.clues || 0} 个线索`,
    })
  }

  return moves
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const current = fofOf(state)
  const per = investigatorCount(state)

  if (move.rule === 'fofEnterStaffHallway') {
    const cost = 4 * per
    if (!spendGroupCluesAt(state, inv.location, cost)) return false
    revealStaffAccessHallway(state, api)
    inv.location = 'staffAccessHallway'
    info(api, `🚪 ${inv.name} 进入员工通道。`)
    return true
  }

  if (move.rule === 'fofOpenVent') {
    const cost = 2 * per
    if (!hasRememberedTask(state, 'foundAVent') || !spendGroupCluesAt(state, 'casinoLounge', cost)) return false
    const lounge = locationOf(state, 'casinoLounge')
    const guardRoom = locationOf(state, 'guardRoom')
    if (lounge && !lounge.connections.includes('guardRoom')) lounge.connections.push('guardRoom')
    if (guardRoom) {
      guardRoom.revealed = true
      if (!guardRoom.connections.includes('casinoLounge')) guardRoom.connections.push('casinoLounge')
    }
    inv.location = 'guardRoom'
    setFof(state, { ventOpen: true })
    revealStaffAccessHallway(state, api)
    info(api, `💨 ${inv.name} 开启通风管道直通守卫室！`)
    return true
  }

  if (move.rule === 'fofHeistHighRollers') {
    if ((Number(inv.resources) || 0) < 4) return false
    inv.resources -= 4
    const { icons } = checkGameIcons(state, 5, api)
    const won = move.forceWin === true || allSameSuit(icons) || isSequentialRanks(icons) || maxSameRankCount(icons) >= 4
    if (won) {
      inv.resources += 8
      rememberTask(state, 'wonACultistMedallion', api)
      reduceWellspringClues(state, 2, api)
    } else {
      reduceWellspringClues(state, 1, api)
    }
    info(api, `💎 高注赌桌（繁忙之夜）：翻出 ${icons.map(i => i.symbol).join(' ')}，${won ? '赢得 8 资源与教徒徽章！' : '未中大奖。'}`)
    return true
  }

  if (move.rule === 'fofObserveStaff') {
    const count = Math.max(1, Math.min(3, Number(move.count) || 2))
    const { icons } = checkGameIcons(state, count, api)
    const enemyRanks = new Set((state.enemies || []).map(enemy => {
      const m = String(ALL_CARDS[codeOf(enemy)]?.text || '').match(/[♥♦♣♠]\s*(10|[4-9JQKA])\b/)
      return m ? m[1] : null
    }).filter(Boolean))
    const matched = move.forceMatch === true || icons.some(icon => enemyRanks.has(icon.rank))
    if (matched) rememberTask(state, 'observedTheStaff', api)
    else info(api, `📹 监控室翻出 ${icons.map(i => i.symbol).join(' ')}，未匹配到在场敌人点数。`)
    return true
  }

  if (move.rule === 'fofFindAbarransSigil') {
    const office = locationOf(state, 'ownersOffice')
    if ((Number(office?.clues) || 0) > 0) return false
    rememberTask(state, 'foundAbarransSigil', api)
    return true
  }

  if (move.rule === 'fofObtainSchematic') {
    const cost = (hasRememberedTask(state, 'foundAVent') ? 5 : 10) * per
    if (!spendGroupResourcesAt(state, 'countingRoom', cost)) return false
    rememberTask(state, 'obtainedASchematic', api)
    return true
  }

  if (move.rule === 'fofImpersonateGuard') {
    const guardRoom = locationOf(state, 'guardRoom')
    const noEnemies = !(state.enemies || []).some(enemy => !enemy.defeated && enemy.location === 'guardRoom')
    if (!noEnemies || (Number(guardRoom?.clues) || 0) > 0 || !hasRememberedTask(state, 'obtainedAnEmployeeUniform')) return false
    rememberTask(state, 'impersonatedAGuard', api)
    return true
  }

  if (move.rule === 'fofUseCashCart') {
    if (!current.cashCartInPlay) return false
    const nextDamage = (Number(current.cashCartDamage) || 0) + 1
    if (nextDamage >= 3) {
      setFof(state, { cashCartDamage: 3, cashCartInPlay: false, cashCartLocation: null })
      rememberTask(state, 'stayedOutOfSight', api)
      info(api, '🛒 现金推车被摧毁并移出游戏，你们成功隐藏了行踪。')
    } else {
      setFof(state, { cashCartDamage: nextDamage })
      info(api, `🛒 躲入现金推车避开敌人交战（推车伤害 ${nextDamage}/3）。`)
    }
    return true
  }

  if (move.rule === 'fofDeliverPackage') {
    if (!hasRememberedTask(state, 'impersonatedAHighRoller') || getAlarmLevel(state, inv.seat) > 6 || (Number(inv.resources) || 0) < 2) {
      return false
    }
    inv.resources -= 2
    setFof(state, { packageDeliveredUsed: true })
    rememberTask(state, 'deliveredADecoyPackage', api)
    info(api, '📦 诱饵包裹已交由赌场员工送抵金库大门。')
    return true
  }

  if (move.rule === 'fofRecruitIsamara') {
    if (!current.isamaraInPlay || inv.location !== current.isamaraLocation) return false
    setFof(state, { isamaraControllerSeat: inv.seat })
    info(api, `🎤 ${inv.name} 与伊萨玛拉·奥多涅斯会合并获得其控制权。`)
    return true
  }

  if (move.rule === 'fofIsamaraSong') {
    if (!current.isamaraInPlay || current.isamaraControllerSeat !== inv.seat || current.isamaraSongUsed) return false
    const evaded = (state.enemies || []).filter(enemy => !enemy.defeated && isCasinoEnemy(enemy) && enemy.location === inv.location)
    for (const enemy of evaded) {
      enemy.exhausted = true
      enemy.engagedSeat = null
    }
    setFof(state, { isamaraSongUsed: true })
    if (RESTRICTED_LOCATION_IDS.includes(inv.location) && evaded.length >= 1) {
      rememberTask(state, 'isamaraMesmerizedTheGuardsWithHerSong', api)
    }
    info(api, `🎶 伊萨玛拉的歌声自动躲避了 ${evaded.length} 名赌场敌人！`)
    return true
  }

  if (move.rule === 'fofEnterVaultDoor') {
    if (completedHeistTaskCount(state) < 4) return false
    const vault = locationOf(state, 'vaultDoor')
    if (vault) vault.revealed = true
    inv.location = 'vaultDoor'
    setFof(state, { vaultUnlocked: true })
    info(api, `🔐 已完成 ${completedHeistTaskCount(state)} 项劫案任务，金库大门解锁，${inv.name} 进入金库大门！`)
    return true
  }

  if (move.rule === 'fofUnlockRelicRoom') {
    const cost = 4 * per
    if (groupCluesAt(state, 'vaultDoor') < cost) return false
    if (!hasRememberedTask(state, 'foundAbarransSigil')) {
      inv.damage = (Number(inv.damage) || 0) + 1
      inv.horror = (Number(inv.horror) || 0) + 1
    }
    const onDone = result => {
      if (!result?.success) {
        info(api, `🔒 ${inv.name} 未能破解遗物室封印。`)
        return
      }
      if (!spendGroupCluesAt(state, 'vaultDoor', cost)) return
      const relic = locationOf(state, 'relicRoom')
      const moved = Number(fofOf(state).wellspringClues) || 0
      if (relic) {
        relic.revealed = true
        relic.clues = (Number(relic.clues) || 0) + moved
      }
      setFof(state, { relicRoomRevealed: true, wellspringClues: 0 })
      info(api, `🏛️ 遗物室已揭示！时运泉源上的 ${moved} 个线索全部移至遗物室（当前共 ${relic?.clues || 0} 线索）。`)
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'agility', 4, onDone, 0, { code: '88022', name: '开启遗物室' })
    else onDone({ success: true })
    return true
  }

  if (move.rule === 'fofTakeWellspring') {
    const relic = locationOf(state, 'relicRoom')
    if (!current.relicRoomRevealed || (Number(relic?.clues) || 0) > 0) return false
    setFof(state, { wellspringControllerSeat: inv.seat })
    info(api, `🪙 ${inv.name} 夺取了「时运泉源（${WELLSPRING_STABLE_CODE}）」！`)
    if (currentActCode(state) === ACT2_CODE) safeCall(api, 'advanceAct')
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 幕 / 议程推进与敌人阶段
// ---------------------------------------------------------------------------
export function enemyPhaseStart(state, api = {}) {
  for (const inv of activeInvestigators(state)) {
    const readyCasinoHere = (state.enemies || []).some(enemy =>
      !enemy.defeated && !enemy.exhausted && isCasinoEnemy(enemy) && enemy.location === inv.location)
    if (readyCasinoHere) adjustAlarmLevel(state, inv.seat, 1, api)
  }
  for (const enemy of state.enemies || []) {
    if (!enemy.defeated) patrolStep(state, enemy, api)
  }
  setFof(state, { roleExhausted: {} })
  syncAloofByAlarm(state)
}

export function enemyDefeated(state, enemy, api = {}) {
  if (!enemy) return false
  if (codeOf(enemy) === ABARRAN_UNLEASHED_CODE) {
    setFof(state, { abarranDefeated: true })
    info(api, '💥 失控的阿巴兰被击败并进入胜利区。')
  }
  if (!isCasinoEnemy(enemy)) return false
  const seat = enemy.engagedSeat ?? activeInvestigators(state)[0]?.seat ?? 0
  adjustAlarmLevel(state, seat, 1, api)
  return true
}

export function actReveal(state, act, api = {}) {
  const code = codeOf(act)
  if (code === ACT2_CODE) {
    const abarran = (state.enemies || []).find(enemy => codeOf(enemy) === ABARRAN_UNLEASHED_CODE && !enemy.defeated)
    if (abarran) {
      abarran.location = 'relicRoom'
      info(api, '🔥 幕 2 背面「夺得遗物」：失控的阿巴兰暴怒地冲入遗物室！全员进入撤离阶段！')
    } else if (fofOf(state).abarranDefeated) {
      for (const inv of activeInvestigators(state)) {
        if (typeof api?.test === 'function') {
          api.test(inv.seat, 'agility', 3, res => {
            if (!res?.success) inv.damage = (Number(inv.damage) || 0) + 2
          }, 0, { code: ACT2_CODE, name: '塌落的钢制天花板' })
        }
      }
      info(api, '🔥 幕 2 背面「夺得遗物」：垂死的阿巴兰按下机关，钢制天花板轰然坠落！')
    }
    setFof(state, { exitPhase: true })
    syncAloofByAlarm(state)
    return true
  }
  if (code === ACT3_CODE) {
    for (const inv of state.investigators || []) {
      if (!inv.resigned && !inv.defeated) {
        inv.defeated = true
        safeCall(api, 'addTrauma', inv.seat, 'physical', 1)
      }
    }
    info(api, '🎉 幕 3 背面「重获自由」：携带时运泉源的调查员成功撤离！（→ 结局 1）')
    safeCall(api, 'finish', 'resolution1')
    return true
  }
  return false
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)
  if (code === AGENDA2_CODE) {
    spawnEnemyInstance(state, DIMENSIONAL_SHAMBLER_CODE, 'rouletteWheel', api, { hunter: true })
    if (!fofOf(state).planInShamblesShuffled) {
      state.encounterDeck ||= []
      state.encounterDiscard ||= []
      state.encounterDeck = shuffleWith(api, [
        ...state.encounterDeck,
        ...state.encounterDiscard,
        ...PLAN_IN_SHAMBLES_DECK_CODES,
      ])
      state.encounterDiscard = []
      setFof(state, { planInShamblesShuffled: true })
    }
    for (const inv of activeInvestigators(state)) adjustAlarmLevel(state, inv.seat, 1, api)
    info(api, '🌀 议程 2 背面「虚张声势被识破」：异空间漫步者（88048）现身于轮盘赌桌，《计划泡汤》遭遇组已洗入遭遇牌库，全员警戒 +1！')
    return true
  }
  if (code === AGENDA3_CODE) {
    const picked = shuffleWith(api, [...FORTUNES_DISFAVOR_CODES])[0]
    setFof(state, { activeDisfavor: picked })
    for (const inv of activeInvestigators(state)) adjustAlarmLevel(state, inv.seat, 1, api)
    info(api, `⚡ 议程 3 背面「意外混乱」：触发时运不济事件（${picked}），全员警戒 +1！`)
    return true
  }
  if (code === AGENDA4_CODE) {
    for (const inv of state.investigators || []) {
      if (!inv.resigned && !inv.defeated) {
        inv.defeated = true
        safeCall(api, 'addTrauma', inv.seat, 'physical', 1)
      }
    }
    info(api, '☠️ 议程 4 背面「倾家荡产」：未能撤退的调查员全部被击败并承受 1 点肉体创伤。（→ 结局 3）')
    safeCall(api, 'finish', 'resolution3')
    return true
  }
  return false
}

export function checkObjectives(state, api = {}) {
  const act = currentActCode(state)
  const current = fofOf(state)
  if (act === ACT2_CODE && current.wellspringControllerSeat != null) {
    info(api, '🪙 有调查员已控制时运泉源。（推进幕 2）')
    safeCall(api, 'advanceAct')
    return true
  }
  if (act === ACT3_CODE && current.wellspringControllerSeat != null) {
    const bearer = (state.investigators || []).find(inv => inv.seat === current.wellspringControllerSeat)
    if (bearer?.resigned) {
      info(api, '🚪 携带时运泉源的调查员已成功撤离！（推进幕 3）')
      safeCall(api, 'advanceAct')
      return true
    }
  }
  return false
}

export function allResigned(state, api = {}) {
  const current = fofOf(state)
  if (current.wellspringControllerSeat != null) {
    const bearer = (state.investigators || []).find(inv => inv.seat === current.wellspringControllerSeat)
    if (bearer?.resigned) {
      if (currentActCode(state) === ACT3_CODE) {
        safeCall(api, 'advanceAct')
        return true
      }
      safeCall(api, 'finish', 'resolution1')
      return true
    }
  }
  safeCall(api, 'finish', 'resolution2')
  return true
}

// ---------------------------------------------------------------------------
// 混乱标记与结局结算
// ---------------------------------------------------------------------------
export function resolveChaosToken(state, inv, token) {
  return resolveFortuneChaosToken(state, inv, token)
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  return applyFortuneTokenEffect(state, inv, effect, api)
}

export function tokenMeanings() {
  return TOKEN_MEANINGS
}

export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const current = fofOf(state)
  const anyResigned = (state.investigators || []).some(inv => inv.resigned)
  const finalKey = String(key) === 'noResolution'
    ? (anyResigned ? 'resolution2' : 'resolution3')
    : String(key)

  const rawHeistTasks = completedHeistTaskCount(state)
  const effectiveTasks = rawHeistTasks + (current.skippedPartI ? 2 : 0)
  const bonusXp = Math.max(0, effectiveTasks - 4)
  const isamaraAlive = Boolean(current.isamaraInPlay)
  const allTasks = [...new Set(current.completedTasks || [])]
  const alarmLevels = current.alarmLevels || { 0: clampAlarm(current.alarmLevel ?? 1) }
  const maxAlarm = Math.max(1, ...Object.values(alarmLevels).map(clampAlarm))

  const recordPatch = {
    alarmLevel: maxAlarm,
    alarmLevelsBySeat: encodeSeatMap(alarmLevels),
    completedTasks: allTasks,
    assignedRolesBySeat: encodeSeatRoleList(current.rolesBySeat || {}),
    theVentIsOpen: Boolean(current.ventOpen),
    heistTasksCompleted: effectiveTasks,
    isamaraInPlayAtEnd: isamaraAlive,
    theCellMeddledInAbarransAffairs: true,
    stoleTheWellspringOfFortune: finalKey === 'resolution1',
    escapedWithoutWellspring: finalKey === 'resolution2',
    abarranRetainedTheWellspring: finalKey !== 'resolution1',
    fortunesChosenBoundWithBadLuck: finalKey !== 'resolution1',
    wellspringBearer: finalKey === 'resolution1'
      ? `seat:${current.wellspringControllerSeat ?? 0}`
      : ABARRAN_UNLEASHED_CODE,
  }
  for (const taskKey of PART2_TASK_KEYS) {
    recordPatch[taskKey] = allTasks.includes(taskKey)
  }

  const effects = [{ record: recordPatch }]
  info(infoApi, finalKey === 'resolution1'
    ? `🏆 第二部分结局 1：成功窃取时运泉源！完成劫案任务 ${effectiveTasks} 项（额外 +${bonusXp} XP），进入奖励结算。`
    : finalKey === 'resolution2'
      ? `🏃 第二部分结局 2：逃离赌场但未夺得时运泉源，时运选民施加厄运；完成任务 ${effectiveTasks} 项（额外 +${bonusXp} XP）。`
      : `🌑 第二部分结局 3：行动失利，阿巴兰带走时运泉源；完成任务 ${effectiveTasks} 项（额外 +${bonusXp} XP）。`)

  return {
    bonus: bonusXp,
    award: true,
    effects,
    flowData: {
      resolution: finalKey,
      heistTasksCompleted: effectiveTasks,
      bonusXp,
      isamaraInPlayAtEnd: isamaraAlive,
      wellspringBearer: recordPatch.wellspringBearer,
    },
  }
}

export function scenarioSummary(state) {
  const current = fofOf(state)
  return {
    part: 2,
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    playedPartI: Boolean(current.playedPartI),
    alarmLevel: clampAlarm(current.alarmLevel ?? 1),
    alarmLevels: { ...(current.alarmLevels || {}) },
    wellspringClues: Number(current.wellspringClues) || 0,
    wellspringControllerSeat: current.wellspringControllerSeat ?? null,
    completedTasks: [...(current.completedTasks || [])],
    heistTasksCount: completedHeistTaskCount(state),
    rolesBySeat: clone(current.rolesBySeat || {}),
    fortunesChosenShuffled: Boolean(current.fortunesChosenShuffled),
    planInShamblesShuffled: Boolean(current.planInShamblesShuffled),
    vaultUnlocked: Boolean(current.vaultUnlocked),
    relicRoomRevealed: Boolean(current.relicRoomRevealed),
    exitPhase: Boolean(current.exitPhase),
  }
}

export const events = {
  fofRevealStaffHallway(state, payload = {}, api = {}) {
    void payload
    return revealStaffAccessHallway(state, api)
  },
}

export const behavior = {
  id: CHAPTER_ID,
  locationsStartRevealed: false,
  startLocation,
  preScenarioSetup,
  prepareScenario,
  setupLocations,
  locationPlaced,
  afterDeckSetup,
  setupScenario,
  revealStaffAccessHallway,
  actions,
  performAction,
  enemyPhaseStart,
  enemyDefeated,
  actReveal,
  agendaReveal,
  checkObjectives,
  allResigned,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings,
  resolution,
  events,
  scenarioSummary,
  currentActCode,
  currentAgendaCode,
  fofOf,
  codeOf,
}
