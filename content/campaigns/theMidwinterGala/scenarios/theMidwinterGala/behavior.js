// 独立支线《仲冬晚会》（The Midwinter Gala · 71001）· 剧本行为钩子。
//
// 参考：
//   Scenario/Scenarios/TheMidwinterGala.hs
//   src/cards/cards-data.js（71001–71062）
//
// 核心机制：
//   1. 五大阵营选择（基金会 / 密斯卡托尼克大学 / 辛迪加 / 银暮秘社 / 金斯波特居民）：
//      决定起始领袖支援、一楼结盟宾客、随机对手阵营、幕 1b 专属对手遭遇卡洗入、
//      「传说中的宝石」五套专属幕间布置、幕 2 竞逐线索与宝石条件、阵营专属结局与计分加成。
//   2. 宾客与咒缚：宾客支援不占盟友槽；谈判（难度 3）夺取控制权；无血者+苍白灯笼将宾客咒缚；
//      夺取并打碎苍白灯笼（4 伤害）可解除全场咒缚并入胜利区。
//   3. 无血者双面（无声潜伏者 71045 → 释放 71045b）、德克兰·皮尔斯（71051）、萨纳斯之宝（71052）。
//   4. 13 项晚会任务计分（每满 10 分奖励 1 XP，上限 5 XP）与三档混乱袋标记取值。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { registeredEntry } from '../../../../../src/engine/ability.js'
import {
  ALL_GUEST_ASSET_CODES, ALL_LEADER_ASSET_CODES, ALL_RIVAL_STORY_CODES,
  FACTIONS, FACTION_BY_RESOLUTION, FACTION_ORDER,
  activeInvestigators, codeOf, factionDef, galaOf, investigatorCount,
  isHardSide, locationOf, setGala, shuffleWith,
} from '../../shared.js'
import {
  ACT1_CODE, ACT2_CODE, AGENDA1B_MONSTER_PACK, AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE,
  BLOODLESS_SILENT_CODE, BLOODLESS_UNLEASHED_CODE, DECLAN_PEARCE_CODE, ENCOUNTER_DECK,
  GROUND_FLOOR_IDS, JEWEL_OF_SARNATH_CODE, LOCATIONS, PALE_LANTERN_BEGUILING_CODE,
  PALE_LANTERN_HYPNOTIC_CODE, PRIVATE_LOCATION_IDS, SCENARIO_TEXT, SECOND_FLOOR_IDS,
  SET_ASIDE_ALIASES, SET_ASIDE_LOCATION_IDS, START_LOCATION,
} from './definition.js'

const CHAPTER_ID = 'theMidwinterGala'
const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])
const label = code => ALL_CARDS[code]?.nameZh || ALL_CARDS[code]?.name || code
const leadSeatOf = state => {
  const lead = state.campaign?.leadSeat
  const active = activeInvestigators(state)
  return active.some(inv => inv.seat === lead) ? lead : (active[0]?.seat ?? 0)
}
const groupClues = state => activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)

function spendGroupClues(state, amount) {
  let remaining = Math.max(0, Number(amount) || 0)
  for (const inv of activeInvestigators(state)) {
    if (remaining <= 0) break
    const spend = Math.min(Number(inv.clues) || 0, remaining)
    inv.clues -= spend
    remaining -= spend
  }
  state.clues = activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
  return remaining === 0
}

function addVictoryCard(state, code, api = {}) {
  state.victoryDisplay ||= []
  const target = String(code)
  if (state.victoryDisplay.some(item => codeOf(item) === target)) return false
  const card = ALL_CARDS[target] || {}
  if (typeof api?.addStoryToVictory === 'function' && (card.type === 'story' || card.type === 'asset')) {
    api.addStoryToVictory(target)
    if (state.victoryDisplay.some(item => codeOf(item) === target)) return true
  }
  state.victoryDisplay.push({
    id: `victory:${target}`,
    code: target,
    originalCode: target,
    name: label(target),
    victory: Number(card.victory) || 0,
  })
  return true
}

function spawnEnemyAt(state, code, locationId, api = {}, options = {}) {
  const existing = (state.enemies || []).find(enemy => codeOf(enemy) === code)
  if (existing && !options.allowDuplicate) return existing
  const def = (state.scenario?.enemies || {})[code] || ALL_CARDS[code] || {}
  const perInv = def.healthPerInvestigator ? investigatorCount(state) : 1
  const declanBonus = code === DECLAN_PEARCE_CODE ? 2 * investigatorCount(state) : 0
  const baseHealth = def.health != null ? (Number(def.health) * perInv + declanBonus) : null
  if (typeof api?.spawn === 'function') {
    const spawned = api.spawn(code, locationId, options)
    if (spawned) {
      if (baseHealth != null) spawned.health = baseHealth
      if (options.exhausted) spawned.exhausted = true
      if (Number.isFinite(options.damageTaken)) spawned.damageTaken = options.damageTaken
      return spawned
    }
  }
  state.enemies ||= []
  const enemy = {
    id: `${code}-${state.round ?? 1}-${state.enemies.length + 1}`,
    code,
    originalCode: code,
    name: label(code),
    fight: def.fight ?? 2,
    evade: def.evade ?? 2,
    health: baseHealth,
    damage: def.damage || 0,
    horror: def.horror || 0,
    damageTaken: Number(options.damageTaken) || 0,
    doom: 0,
    location: locationId,
    engagedSeat: options.engagedSeat ?? null,
    exhausted: Boolean(options.exhausted),
    traits: [...(def.traits || [])],
    elite: (def.traits || []).includes('Elite'),
    aloof: Boolean(def.aloof),
    hunter: Boolean(def.hunter),
    massive: Boolean(def.massive),
  }
  state.enemies.push(enemy)
  return enemy
}

function giveControlledAsset(state, seat, code, api = {}, extra = {}) {
  const inv = (state.investigators || [])[seat]
  if (!inv) return null
  inv.assets ||= []
  const existing = inv.assets.find(asset => codeOf(asset) === code)
  if (existing) return existing
  if (typeof api?.giveAsset === 'function') {
    const given = api.giveAsset(seat, code, extra)
    if (given) return given
  }
  const card = ALL_CARDS[code] || {}
  const instance = {
    id: `${code}-${seat}-${inv.assets.length + 1}`,
    code,
    originalCode: code,
    name: label(code),
    exhausted: false,
    damage: Number(extra.damage) || 0,
    horror: Number(extra.horror) || 0,
    doom: Number(extra.doom) || 0,
    storyAsset: true,
    traits: [...(card.traits || [])],
    ...extra,
  }
  inv.assets.push(instance)
  return instance
}

function addGlobalStoryCard(state, code) {
  state.storyAssets ||= []
  if (state.storyAssets.some(asset => codeOf(asset) === code)) return
  const card = ALL_CARDS[code] || {}
  state.storyAssets.push({
    id: `story:${code}`,
    code,
    originalCode: code,
    name: label(code),
    global: true,
    traits: [...(card.traits || [])],
    clues: 0,
    exhausted: false,
  })
}

function wireFloorConnections(state) {
  const current = galaOf(state)
  const gf = current.groundFloorOrder || [...GROUND_FLOOR_IDS]
  const sf = current.secondFloorOrder || [...SECOND_FLOOR_IDS]
  const lobby = locationOf(state, 'lobby')
  const chamber = locationOf(state, 'lanternChamber')
  const hasSecondFloor = sf.some(id => Boolean(locationOf(state, id)))
  if (lobby) {
    const links = ['lanternChamber', gf[0]]
    if (hasSecondFloor && locationOf(state, sf[0])) links.push(sf[0])
    lobby.connections = links
  }
  if (chamber) chamber.connections = ['lobby']
  for (let i = 0; i < gf.length; i += 1) {
    const loc = locationOf(state, gf[i])
    if (!loc) continue
    const links = []
    if (i === 0) links.push('lobby')
    else links.push(gf[i - 1])
    if (i + 1 < gf.length) links.push(gf[i + 1])
    loc.connections = links
  }
  if (hasSecondFloor) {
    for (let i = 0; i < sf.length; i += 1) {
      const loc = locationOf(state, sf[i])
      if (!loc) continue
      const links = []
      if (i === 0) links.push('lobby')
      else links.push(sf[i - 1])
      if (i + 1 < sf.length) links.push(sf[i + 1])
      loc.connections = links
    }
  }
}

function chooseAlliedFaction(state, api = {}) {
  const recorded = state.campaign?.records?.alliedFaction
  if (recorded && FACTIONS[recorded]) return recorded
  const preselected = galaOf(state).alliedFaction
  if (preselected && FACTIONS[preselected]) return preselected
  if (typeof api?.choose === 'function') {
    const answer = api.choose({
      kind: 'choice',
      source: 'midwinterChooseFaction',
      seat: leadSeatOf(state),
      prompt: '谁是你的神秘联络人？选择一个结盟阵营（决定起始领袖、宾客、目标与结局）。',
      options: FACTION_ORDER.map(id => ({
        id,
        label: `${FACTIONS[id].name}（${FACTIONS[id].leaderName}）`,
      })),
    })
    if (answer && FACTIONS[answer]) return answer
  }
  return 'theFoundation'
}

// ---------------------------------------------------------------------------
// 布置（setup）
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (galaOf(state).setup) return galaOf(state)
  const alliedId = chooseAlliedFaction(state, api)
  const allied = factionDef(alliedId)
  const others = FACTION_ORDER.filter(id => id !== allied.id)
  const recordedRival = state.campaign?.records?.rivalFaction
  const rivalId = recordedRival && others.includes(recordedRival)
    ? recordedRival
    : shuffleWith(api, others)[0]
  const rival = factionDef(rivalId)
  const neutralFactions = others.filter(id => id !== rival.id).map(id => FACTIONS[id])

  const groundFloorOrder = shuffleWith(api, [...GROUND_FLOOR_IDS])
  const secondFloorOrder = shuffleWith(api, [...SECOND_FLOOR_IDS])
  const alliedGuestsShuffled = shuffleWith(api, [...allied.guests])
  const neutralGuestsShuffled = shuffleWith(api, neutralFactions.flatMap(f => [...f.guests]))
  const initialNeutralGuests = neutralGuestsShuffled.slice(0, 3)
  const guestDeck = neutralGuestsShuffled.slice(3)

  const lead = leadSeatOf(state)
  const guests = [
    {
      code: allied.leaderAsset,
      name: label(allied.leaderAsset),
      location: START_LOCATION,
      controllerSeat: lead,
      spellbound: false,
      isLeader: true,
      damage: 0,
      horror: 0,
      exhausted: false,
    },
    ...alliedGuestsShuffled.map((code, index) => ({
      code,
      name: label(code),
      location: groundFloorOrder[index],
      controllerSeat: null,
      spellbound: false,
      isLeader: false,
      damage: 0,
      horror: 0,
      exhausted: false,
    })),
    ...initialNeutralGuests.map((code, index) => ({
      code,
      name: label(code),
      location: groundFloorOrder[index],
      controllerSeat: null,
      spellbound: false,
      isLeader: false,
      damage: 0,
      horror: 0,
      exhausted: false,
    })),
  ]

  const removedCodes = [
    allied.rivalCard,
    ...rival.guests,
    ...neutralFactions.flatMap(f => [f.storyAllied, f.leaderAsset, f.rivalCard]),
  ]

  setGala(state, {
    setup: true,
    alliedFaction: allied.id,
    rivalFaction: rival.id,
    leaderCode: allied.leaderAsset,
    alliedStoryCode: allied.storyAllied,
    rivalStoryCode: rival.storyRival,
    rivalEnemyCode: rival.leaderEnemy,
    rivalCardCode: rival.rivalCard,
    groundFloorOrder,
    secondFloorOrder,
    guestDeck,
    guests,
    removedCodes,
    bloodlessForm: 'silent',
    paleLantern: {
      face: 'hypnotic',
      attachedTo: 'bloodless',
      location: 'lanternChamber',
      controllerSeat: null,
      damage: 0,
    },
    jewel: {
      state: 'setAside',
      hostCode: null,
      location: null,
      controllerSeat: null,
      damage: 0,
      doom: 0,
    },
    mysteries: {},
    rivalClues: 0,
    rivalResolved: false,
    declanClues: 0,
    interludeResolved: false,
    agenda3Defeated: false,
    lobbyGuestRound: 0,
    lodgeSenseUsedRound: { round: 0, count: 0 },
    score: null,
  })

  if (state.campaign?.records) {
    state.campaign.records.alliedFaction = allied.id
    state.campaign.records.rivalFaction = rival.id
  }

  info(api, `🎭 仲冬晚会：结盟阵营「${allied.name}」（领袖：${allied.leaderName}），对手阵营「${rival.name}」（专属对手卡：${label(rival.rivalCard)}）。`)
  return galaOf(state)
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
  const current = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = [...current.secondFloorOrder]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  return ['lobby', 'lanternChamber', ...current.groundFloorOrder]
}

export function locationPlaced(state, loc, api = {}, seat = null) {
  void api
  void seat
  if (!loc) return
  loc.revealed = true
  const card = ALL_CARDS[codeOf(loc)] || {}
  const perPlayer = Number(loc.cluesPerInvestigator ?? card.clues)
  loc.clues = Number.isFinite(perPlayer) ? perPlayer * investigatorCount(state) : 0
}

export function afterDeckSetup(state, events = null, helper = {}) {
  void events
  const api = helper?.api || {}
  const current = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside ||= [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations ||= [...current.secondFloorOrder]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  wireFloorConnections(state)
  const lead = leadSeatOf(state)
  giveControlledAsset(state, lead, current.leaderCode, api)
  spawnEnemyAt(state, BLOODLESS_SILENT_CODE, 'lanternChamber', api, { exhausted: true })
  info(api, `🕯️ 仲冬晚会布置完成：${label(current.leaderCode)} 加入 ${state.investigators?.[lead]?.name || '队长'} 控制下；无血者横置潜伏于灯笼密室，宾客牌库余 ${current.guestDeck.length} 张。`)
  return {
    alliedFaction: current.alliedFaction,
    rivalFaction: current.rivalFaction,
    leaderCode: current.leaderCode,
    rivalCardCode: current.rivalCardCode,
    guestDeckCount: current.guestDeck.length,
  }
}

/** 单测/直调入口（不经过大厅）。 */
export function setupScenario(state, api = {}) {
  state.locations = []
  state.enemies = []
  state.storyAssets = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.gala
  const report = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = [...report.secondFloorOrder]
  for (const id of ['lobby', 'lanternChamber', ...report.groundFloorOrder]) {
    const instance = { ...clone(LOCATIONS[id]), clues: 0, revealed: true }
    state.locations.push(instance)
    locationPlaced(state, instance, api)
  }
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = START_LOCATION
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(loc => loc.id) }
}

// ---------------------------------------------------------------------------
// 宾客 / 咒缚 / 苍白灯笼 / 萨纳斯之宝 内部助手
// ---------------------------------------------------------------------------
function investigatorControlsGuest(state, seat) {
  const current = galaOf(state)
  if ((current.guests || []).some(guest => guest.controllerSeat === seat && !guest.spellbound)) return true
  const inv = (state.investigators || [])[seat]
  return Boolean(inv && (inv.assets || []).some(asset => {
    const traits = ALL_CARDS[codeOf(asset)]?.traits || asset.traits || []
    return traits.includes('Guest')
  }))
}

function guestLocationOf(state, guest) {
  if (!guest) return null
  if (guest.controllerSeat != null) {
    return (state.investigators || [])[guest.controllerSeat]?.location || guest.location
  }
  return guest.location
}

function spellbindGuest(state, guest, api = {}) {
  if (!guest || guest.spellbound) return false
  const current = galaOf(state)
  if (guest.isLeader) {
    if (guest.controllerSeat != null) {
      const owner = (state.investigators || [])[guest.controllerSeat]
      if (owner?.assets) owner.assets = owner.assets.filter(a => codeOf(a) !== guest.code)
    }
    setGala(state, { guests: (current.guests || []).filter(item => item.code !== guest.code) })
    info(api, `🕯️ 领袖宾客「${guest.name}」将被咒缚，改为从游戏中移除。`)
    return true
  }
  const loc = guestLocationOf(state, guest)
  if (guest.controllerSeat != null) {
    const owner = (state.investigators || [])[guest.controllerSeat]
    if (owner?.assets) owner.assets = owner.assets.filter(a => codeOf(a) !== guest.code)
  }
  guest.controllerSeat = null
  guest.location = loc || START_LOCATION
  guest.spellbound = true
  guest.damage = 0
  guest.horror = 0
  info(api, `🕯️ 宾客「${guest.name}」被咒缚：失去控制、翻至背面并治愈所有伤害与恐惧。`)
  return true
}

function unspellbindGuest(state, guest, api = {}) {
  if (!guest || !guest.spellbound) return false
  guest.spellbound = false
  guest.exhausted = false
  info(api, `✨ 「${guest.name}」解除咒缚并翻回正面。`)
  return true
}

function grantJewelControl(state, seat, api = {}, { damage = null, doom = null } = {}) {
  const current = galaOf(state)
  const prev = current.jewel || {}
  const nextDamage = damage != null ? damage : (Number(prev.damage) || 0)
  const nextDoom = doom != null ? doom : (Number(prev.doom) || 0)
  const inv = (state.investigators || [])[seat]
  giveControlledAsset(state, seat, JEWEL_OF_SARNATH_CODE, api, { damage: nextDamage, doom: nextDoom })
  setGala(state, {
    jewel: {
      state: 'controlled',
      hostCode: null,
      location: inv?.location || null,
      controllerSeat: seat,
      damage: nextDamage,
      doom: nextDoom,
    },
  })
  info(api, `💎 ${inv?.name || `座位 ${seat}`} 控制了「萨纳斯之宝」（伤害 ${nextDamage}，毁灭 ${nextDoom}）。`)
  return true
}

function flipBloodlessToUnleashed(state, api = {}, { keepDamage = false } = {}) {
  const current = galaOf(state)
  const silent = (state.enemies || []).find(enemy => codeOf(enemy) === BLOODLESS_SILENT_CODE)
  const loc = silent?.location || 'lanternChamber'
  const perInv = investigatorCount(state)
  const damageTaken = keepDamage ? 3 * perInv : (Number(silent?.damageTaken) || 0)
  if (silent) {
    for (const inv of state.investigators || []) {
      inv.engaged = (inv.engaged || []).filter(id => id !== silent.id)
    }
    state.enemies = state.enemies.filter(enemy => enemy !== silent)
  }
  const unleashed = spawnEnemyAt(state, BLOODLESS_UNLEASHED_CODE, loc, api, {
    exhausted: keepDamage,
    damageTaken,
  })
  setGala(state, { bloodlessForm: 'unleashed' })
  info(api, `👹 无血者翻至（释放）面「${label(BLOODLESS_UNLEASHED_CODE)}」（生命 ${unleashed.health}，已受伤 ${unleashed.damageTaken}）。`)
  return unleashed
}

function resolveRivalInterludeSetup(state, api = {}) {
  const current = galaOf(state)
  const rival = factionDef(current.rivalFaction)
  addGlobalStoryCard(state, rival.storyRival)
  const lead = (state.investigators || [])[leadSeatOf(state)]
  const spawnAt = lead?.location || START_LOCATION
  spawnEnemyAt(state, rival.leaderEnemy, spawnAt, api)
  state.encounterDeck ||= []
  state.encounterDeck.push(rival.rivalCard)
  state.encounterDeck = shuffleWith(api, state.encounterDeck)
  info(api, `⚔️ 对手阵营「${rival.name}」现身：${label(rival.leaderEnemy)} 在「${locationOf(state, spawnAt)?.name || spawnAt}」入场，专属遭遇卡「${label(rival.rivalCard)}」洗入遭遇牌库。`)
}

function resolveAlliedInterludeSetup(state, api = {}) {
  const current = galaOf(state)
  const allied = factionDef(current.alliedFaction)
  addGlobalStoryCard(state, allied.storyAllied)
  const sf = current.secondFloorOrder || [...SECOND_FLOOR_IDS]

  if (allied.id === 'theFoundation') {
    spawnEnemyAt(state, DECLAN_PEARCE_CODE, 'lanternChamber', api, { exhausted: true })
    const bloodless = (state.enemies || []).find(enemy =>
      codeOf(enemy) === BLOODLESS_SILENT_CODE || codeOf(enemy) === BLOODLESS_UNLEASHED_CODE)
    if (bloodless) {
      setGala(state, {
        jewel: { state: 'attachedEnemy', hostCode: codeOf(bloodless), location: bloodless.location, controllerSeat: null, damage: 0, doom: 0 },
        interludeResolved: true,
      })
      info(api, '💎 幕间（基金会）：德克兰·皮尔斯横置入场于灯笼密室；萨纳斯之宝附属在无血者上。')
    } else {
      setGala(state, {
        jewel: { state: 'attachedLocation', hostCode: null, location: 'lanternChamber', controllerSeat: null, damage: 0, doom: 0 },
        interludeResolved: true,
      })
      info(api, '💎 幕间（基金会）：德克兰·皮尔斯横置入场于灯笼密室；无血者不在场，萨纳斯之宝附属在灯笼密室。')
    }
    return
  }

  if (allied.id === 'miskatonicUniversity') {
    const rightmost = sf[sf.length - 1] || 'parlor'
    spawnEnemyAt(state, DECLAN_PEARCE_CODE, rightmost, api)
    setGala(state, {
      jewel: { state: 'attachedEnemy', hostCode: DECLAN_PEARCE_CODE, location: rightmost, controllerSeat: null, damage: 0, doom: 0 },
      interludeResolved: true,
    })
    info(api, `💎 幕间（密斯卡托尼克大学）：德克兰·皮尔斯入场于最右侧二楼地点「${locationOf(state, rightmost)?.name || rightmost}」，萨纳斯之宝附属在其上。`)
    return
  }

  if (allied.id === 'theSyndicate') {
    const topCard = state.encounterDeck?.length ? state.encounterDeck.pop() : '71053'
    const mixed = shuffleWith(api, [JEWEL_OF_SARNATH_CODE, DECLAN_PEARCE_CODE, topCard])
    const mysteries = {}
    sf.forEach((locId, idx) => {
      mysteries[locId] = { code: mixed[idx], peeked: false }
    })
    setGala(state, {
      mysteries,
      jewel: { state: 'mystery', hostCode: null, location: sf.find(id => mysteries[id].code === JEWEL_OF_SARNATH_CODE) || sf[0], controllerSeat: null, damage: 0, doom: 0 },
      interludeResolved: true,
    })
    info(api, '💎 幕间（辛迪加）：萨纳斯之宝、德克兰·皮尔斯与遭遇牌库顶 1 张牌混洗，面朝下置于 3 间二楼房间下方作为「谜团」。')
    return
  }

  if (allied.id === 'theSilverTwilightLodge') {
    state.encounterDeck = shuffleWith(api, [...(state.encounterDeck || []), ...(state.encounterDiscard || [])])
    state.encounterDiscard = []
    const takeCount = Math.min(7, state.encounterDeck.length)
    const taken = state.encounterDeck.splice(state.encounterDeck.length - takeCount, takeCount)
    const bottomNine = shuffleWith(api, [...taken, JEWEL_OF_SARNATH_CODE, DECLAN_PEARCE_CODE])
    // 数组索引 0 为牌库底，末位为牌库顶。
    state.encounterDeck = [...bottomNine, ...state.encounterDeck]
    const undefeated = activeInvestigators(state).length
    const discardCount = undefeated === 1 ? 12 : undefeated === 2 ? 6 : 0
    for (let i = 0; i < discardCount && state.encounterDeck.length; i += 1) {
      state.encounterDiscard.push(state.encounterDeck.pop())
    }
    setGala(state, {
      jewel: { state: 'encounterDeck', hostCode: null, location: null, controllerSeat: null, damage: 0, doom: 0 },
      interludeResolved: true,
    })
    info(api, `💎 幕间（银暮秘社）：萨纳斯之宝与德克兰·皮尔斯混入牌库底 9 张中（按人数弃掉顶部 ${discardCount} 张）。`)
    return
  }

  // Locals of Kingsport
  spawnEnemyAt(state, DECLAN_PEARCE_CODE, 'lanternChamber', api, { exhausted: true })
  const dmg = investigatorCount(state)
  setGala(state, {
    jewel: { state: 'attachedEnemy', hostCode: DECLAN_PEARCE_CODE, location: 'lanternChamber', controllerSeat: null, damage: dmg, doom: 1 },
    interludeResolved: true,
  })
  const deck = [...(galaOf(state).guestDeck || [])]
  if (deck.length) {
    const revealed = deck.shift()
    const guests = [...(galaOf(state).guests || []), {
      code: revealed,
      name: label(revealed),
      location: 'lobby',
      controllerSeat: null,
      spellbound: false,
      isLeader: false,
      damage: 0,
      horror: 0,
      exhausted: false,
    }]
    setGala(state, { guestDeck: deck, guests })
    info(api, `💎 幕间（金斯波特居民）：德克兰·皮尔斯在灯笼密室携带萨纳斯之宝（${dmg} 伤害、1 毁灭）；宾客「${label(revealed)}」在门厅入场。`)
  } else {
    info(api, `💎 幕间（金斯波特居民）：德克兰·皮尔斯在灯笼密室携带萨纳斯之宝（${dmg} 伤害、1 毁灭）。`)
  }
}

// ---------------------------------------------------------------------------
// 幕 / 议程推进与目标判定
// ---------------------------------------------------------------------------
export function actReveal(state, act, api = {}) {
  const code = codeOf(act)
  const current = galaOf(state)
  if (code === ACT1_CODE) {
    const sf = current.secondFloorOrder || [...SECOND_FLOOR_IDS]
    for (const id of sf) {
      if (!locationOf(state, id)) {
        if (typeof api?.place === 'function') api.place(id)
        else {
          const loc = { ...clone(LOCATIONS[id]), clues: 0, revealed: true }
          state.locations.push(loc)
          locationPlaced(state, loc, api)
        }
      }
    }
    state.scenarioZones ||= {}
    state.scenarioZones.setAsideLocations = []
    wireFloorConnections(state)
    info(api, `🏛️ 幕 1 背面「获得人脉」：二楼三间房间（${sf.map(id => locationOf(state, id)?.name || id).join(' — ')}）置于门厅上方。`)
    resolveRivalInterludeSetup(state, api)
    resolveAlliedInterludeSetup(state, api)
    return true
  }
  if (code === ACT2_CODE) {
    const allied = factionDef(current.alliedFaction)
    info(api, `🎉 幕 2 背面「派对结束」：你们携萨纳斯之宝完成「${allied.name}」目标！（→ 结局 1 → ${allied.resolution}）`)
    safeCall(api, 'finish', allied.resolution)
    return true
  }
  return false
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)
  if (code === AGENDA1_CODE) {
    state.encounterDeck = shuffleWith(api, [
      ...(state.encounterDeck || []),
      ...(state.encounterDiscard || []),
      ...AGENDA1B_MONSTER_PACK,
    ])
    state.encounterDiscard = []
    info(api, '🐾 密谋 1 背面「是谁放出了古革？」：5 名梦境怪物、2 张恶毒伏击与遭遇弃牌堆混洗入遭遇牌库。')
    return true
  }
  if (code === AGENDA2_CODE) {
    const silent = (state.enemies || []).find(enemy => codeOf(enemy) === BLOODLESS_SILENT_CODE)
    if (silent) {
      flipBloodlessToUnleashed(state, api, { keepDamage: false })
    } else {
      for (const inv of activeInvestigators(state)) {
        if (inv.horror > 0) inv.horror = Math.max(0, inv.horror - 1)
      }
      info(api, '🕯️ 密谋 2 背面「骚乱爆发」：无血者（无声潜伏者）不在场，每位调查员治愈 1 点恐惧。')
    }
    return true
  }
  if (code === AGENDA3_CODE) {
    setGala(state, { agenda3Defeated: true })
    for (const inv of state.investigators || []) {
      if (!inv.defeated && !inv.resigned) inv.defeated = true
    }
    info(api, '☠️ 密谋 3 背面「金斯波特的告别」：每位调查员被击败并遭受 1 点精神创伤。（→ 无结局）')
    safeCall(api, 'finish', 'noResolution')
    return true
  }
  return false
}

function canAdvanceAct1(state) {
  if (currentActCode(state) !== ACT1_CODE) return false
  if ((state.agendaIndex ?? 0) < 1) return false
  const active = activeInvestigators(state)
  if (!active.length) return false
  if (!active.every(inv => investigatorControlsGuest(state, inv.seat))) return false
  return groupClues(state) >= 3 * investigatorCount(state)
}

function canAdvanceAct2(state) {
  if (currentActCode(state) !== ACT2_CODE) return false
  const current = galaOf(state)
  const jewel = current.jewel || {}
  if (jewel.state !== 'controlled' || jewel.controllerSeat == null) return false
  const controller = (state.investigators || [])[jewel.controllerSeat]
  if (!controller || controller.defeated || controller.resigned) return false
  const allied = factionDef(current.alliedFaction)
  const neededClues = allied.advanceCluesPerInvestigator * investigatorCount(state)
  if (groupClues(state) < neededClues) return false
  if (allied.id === 'theSyndicate' && controller.location !== 'lobby') return false
  if (allied.id === 'localsOfKingsport' && ((Number(jewel.damage) || 0) > 0 || (Number(jewel.doom) || 0) > 0)) return false
  return true
}

export function checkObjectives(state, api = {}) {
  const act = currentActCode(state)
  if (act === ACT1_CODE && canAdvanceAct1(state)) {
    const cost = 3 * investigatorCount(state)
    spendGroupClues(state, cost)
    info(api, `🔍 全员均控制宾客且处于密谋 2a/3a：共同支付 ${cost} 个线索推进幕 1！`)
    safeCall(api, 'advanceAct')
    return true
  }
  if (act === ACT2_CODE && canAdvanceAct2(state)) {
    const allied = factionDef(galaOf(state).alliedFaction)
    const cost = allied.advanceCluesPerInvestigator * investigatorCount(state)
    if (cost > 0) spendGroupClues(state, cost)
    info(api, `💎 达成「${allied.name}」萨纳斯之宝目标（支付 ${cost} 线索）：推进幕 2！`)
    safeCall(api, 'advanceAct')
    return true
  }
  return false
}

export function enemyDefeated(state, enemy, api = {}) {
  const code = codeOf(enemy)
  const current = galaOf(state)
  if (code === BLOODLESS_SILENT_CODE) {
    flipBloodlessToUnleashed(state, api, { keepDamage: true })
    return true
  }
  if (code === BLOODLESS_UNLEASHED_CODE) {
    addVictoryCard(state, BLOODLESS_UNLEASHED_CODE, api)
    const loc = enemy.location || 'lanternChamber'
    const patch = { bloodlessForm: 'defeated' }
    if (current.paleLantern?.attachedTo === 'bloodless') {
      patch.paleLantern = { ...current.paleLantern, attachedTo: 'location', location: loc }
      info(api, `🏮 苍白灯笼从无血者身上坠落，附属在「${locationOf(state, loc)?.name || loc}」。`)
    }
    if (current.jewel?.state === 'attachedEnemy'
      && (current.jewel.hostCode === BLOODLESS_SILENT_CODE || current.jewel.hostCode === BLOODLESS_UNLEASHED_CODE)) {
      patch.jewel = { ...current.jewel, state: 'attachedLocation', hostCode: null, location: loc }
      info(api, `💎 萨纳斯之宝从无血者身上掉落，附属在「${locationOf(state, loc)?.name || loc}」。`)
    }
    setGala(state, patch)
    info(api, '💀 无血者（释放）被击败并加入胜利区！')
    return true
  }
  if (code === DECLAN_PEARCE_CODE) {
    addVictoryCard(state, DECLAN_PEARCE_CODE, api)
    if (current.jewel?.state === 'attachedEnemy' && current.jewel.hostCode === DECLAN_PEARCE_CODE) {
      const loc = enemy.location || 'lanternChamber'
      setGala(state, {
        jewel: { ...current.jewel, state: 'attachedLocation', hostCode: null, location: loc },
      })
      info(api, `💎 德克兰·皮尔斯被击败加入胜利区，萨纳斯之宝附属在「${locationOf(state, loc)?.name || loc}」。`)
    } else {
      info(api, '💀 德克兰·皮尔斯被击败并加入胜利区。')
    }
    return true
  }
  return false
}

export function phaseBegan(state, phase, api = {}) {
  if (phase !== 'enemy') return false
  const silent = (state.enemies || []).find(enemy => codeOf(enemy) === BLOODLESS_SILENT_CODE && !enemy.exhausted)
  if (!silent) return false
  const current = galaOf(state)
  const loc = silent.location
  for (const inv of activeInvestigators(state).filter(item => item.location === loc)) {
    if (typeof api?.horror === 'function') api.horror(inv.seat, 1)
    else inv.horror = (Number(inv.horror) || 0) + 1
  }
  if (current.paleLantern?.attachedTo === 'bloodless') {
    const targets = (current.guests || []).filter(guest => !guest.spellbound && guestLocationOf(state, guest) === loc)
    for (const guest of targets) spellbindGuest(state, guest, api)
  }
  info(api, `👁️ 调查阶段结束：重整中的无血者在「${locationOf(state, loc)?.name || loc}」散播恐惧与苍白微光。`)
  return true
}

// ---------------------------------------------------------------------------
// 剧本行动（宾客谈判 / 苍白灯笼 / 对手谈判 / 五阵营宝石互动）
// ---------------------------------------------------------------------------
export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = galaOf(state)
  const here = locationOf(state, inv.location)

  // 1. 谈判控制同地点未咒缚的无人控制宾客（Act 1 & Act 2）
  const freeGuests = (current.guests || []).filter(g =>
    g.controllerSeat == null && !g.spellbound && g.location === inv.location)
  if (freeGuests.length) {
    moves.push({
      action: 'scenarioAction',
      rule: 'galaParleyGuest',
      locationId: inv.location,
      actions: 1,
      label: `谈判宾客（技能 3）：控制「${freeGuests[0].name}」`,
      reason: null,
    })
  }

  // 2. 门厅快速能力：密谋 2a/3a 花费 1[per_investigator] 资源放宾客牌库顶宾客入场
  if (inv.location === 'lobby' && (state.agendaIndex ?? 0) >= 1
    && (current.guestDeck || []).length > 0 && current.lobbyGuestRound !== (state.round ?? 1)) {
    const cost = investigatorCount(state)
    moves.push({
      action: 'scenarioAction',
      rule: 'galaLobbyGuest',
      locationId: inv.location,
      actions: 0,
      label: `门厅：花费 ${cost} 资源揭示宾客牌库顶并置入门厅`,
      reason: (inv.resources || 0) >= cost ? null : `需要 ${cost} 资源`,
    })
  }

  // 3. 苍白灯笼：夺取（71046）或 解除咒缚/打碎（71046b）
  const lantern = current.paleLantern || {}
  const bloodless = (state.enemies || []).find(enemy =>
    codeOf(enemy) === BLOODLESS_SILENT_CODE || codeOf(enemy) === BLOODLESS_UNLEASHED_CODE)
  const lanternLoc = lantern.attachedTo === 'bloodless' ? bloodless?.location : lantern.location
  const bloodlessDamagedOrGone = !bloodless || (Number(bloodless.damageTaken) || 0) >= 1
    || (state.victoryDisplay || []).some(c => codeOf(c) === BLOODLESS_UNLEASHED_CODE)
  if (lantern.face === 'hypnotic' && lanternLoc === inv.location && bloodlessDamagedOrGone) {
    moves.push({
      action: 'scenarioAction',
      rule: 'galaClaimLantern',
      locationId: inv.location,
      actions: 1,
      label: '夺取苍白灯笼：战斗/敏捷(3)，成功则控制并翻至迷人光环面',
      reason: null,
    })
  }
  if (lantern.face === 'beguiling' && lantern.controllerSeat === inv.seat) {
    const spellboundHere = (current.guests || []).some(g => g.spellbound && g.location === inv.location)
    if (spellboundHere) {
      moves.push({
        action: 'scenarioAction',
        rule: 'galaLanternFlip',
        locationId: inv.location,
        actions: 1,
        label: '苍白灯笼：解除本地点一张被咒缚宾客的咒缚',
        reason: null,
      })
    }
    moves.push({
      action: 'scenarioAction',
      rule: 'galaLanternBreak',
      locationId: inv.location,
      actions: 1,
      label: `打碎苍白灯笼：战斗/敏捷(2)放置 1 点伤害（当前 ${lantern.damage || 0}/4，满 4 加入胜利区）`,
      reason: null,
    })
  }

  // 4. 对手阵营领袖谈判（Act 2 期间）
  if (current.interludeResolved && !current.rivalResolved) {
    const rival = factionDef(current.rivalFaction)
    const rivalEnemy = (state.enemies || []).find(enemy => codeOf(enemy) === rival.leaderEnemy && enemy.location === inv.location)
    if (rivalEnemy) {
      moves.push({
        action: 'scenarioAction',
        rule: 'galaParleyRival',
        locationId: inv.location,
        actions: 1,
        label: `与对手「${rival.leaderName}」谈判（${rival.rivalParleySkill}(${rival.rivalParleyDifficulty})）：放置 1 线索到对手剧情卡`,
        reason: (inv.clues || 0) >= 1 ? null : '至少需要 1 个线索',
      })
    }
  }

  // 5. 五大阵营专属获取萨纳斯之宝行动
  const alliedId = current.alliedFaction
  const jewel = current.jewel || {}
  if (current.interludeResolved && jewel.state !== 'controlled') {
    if (alliedId === 'theFoundation' && jewel.state === 'attachedLocation' && jewel.location === inv.location && !bloodless) {
      moves.push({
        action: 'scenarioAction',
        rule: 'galaFoundationClaimJewel',
        locationId: inv.location,
        actions: 1,
        label: '基金会：拾取萨纳斯之宝并在其上放置 1 点伤害',
        reason: null,
      })
    }
    if (alliedId === 'miskatonicUniversity') {
      const declan = (state.enemies || []).find(enemy => codeOf(enemy) === DECLAN_PEARCE_CODE && enemy.location === inv.location)
      if (declan) {
        moves.push({
          action: 'scenarioAction',
          rule: 'galaMiskatonicParleyDeclan',
          locationId: inv.location,
          actions: 1,
          label: `密斯卡托尼克大学：与德克兰·皮尔斯谈判，将至多 2 线索放在其上（当前 ${current.declanClues || 0}/${3 * investigatorCount(state)}）`,
          reason: (inv.clues || 0) >= 1 ? null : '至少需要 1 个线索',
        })
      }
    }
    if (alliedId === 'theSyndicate' && current.mysteries?.[inv.location]) {
      const mystery = current.mysteries[inv.location]
      if (!mystery.peeked) {
        const peekCost = investigatorCount(state)
        moves.push({
          action: 'scenarioAction',
          rule: 'galaSyndicatePeekMystery',
          locationId: inv.location,
          actions: 1,
          label: `辛迪加：花费 ${peekCost} 线索查看本地点下方的谜团`,
          reason: (inv.clues || 0) >= peekCost ? null : `需要 ${peekCost} 个线索`,
        })
      }
      if (here && (Number(here.clues) || 0) <= investigatorCount(state)) {
        moves.push({
          action: 'scenarioAction',
          rule: 'galaSyndicateDrawMystery',
          locationId: inv.location,
          actions: 0,
          label: '辛迪加：抽取本地点下方的谜团',
          reason: null,
        })
      }
    }
    if (alliedId === 'theSilverTwilightLodge') {
      const used = current.lodgeSenseUsedRound?.round === (state.round ?? 1) ? current.lodgeSenseUsedRound.count : 0
      if (used < 2 && (state.encounterDeck || []).length > 0) {
        moves.push({
          action: 'scenarioAction',
          rule: 'galaLodgeSenseJewel',
          locationId: inv.location,
          actions: 1,
          label: `银暮秘社：感知宝石（弃遭遇牌库顶，若是宝石则控制它，本轮 ${used}/2）`,
          reason: null,
        })
      }
    }
    if (alliedId === 'localsOfKingsport' && jewel.state === 'attachedLocation' && jewel.location === inv.location) {
      moves.push({
        action: 'scenarioAction',
        rule: 'galaKingsportPurgeJewel',
        locationId: inv.location,
        actions: 1,
        label: '金斯波特居民：净化萨纳斯之宝（战斗/敏捷 3，移除 1 标记并可取得控制权）',
        reason: null,
      })
    }
  }

  // 6. 萨纳斯之宝快速能力：将自身 1 标记移给同地点敌人
  if (jewel.state === 'controlled' && jewel.controllerSeat === inv.seat
    && ((Number(jewel.damage) || 0) > 0 || (Number(jewel.doom) || 0) > 0)
    && (state.enemies || []).some(enemy => enemy.location === inv.location)) {
    moves.push({
      action: 'scenarioAction',
      rule: 'galaJewelMoveToken',
      locationId: inv.location,
      actions: 0,
      label: '萨纳斯之宝：意志/敏捷(1)将宝石上 1 个标记移给本地点敌人',
      reason: null,
    })
  }

  return moves
}

function runTestOrSucceed(api, seat, skill, difficulty, onSuccess, onFail = () => {}, meta = {}) {
  if (typeof api?.test === 'function') {
    api.test(seat, skill, difficulty, result => {
      if (result?.success) onSuccess(result)
      else onFail(result)
    }, 0, meta)
  } else {
    onSuccess({ success: true })
  }
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const current = galaOf(state)
  const rule = String(move.rule || '')

  if (rule === 'galaParleyGuest') {
    const freeGuests = (current.guests || []).filter(g =>
      g.controllerSeat == null && !g.spellbound && g.location === inv.location)
    if (!freeGuests.length) return false
    const target = freeGuests[0]
    runTestOrSucceed(api, inv.seat, 'intellect', 3, () => {
      target.controllerSeat = inv.seat
      giveControlledAsset(state, inv.seat, target.code, api)
      info(api, `🤝 ${inv.name} 通过谈判控制了宾客「${target.name}」。`)
    }, () => {
      info(api, `🤝 ${inv.name} 与「${target.name}」的谈判未能成功。`)
    }, { code: target.code, name: `谈判：${target.name}` })
    return true
  }

  if (rule === 'galaLobbyGuest') {
    const cost = investigatorCount(state)
    const deck = [...(current.guestDeck || [])]
    if ((inv.resources || 0) < cost || !deck.length) return false
    inv.resources -= cost
    const code = deck.shift()
    const guests = [...(current.guests || []), {
      code,
      name: label(code),
      location: 'lobby',
      controllerSeat: null,
      spellbound: false,
      isLeader: false,
      damage: 0,
      horror: 0,
      exhausted: false,
    }]
    setGala(state, { guestDeck: deck, guests, lobbyGuestRound: state.round ?? 1 })
    info(api, `🚪 门厅迟到的宾客「${label(code)}」入场（宾客牌库余 ${deck.length} 张）。`)
    return true
  }

  if (rule === 'galaClaimLantern') {
    const lantern = current.paleLantern || {}
    if (lantern.face !== 'hypnotic') return false
    runTestOrSucceed(api, inv.seat, 'agility', 3, () => {
      giveControlledAsset(state, inv.seat, PALE_LANTERN_HYPNOTIC_CODE, api)
      setGala(state, {
        paleLantern: {
          ...lantern,
          face: 'beguiling',
          attachedTo: 'investigator',
          controllerSeat: inv.seat,
          location: inv.location,
        },
      })
      info(api, `🏮 ${inv.name} 夺取了苍白灯笼并翻至（迷人的光环）面！`)
    }, () => {
      info(api, `🏮 ${inv.name} 未能夺下苍白灯笼。`)
    }, { code: PALE_LANTERN_HYPNOTIC_CODE, name: '夺取苍白灯笼' })
    return true
  }

  if (rule === 'galaLanternFlip') {
    const target = (current.guests || []).find(g => g.spellbound && g.location === inv.location)
    if (!target) return false
    return unspellbindGuest(state, target, api)
  }

  if (rule === 'galaLanternBreak') {
    const lantern = current.paleLantern || {}
    if (lantern.face !== 'beguiling') return false
    runTestOrSucceed(api, inv.seat, 'combat', 2, () => {
      const nextDamage = (Number(lantern.damage) || 0) + 1
      if (nextDamage >= 4) {
        addVictoryCard(state, PALE_LANTERN_BEGUILING_CODE, api)
        for (const guest of current.guests || []) {
          if (guest.spellbound) unspellbindGuest(state, guest, api)
        }
        if (lantern.controllerSeat != null) {
          const owner = (state.investigators || [])[lantern.controllerSeat]
          if (owner?.assets) owner.assets = owner.assets.filter(a => codeOf(a) !== PALE_LANTERN_HYPNOTIC_CODE && codeOf(a) !== PALE_LANTERN_BEGUILING_CODE)
        }
        setGala(state, {
          paleLantern: { face: 'broken', attachedTo: 'victory', location: null, controllerSeat: null, damage: 4 },
        })
        info(api, '💥 苍白灯笼被打碎并加入胜利区！所有被咒缚的宾客恢复清醒！')
      } else {
        setGala(state, { paleLantern: { ...lantern, damage: nextDamage } })
        info(api, `🏮 苍白灯笼出现裂纹（伤害 ${nextDamage}/4）。`)
      }
    }, () => {
      info(api, `🏮 ${inv.name} 未能击伤苍白灯笼。`)
    }, { code: PALE_LANTERN_BEGUILING_CODE, name: '打碎苍白灯笼' })
    return true
  }

  if (rule === 'galaParleyRival') {
    const rival = factionDef(current.rivalFaction)
    if ((inv.clues || 0) < 1) return false
    const skill = rival.rivalParleySkill === 'any' ? 'willpower' : rival.rivalParleySkill
    runTestOrSucceed(api, inv.seat, skill, rival.rivalParleyDifficulty, () => {
      inv.clues -= 1
      const nextClues = (Number(current.rivalClues) || 0) + 1
      const targetClues = 1 + investigatorCount(state)
      if (nextClues >= targetClues) {
        addVictoryCard(state, rival.storyRival, api)
        addVictoryCard(state, rival.leaderEnemy, api)
        state.enemies = (state.enemies || []).filter(e => codeOf(e) !== rival.leaderEnemy && codeOf(e) !== rival.rivalCard)
        state.encounterDeck = (state.encounterDeck || []).filter(c => c !== rival.rivalCard)
        state.encounterDiscard = (state.encounterDiscard || []).filter(c => c !== rival.rivalCard)
        setGala(state, { rivalClues: nextClues, rivalResolved: true })
        info(api, `🤝 对手阵营「${rival.name}」达成谅解！${label(rival.storyRival)} 与 ${rival.leaderName} 加入胜利区，移除「${label(rival.rivalCard)}」。`)
      } else {
        setGala(state, { rivalClues: nextClues })
        info(api, `🤝 谈判成功：对手剧情卡现有 ${nextClues}/${targetClues} 个线索。`)
      }
    }, () => {
      info(api, `🤝 与 ${rival.leaderName} 的谈判未能成功。`)
    }, { code: rival.storyRival, name: `对手谈判：${rival.leaderName}` })
    return true
  }

  if (rule === 'galaFoundationClaimJewel') {
    return grantJewelControl(state, inv.seat, api, { damage: (Number(current.jewel?.damage) || 0) + 1, doom: Number(current.jewel?.doom) || 0 })
  }

  if (rule === 'galaMiskatonicParleyDeclan') {
    const placed = Math.min(2, Number(inv.clues) || 0)
    if (placed <= 0) return false
    inv.clues -= placed
    const nextClues = (Number(current.declanClues) || 0) + placed
    const threshold = 3 * investigatorCount(state)
    setGala(state, { declanClues: nextClues })
    if (nextClues >= threshold) {
      state.enemies = (state.enemies || []).filter(e => codeOf(e) !== DECLAN_PEARCE_CODE)
      addVictoryCard(state, DECLAN_PEARCE_CODE, api)
      grantJewelControl(state, inv.seat, api, { damage: 0, doom: 0 })
      info(api, `🎓 德克兰·皮尔斯被说服（线索 ${nextClues}/${threshold}）：加入胜利区，你们接管了萨纳斯之宝！`)
    } else {
      info(api, `🎓 向德克兰·皮尔斯放置了 ${placed} 个线索（当前 ${nextClues}/${threshold}）。`)
    }
    return true
  }

  if (rule === 'galaSyndicatePeekMystery') {
    const cost = investigatorCount(state)
    const mystery = current.mysteries?.[inv.location]
    if (!mystery || (inv.clues || 0) < cost) return false
    inv.clues -= cost
    mystery.peeked = true
    info(api, `🕵️ 辛迪加探查谜团：本地点下方藏着「${label(mystery.code)}」。`)
    return true
  }

  if (rule === 'galaSyndicateDrawMystery') {
    const mystery = current.mysteries?.[inv.location]
    if (!mystery) return false
    const code = mystery.code
    const nextMysteries = { ...current.mysteries }
    delete nextMysteries[inv.location]
    setGala(state, { mysteries: nextMysteries })
    if (code === JEWEL_OF_SARNATH_CODE) {
      grantJewelControl(state, inv.seat, api, { damage: 3, doom: 1 })
    } else if (code === DECLAN_PEARCE_CODE) {
      spawnEnemyAt(state, DECLAN_PEARCE_CODE, inv.location, api, { engagedSeat: inv.seat })
      info(api, `🎭 谜团揭晓：德克兰·皮尔斯在「${locationOf(state, inv.location)?.name || inv.location}」现身！`)
    } else {
      state.encounterDiscard ||= []
      state.encounterDiscard.push(code)
      info(api, `🃏 谜团揭晓：一张普通的遭遇卡「${label(code)}」（已弃置）。`)
    }
    return true
  }

  if (rule === 'galaLodgeSenseJewel') {
    if (!(state.encounterDeck || []).length) return false
    const round = state.round ?? 1
    const used = current.lodgeSenseUsedRound?.round === round ? current.lodgeSenseUsedRound.count : 0
    if (used >= 2) return false
    const top = state.encounterDeck.pop()
    setGala(state, { lodgeSenseUsedRound: { round, count: used + 1 } })
    if (top === JEWEL_OF_SARNATH_CODE) {
      grantJewelControl(state, inv.seat, api, { damage: 3, doom: 1 })
    } else if (top === DECLAN_PEARCE_CODE) {
      spawnEnemyAt(state, DECLAN_PEARCE_CODE, inv.location, api, { engagedSeat: inv.seat })
      info(api, '🔮 感知宝石翻出了德克兰·皮尔斯！他立刻在你所在地点现身。')
    } else {
      state.encounterDiscard ||= []
      state.encounterDiscard.push(top)
      info(api, `🔮 感知宝石弃掉了「${label(top)}」。`)
    }
    return true
  }

  if (rule === 'galaKingsportPurgeJewel') {
    const jewel = current.jewel || {}
    if (jewel.state !== 'attachedLocation' || jewel.location !== inv.location) return false
    runTestOrSucceed(api, inv.seat, 'combat', 3, () => {
      let damage = Number(jewel.damage) || 0
      let doom = Number(jewel.doom) || 0
      if (doom > 0) doom -= 1
      else if (damage > 0) damage -= 1
      grantJewelControl(state, inv.seat, api, { damage, doom })
      info(api, `⚓ 净化成功：移除萨纳斯之宝上 1 个标记（余伤害 ${damage}、毁灭 ${doom}）并取得控制权。`)
    }, () => {
      info(api, '⚓ 净化萨纳斯之宝失败。')
    }, { code: JEWEL_OF_SARNATH_CODE, name: '净化萨纳斯之宝' })
    return true
  }

  if (rule === 'galaJewelMoveToken') {
    const jewel = current.jewel || {}
    const enemy = (state.enemies || []).find(e => e.location === inv.location)
    if (jewel.state !== 'controlled' || !enemy) return false
    runTestOrSucceed(api, inv.seat, 'willpower', 1, () => {
      let damage = Number(jewel.damage) || 0
      let doom = Number(jewel.doom) || 0
      if (damage > 0) {
        damage -= 1
        enemy.damageTaken = (Number(enemy.damageTaken) || 0) + 1
        info(api, `💎 萨纳斯之宝将 1 点伤害移至「${enemy.name}」（宝石余伤害 ${damage}、毁灭 ${doom}）。`)
      } else if (doom > 0) {
        doom -= 1
        enemy.doom = (Number(enemy.doom) || 0) + 1
        info(api, `💎 萨纳斯之宝将 1 个毁灭标记移至「${enemy.name}」（宝石余伤害 ${damage}、毁灭 ${doom}）。`)
      }
      setGala(state, { jewel: { ...jewel, damage, doom } })
      const owned = (inv.assets || []).find(a => codeOf(a) === JEWEL_OF_SARNATH_CODE)
      if (owned) { owned.damage = damage; owned.doom = doom }
    }, () => {
      info(api, '💎 引导萨纳斯之宝的力量失败。')
    }, { code: JEWEL_OF_SARNATH_CODE, name: '萨纳斯之宝' })
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 混乱标记取值（71001）
// ---------------------------------------------------------------------------
function countGuestsAtLocation(state, locationId) {
  const current = galaOf(state)
  const tracked = (current.guests || []).filter(g => !g.spellbound && guestLocationOf(state, g) === locationId)
  if (tracked.length) return tracked.length
  return (state.investigators || [])
    .filter(inv => inv && !inv.defeated && !inv.resigned && inv.location === locationId)
    .reduce((sum, inv) => sum + (inv.assets || []).filter(a => (ALL_CARDS[codeOf(a)]?.traits || a.traits || []).includes('Guest')).length, 0)
}

function countStoryAssetsAtLocation(state, locationId) {
  const guests = countGuestsAtLocation(state, locationId)
  const current = galaOf(state)
  let extra = 0
  if (current.paleLantern?.location === locationId && current.paleLantern?.attachedTo !== 'victory') extra += 1
  if (current.jewel?.location === locationId && ['attachedLocation', 'attachedEnemy', 'controlled'].includes(current.jewel?.state)) extra += 1
  return guests + extra
}

function isBloodlessAtLocation(state, locationId) {
  return (state.enemies || []).some(enemy =>
    (codeOf(enemy) === BLOODLESS_SILENT_CODE || codeOf(enemy) === BLOODLESS_UNLEASHED_CODE)
    && enemy.location === locationId)
}

export function resolveChaosToken(state, inv, token) {
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  const agendaNumber = (state.agendaIndex ?? 0) + 1
  const locId = inv?.location || START_LOCATION
  const loc = locationOf(state, locId)
  const isPrivate = PRIVATE_LOCATION_IDS.includes(locId)
    || (loc?.traits || []).some(trait => String(trait).toLowerCase() === 'private')

  if (face === 'skull') {
    return { delta: -(agendaNumber + (hard ? 1 : 0)) }
  }
  if (face === 'cultist') {
    const n = hard
      ? countStoryAssetsAtLocation(state, locId)
      : Math.min(5, countGuestsAtLocation(state, locId))
    return { delta: -n }
  }
  if (face === 'tablet') {
    const delta = isPrivate ? (hard ? -5 : -4) : (hard ? -3 : -2)
    return { delta }
  }
  if (face === 'elderthing') {
    const atBloodless = isBloodlessAtLocation(state, locId)
    return {
      delta: hard ? -4 : -3,
      ...(atBloodless
        ? { onReveal: [{ type: 'scenarioToken', token: 'elderthing', mode: 'bloodlessHorror', atBloodless: true }] }
        : { onFail: [{ type: 'scenarioToken', token: 'elderthing', mode: 'bloodlessHorror', atBloodless: false }] }),
    }
  }
  return null
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect.mode === 'bloodlessHorror' && inv) {
    if (typeof api?.horror === 'function') api.horror(inv.seat, 1)
    else inv.horror = (Number(inv.horror) || 0) + 1
    info(api, `👁️ [elder_thing]：${inv.name} 受到 1 点恐惧。`)
    return true
  }
  return false
}

export function tokenMeanings() {
  return SCENARIO_TEXT.tokens
}

// ---------------------------------------------------------------------------
// 13 项晚会任务计分（与 TheMidwinterGala.hs calculateScore 逐项对齐）
// ---------------------------------------------------------------------------
export function calculateScore(state) {
  const current = galaOf(state)
  const alliedId = current.alliedFaction || state.campaign?.records?.alliedFaction || 'theFoundation'
  const rivalId = current.rivalFaction || state.campaign?.records?.rivalFaction || 'miskatonicUniversity'
  const rivalStoryCode = factionDef(rivalId).storyRival
  const playerCount = investigatorCount(state)
  const victory = state.victoryDisplay || []
  const inVictory = code => victory.some(card => codeOf(card) === code)

  const manorsWithNoClues = (state.locations || []).filter(loc =>
    loc.revealed !== false
    && ((loc.traits || []).includes('Manor') || (ALL_CARDS[codeOf(loc)]?.traits || []).includes('Manor'))
    && (Number(loc.clues) || 0) === 0).length

  const guestAssetsControlled = (current.guests || []).filter(g => g.controllerSeat != null && !g.spellbound).length
  const anySpellbound = (current.guests || []).some(g => g.spellbound)
  const agendaStep = (state.agendaIndex ?? 0) + 1
  const defeatedAny = (state.investigators || []).some(inv => inv.defeated)
  const totalDamage = (state.investigators || []).reduce((sum, inv) => sum + (Number(inv.damage) || 0), 0)
  const totalHorror = (state.investigators || []).reduce((sum, inv) => sum + (Number(inv.horror) || 0), 0)

  let factionBonus = 0
  if (alliedId === 'theFoundation') {
    const enemyCount = (state.enemies || []).filter(enemy => !ALL_CARDS[codeOf(enemy)]?.subtype).length
    factionBonus = enemyCount === 0 ? 4 : enemyCount === 1 ? 2 : 0
  } else if (alliedId === 'miskatonicUniversity') {
    const totalHand = (state.investigators || []).reduce((sum, inv) => sum + ((inv.hand || []).length), 0)
    factionBonus = Math.min(4, Math.floor(totalHand / (2 * playerCount)))
  } else if (alliedId === 'theSyndicate') {
    const totalRes = (state.investigators || []).reduce((sum, inv) => sum + (Number(inv.resources) || 0), 0)
    factionBonus = Math.min(4, Math.floor(totalRes / (3 * playerCount)))
  } else if (alliedId === 'theSilverTwilightLodge') {
    const treacheriesNoVictory = victory.filter(card => {
      const def = ALL_CARDS[codeOf(card)] || {}
      return def.type === 'treachery' && def.victory == null
    }).length
    factionBonus = Math.min(4, treacheriesNoVictory)
  } else if (alliedId === 'localsOfKingsport') {
    factionBonus = Math.max(0, 4 - ((current.guestDeck || []).length))
  }

  const tasks = {
    manorsWithNoClues,
    guestAssetsControlled,
    noSpellboundInPlay: anySpellbound ? 0 : 4,
    agenda1AOr2A: agendaStep <= 2 ? 5 : 0,
    bloodlessManInVictory: (inVictory(BLOODLESS_SILENT_CODE) || inVictory(BLOODLESS_UNLEASHED_CODE)) ? 4 : 0,
    paleLanternInVictory: (inVictory(PALE_LANTERN_BEGUILING_CODE) || inVictory(PALE_LANTERN_HYPNOTIC_CODE)) ? 3 : 0,
    declanPearceInVictory: inVictory(DECLAN_PEARCE_CODE) ? 3 : 0,
    rivalInVictory: inVictory(rivalStoryCode) ? 4 : 0,
    damageBonus: (!defeatedAny && totalDamage <= playerCount * 2) ? 3 : 0,
    horrorBonus: (!defeatedAny && totalHorror <= playerCount * 2) ? 3 : 0,
    hardMode: state.difficulty === 'hard' ? 3 : 0,
    expertMode: state.difficulty === 'expert' ? 6 : 0,
    factionBonus,
  }
  const total = Object.values(tasks).reduce((sum, value) => sum + value, 0)
  return { tasks, total, bonusXp: bonusXpForScore(total) }
}

export function bonusXpForScore(total) {
  if (total >= 50) return 5
  if (total >= 40) return 4
  if (total >= 30) return 3
  if (total >= 20) return 2
  if (total >= 10) return 1
  return 0
}

// ---------------------------------------------------------------------------
// 结局结算（按所选阵营与萨纳斯之宝归属区分结局与奖励）
// ---------------------------------------------------------------------------
export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const finalKey = String(key)
  const current = galaOf(state)
  const alliedId = FACTION_BY_RESOLUTION[finalKey] || current.alliedFaction || state.campaign?.records?.alliedFaction || 'theFoundation'
  const allied = factionDef(alliedId)
  const rivalId = current.rivalFaction || state.campaign?.records?.rivalFaction || FACTION_ORDER.find(id => id !== allied.id)
  const scoreReport = calculateScore(state)
  setGala(state, { score: scoreReport })

  const survived = finalKey !== 'noResolution' && (
    ['resolution1', 'resolution2', 'resolution3', 'resolution4', 'resolution5', 'resolution6'].includes(finalKey)
    || (finalKey === 'resolution7' && current.jewel?.state === 'controlled')
  )
  const jewelControlled = current.jewel?.state === 'controlled' || survived
  const jewelOwner = !survived
    ? 'lanternClub'
    : allied.id === 'theSilverTwilightLodge'
      ? 'investigatorsKeptSecretly'
      : `investigatorsVia_${allied.id}`

  const controlledSingleSidedGuests = (current.guests || [])
    .filter(g => g.controllerSeat != null && !g.spellbound && !g.isLeader && ALL_GUEST_ASSET_CODES.includes(g.code))
    .map(g => g.code)

  const factionEnding = survived ? allied.resolution : 'noResolution'
  const factionRewardNote = survived
    ? allied.rewardSummary
    : '调查员未能夺得萨纳斯之宝，在庄园外的雪地中醒来；灯笼会带走了宝石。'

  const effects = [
    {
      record: {
        alliedFaction: allied.id,
        rivalFaction: rivalId,
        jewelOfSarnathOwner: jewelOwner,
        jewelOfSarnathEarned: survived && jewelControlled,
        theInvestigatorsSurvivedTheMidwinterGala: survived,
        theInvestigatorsWereDefeatedAtTheMidwinterGala: !survived,
        factionEnding,
        factionRewardNote,
        guestRewardsEarned: controlledSingleSidedGuests,
        midwinterScore: scoreReport.total,
        midwinterBonusXp: scoreReport.bonusXp,
      },
    },
  ]

  if (!survived && current.agenda3Defeated) {
    effects.push({ trauma: { all: { mental: 1 } } })
  }

  info(infoApi, survived
    ? `🏆 仲冬晚会生还（${allied.name} · ${factionEnding}）：${factionRewardNote} 晚会总分 ${scoreReport.total}，额外奖励 ${scoreReport.bonusXp} XP。`
    : `❄️ 仲冬晚会落败（${finalKey}）：晚会总分 ${scoreReport.total}，额外奖励 ${scoreReport.bonusXp} XP。`)

  return {
    bonus: scoreReport.bonusXp,
    award: true,
    effects,
    flowData: {
      resolution: finalKey,
      factionEnding,
      alliedFaction: allied.id,
      rivalFaction: rivalId,
      jewelOfSarnathOwner: jewelOwner,
      score: scoreReport.total,
      bonusXp: scoreReport.bonusXp,
      tasks: scoreReport.tasks,
    },
  }
}

// ---------------------------------------------------------------------------
// 只读投影 & 场景事件（供 encounter-entries 条目通过 api.resolveScenarioEvent 调用）
// ---------------------------------------------------------------------------
export function scenarioSummary(state) {
  const current = galaOf(state)
  return {
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    alliedFaction: current.alliedFaction || null,
    rivalFaction: current.rivalFaction || null,
    leaderCode: current.leaderCode || null,
    rivalCardCode: current.rivalCardCode || null,
    bloodlessForm: current.bloodlessForm || 'silent',
    paleLantern: clone(current.paleLantern || {}),
    jewel: clone(current.jewel || {}),
    guestDeckCount: (current.guestDeck || []).length,
    controlledGuests: (current.guests || []).filter(g => g.controllerSeat != null && !g.spellbound).map(g => g.code),
    spellboundGuests: (current.guests || []).filter(g => g.spellbound).map(g => g.code),
    interludeResolved: Boolean(current.interludeResolved),
    rivalResolved: Boolean(current.rivalResolved),
  }
}

export function implementedEntryFlags(code) {
  return registeredEntry(String(code || ''))?.flags || {}
}

export const events = {
  galaClaimLantern(state, payload = {}, api = {}) {
    const inv = (state.investigators || [])[payload.seat ?? leadSeatOf(state)]
    return inv ? performAction(state, inv, { rule: 'galaClaimLantern' }, api) : false
  },
  galaLanternFlip(state, payload = {}, api = {}) {
    const inv = (state.investigators || [])[payload.seat ?? leadSeatOf(state)]
    return inv ? performAction(state, inv, { rule: 'galaLanternFlip' }, api) : false
  },
  galaLanternBreak(state, payload = {}, api = {}) {
    const inv = (state.investigators || [])[payload.seat ?? leadSeatOf(state)]
    return inv ? performAction(state, inv, { rule: 'galaLanternBreak' }, api) : false
  },
  galaJewelMoveToken(state, payload = {}, api = {}) {
    const inv = (state.investigators || [])[payload.seat ?? leadSeatOf(state)]
    return inv ? performAction(state, inv, { rule: 'galaJewelMoveToken' }, api) : false
  },
  galaRevealGuestAtLobby(state, payload = {}, api = {}) {
    const current = galaOf(state)
    const deck = [...(current.guestDeck || [])]
    if (!deck.length) return false
    const code = deck.shift()
    const guests = [...(current.guests || []), {
      code,
      name: label(code),
      location: 'lobby',
      controllerSeat: null,
      spellbound: false,
      isLeader: false,
      damage: 0,
      horror: 0,
      exhausted: false,
    }]
    setGala(state, { guestDeck: deck, guests })
    info(api, `🚪 「${label(code)}」从宾客牌库顶揭示并置入门厅。`)
    return true
  },
  galaSpellbindGuest(state, payload = {}, api = {}) {
    const current = galaOf(state)
    const target = (current.guests || []).find(g => g.code === payload.code && !g.spellbound)
    return target ? spellbindGuest(state, target, api) : false
  },
  galaFlipBloodlessMan(state, payload = {}, api = {}) {
    return Boolean(flipBloodlessToUnleashed(state, api, { keepDamage: Boolean(payload.keepDamage) }))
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
  actions,
  performAction,
  actReveal,
  agendaReveal,
  checkObjectives,
  enemyDefeated,
  phaseBegan,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings,
  calculateScore,
  bonusXpForScore,
  resolution,
  events,
  scenarioSummary,
  currentActCode,
  currentAgendaCode,
  galaOf,
  codeOf,
}
