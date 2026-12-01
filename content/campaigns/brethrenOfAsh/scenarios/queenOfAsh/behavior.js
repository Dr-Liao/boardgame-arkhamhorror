// 《灰烬同袍会》· 第三章《灰烬女王》（queenOfAsh · 12168）· 引擎钩子。
//
// 权威参考：Scenario/Scenarios/BrethrenOfAsh/QueenOfAsh.hs
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  FIRE_CODE,
  activeInvestigators, boaOf, cardLabel, codeOf,
  drawTopFireFromDiscard, extinguishFireAtLocation, hasTrait, investigatorCount,
  isHardSide, locationOf, resolveFireDamage, resolveFireEncounter, setBoa, shuffleWith, spawnEnemyFallback,
} from '../../shared.js'
import {
  ACT1_CODE, ACT2_CODE, AGENDA1_CODE, AGENDA2_CODE, AGENDA3_CODE,
  ASHEN_REBIRTH_CODE, CHAPTER_ID, CULTIST_ENEMY_CODES, ELOKOSS_FAINT_CODE,
  ELOKOSS_MOTHER_CODE, ENCOUNTER_DECK, HERALD_OF_FLAME_CODE, LOCATIONS,
  QUEENS_KNIGHT_CODE, SCENARIO_TEXT, SERVANT_OF_FLAME_CODE, SET_ASIDE_ALIASES, SPECIAL_ACT_ID,
  SET_ASIDE_LOCATION_IDS, SETUP_LOCATION_IDS, SEWER_TUNNEL_IDS, START_LOCATION,
} from './definition.js'

const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])

const DIFFICULTY_TOKENS = Object.freeze({
  easy: Object.freeze(['elderthing']),
  standard: Object.freeze(['elderthing', 'tablet']),
  hard: Object.freeze(['elderthing', 'tablet', 'skull']),
  expert: Object.freeze(['elderthing', 'tablet', 'cultist', 'skull']),
})

function findElokoss(state) {
  return (state.enemies || []).find(enemy => [ELOKOSS_FAINT_CODE, ELOKOSS_MOTHER_CODE].includes(codeOf(enemy))) || null
}

function groupClues(state) {
  return activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
}

function placeSluiceControl(state, api) {
  if (locationOf(state, 'sluiceControl')) return locationOf(state, 'sluiceControl')
  const def = LOCATIONS.sluiceControl
  const instance = { ...clone(def), clues: 0, revealed: false, connections: [...def.connections] }
  state.locations ||= []
  state.locations.push(instance)
  locationPlaced(state, instance, api)
  if (state.scenarioZones?.setAsideLocations) {
    state.scenarioZones.setAsideLocations = state.scenarioZones.setAsideLocations.filter(id => id !== 'sluiceControl')
  }
  return instance
}

function spawnElokoss(state, code, api) {
  const existing = findElokoss(state)
  if (existing) return existing
  const spawned = api.spawn(code, 'undergroundCistern')
  if (spawned) {
    api.takeFromSetAside(ELOKOSS_FAINT_CODE)
    setBoa(state, { elokossSide: code === ELOKOSS_MOTHER_CODE ? 'mother' : 'faint' })
  }
  return spawned
}

export function flipElokossToMother(state, api = {}) {
  const cistern = locationOf(state, 'undergroundCistern')
  if (cistern && !cistern.revealed) api.reveal(cistern.id)
  const existing = findElokoss(state)
  if (!existing) {
    const spawned = spawnElokoss(state, ELOKOSS_MOTHER_CODE, api)
    info(api, '🔥 俄洛寇斯以「烈焰主母（12179b）」形态现身于地下水库！')
    return spawned
  }
  if (!api.flipEnemy(existing, ELOKOSS_MOTHER_CODE)) return null
  setBoa(state, { elokossSide: 'mother' })
  info(api, '🔥 俄洛寇斯翻面为烈焰主母。')
  return existing
}

// ---------------------------------------------------------------------------
// 布置
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (boaOf(state).setup && boaOf(state).chapter === CHAPTER_ID) return boaOf(state)
  const records = state?.campaign?.records || {}
  const killedServant = Boolean(records.investigatorsKilledTheServantOfFlame)
  const shuffledTunnels = shuffleWith(api, [...SEWER_TUNNEL_IDS])
  setBoa(state, {
    chapter: CHAPTER_ID,
    setup: true,
    fires: [],
    setAsideFireCount: 5,
    tunnelOrder: shuffledTunnels,
    cisternUnlocked: false,
    sluiceUnlocked: false,
    servantSetAside: !killedServant,
    servantRemoved: killedServant,
    elokossSide: null,
    elokossDefeated: false,
    elokossEvadedSeats: [],
    specialAgendaActive: false,
    difficultyTokensAdded: false,
  })
  info(api, '🕳️ 灰烬女王：下水道涵洞、地下水库与 5 张洗混的下水道隧道入场；水闸控制台、俄洛寇斯与 5 张「着火了！」放一边。')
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
  const current = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = SET_ASIDE_ALIASES.filter(code => current.servantSetAside || code !== SERVANT_OF_FLAME_CODE)
  state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATION_IDS]
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  return ['sewerCulvert', 'undergroundCistern', ...(current.tunnelOrder || SEWER_TUNNEL_IDS)]
}

export function locationPlaced(state, location, api = {}, seat = null) {
  void api
  void seat
  if (!location) return
  location.revealed = location.id === START_LOCATION
  const card = ALL_CARDS[codeOf(location)] || {}
  const perPlayer = Number(location.cluesPerInvestigator)
  if (Number.isFinite(perPlayer)) location.clues = perPlayer * investigatorCount(state)
  else if (Number.isFinite(Number(card.clues))) location.clues = Number(card.clues) * investigatorCount(state)
}

export function afterChaosBagSetup(state, events, helperOrApi = {}) {
  void events
  const api = helperOrApi?.api || helperOrApi || {}
  const current = boaOf(state)
  if (!current.difficultyTokensAdded) {
    const tokens = DIFFICULTY_TOKENS[state.difficulty] || DIFFICULTY_TOKENS.standard
    state.chaosBag ||= []
    state.chaosBag.push(...tokens)
    if (state.campaign?.chaosBag) state.campaign.chaosBag.push(...tokens)
    setBoa(state, { difficultyTokensAdded: true })
    info(api, `🕳️ 灰烬女王导言（${state.difficulty || 'standard'}）：混乱袋永久加入 ${tokens.join('、')}。`)
  }
}

export function afterDeckSetup(state, events = null, helper = {}) {
  void events
  const api = helper?.api || {}
  const current = prepareScenario(state, api)
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  const records = state?.campaign?.records || {}
  const players = investigatorCount(state)

  if (records.investigatorsScouredArkhamForAnswers) {
    for (const inv of activeInvestigators(state)) inv.clues = (Number(inv.clues) || 0) + 1
    state.clues = (state.investigators || []).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
    info(api, '🔍 战役日志「搜遍阿卡姆寻找答案」：每位调查员开局带有 1 个线索。')
  }

  if (records.investigatorsStirredUpTrouble) {
    const tunnels = [...(current.tunnelOrder || SEWER_TUNNEL_IDS)]
    let spawned = 0
    for (let i = 0; i < players && i < tunnels.length; i += 1) {
      const idx = state.encounterDeck.findIndex(code => CULTIST_ENEMY_CODES.includes(code))
      if (idx < 0) break
      const [cultistCode] = state.encounterDeck.splice(idx, 1)
      spawnEnemyFallback(state, cultistCode, tunnels[i], { engagedSeat: null }, api)
      spawned += 1
    }
    info(api, `⚔️ 战役日志「捅了篓子」：在 ${spawned} 处下水道隧道预先生成异教徒敌人。`)
  }

  let extraDoom = 0
  if (players >= 3) extraDoom += 1
  if (!records.investigatorsDiscoveredTheCultsWhereabouts) extraDoom += 1
  if (extraDoom > 0) {
    state.doom = (Number(state.doom) || 0) + extraDoom
    info(api, `⏳ 灰烬女王开局密谋毁灭 +${extraDoom}。`)
  }
  return { extraDoom, servantRemoved: current.servantRemoved }
}

export function setupScenario(state, api = {}) {
  state.locations = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.boa
  const report = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = SET_ASIDE_ALIASES.filter(code => report.servantSetAside || code !== SERVANT_OF_FLAME_CODE)
  state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATION_IDS]
  for (const id of ['sewerCulvert', 'undergroundCistern', ...report.tunnelOrder]) {
    const def = LOCATIONS[id]
    const instance = { ...clone(def), clues: 0, revealed: id === START_LOCATION, connections: [...def.connections] }
    state.locations.push(instance)
    locationPlaced(state, instance, api)
  }
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = START_LOCATION
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterChaosBagSetup(state, null, { api })
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(loc => loc.id) }
}

// ---------------------------------------------------------------------------
// 进入费用限制（地下水库 3/人、水闸控制台 1/人）与场景行动
// ---------------------------------------------------------------------------
export function investigatorEntryError(state, location, inv) {
  void inv
  const current = boaOf(state)
  if (!location) return null
  if (location.id === 'undergroundCistern' && !location.revealed && !current.cisternUnlocked) {
    return `进入未揭示的地下水库需先团队花费 ${3 * investigatorCount(state)} 个线索`
  }
  if (location.id === 'sluiceControl' && !location.revealed && !current.sluiceUnlocked) {
    return `进入未揭示的水闸控制台需先团队花费 ${investigatorCount(state)} 个线索`
  }
  return null
}

export function fastActions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = boaOf(state)
  const fires = new Set(current.fires || [])
  const cost = investigatorCount(state)

  // 场景 2a：[fast] 共同花费 1[per_investigator] 线索：弃掉所在地点的 1 张「着火了！」
  if (!current.specialAgendaActive && currentActCode(state) === ACT2_CODE && fires.has(inv.location) && groupClues(state) >= cost) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaAct2ExtinguishFire',
      locationId: inv.location,
      actions: 0,
      label: `[fast] 团队花费 ${cost} 线索：立即弃掉本地点的「着火了！」`,
    })
  }

  // 俄洛寇斯（余烬黯淡 12179）：[fast] 花费 1[per_investigator] 线索放 1 线索于俄洛寇斯（满 5 → 结局 2）
  const elokoss = findElokoss(state)
  if (elokoss && codeOf(elokoss) === ELOKOSS_FAINT_CODE && inv.location === elokoss.location && inv.clues >= cost) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaDisruptElokossRite',
      locationId: inv.location,
      actions: 0,
      label: `[fast] 花费 ${cost} 线索：在俄洛寇斯上放 1 线索中断仪式（当前 ${elokoss.clues || 0}/5）`,
    })
  }

  return moves
}

export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = [...fastActions(state, inv)]
  const current = boaOf(state)
  const fires = new Set(current.fires || [])
  const here = locationOf(state, inv.location)
  const connected = new Set(here?.connections || [])

  if (fires.has(inv.location)) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaExtinguishFire',
      locationId: inv.location,
      actions: 1,
      label: '扑灭「着火了！」：检定敏捷（3），成功弃掉本地点的「着火了！」',
    })
  }

  // 花费 3[per_investigator] 线索解锁并进入地下水库
  const cistern = locationOf(state, 'undergroundCistern')
  if (cistern && !cistern.revealed && !current.cisternUnlocked && connected.has('undergroundCistern')) {
    const need = 3 * investigatorCount(state)
    moves.push({
      action: 'scenarioAction',
      rule: 'boaEnterCistern',
      locationId: inv.location,
      actions: 1,
      label: `团队花费 ${need} 线索：破门进入地下水库`,
      reason: groupClues(state) >= need ? null : `需要 ${need} 个线索（现有 ${groupClues(state)}）`,
    })
  }

  // 花费 1[per_investigator] 线索解锁并进入水闸控制台
  const sluice = locationOf(state, 'sluiceControl')
  if (sluice && !sluice.revealed && !current.sluiceUnlocked && connected.has('sluiceControl')) {
    const need = investigatorCount(state)
    moves.push({
      action: 'scenarioAction',
      rule: 'boaEnterSluice',
      locationId: inv.location,
      actions: 1,
      label: `团队花费 ${need} 线索：撬锁进入水闸控制台`,
      reason: groupClues(state) >= need ? null : `需要 ${need} 个线索（现有 ${groupClues(state)}）`,
    })
  }

  // 水闸控制台（12175）：打开阀门 → 结局 3
  if (inv.location === 'sluiceControl') {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaOpenSluiceValve',
      locationId: 'sluiceControl',
      actions: 1,
      label: '「不惜一切代价阻止他们！」：检定敏捷或战斗（5），成功淹没下水道（→ 结局 3）',
    })
  }

  // 下水道涵洞（12182）：撤退
  if (inv.location === 'sewerCulvert') {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaCulvertResign',
      locationId: 'sewerCulvert',
      actions: 1,
      noOpportunityAttack: true,
      label: '撤退：逃出阿卡姆下水道',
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

  if (move.rule === 'boaAct2ExtinguishFire') {
    const cost = investigatorCount(state)
    if (current.specialAgendaActive || currentActCode(state) !== ACT2_CODE || !(current.fires || []).includes(inv.location)
      || groupClues(state) < cost) return false
    api.payClues(cost)
    extinguishFireAtLocation(state, inv.location, api)
    return true
  }

  if (move.rule === 'boaEnterCistern') {
    const cost = 3 * investigatorCount(state)
    if (groupClues(state) < cost) return false
    api.payClues(cost)
    setBoa(state, { cisternUnlocked: true })
    api.moveInvestigator(inv.seat, 'undergroundCistern')
    info(api, `🚪 团队花费 ${cost} 线索，${inv.name} 闯入了「地下水库」！`)
    checkObjectives(state, api)
    return true
  }

  if (move.rule === 'boaEnterSluice') {
    const cost = investigatorCount(state)
    if (groupClues(state) < cost) return false
    api.payClues(cost)
    setBoa(state, { sluiceUnlocked: true })
    api.moveInvestigator(inv.seat, 'sluiceControl')
    info(api, `🚪 团队花费 ${cost} 线索，${inv.name} 进入了「水闸控制台」！`)
    return true
  }

  if (move.rule === 'boaDisruptElokossRite') {
    const elokoss = findElokoss(state)
    const cost = investigatorCount(state)
    if (!elokoss || codeOf(elokoss) !== ELOKOSS_FAINT_CODE || elokoss.location !== inv.location
      || inv.clues < cost || !api.canSpendClues(inv.seat)) return false
    api.spendClues(inv.seat, cost)
    api.addCluesToEnemy(elokoss, 1)
    info(api, `✨ 调查员将 1 个线索置于俄洛寇斯（余烬黯淡）上（${elokoss.clues}/5）。`)
    if (elokoss.clues >= 5) {
      info(api, '✨ 俄洛寇斯身上已集齐 5 个线索——召唤仪式彻底崩解！（→ 结局 2）')
      safeCall(api, 'finish', 'resolution2')
    }
    return true
  }

  if (move.rule === 'boaOpenSluiceValve') {
    if (inv.location !== 'sluiceControl') return false
    const skill = api.choose({
      kind: 'skill', source: LOCATIONS.sluiceControl.code, seat: inv.seat,
      prompt: '选择打开水闸阀门的检定技能。',
      options: [{ id: 'agility', label: '敏捷' }, { id: 'combat', label: '战斗' }],
    })
    api.test(inv.seat, skill, 5, result => {
      if (!result.success) return
      setBoa(state, { sluiceFlood: true })
      for (const enemy of state.enemies.slice()) api.defeatEnemy(enemy)
      info(api, '🌊 水闸阀门轰然开启！洪水吞没下水道，所有敌人被击败！（→ 结局 3）')
      api.finish('resolution3')
    }, 0, { code: LOCATIONS.sluiceControl.code, label: '打开水闸阀门' })
    return true
  }

  if (move.rule === 'boaCulvertResign') {
    if (typeof api?.resign === 'function') api.resign(inv.seat)
    else inv.resigned = true
    info(api, `🏃 ${inv.name} 经由下水道涵洞撤退。`)
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 战斗 / 伤害 / 毁灭替换 / 阶段推进钩子
// ---------------------------------------------------------------------------
export function enemyDamageAllowed(state, enemy) {
  // 密谋 1 & 2 持续：所在地点附属了「着火了！」的每个敌人不能受到伤害。
  const agenda = currentAgendaCode(state)
  if (agenda !== AGENDA1_CODE && agenda !== AGENDA2_CODE) return true
  const fires = new Set(boaOf(state).fires || [])
  if (enemy && fires.has(enemy.location)) return false
  return true
}

export function doomPlacementReplacement(state, amount, api) {
  // 特殊密谋 3a「灰烬同袍会」：当毁灭标记要放到卡牌上时，改为每位调查员受到 1 点直接伤害。
  if (amount <= 0 || currentAgendaCode(state) !== AGENDA3_CODE) return false
  for (const inv of activeInvestigators(state)) {
    api.directDamage(inv.seat, 1)
  }
  info(api, '🔥 特殊密谋 3a「灰烬同袍会」：原本要放置的毁灭标记改为每位调查员受到 1 点直接伤害！')
  return true
}

export function enemyDamaged(state, enemy, api = {}) {
  // 女王的骑士（12177）：受到 1+ 伤害时，对俄洛寇斯造成 1 点伤害。
  if (codeOf(enemy) !== QUEENS_KNIGHT_CODE) return
  const elokoss = findElokoss(state)
  if (!elokoss) return
  api.damageEnemy(elokoss.id, 1, null, QUEENS_KNIGHT_CODE)
}

export function enemyAttackResolved(state, enemy, inv, api = {}) {
  void inv
  // 烈焰兆使（12178）：攻击后治愈同地点每个敌人 1 点伤害。
  if (codeOf(enemy) !== HERALD_OF_FLAME_CODE) return
  for (const item of state.enemies || []) {
    if (item.location === enemy.location && Number(item.damageTaken) > 0) {
      item.damageTaken = Math.max(0, Number(item.damageTaken) - 1)
    }
  }
  info(api, '🔥 烈焰兆使攻击后，治愈了同地点每个敌人 1 点伤害。')
}

export function enemyEvadedSuccessfully(state, inv, enemy, api = {}) {
  // 俄洛寇斯（烈焰主母 12179b）：被躲避后重整，但本轮剩余时间不能攻击该调查员。
  if (codeOf(enemy) !== ELOKOSS_MOTHER_CODE) return
  api.protectFromEnemyAttack(enemy, inv.seat)
  api.readyEnemy(enemy)
  info(api, `🔥 俄洛寇斯（烈焰主母）被躲避后立刻重整，但本轮不能再攻击 ${inv.name}。`)
}

export function resolveEncounter(state, inv, card, api) {
  const code = codeOf(card)
  if (code !== ASHEN_REBIRTH_CODE) return resolveFireEncounter(state, inv, code, api)
  api.test(inv.seat, 'willpower', 4, result => {
    if (result.success) return
    const damage = inv.damage || 0
    const horror = inv.horror || 0
    const harm = damage === horror ? api.choose({
      kind: 'effect', source: code, seat: inv.seat, prompt: '选择受到 2 点直接伤害或直接恐惧。',
      options: [{ id: 'damage', label: '受到 2 点直接伤害' }, { id: 'horror', label: '受到 2 点直接恐惧' }],
    }) : damage > horror ? 'damage' : 'horror'
    if (harm === 'damage') api.directDamage(inv.seat, 2)
    else api.directHorror(inv.seat, 2)
  }, 0, { type: 'encounter', code, label: '遭遇检定', scenarioAbility: true })
  return false
}

export function phaseBegan(state, phase, api = {}) {
  if (phase !== 'enemy') return
  resolveFireDamage(state, boaOf(state).fires || [], api)
  if (!locationOf(state, 'undergroundCistern')?.revealed) return
  const sacrifices = state.enemies.filter(enemy => enemy.location === 'undergroundCistern'
    && !enemy.exhausted && !enemy.elite && !hasTrait(enemy, 'Elite') && hasTrait(enemy, 'Cultist'))
  let discarded = 0
  for (const enemy of sacrifices) {
    if (!state.enemies.includes(enemy)) continue
    api.discardEnemy(enemy)
    if (!state.enemies.includes(enemy)) discarded++
  }
  for (let copy = 0; copy < discarded; copy++) api.addDoom(1)
}

export function cluesRemoved(state, location, _amount, api) {
  if (location.id === 'undergroundCistern' && location.revealed && location.clues === 0) {
    api.addCluesToLocation(location.id, 2 * investigatorCount(state))
  }
}

export function roundEnded(state, api) {
  if (boaOf(state).specialAgendaActive || currentActCode(state) !== ACT2_CODE || !locationOf(state, 'undergroundCistern')) return
  for (const enemy of state.enemies.slice()) {
    if (hasTrait(enemy, 'Cultist')) api.moveEnemyToward(enemy, 'undergroundCistern', { source: ACT2_CODE })
  }
}

export function locationEntered(state, inv, location, api = {}) {
  if (!location) return
  if (location.id === 'undergroundCistern') {
    location.revealed = true
    checkObjectives(state, api)
  } else if (location.id === 'sewerTunnelsOvergrownTunnels') {
    api.loseActions(inv.seat, 1)
    info(api, `🌿 杂草丛生的隧道：${inv.name} 失去 1 个行动。`)
  }
}

// ---------------------------------------------------------------------------
// 幕 / 议程推进
// ---------------------------------------------------------------------------
export function actReveal(state, act, api = {}) {
  const code = codeOf(act)

  if (code === ACT1_CODE) {
    const cistern = locationOf(state, 'undergroundCistern')
    if (cistern) cistern.revealed = true
    spawnElokoss(state, ELOKOSS_FAINT_CODE, api)
    const investigator = activeInvestigators(state).find(inv => inv.location === 'undergroundCistern')
    if (investigator && api.takeFromSetAside(FIRE_CODE)) {
      api.drawEncounter(investigator.seat, { code: FIRE_CODE, from: 'setAside' })
    }
    const remainingFire = Math.max(0, (Number(boaOf(state).setAsideFireCount) || 5) - 1)
    state.encounterDeck ||= []
    for (let i = 0; i < remainingFire; i += 1) {
      api.takeFromSetAside(FIRE_CODE)
      state.encounterDeck.push(FIRE_CODE)
    }
    api.takeFromSetAside(QUEENS_KNIGHT_CODE)
    api.takeFromSetAside(HERALD_OF_FLAME_CODE)
    state.encounterDeck.push(QUEENS_KNIGHT_CODE, HERALD_OF_FLAME_CODE)
    state.encounterDeck = shuffleWith(api, state.encounterDeck)
    placeSluiceControl(state, api)
    setBoa(state, { setAsideFireCount: 0 })
    info(api, '🔥 幕 1 背面「搜查下水道」：俄洛寇斯（余烬黯淡 12179）现身地下水库，地下水库着火，其余 4 张着火了！、女王的骑士与烈焰兆使洗入遭遇牌库，水闸控制台入场！')
    return true
  }

  if (code === ACT2_CODE) {
    info(api, '⚔️ 幕 2 背面「阻止仪式」：俄洛寇斯被击败！（→ 结局 1）')
    safeCall(api, 'finish', 'resolution1')
    return true
  }

  return false
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)

  if (code === AGENDA1_CODE) {
    if (boaOf(state).servantSetAside && api.spawnSetAsideEnemy(SERVANT_OF_FLAME_CODE, 'undergroundCistern')) {
      setBoa(state, { servantSetAside: false })
      info(api, '🔥 密谋 1 背面「聚集于此」：放一边的烈焰仆从（12180）生成于地下水库！')
    }
    for (const inv of activeInvestigators(state)) {
      api.test(inv.seat, 'willpower', 4, result => {
        if (!result.success) api.directHorror(inv.seat, 1)
      }, 0, { code: AGENDA1_CODE, name: '聚集于此' })
    }
    return true
  }

  if (code === AGENDA2_CODE) {
    flipElokossToMother(state, api)
    if (!locationOf(state, 'sluiceControl')) placeSluiceControl(state, api)
    setBoa(state, { specialAgendaActive: true })
    api.setActDeckCards(state.actIndex + 1, [SPECIAL_ACT_ID], { silent: true })
    api.advanceActDirectly()
    info(api, '🔥 密谋 2 背面「重生」：俄洛寇斯翻面为「烈焰主母（12179b）」，进入特殊密谋 3a「灰烬同袍会」！')
    return true
  }

  if (code === AGENDA3_CODE) {
    info(api, '☠️ 密谋 3 背面「灰烬同袍会」：所有调查员阵亡，俄洛寇斯重生！（→ 无结局）')
    safeCall(api, 'finish', 'noResolution')
    return true
  }

  return false
}

export function checkObjectives(state, api = {}) {
  const act = currentActCode(state)
  const current = boaOf(state)
  if (current.sluiceFlood) return false

  if (!current.specialAgendaActive && act === ACT1_CODE) {
    const someoneInCistern = activeInvestigators(state).some(inv => inv.location === 'undergroundCistern')
    if (someoneInCistern) {
      info(api, '🚪 有调查员进入了地下水库。（推进幕 1）')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === ACT2_CODE || current.specialAgendaActive) {
    if (current.elokossDefeated) {
      info(api, '⚔️ 俄洛寇斯已被击败！（→ 结局 1）')
      if (act === ACT2_CODE && !current.specialAgendaActive) safeCall(api, 'advanceAct')
      else safeCall(api, 'finish', 'resolution1')
      return true
    }
  }

  return false
}

export function enemyDefeated(state, enemy, api = {}) {
  const code = codeOf(enemy)
  if (code === ELOKOSS_FAINT_CODE || code === ELOKOSS_MOTHER_CODE) {
    setBoa(state, { elokossDefeated: true })
    info(api, '⚔️ 远古邪魔俄洛寇斯被彻底击败！')
    return false
  }
  return false
}

export function allResigned(state, api = {}) {
  safeCall(api, 'finish', 'noResolution')
}

export function beforeNoSurvivors(state, api) {
  if (currentAgendaCode(state) !== AGENDA3_CODE
    || state.investigators.every(inv => inv.resigned)) return false
  api.advanceAgenda()
  return true
}

// ---------------------------------------------------------------------------
// 混乱标记（镜像 QueenOfAsh.hs）
// ---------------------------------------------------------------------------
export function resolveChaosToken(state, inv, token) {
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  if (face === 'skull') {
    const fireCount = (boaOf(state).fires || []).length
    return { delta: -(hard ? fireCount * 2 : fireCount) }
  }
  if (face === 'cultist') {
    const test = state.skillTest || state.activeTest || {}
    const action = test.actionKind || test.action || test.kind || ''
    const target = test.target?.kind === 'enemy'
      ? state.enemies?.find(enemy => enemy.id === test.target.id)
      : test.enemy
    const vsCultist = ['fight', 'evade'].includes(action) && target && hasTrait(target, 'Cultist')
    return { delta: hard ? -3 : -2, drawAnother: Boolean(vsCultist) }
  }
  if (face === 'tablet') {
    const loc = locationOf(state, inv?.location)
    const atRitualSite = Boolean(loc && hasTrait(loc, 'Ritual Site'))
    if (hard) {
      return atRitualSite ? { delta: 0, autoFail: true } : { delta: -4 }
    }
    return { delta: atRitualSite ? -4 : -2 }
  }
  if (face === 'elderthing') {
    return {
      delta: hard ? -5 : -3,
      onFail: [{ type: 'scenarioToken', token: 'elderthing', mode: 'drawDiscardFire' }],
    }
  }
  return null
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect.mode === 'drawDiscardFire') {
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
export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const finalKey = String(key)
  const effects = []
  let bonus = 0
  let award = true

  if (finalKey === 'noResolution') {
    effects.push({ record: { elokossWasReborn: true } })
    effects.push({ targets: 'all', investigatorStatus: 'killed' })
    effects.push({ failed: true })
    info(infoApi, '无结局：俄洛寇斯重生，全员阵亡，战役失败。')
  } else if (finalKey === 'resolution1') {
    bonus = 5
    effects.push({ record: { investigatorsDefeatedElokossAndTheBrethrenOfAsh: true } })
    effects.push({ record: { collectorEarned: true } })
    effects.push({ trauma: { physical: 2, mental: 2 } })
    info(infoApi, '结局 1：击败俄洛寇斯与灰烬同袍会！获得 5 点额外经验与「收藏家」奖励，全员承受 2 肉体与 2 精神创伤。')
  } else if (finalKey === 'resolution2') {
    bonus = 5
    effects.push({ record: { investigatorsStoppedElokosssGloriousRebirth: true } })
    effects.push({ record: { collectorEarned: true } })
    effects.push({ trauma: { physical: 2, mental: 2 } })
    info(infoApi, '结局 2：阻止了俄洛寇斯的辉煌重生！获得 5 点额外经验与「收藏家」奖励，全员承受 2 肉体与 2 精神创伤。')
  } else if (finalKey === 'resolution3') {
    award = false
    effects.push({ record: { investigatorsFloodedTheBrethrenOfAshsSummoningRitual: true } })
    effects.push({ record: { collectorEarned: true } })
    effects.push({ targets: 'notResigned', investigatorStatus: 'killed' })
    const resignedSeats = (state.investigators || []).filter(inv => inv.resigned).map(inv => inv.seat)
    const victoryXp = Number(state.victory) || 0
    for (const seat of resignedSeats) {
      effects.push({ targets: seat, xp: { amount: victoryXp + 3, targets: seat }, trauma: { mental: 3 } })
    }
    info(infoApi, '结局 3：水闸淹没召唤仪式！未撤退者阵亡，撤退者获得胜利区经验 + 3 点额外经验并承受 3 点精神创伤，解锁「收藏家」。')
  }

  return {
    bonus,
    award,
    effects,
    flowData: {
      resolution: finalKey,
      elokossSide: boaOf(state).elokossSide || null,
      fires: [...(boaOf(state).fires || [])],
    },
  }
}

export function scenarioSummary(state) {
  const current = boaOf(state)
  const elokoss = findElokoss(state)
  return {
    chapter: CHAPTER_ID,
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    fires: [...(current.fires || [])],
    elokossSide: current.elokossSide || null,
    elokossCode: elokoss ? codeOf(elokoss) : null,
    elokossClues: elokoss ? Number(elokoss.clues) || 0 : 0,
    specialAgendaActive: current.specialAgendaActive === true,
    sluiceInPlay: Boolean(locationOf(state, 'sluiceControl')),
  }
}

export const behavior = {
  id: CHAPTER_ID,
  locationsStartRevealed: false,
  startLocation,
  preScenarioSetup,
  prepareScenario,
  setupLocations,
  locationPlaced,
  afterChaosBagSetup,
  afterDeckSetup,
  setupScenario,
  investigatorEntryError,
  actions,
  fastActions,
  performAction,
  enemyDamageAllowed,
  canOpportunityAttack: (_state, enemy) => codeOf(enemy) !== ELOKOSS_FAINT_CODE,
  doomPlacementReplacement,
  enemyDamaged,
  enemyAttackResolved,
  enemyEvadedSuccessfully,
  resolveEncounter,
  phaseBegan,
  cluesRemoved,
  roundEnded,
  beforeNoSurvivors,
  locationEntered,
  actReveal,
  agendaReveal,
  checkObjectives,
  enemyDefeated,
  allResigned,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings,
  resolution,
  flipElokossToMother,
  scenarioSummary,
  currentActCode,
  currentAgendaCode,
  boaOf,
  codeOf,
}
