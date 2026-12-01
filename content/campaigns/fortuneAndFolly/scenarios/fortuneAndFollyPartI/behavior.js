// 独立支线《时运与愚行》第一部分：踩点筹备（fortuneAndFollyPartI · 88001 / 88023）· 引擎钩子。
//
// 引擎读点：
//   preScenarioSetup / startLocation / setupLocations / locationPlaced / afterDeckSetup
//   actions / performAction（6 项筹备任务、5 张赌桌赌博与游戏图标检定、赌场大厅藏匿支援、角色卡能力）
//   actReveal / agendaReveal / checkObjectives / allResigned / investigatorEliminated
//   enemyDefeated / enemyPhaseStart / resolveChaosToken / applyTokenEffect / tokenMeanings / resolution
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ABARRAN_RUBY_RING_CODE, ACT1_CODE, AGENDA1_CODE, CASINO_GUARD_CODES,
  GAME_LOCATION_IDS, ISAMARA_INCONSPICUOUS_CODE, PART1_TASK_KEYS,
  PUBLIC_LOCATION_IDS, ROLE_UNPRACTICED_CODES, TOKEN_MEANINGS,
  activeInvestigators, adjustAlarmLevel, allSameSuit, applyFortuneTokenEffect,
  checkGameIcons, clampAlarm, codeOf, encodeSeatMap, encodeSeatRoleList,
  fofOf, getAlarmLevel, hasRememberedTask, highestAlarmLevel, investigatorCount,
  isCasinoEnemy, isSequentialRanks, labelOf, locationOf, maxSameRankCount,
  patrolStep, rememberTask, resolveFortuneChaosToken, setFof, shuffleWith,
  syncAloofByAlarm,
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
const groupResources = state => (state.investigators || [])
  .filter(Boolean)
  .reduce((sum, inv) => sum + (Number(inv.resources) || 0), 0)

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

function reduceWellspringClues(state, amount, api = {}) {
  const current = fofOf(state)
  const before = Number(current.wellspringClues) || 0
  const after = Math.max(0, before - amount)
  setFof(state, { wellspringClues: after })
  if (after !== before) info(api, `🪙 时运泉源上的线索减少 ${before - after} 个（剩余 ${after}）。`)
  return after
}

function moveEliminatedCluesToStakeout(state, inv, api = {}) {
  if (!inv) return 0
  const clues = Number(inv.clues) || 0
  if (clues <= 0) return 0
  inv.clues = 0
  const next = (Number(fofOf(state).stakeoutClues) || 0) + clues
  setFof(state, { stakeoutClues: next })
  info(api, `📋 ${inv.name} 退场时将 ${clues} 个线索置于「事前准备」故事卡上（累计 ${next}）。`)
  return clues
}

// ---------------------------------------------------------------------------
// 布置
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (fofOf(state).setup && fofOf(state).part === 1) return fofOf(state)
  const seats = (state.investigators || []).map(inv => inv.seat)
  const alarmLevels = Object.fromEntries((seats.length ? seats : [0]).map(seat => [seat, 1]))
  const per = investigatorCount(state)
  const setup = {
    setup: true,
    part: 1,
    alarmLevel: 1,
    alarmLevels,
    rolesBySeat: defaultRolesFor(state),
    roleExhausted: {},
    completedTasks: [],
    wellspringClues: 7 * per,
    stakeoutClues: 0,
    isamaraLocation: 'baccaratTable',
    isamaraClues: 0,
    uniformGuardId: null,
    stash: [],
    stashedThisTurnBySeat: {},
    exitPhase: false,
  }
  setFof(state, setup)
  info(api, `🎰 时运与愚行（第一部分）：初始警戒等级 1；时运泉源放置 ${setup.wellspringClues} 个线索；已分配角色卡。`)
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
  info(api, `🎰 第一部分布置：7 张公共区（平静之夜）入场；7 张员工禁区放一边；遭遇牌库 ${state.encounterDeck.length} 张。`)
  return [...SETUP_LOCATION_IDS]
}

export function locationPlaced(state, location, api = {}, seat = null) {
  void api
  void seat
  if (!location) return
  location.revealed = true
  const card = ALL_CARDS[codeOf(location)] || {}
  const perPlayer = Number(location.cluesPerInvestigator)
  if (Number.isFinite(perPlayer)) location.clues = perPlayer * investigatorCount(state)
  else if (Number.isFinite(Number(card.clues))) location.clues = Number(card.clues) * investigatorCount(state)
}

export function afterDeckSetup(state, events = null, helper = {}) {
  void events
  const api = helper?.api || {}
  prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside ||= [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations ||= [...SET_ASIDE_LOCATION_IDS]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]

  // 生成阿巴兰（戴红宝石戒指的男子）在高注赌桌
  spawnEnemyInstance(state, ABARRAN_RUBY_RING_CODE, 'highRollersTable', api, { aloof: true, patrolDirection: 'clockwise' })

  // 从遭遇牌库中抽出 1 名赌场警卫生成在轮盘赌桌并附属「制服合身的话……」
  if (!fofOf(state).uniformGuardId) {
    const guardCode = CASINO_GUARD_CODES.find(code => state.encounterDeck.includes(code)) || CASINO_GUARD_CODES[0]
    const idx = state.encounterDeck.indexOf(guardCode)
    if (idx >= 0) state.encounterDeck.splice(idx, 1)
    const guard = spawnEnemyInstance(state, guardCode, 'rouletteWheel', api, {
      aloof: true,
      attachedStory: '88024',
    })
    setFof(state, { uniformGuardId: guard.id })
  }

  syncAloofByAlarm(state)
  info(api, `🎰 第一部分准备完毕：阿巴兰现身于高注赌桌，带制服故事卡的赌场警卫现身于轮盘赌桌，伊萨玛拉位于百家乐。`)
  return {
    alarmLevel: fofOf(state).alarmLevel,
    wellspringClues: fofOf(state).wellspringClues,
    rolesBySeat: clone(fofOf(state).rolesBySeat),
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
    const instance = { ...clone(LOCATIONS[id]), clues: 0, revealed: true, connections: [...LOCATIONS[id].connections] }
    state.locations.push(instance)
    locationPlaced(state, instance, api)
  }
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = START_LOCATION
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(location => location.id) }
}

/** 供测试或玩家显式调整角色卡分配（88028–88031）。 */
export function assignRoles(state, rolesBySeat, api = {}) {
  const normalized = {}
  for (const [seat, codes] of Object.entries(rolesBySeat || {})) {
    normalized[Number(seat)] = [...new Set(codes)].filter(code => ROLE_UNPRACTICED_CODES.includes(code))
  }
  setFof(state, { rolesBySeat: normalized })
  info(api, `🎭 角色分工更新：${encodeSeatRoleList(normalized).join('，')}。`)
  return normalized
}

// ---------------------------------------------------------------------------
// 行动（赌博、6 项筹备任务、藏匿装备、角色卡、撤退）
// ---------------------------------------------------------------------------
export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = fofOf(state)
  const here = locationOf(state, inv.location)
  const resources = Number(inv.resources) || 0

  // 赌场大厅：藏匿支援到赌场大厅下方
  if (inv.location === 'casinoFloor') {
    const usedTurn = current.stashedThisTurnBySeat?.[inv.seat] === state.round
    const candidateAssets = [
      ...(inv.hand || []).filter(code => ALL_CARDS[code]?.type === 'asset'),
      ...(inv.assets || []).map(asset => asset.code),
    ]
    if (!usedTurn && candidateAssets.length) {
      moves.push({
        action: 'scenarioAction', rule: 'fofStashAsset', locationId: 'casinoFloor', actions: 1,
        label: '藏匿支援：将一张支援背面朝下藏于赌场大厅下方（第二部分开局加入手牌）',
        reason: null,
      })
    }
  }

  // 5 张赌桌赌博（触发后按 Act 1 反应减少时运泉源线索）
  if (inv.location === 'pokerTable') {
    moves.push({
      action: 'scenarioAction', rule: 'fofPlayPoker', locationId: 'pokerTable', actions: 1,
      label: '扑克赌桌：花费 2 资源，检查 5 张游戏图标（顺子或三条赢 5 资源）',
      reason: resources >= 2 ? null : '需要 2 点资源',
    })
  }
  if (inv.location === 'rouletteWheel') {
    moves.push({
      action: 'scenarioAction', rule: 'fofPlayRoulette', locationId: 'rouletteWheel', actions: 1,
      label: '轮盘赌桌：花费 1 资源，猜测花色颜色与点数（猜中赢 5 资源）',
      reason: resources >= 1 ? null : '需要 1 点资源',
    })
  }
  if (inv.location === 'baccaratTable') {
    moves.push({
      action: 'scenarioAction', rule: 'fofPlayBaccarat', locationId: 'baccaratTable', actions: 1,
      label: '百家乐：花费 2 资源，押注闲家/庄家/和局（猜中赢 4 资源）',
      reason: resources >= 2 ? null : '需要 2 点资源',
    })
  }
  if (inv.location === 'slotMachines') {
    moves.push({
      action: 'scenarioAction', rule: 'fofPlaySlots', locationId: 'slotMachines', actions: 1,
      label: '拉霸机：花费 1 资源，检查 3 张游戏图标（同花或同点数赢 3 资源）',
      reason: resources >= 1 ? null : '需要 1 点资源',
    })
  }
  if (inv.location === 'highRollersTable') {
    const canImpersonate = (Number(here?.clues) || 0) === 0 && resources >= 4
    moves.push({
      action: 'scenarioAction', rule: 'fofPlayHighRollers', locationId: 'highRollersTable', actions: 1,
      label: '高注赌桌：无剩余线索时花 4 资源，记住「冒充豪客」并豪赌 5 张图标（赢 8 资源）',
      reason: canImpersonate ? null : ((Number(here?.clues) || 0) > 0 ? '高注赌桌仍有线索' : '需要 4 点资源'),
    })
  }

  // 任务 1：赌场交谊厅查找通风管道（foundAVent）
  if (inv.location === 'casinoLounge' && !hasRememberedTask(state, 'foundAVent')) {
    const clear = (Number(here?.clues) || 0) === 0
    moves.push({
      action: 'scenarioAction', rule: 'fofFindVent', locationId: 'casinoLounge', actions: 1,
      label: '检查通风口：交谊厅无线索时检定敏捷(3)，成功记住「找到通风管道」',
      reason: clear ? null : '赌场交谊厅仍有线索',
    })
  }

  // 任务 3：百家乐说服伊萨玛拉（convincedIsamaraToParticipateInTheHeist）
  if (inv.location === current.isamaraLocation && !hasRememberedTask(state, 'convincedIsamaraToParticipateInTheHeist')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofConvinceIsamara', locationId: inv.location, actions: 1,
      label: `与伊萨玛拉谈判：意志检定（${highestAlarmLevel(state)}），集齐 ${investigatorCount(state)} 个线索说服其参与劫案`,
      reason: null,
    })
  }

  // 任务 4：制服合身的话……（obtainedAnEmployeeUniform）
  const uniformGuard = (state.enemies || []).find(enemy => enemy.id === current.uniformGuardId && !enemy.defeated)
  if (uniformGuard && uniformGuard.location === inv.location && !hasRememberedTask(state, 'obtainedAnEmployeeUniform')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofTakeUniform', locationId: inv.location, actions: 1,
      label: '制服合身的话……：攻击检定力量(3)击晕目标赌场警卫，成功记住「取得员工制服」',
      reason: null,
    })
  }

  // 任务 5：偷走阿巴兰的钥匙（stoleAbarransKeys）
  const abarran = (state.enemies || []).find(enemy => codeOf(enemy) === ABARRAN_RUBY_RING_CODE && !enemy.defeated)
  if (abarran && abarran.location === inv.location && !hasRememberedTask(state, 'stoleAbarransKeys')) {
    moves.push({
      action: 'scenarioAction', rule: 'fofStealAbarransKeys', locationId: inv.location, actions: 1,
      label: '顺手牵羊：敏捷检定(3)并翻查 1 张游戏图标，红色则记住「偷走阿巴兰的钥匙」',
      reason: null,
    })
  }

  // 角色卡「万人迷（88028）」：谈判降低警戒等级
  const myRoles = current.rolesBySeat?.[inv.seat] || []
  const hasFace = myRoles.includes('88028') || myRoles.includes('88028b')
  const casinoHere = (state.enemies || []).some(enemy => !enemy.defeated && isCasinoEnemy(enemy) && enemy.location === inv.location)
  if (hasFace && casinoHere && !current.roleExhausted?.[`${inv.seat}:face`]) {
    moves.push({
      action: 'scenarioAction', rule: 'fofRoleFaceParley', locationId: inv.location, actions: 1,
      label: '万人迷（角色）：与同地点赌场敌人谈判，成功横置并降低 1 级警戒等级',
      reason: null,
    })
  }

  return moves
}

function finishGameLocationAction(state, inv, wonResources, api) {
  if (wonResources > 0) inv.resources = (Number(inv.resources) || 0) + wonResources
  const clueDrop = wonResources > 0 ? 2 : 1
  reduceWellspringClues(state, clueDrop, api)
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const current = fofOf(state)

  if (move.rule === 'fofStashAsset') {
    const handAsset = (inv.hand || []).find(code => ALL_CARDS[code]?.type === 'asset')
    const playAsset = !handAsset ? (inv.assets || [])[0] : null
    const code = move.cardCode || handAsset || playAsset?.code
    if (!code) return false
    if (handAsset && inv.hand.includes(code)) {
      inv.hand.splice(inv.hand.indexOf(code), 1)
    } else if (playAsset) {
      inv.assets = (inv.assets || []).filter(asset => asset !== playAsset)
    }
    const stash = [...(current.stash || []), `${inv.seat}:${code}`]
    const stashedThisTurnBySeat = { ...(current.stashedThisTurnBySeat || {}), [inv.seat]: state.round }
    setFof(state, { stash, stashedThisTurnBySeat })
    info(api, `🎒 ${inv.name} 将「${labelOf(code)}」背面朝下藏匿于赌场大厅下方。`)
    return true
  }

  if (move.rule === 'fofPlayPoker') {
    if ((Number(inv.resources) || 0) < 2) return false
    inv.resources -= 2
    const { icons } = checkGameIcons(state, 5, api)
    const won = isSequentialRanks(icons) || maxSameRankCount(icons) >= 3
    finishGameLocationAction(state, inv, won ? 5 : 0, api)
    info(api, `🃏 扑克赌桌：翻出 ${icons.map(i => i.symbol).join(' ')}，${won ? '大获全胜，赢得 5 点资源！' : '未中牌型。'}`)
    return true
  }

  if (move.rule === 'fofPlayRoulette') {
    if ((Number(inv.resources) || 0) < 1) return false
    inv.resources -= 1
    const guessColor = move.color || 'red'
    const guessRank = move.rank || '10'
    const { icons } = checkGameIcons(state, 1, api)
    const icon = icons[0]
    const won = Boolean(icon && icon.color === guessColor && icon.rank === guessRank)
    finishGameLocationAction(state, inv, won ? 5 : 0, api)
    info(api, `🎡 轮盘赌桌：翻出 ${icon?.symbol || '无'}，${won ? '命中注码，赢得 5 点资源！' : '未中注码。'}`)
    return true
  }

  if (move.rule === 'fofPlayBaccarat') {
    if ((Number(inv.resources) || 0) < 2) return false
    inv.resources -= 2
    const bet = move.bet || 'banker'
    const { icons } = checkGameIcons(state, 2, api)
    const total = icons.reduce((sum, item) => sum + item.value, 0)
    const result = total > 18 ? 'player' : total < 18 ? 'banker' : 'tie'
    const won = result === bet
    finishGameLocationAction(state, inv, won ? 4 : 0, api)
    info(api, `🎴 百家乐：翻出 ${icons.map(i => i.symbol).join(' ')}（点数和 ${total}，结果 ${result}），${won ? '赢得 4 点资源！' : '押注落空。'}`)
    return true
  }

  if (move.rule === 'fofPlaySlots') {
    if ((Number(inv.resources) || 0) < 1) return false
    inv.resources -= 1
    const { icons } = checkGameIcons(state, 3, api)
    const won = allSameSuit(icons) || maxSameRankCount(icons) >= 3
    finishGameLocationAction(state, inv, won ? 3 : 0, api)
    info(api, `🎰 拉霸机：翻出 ${icons.map(i => i.symbol).join(' ')}，${won ? '中奖并赢得 3 点资源！' : '未中奖。'}`)
    return true
  }

  if (move.rule === 'fofPlayHighRollers') {
    const here = locationOf(state, 'highRollersTable')
    if ((Number(here?.clues) || 0) > 0 || (Number(inv.resources) || 0) < 4) return false
    inv.resources -= 4
    rememberTask(state, 'impersonatedAHighRoller', api)
    const { icons } = checkGameIcons(state, 5, api)
    const won = allSameSuit(icons) || isSequentialRanks(icons) || maxSameRankCount(icons) >= 4
    finishGameLocationAction(state, inv, won ? 8 : 0, api)
    info(api, `💎 高注赌桌：已冒充豪客；翻出 ${icons.map(i => i.symbol).join(' ')}，${won ? '豪赢 8 点资源！' : '未中大奖。'}`)
    return true
  }

  if (move.rule === 'fofFindVent') {
    const here = locationOf(state, 'casinoLounge')
    if ((Number(here?.clues) || 0) > 0) return false
    const onDone = result => {
      if (result?.success) rememberTask(state, 'foundAVent', api)
      else info(api, `💨 ${inv.name} 未能在赌场交谊厅找到通风管道。`)
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'agility', 3, onDone, 0, { code: '88015', name: '检查通风口' })
    else onDone({ success: true })
    return true
  }

  if (move.rule === 'fofConvinceIsamara') {
    const difficulty = highestAlarmLevel(state)
    const onDone = result => {
      if (!result?.success) {
        info(api, `🎤 ${inv.name} 未能打动伊萨玛拉。`)
        return
      }
      const nextClues = (Number(fofOf(state).isamaraClues) || 0) + 1
      setFof(state, { isamaraClues: nextClues })
      info(api, `🎤 伊萨玛拉上放置 1 个线索（当前 ${nextClues}/${investigatorCount(state)}）。`)
      if (nextClues >= investigatorCount(state)) {
        rememberTask(state, 'convincedIsamaraToParticipateInTheHeist', api)
      }
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'willpower', difficulty, onDone, 0, { code: ISAMARA_INCONSPICUOUS_CODE, name: '说服伊萨玛拉' })
    else onDone({ success: true })
    return true
  }

  if (move.rule === 'fofTakeUniform') {
    const guard = (state.enemies || []).find(enemy => enemy.id === current.uniformGuardId && !enemy.defeated)
    if (!guard || guard.location !== inv.location) return false
    const onDone = result => {
      if (!result?.success) {
        adjustAlarmLevel(state, inv.seat, 1, api)
        return
      }
      rememberTask(state, 'obtainedAnEmployeeUniform', api)
      const here = locationOf(state, inv.location)
      const nearby = new Set([inv.location, ...(here?.connections || [])])
      const witness = (state.enemies || []).some(enemy => enemy.id !== guard.id && !enemy.defeated && nearby.has(enemy.location))
      if (witness) adjustAlarmLevel(state, inv.seat, 1, api)
      state.enemies = (state.enemies || []).filter(enemy => enemy.id !== guard.id)
      setFof(state, { uniformGuardId: null })
      info(api, `👔 ${inv.name} 击晕了赌场警卫并取得员工制服。`)
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'combat', 3, onDone, 0, { code: '88024', name: '制服合身的话……' })
    else onDone({ success: true })
    return true
  }

  if (move.rule === 'fofStealAbarransKeys') {
    const onDone = result => {
      if (!result?.success) {
        adjustAlarmLevel(state, inv.seat, 1, api)
        return
      }
      const { icons } = checkGameIcons(state, 1, api)
      const icon = icons[0]
      if (icon?.color === 'red') {
        rememberTask(state, 'stoleAbarransKeys', api)
      } else {
        info(api, `🔑 翻出 ${icon?.symbol || '无'}（非红色），未能顺利摸走阿巴兰的钥匙。`)
      }
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'agility', 3, onDone, 0, { code: ABARRAN_RUBY_RING_CODE, name: '偷走阿巴兰的钥匙' })
    else onDone({ success: true })
    return true
  }

  if (move.rule === 'fofRoleFaceParley') {
    const myRoles = current.rolesBySeat?.[inv.seat] || []
    const difficulty = myRoles.includes('88028b') ? 2 : 3
    const onDone = result => {
      if (!result?.success) return
      const roleExhausted = { ...(fofOf(state).roleExhausted || {}), [`${inv.seat}:face`]: true }
      setFof(state, { roleExhausted })
      adjustAlarmLevel(state, inv.seat, -1, api)
    }
    if (typeof api?.test === 'function') api.test(inv.seat, 'willpower', difficulty, onDone, 0, { code: '88028', name: '万人迷谈判' })
    else onDone({ success: true })
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 敌人阶段、巡逻、击败与幕/议程推进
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
  if (!enemy || !isCasinoEnemy(enemy)) return false
  const seat = enemy.engagedSeat ?? activeInvestigators(state)[0]?.seat ?? 0
  const myRoles = fofOf(state).rolesBySeat?.[seat] || []
  const hasMuscle = (myRoles.includes('88029') || myRoles.includes('88029b')) && !fofOf(state).roleExhausted?.[`${seat}:muscle`]
  adjustAlarmLevel(state, seat, 1, api)
  if (hasMuscle) {
    const roleExhausted = { ...(fofOf(state).roleExhausted || {}), [`${seat}:muscle`]: true }
    setFof(state, { roleExhausted })
    adjustAlarmLevel(state, seat, -1, api)
    info(api, `💪 「打手」角色能力生效，抵消了击败赌场敌人引发的警戒上升。`)
  }
  return true
}

export function investigatorEliminated(state, inv, droppedClues = null, api = {}) {
  const actualApi = typeof droppedClues === 'object' && droppedClues !== null ? droppedClues : api
  moveEliminatedCluesToStakeout(state, inv, actualApi)
  return true
}

function checkCleanedOutTheHouse(state, api) {
  if (groupResources(state) >= 10 * investigatorCount(state)) {
    rememberTask(state, 'cleanedOutTheHouse', api)
  }
}

export function actReveal(state, act, api = {}) {
  if (codeOf(act) !== ACT1_CODE) return false
  for (const inv of state.investigators || []) {
    if (inv.defeated && !inv.resigned) adjustAlarmLevel(state, inv.seat, 2, api)
  }
  checkCleanedOutTheHouse(state, api)
  info(api, '🎭 幕 1 背面「欢迎再来！」：全员撤退，结算结局 2。')
  safeCall(api, 'finish', 'resolution2')
  return true
}

export function agendaReveal(state, agenda, api = {}) {
  if (codeOf(agenda) !== AGENDA1_CODE) return false
  checkCleanedOutTheHouse(state, api)
  info(api, '🚨 议程 1 背面「不再受欢迎」：暴露行踪，被请出赌场。（→ 结局 1）')
  safeCall(api, 'finish', 'resolution1')
  return true
}

export function checkObjectives(state, api = {}) {
  if (currentActCode(state) !== ACT1_CODE) return false
  const invs = state.investigators || []
  const undefeated = invs.filter(inv => !inv.defeated)
  if (undefeated.length > 0 && undefeated.every(inv => inv.resigned)) {
    info(api, '🚪 所有未被击败的调查员均已撤退。（推进幕 1）')
    safeCall(api, 'advanceAct')
    return true
  }
  return false
}

export function allResigned(state, api = {}) {
  for (const inv of state.investigators || []) {
    if (inv.resigned) moveEliminatedCluesToStakeout(state, inv, api)
  }
  if (currentActCode(state) === ACT1_CODE) {
    safeCall(api, 'advanceAct')
    return true
  }
  safeCall(api, 'finish', 'resolution2')
  return true
}

// ---------------------------------------------------------------------------
// 混乱标记与结局结算（写回 campaign.records 供 Checkpoint / Part II 继承）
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
  const finalKey = String(key) === 'noResolution' ? 'resolution1' : String(key)
  const current = fofOf(state)

  if (finalKey === 'resolution1') {
    for (const inv of state.investigators || []) {
      if (!inv.resigned) adjustAlarmLevel(state, inv.seat, 2, infoApi)
    }
  }
  checkCleanedOutTheHouse(state, infoApi)

  // 未退场调查员手上的线索一并计入「事前准备」故事卡（对照 FortuneAndFolly.hs Checkpoint 1）
  let totalStakeoutClues = Number(fofOf(state).stakeoutClues) || 0
  for (const inv of state.investigators || []) {
    if (!inv.defeated && !inv.resigned) {
      totalStakeoutClues += Number(inv.clues) || 0
    }
  }

  const needsRest = (state.investigators || []).some(inv =>
    (Number(inv.damage) || 0) + (Number(inv.horror) || 0) >= 6)

  const after = fofOf(state)
  const alarmLevels = after.alarmLevels || { 0: clampAlarm(after.alarmLevel ?? 1) }
  const maxAlarm = Math.max(1, ...Object.values(alarmLevels).map(clampAlarm))
  const completedTasks = [...new Set(after.completedTasks || [])]
  const inspectedRooms = (state.locations || []).filter(loc => loc.revealed !== false).map(loc => loc.id)
  const rolesBySeat = after.rolesBySeat || defaultRolesFor(state)
  const assignedRoles = [...new Set(Object.values(rolesBySeat).flat())]
  const assignedRolesBySeat = encodeSeatRoleList(rolesBySeat)
  const stashedCards = [...(after.stash || [])]
  const wellspringClues = Number(after.wellspringClues) || 0

  const recordPatch = {
    alarmLevel: maxAlarm,
    alarmLevelsBySeat: encodeSeatMap(alarmLevels),
    checkpointAlarmReduction: 0,
    completedTasks,
    inspectedRooms,
    assignedRoles,
    assignedRolesBySeat,
    practicedRoles: [],
    stashedCards,
    wellspringClues,
    stakeoutClues: totalStakeoutClues,
    investigatorsNeedTimeToRest: needsRest,
    skippedPartI: false,
    partICompleted: true,
    casinoAlarmRaised: finalKey === 'resolution1',
  }
  for (const taskKey of PART1_TASK_KEYS) {
    recordPatch[taskKey] = completedTasks.includes(taskKey)
  }

  const effects = [{ record: recordPatch }]
  info(infoApi, finalKey === 'resolution1'
    ? `🚨 第一部分结局 1：未撤退者警戒 +2（最高警戒 ${maxAlarm}）；已完成 ${completedTasks.length} 项筹备任务，进入检查点：计划。`
    : `🌙 第一部分结局 2：顺利撤离（最高警戒 ${maxAlarm}）；已完成 ${completedTasks.length} 项筹备任务，进入检查点：计划。`)

  // 第一部分结束不发经验值，也不能改牌组（全部在第二部分结束统一发放）
  return {
    bonus: 0,
    award: false,
    effects,
    flowData: {
      resolution: finalKey,
      alarmLevel: maxAlarm,
      completedTasks,
      wellspringClues,
      stakeoutClues: totalStakeoutClues,
    },
  }
}

export function scenarioSummary(state) {
  const current = fofOf(state)
  return {
    part: 1,
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    alarmLevel: clampAlarm(current.alarmLevel ?? 1),
    alarmLevels: { ...(current.alarmLevels || {}) },
    wellspringClues: Number(current.wellspringClues) || 0,
    stakeoutClues: Number(current.stakeoutClues) || 0,
    completedTasks: [...(current.completedTasks || [])],
    rolesBySeat: clone(current.rolesBySeat || {}),
    stash: [...(current.stash || [])],
  }
}

export const events = {
  fofAssignRoles(state, payload = {}, api = {}) {
    return assignRoles(state, payload.rolesBySeat || {}, api)
  },
}

export const behavior = {
  id: CHAPTER_ID,
  locationsStartRevealed: true,
  startLocation,
  preScenarioSetup,
  prepareScenario,
  setupLocations,
  locationPlaced,
  afterDeckSetup,
  setupScenario,
  assignRoles,
  actions,
  performAction,
  enemyPhaseStart,
  enemyDefeated,
  investigatorEliminated,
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
