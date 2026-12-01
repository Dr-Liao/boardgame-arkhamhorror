// 《灰烬同袍会》· 第一章《烈火渐起》（spreadingFlames · 12105）· 引擎钩子。
//
// 权威参考：Scenario/Scenarios/BrethrenOfAsh/SpreadingFlames.hs
// 引擎读点：preScenarioSetup / startLocation / setupLocations / locationPlaced / afterDeckSetup /
//   actions + fastActions + performAction / resolveEncounter / phaseBegan / doomPlaced /
//   actReveal / agendaReveal / checkObjectives / enemyDefeated / allResigned /
//   resolveChaosToken / applyTokenEffect / tokenMeanings / resolution。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ARMITAGE_CODE, FIRE_CODE,
  activeInvestigators, attachFireToLocation, boaOf, cardLabel, codeOf,
  drawTopFireFromDiscard, extinguishFireAtLocation, investigatorCount, isHardSide,
  locationOf, resolveFireDamage, resolveFireEncounter, setBoa,
} from '../../shared.js'
import {
  ACT1_CODE, ACT2_CODE, ACT3_CODE, ACT4_CODE,
  AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE,
  BYSTANDER_CODE, CHAPTER_ID, ENCOUNTER_DECK, LOCATIONS, SCENARIO_TEXT,
  SERVANT_OF_FLAME_CODE, SET_ASIDE_ALIASES, SET_ASIDE_LOCATION_IDS,
  SETUP_LOCATION_IDS, START_LOCATION,
} from './definition.js'

const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])
const currentActNumber = state => Math.min(4, Math.max(1, Number((state.acts || [])[state.actIndex ?? 0]?.stage?.[0]) || ((state.actIndex ?? 0) + 1)))

function placeLocationById(state, id, api) {
  if (locationOf(state, id)) return locationOf(state, id)
  if (typeof api?.placeLocation === 'function') {
    const placed = api.placeLocation(id)
    if (placed) return placed
  }
  const def = LOCATIONS[id]
  if (!def) return null
  const instance = { ...clone(def), clues: 0, revealed: true, connections: [...def.connections] }
  state.locations ||= []
  state.locations.push(instance)
  locationPlaced(state, instance, api)
  if (state.scenarioZones?.setAsideLocations) {
    state.scenarioZones.setAsideLocations = state.scenarioZones.setAsideLocations.filter(item => item !== id)
  }
  return instance
}

function discardAllEnemiesInPlay(state, api) {
  for (const enemy of state.enemies.slice()) {
    if (state.enemies.includes(enemy)) api.discardEnemy(enemy)
  }
}

function setServantAside(state, api) {
  const servant = state.enemies.find(enemy => codeOf(enemy) === SERVANT_OF_FLAME_CODE)
  if (servant) {
    api.healEnemy(servant, servant.damageTaken || 0)
    api.takeFromSetAside(SERVANT_OF_FLAME_CODE)
    api.setEnemyAside(servant)
    return
  }
  const aside = state.setAsideEnemies?.find(enemy => codeOf(enemy) === SERVANT_OF_FLAME_CODE)
  if (aside || state.scenarioZones?.setAside?.includes(SERVANT_OF_FLAME_CODE)) return
  for (const pile of [state.encounterDiscard, state.encounterDeck, state.removedFromGame]) {
    const index = pile?.indexOf(SERVANT_OF_FLAME_CODE) ?? -1
    if (index < 0) continue
    pile.splice(index, 1)
    state.scenarioZones.setAside.push(SERVANT_OF_FLAME_CODE)
    return
  }
  if (api.takeFromVictory(SERVANT_OF_FLAME_CODE)) {
    state.scenarioZones.setAside.push(SERVANT_OF_FLAME_CODE)
  }
}

function takeFireFromPool(state, count, lead, api) {
  let drawn = 0
  let searchedDeck = false
  // Reserve the physical copies before resolving revelations. A canceled draw
  // or a draw without a legal attachment may put that same copy back in discard.
  const cards = []
  for (const [source, pile] of [['discard', state.encounterDiscard], ['deck', state.encounterDeck]]) {
    if (cards.length === count) break
    if (source === 'deck') searchedDeck = true
    for (let index = pile.length - 1; index >= 0 && cards.length < count; index--) {
      if (pile[index] !== FIRE_CODE) continue
      cards.push({ code: pile.splice(index, 1)[0], from: source })
    }
  }
  if (searchedDeck) api.shuffleEncounterDeck()
  for (const card of cards) {
    if (lead.defeated || lead.resigned) {
      state.encounterDiscard.push(card.code)
      continue
    }
    api.drawEncounter(lead.seat, card)
    drawn++
  }
  return drawn
}

function discardSetAsideFires(state, api) {
  state.encounterDiscard ||= []
  let remaining = Number(boaOf(state).setAsideFireCount) || 0
  for (let copy = 0; copy < 4 && remaining > 0 && api.takeFromSetAside(FIRE_CODE); copy++) {
    state.encounterDiscard.push(FIRE_CODE)
    remaining--
  }
  setBoa(state, { setAsideFireCount: remaining })
}

// ---------------------------------------------------------------------------
// 布置
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (boaOf(state).setup && boaOf(state).chapter === CHAPTER_ID) return boaOf(state)
  const setup = {
    chapter: CHAPTER_ID,
    setup: true,
    fires: [],
    setAsideFireCount: 5,
    servantSpawnedForAct4: false,
    servantDefeated: false,
    armitageInPlay: false,
    defeatedPursuer: false,
    usedOncePerGame: {},
    quadMovedRound: -1,
  }
  setBoa(state, setup)
  info(api, '🔥 烈火渐起：朋友的房间入场，5 张校园地点、5 张「着火了！」、阿米蒂奇博士与烈焰仆从放一边。')
  return boaOf(state)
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
  info(api, `🔥 烈火渐起布置完成：${state.locations.length} 张地点入场，遭遇牌库 ${state.encounterDeck.length} 张。`)
  return { fires: [...(boaOf(state).fires || [])], setAsideFireCount: boaOf(state).setAsideFireCount }
}

export function setupScenario(state, api = {}) {
  state.locations = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.boa
  const report = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATION_IDS]
  for (const id of SETUP_LOCATION_IDS) placeLocationById(state, id, api)
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = START_LOCATION
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(loc => loc.id) }
}

// ---------------------------------------------------------------------------
// 行动（灭火 / 谈判旁人 / 幕 4 线索造成伤害与撤退 / 校园地点能力）
// ---------------------------------------------------------------------------
function groupClues(state) {
  return activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
}

export function fastActions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const act = currentActCode(state)
  const required = investigatorCount(state)
  if (act === ACT4_CODE) {
    const enemiesHere = (state.enemies || []).filter(enemy => enemy.location === inv.location)
    if (enemiesHere.length && groupClues(state) >= required) {
      moves.push({
        action: 'scenarioAction',
        rule: 'boaAct4DealDamage',
        locationId: inv.location,
        actions: 0,
        label: `[fast] 团队花费 ${required} 线索：对所在地一名敌人造成 ${required} 点伤害`,
      })
    }
  }
  const current = boaOf(state)
  if (inv.location === 'miskatonicQuad' && state.phase === 'investigation' && state.currentSeat === inv.seat
    && !inv.turnEnded && investigatorCount(state) <= 2 && current.quadMovedRound !== (state.round || 1)) {
    const quad = locationOf(state, 'miskatonicQuad')
    const connected = (quad?.connections || []).filter(id => locationOf(state, id))
    if (connected.length) {
      moves.push({
        action: 'scenarioAction',
        rule: 'boaQuadQuickMove',
        locationId: inv.location,
        actions: 0,
        label: '[fast] 大学广场：移动到 1 个连接地点（1-2 人，团队每轮限 1 次）',
      })
    }
  }
  return moves
}

export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = [...fastActions(state, inv)]
  const current = boaOf(state)
  const fires = new Set(current.fires || [])

  if (fires.has(inv.location)) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaExtinguishFire',
      locationId: inv.location,
      actions: 1,
      label: '扑灭「着火了！」：检定敏捷（3），成功弃掉本地点的「着火了！」',
    })
  }

  const bystandersHere = (state.enemies || []).filter(enemy => enemy.location === inv.location && codeOf(enemy) === BYSTANDER_CODE)
  if (bystandersHere.length) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaParleyBystander',
      locationId: inv.location,
      actions: 1,
      actionKind: 'parley',
      noOpportunityAttack: true,
      label: '与旁人谈判：检定智力（2），成功弃掉本地点的一名「旁人」敌人',
    })
  }

  if (currentActCode(state) === ACT4_CODE) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaAct4Resign',
      locationId: inv.location,
      actions: 1,
      noOpportunityAttack: true,
      label: '撤退：逃出燃烧的校园（不引起趁乱攻击）',
    })
  }

  if (inv.location === 'dormitories' && !current.usedOncePerGame?.[`dormHeal-${inv.seat}`]) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaDormHeal',
      locationId: inv.location,
      actions: 1,
      label: '宿舍：治愈 1 点伤害与 1 点恐惧（每局限 1 次）',
    })
  }

  return moves
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const current = boaOf(state)

  if (move.rule === 'boaExtinguishFire') {
    if (!(current.fires || []).includes(inv.location)) return false
    if (typeof api?.test === 'function') {
      api.test(inv.seat, 'agility', 3, result => {
        if (result?.success) extinguishFireAtLocation(state, inv.location, api)
        else info(api, `🔥 ${inv.name} 未能扑灭「着火了！」。`)
      }, 0, { code: FIRE_CODE, name: '扑灭着火了！' })
    } else {
      extinguishFireAtLocation(state, inv.location, api)
    }
    return true
  }

  if (move.rule === 'boaParleyBystander') {
    const bystanders = () => (state.enemies || []).filter(enemy =>
      enemy.location === inv.location && codeOf(enemy) === BYSTANDER_CODE)
    if (!bystanders().length) return false
    api.test(inv.seat, 'intellect', 2, result => {
      if (!result.success) return
      const targets = bystanders()
      if (!targets.length) return
      const id = targets.length === 1 ? targets[0].id : api.choose({
        kind: 'target', source: currentAgendaCode(state), seat: inv.seat, prompt: '选择要遣散的旁人。',
        options: targets.map(enemy => ({ id: enemy.id, label: enemy.name })),
      })
      const target = targets.find(enemy => enemy.id === id)
      if (target) api.discardEnemy(target)
    }, 0, { code: currentAgendaCode(state), name: '与旁人谈判' })
    return true
  }

  if (move.rule === 'boaAct4DealDamage') {
    const amount = investigatorCount(state)
    const enemiesHere = (state.enemies || []).filter(enemy => enemy.location === inv.location)
    if (!enemiesHere.length || groupClues(state) < amount) return false
    api.payClues(amount)
    const targetId = enemiesHere.length === 1 ? enemiesHere[0].id : api.choose({
      kind: 'target', source: ACT4_CODE, seat: inv.seat, prompt: '选择在本地点受到伤害的敌人。',
      options: enemiesHere.map(enemy => ({ id: enemy.id, label: enemy.name })),
    })
    const target = enemiesHere.find(enemy => enemy.id === targetId)
    if (!target) return false
    if (typeof api?.damageEnemy === 'function') api.damageEnemy(target.id, amount, inv.seat)
    else {
      target.damageTaken = (Number(target.damageTaken) || 0) + amount
      if (target.damageTaken >= target.health) {
        state.enemies = state.enemies.filter(enemy => enemy.id !== target.id)
        enemyDefeated(state, target, api)
      }
    }
    info(api, `🔥 幕 4 效果：团队花费 ${amount} 个线索，对「${target.name || cardLabel(codeOf(target))}」造成 ${amount} 点伤害。`)
    return true
  }

  if (move.rule === 'boaAct4Resign') {
    if (typeof api?.resign === 'function') api.resign(inv.seat)
    else inv.resigned = true
    info(api, `🏃 ${inv.name} 逃离了燃烧的米斯卡塔尼克校园。`)
    return true
  }

  if (move.rule === 'boaQuadQuickMove') {
    const quad = locationOf(state, 'miskatonicQuad')
    const connected = (quad?.connections || []).filter(id => locationOf(state, id))
    if (!connected.length) return false
    const dest = connected.length === 1 || typeof api?.choose !== 'function'
      ? connected[0]
      : api.choose({
        kind: 'choice',
        source: 'miskatonicQuad',
        seat: inv.seat,
        prompt: '大学广场：选择移动目标地点',
        options: connected.map(id => ({ id, label: locationOf(state, id)?.name || id })),
      })
    api.moveInvestigator(inv.seat, dest)
    if (inv.location !== dest) return false
    setBoa(state, { quadMovedRound: state.round || 1 })
    info(api, `🏫 ${inv.name} 借由大学广场快速移动至「${locationOf(state, dest)?.name || dest}」。`)
    return true
  }

  if (move.rule === 'boaDormHeal') {
    const key = `dormHeal-${inv.seat}`
    if (current.usedOncePerGame?.[key]) return false
    api.healDamage(inv.seat, 1)
    api.healHorror(inv.seat, 1)
    setBoa(state, { usedOncePerGame: { ...(current.usedOncePerGame || {}), [key]: true } })
    info(api, `🛏️ ${inv.name} 在宿舍休整，治愈 1 点伤害与 1 点恐惧。`)
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 遭遇卡结算（着火了！ 12129 / 有毒烟雾 12130）与阶段末火灾伤害
// ---------------------------------------------------------------------------
export function resolveEncounter(state, inv, card, api) {
  return resolveFireEncounter(state, inv, codeOf(card), api)
}

export function phaseBegan(state, phase, api = {}) {
  // 调查阶段结束时进入敌人阶段：着火地点每张有生命值的非精英卡牌受 1 点直接伤害。
  if (phase !== 'enemy') return
  resolveFireDamage(state, boaOf(state).fires || [], api)
}

export function doomPlaced(state, context, api = {}) {
  if (context?.agenda !== true || currentAgendaCode(state) !== AGENDA3_CODE) return
  const active = activeInvestigators(state)
  const lead = active.find(inv => inv.seat === state.campaign?.leadSeat) || active[0]
  if (!lead) return
  drawTopFireFromDiscard(state, lead, api)
}

// ---------------------------------------------------------------------------
// 幕 / 议程推进
// ---------------------------------------------------------------------------
export function actReveal(state, act, api = {}) {
  const code = codeOf(act)

  if (code === ACT1_CODE) {
    discardAllEnemiesInPlay(state, api)
    placeLocationById(state, 'dormitories', api)
    placeLocationById(state, 'miskatonicQuad', api)
    api.spawnSetAsideEnemy(SERVANT_OF_FLAME_CODE, 'dormitories')
    const remainingFires = Number(boaOf(state).setAsideFireCount) || 0
    if (remainingFires > 0 && api.takeFromSetAside(FIRE_CODE)) {
      attachFireToLocation(state, 'yourFriendsRoom', api)
      setBoa(state, { setAsideFireCount: remainingFires - 1 })
    }
    discardSetAsideFires(state, api)
    info(api, '🔥 幕 1 背面：弃掉场上敌人；宿舍与大学广场入场；烈焰仆从生成于宿舍；朋友的房间着火，其余 4 张「着火了！」置入遭遇弃牌堆。')
    return true
  }

  if (code === ACT2_CODE) {
    setServantAside(state, api)
    discardAllEnemiesInPlay(state, api)
    const fires = (boaOf(state).fires || []).filter(id => id !== 'yourFriendsRoom')
    setBoa(state, { fires })
    api.removeLocationFromGame('yourFriendsRoom', { discardPlayerAttachments: true })
    for (const id of ['orneLibrary', 'scienceHall', 'warrenObservatory']) {
      placeLocationById(state, id, api)
    }
    info(api, '🏫 幕 2 背面：烈焰仆从治愈并放一边；移除朋友的房间；奥恩图书馆、科技馆与沃伦天文台入场。')
    return true
  }

  if (code === ACT3_CODE) {
    const investigators = activeInvestigators(state)
    const lead = investigators.find(inv => inv.seat === state.campaign?.leadSeat) || investigators[0]
    if (lead && api.takeFromSetAside(ARMITAGE_CODE)) {
      const seat = investigators.length === 1 ? lead.seat : Number(api.choose({
        kind: 'investigator', source: ACT3_CODE, seat: lead.seat,
        prompt: '选择接管亨利·阿米蒂奇博士的调查员。',
        options: investigators.map(inv => ({ id: String(inv.seat), label: inv.name })),
      }))
      api.giveAsset(seat, ARMITAGE_CODE, { ignoredSlots: ['ally'] })
    }
    const aside = state.setAsideEnemies?.find(enemy => codeOf(enemy) === SERVANT_OF_FLAME_CODE)
    const servant = aside ? api.restoreEnemyFromAside(aside.id, 'miskatonicQuad')
      : api.spawnSetAsideEnemy(SERVANT_OF_FLAME_CODE, 'miskatonicQuad')
    api.addCluesToLocation('miskatonicQuad', 3 * investigatorCount(state))
    const drawn = lead ? takeFireFromPool(state, investigatorCount(state), lead, api) : 0
    setBoa(state, { armitageInPlay: true, servantSpawnedForAct4: !!servant, servantDefeated: false })
    info(api, `📚 幕 3 背面：亨利·阿米蒂奇博士入场（不占盟友槽）；烈焰仆从现身大学广场并放置 ${3 * investigatorCount(state)} 个线索；抽取 ${drawn} 张「着火了！」。`)
    return true
  }

  if (code === ACT4_CODE) {
    setBoa(state, { defeatedPursuer: true })
    const choice = typeof api?.choose === 'function'
      ? api.choose({
        kind: 'choice',
        source: 'blazeOfGlory',
        seat: activeInvestigators(state)[0]?.seat ?? 0,
        prompt: '你们击败了戴面具的追兵。是否留下来救火，还是立即随阿米蒂奇博士撤离？',
        options: [
          { id: 'r2', label: '留下来救火！（→ 结局 2：拯救米斯卡塔尼克大学）' },
          { id: 'r3', label: '「没时间了。我们得走了。」（→ 结局 3：米斯卡塔尼克大学化为火海）' },
        ],
      })
      : 'r2'
    const resolutionKey = choice === 'r3' ? 'resolution3' : 'resolution2'
    info(api, resolutionKey === 'resolution2'
      ? '🚒 调查员决定留下来救火。（→ 结局 1 → 结局 2）'
      : '🏃 调查员随阿米蒂奇博士撤离校园。（→ 结局 1 → 结局 3）')
    safeCall(api, 'finish', resolutionKey)
    return true
  }

  return false
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)

  if (code === AGENDA1_CODE) {
    for (const inv of activeInvestigators(state)) {
      if (typeof api?.test === 'function') {
        api.test(inv.seat, 'willpower', 3, result => {
          if (!result?.success) {
            api.horror(inv.seat, 1)
          }
        }, 0, { code: AGENDA1_CODE, name: '宵禁时分' })
      }
    }
    info(api, '🌙 密谋 1 背面「宵禁时分」：每位调查员检定意志（3），失败受到 1 点恐惧。')
    return true
  }

  if (code === AGENDA2_CODE) {
    discardSetAsideFires(state, api)
    for (const inv of activeInvestigators(state)) {
      if (typeof api?.test === 'function') {
        api.test(inv.seat, 'agility', 3, result => {
          if (!result?.success) {
            api.damage(inv.seat, 1)
          }
        }, 0, { code: AGENDA2_CODE, name: '火起' })
      }
    }
    info(api, '🔥 密谋 2 背面「火起」：将仍在场外的「着火了！」置入遭遇弃牌堆；每位调查员检定敏捷（3），失败受到 1 点伤害。')
    return true
  }

  if (code === AGENDA3_CODE) {
    for (const inv of activeInvestigators(state)) {
      if (api.defeatInvestigator(inv.seat, { cause: 'scenario' })) {
        inv.agendaPhysicalTrauma = true
      }
    }
    info(api, '☠️ 密谋 3 背面「野火遍地」：所有未撤退的幸存调查员被击败并承受 1 点肉体创伤。')
    safeCall(api, 'finish', 'noResolution')
    return true
  }

  return false
}

export function checkObjectives(state, api = {}) {
  const act = currentActCode(state)
  const active = activeInvestigators(state)

  if (act === ACT2_CODE) {
    if (active.length > 0 && active.every(inv => inv.location === 'miskatonicQuad')) {
      info(api, '🏫 所有未被击败的调查员均已抵达大学广场。（推进幕 2）')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === ACT4_CODE) {
    if (boaOf(state).servantDefeated) {
      info(api, '🔥 烈焰仆从已被击败。（推进幕 4）')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  return false
}

export function enemyDefeated(state, enemy, api = {}) {
  if (codeOf(enemy) !== SERVANT_OF_FLAME_CODE) return false
  setBoa(state, { servantDefeated: true })
  info(api, '🔥 烈焰仆从被击败！')
  return false
}

export function allResigned(state, api = {}) {
  safeCall(api, 'finish', 'noResolution')
}

// ---------------------------------------------------------------------------
// 混乱标记（镜像 SpreadingFlames.hs）
// ---------------------------------------------------------------------------
export function resolveChaosToken(state, inv, token) {
  void inv
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  const actNum = currentActNumber(state)
  if (face === 'skull') return { delta: -(actNum + (hard ? 1 : 0)) }
  if (face === 'tablet') {
    return {
      delta: hard ? -2 : -1,
      drawAnother: true,
      onFail: [{ type: 'takeDamage', amount: 1 }],
    }
  }
  if (face === 'elderthing') {
    return {
      delta: hard ? -4 : -3,
      onFail: [{ type: 'scenarioToken', token: 'elderthing', mode: 'drawDiscardFire', hard }],
    }
  }
  return null
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect.mode === 'drawDiscardFire') {
    const deficit = Number(effect.test?.failedBy ?? effect.deficit ?? effect.failedBy ?? 0)
    if (!effect.hard && deficit < 2) return false
    return drawTopFireFromDiscard(state, inv, api)
  }
  return false
}

export function tokenMeanings() {
  return SCENARIO_TEXT.tokens
}

// ---------------------------------------------------------------------------
// 结局（noResolution / resolution1 / resolution2 / resolution3）
// ---------------------------------------------------------------------------
function awardArmitageChoice(state, api, reason) {
  const campaign = state.campaign
  if (!campaign?.investigators) return null
  if (Object.values(campaign.investigators).some(record => record.deck?.includes(ARMITAGE_CODE))) {
    const existing = Object.values(campaign.investigators).find(record => record.deck?.includes(ARMITAGE_CODE))
    return existing?.name || null
  }
  const candidates = Object.values(campaign.investigators).filter(record => record.status === 'active')
  if (!candidates.length) return null
  const answer = typeof api?.choose === 'function'
    ? api.choose({
      kind: 'storyCard',
      source: ARMITAGE_CODE,
      seat: campaign.leadSeat ?? candidates[0].seat,
      prompt: '选择一位调查员持有「亨利·阿米蒂奇博士」剧情支援？（加入其牌组，不计入牌组张数）',
      canSkip: true,
      options: [
        { id: 'skip', label: '暂不加入牌组' },
        ...candidates.map(record => ({ id: String(record.seat), label: `加入 ${record.name} 的牌组` })),
      ],
    })
    : String(candidates[0].seat)
  if (answer === 'skip') return null
  const seat = Number(answer)
  if (typeof api?.campaignCardChange === 'function') {
    api.campaignCardChange(campaign, seat, ARMITAGE_CODE, 'add', reason)
  } else if (campaign.investigators[seat]?.deck && !campaign.investigators[seat].deck.includes(ARMITAGE_CODE)) {
    campaign.investigators[seat].deck.push(ARMITAGE_CODE)
  }
  return campaign.investigators[seat]?.name || null
}

export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const finalKey = String(key)
  const effects = []
  let bonus = 0

  if (finalKey === 'noResolution') {
    bonus = 2
    effects.push({ record: { miskatonicUniversityBurned: true } })
    effects.push({ trauma: { mental: 1 } })
    for (const inv of state.investigators || []) {
      if (inv.agendaPhysicalTrauma) effects.push({ targets: inv.seat, trauma: { physical: 1 } })
    }
    info(infoApi, '无结局：记录「米斯卡塔尼克大学化为火海」，全员承受 1 点精神创伤并获得 2 点额外经验。')
  } else if (finalKey === 'resolution1') {
    bonus = 3
    const bearerName = awardArmitageChoice(state, api, 'spreadingFlames:resolution1')
    effects.push({ record: { investigatorsDefeatedTheirMaskedPursuer: true } })
    if (bearerName) effects.push({ record: { drHenryArmitageBearer: bearerName } })
    info(infoApi, '结局 1：记录「调查员击败了戴面具的追兵」，指派「亨利·阿米蒂奇博士」持有者，全员获得 3 点额外经验。')
  } else if (finalKey === 'resolution2') {
    // R1 → R2：包含 R1 的击败追兵/阿米蒂奇/3 XP + R2 的拯救大学/+1 XP/1 肉体创伤
    bonus = 4
    const bearerName = awardArmitageChoice(state, api, 'spreadingFlames:resolution2')
    effects.push({ record: { investigatorsDefeatedTheirMaskedPursuer: true } })
    effects.push({ record: { investigatorsSavedMiskatonicUniversity: true } })
    if (bearerName) effects.push({ record: { drHenryArmitageBearer: bearerName } })
    effects.push({ trauma: { physical: 1 } })
    info(infoApi, '结局 2：记录「调查员击败了戴面具的追兵」与「调查员拯救了米斯卡塔尼克大学」，获得阿米蒂奇博士、4 点额外经验，全员承受 1 点肉体创伤。')
  } else if (finalKey === 'resolution3') {
    // R1 → R3：包含 R1 的击败追兵/阿米蒂奇/3 XP + R3 的大学化为火海/1 精神创伤
    bonus = 3
    const bearerName = awardArmitageChoice(state, api, 'spreadingFlames:resolution3')
    effects.push({ record: { investigatorsDefeatedTheirMaskedPursuer: true } })
    effects.push({ record: { miskatonicUniversityBurned: true } })
    if (bearerName) effects.push({ record: { drHenryArmitageBearer: bearerName } })
    effects.push({ trauma: { mental: 1 } })
    info(infoApi, '结局 3：记录「调查员击败了戴面具的追兵」与「米斯卡塔尼克大学化为火海」，获得阿米蒂奇博士、3 点额外经验，全员承受 1 点精神创伤。')
  }

  return {
    bonus,
    award: true,
    effects,
    flowData: { resolution: finalKey, fires: [...(boaOf(state).fires || [])] },
  }
}

export function scenarioSummary(state) {
  const current = boaOf(state)
  return {
    chapter: CHAPTER_ID,
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    fires: [...(current.fires || [])],
    setAsideFireCount: Number(current.setAsideFireCount) || 0,
    armitageInPlay: current.armitageInPlay === true,
    servantDefeated: current.servantDefeated === true,
  }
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
  actions,
  fastActions,
  performAction,
  resolveEncounter,
  phaseBegan,
  doomPlaced,
  actReveal,
  agendaReveal,
  checkObjectives,
  enemyDefeated,
  allResigned,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings,
  resolution,
  scenarioSummary,
  currentActCode,
  currentAgendaCode,
  boaOf,
  codeOf,
}
