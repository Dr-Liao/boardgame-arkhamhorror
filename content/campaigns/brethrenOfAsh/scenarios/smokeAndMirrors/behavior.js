// 《灰烬同袍会》· 第二章《迷烟重重》（smokeAndMirrors · 12133）· 引擎钩子。
//
// 权威参考：Scenario/Scenarios/BrethrenOfAsh/SmokeAndMirrors.hs
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  ARMITAGE_CODE, MARK_OF_ELOKOSS_CODE, PEOPLE_OF_ARKHAM_CODES,
  activeInvestigators, boaOf, cardLabel, codeOf, hasTrait, investigatorCount,
  isHardSide, locationOf, resolveFireDamage, setBoa, shuffleWith, spawnEnemyFallback,
} from '../../shared.js'
import {
  ABIGAIL_FOREMAN_CODE, ACT1_CODE, AGENDA1_CODE, AGENDA2_CODE, CHAPTER_ID,
  CORNELIA_AKELY_CODE, DAVID_RENFIELD_CODE, DOWNTOWN_IDS, ENCOUNTER_DECK,
  FIXED_ARKHAM_IDS, LOCATIONS, MARGARET_LIU_CODE, NAOMI_OBANNION_CODE,
  SCENARIO_TEXT, SERVANT_OF_FLAME_CODE, SET_ASIDE_ALIASES, SGT_EARL_MONROE_CODE,
  UPTOWN_IDS,
} from './definition.js'

const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])

const ELITE_SUSPECT_CODES = new Set([...PEOPLE_OF_ARKHAM_CODES, SERVANT_OF_FLAME_CODE])

function isEliteCode(code) {
  return ELITE_SUSPECT_CODES.has(code) || (ALL_CARDS[code]?.traits || []).includes('Elite')
}

function victoryEliteCount(state) {
  return (state.victoryDisplay || []).filter(entry => isEliteCode(codeOf(entry))).length
}

function underActEliteCount(state) {
  return (boaOf(state).underAct || []).filter(code => isEliteCode(code)).length
}

function totalResolvedElites(state) {
  return victoryEliteCount(state) + underActEliteCount(state)
}

function removeEnemyFromPlay(state, enemy) {
  for (const inv of state.investigators || []) {
    inv.engaged = (inv.engaged || []).filter(id => id !== enemy.id)
  }
  state.enemies = (state.enemies || []).filter(item => item.id !== enemy.id)
}

function placeEnemyUnderAct(state, enemy, api) {
  const code = codeOf(enemy)
  removeEnemyFromPlay(state, enemy)
  const underAct = [...new Set([...(boaOf(state).underAct || []), code])]
  setBoa(state, { underAct })
  info(api, `📜 成功盘问「${cardLabel(code)}」，将其置于场景底下（已查明精英：${totalResolvedElites(state)}/6）。`)
  return underAct
}

function addLeadAndMaybeComplete(state, enemy, api) {
  const code = codeOf(enemy)
  const current = boaOf(state)
  const leads = { ...(current.leads || {}) }
  leads[code] = (Number(leads[code]) || 0) + 1
  setBoa(state, { leads })
  const needed = Math.max(1, investigatorCount(state))
  info(api, `🔎 在「${cardLabel(code)}」上放置 1 个迹象（${leads[code]}/${needed}）。`)
  if (leads[code] >= needed) {
    placeEnemyUnderAct(state, enemy, api)
    checkObjectives(state, api)
  }
}

function groupClues(state) {
  return activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
}

function ensureArmitageFromCampaignDeck(state, api) {
  const campaignInvs = state.campaign?.investigators || {}
  for (const inv of state.investigators || []) {
    const record = campaignInvs[inv.seat]
    const hasArmitage = record?.deck?.includes(ARMITAGE_CODE)
      || (inv.deck || []).includes(ARMITAGE_CODE)
      || (inv.hand || []).includes(ARMITAGE_CODE)
    if (!hasArmitage) continue
    inv.deck = (inv.deck || []).filter(code => code !== ARMITAGE_CODE)
    inv.hand = (inv.hand || []).filter(code => code !== ARMITAGE_CODE)
    inv.assets ||= []
    if (!inv.assets.some(asset => codeOf(asset) === ARMITAGE_CODE)) {
      inv.assets.push({
        id: `${ARMITAGE_CODE}-bearer-${inv.seat}`,
        code: ARMITAGE_CODE,
        originalCode: ARMITAGE_CODE,
        name: cardLabel(ARMITAGE_CODE),
        health: 3,
        sanity: 3,
        damage: 0,
        horror: 0,
        exhausted: false,
        noAllySlot: true,
        traits: ['Ally', 'Miskatonic'],
      })
      setBoa(state, { armitageBearerSeat: inv.seat })
      info(api, `📚 ${inv.name} 携带着「亨利·阿米蒂奇博士」，将其直接放置入场（本关不占盟友槽）。`)
    }
    break
  }
}

// ---------------------------------------------------------------------------
// 布置
// ---------------------------------------------------------------------------
export function startLocation(state) {
  return state?.campaign?.records?.miskatonicUniversityBurned
    ? 'miskatonicUniversityInFlames'
    : 'miskatonicUniversityQuietCampus'
}

export function prepareScenario(state, api = {}) {
  if (boaOf(state).setup && boaOf(state).chapter === CHAPTER_ID) return boaOf(state)
  const downtown = shuffleWith(api, [...DOWNTOWN_IDS])[0]
  const uptown = shuffleWith(api, [...UPTOWN_IDS])[0]
  const burned = Boolean(state?.campaign?.records?.miskatonicUniversityBurned)
  const saved = Boolean(state?.campaign?.records?.investigatorsSavedMiskatonicUniversity)
  const miskatonic = burned ? 'miskatonicUniversityInFlames' : 'miskatonicUniversityQuietCampus'

  const shuffledPeople = shuffleWith(api, [...PEOPLE_OF_ARKHAM_CODES])
  const harbingerCode = shuffledPeople[0]
  const remainingFive = shuffledPeople.slice(1)
  const beneathPool = shuffleWith(api, [SERVANT_OF_FLAME_CODE, ...remainingFive])
  const beneathSlots = ['northside', downtown, 'southside', 'frenchHill', uptown, 'waterfrontDistrict']
  const underLocations = Object.fromEntries(beneathSlots.map((locId, index) => [locId, beneathPool[index]]))

  const placedLocationIds = [
    miskatonic, downtown, uptown, ...FIXED_ARKHAM_IDS,
  ]

  setBoa(state, {
    chapter: CHAPTER_ID,
    setup: true,
    downtown,
    uptown,
    miskatonic,
    burned,
    saved,
    harbingerCode,
    underLocations,
    underAct: [],
    leads: {},
    cultistTokensAdded: false,
    marksDealt: false,
    placedLocationIds,
  })
  info(api, `🌫️ 迷烟重重：1 名阿卡姆市民暗置场外作为俄洛寇斯使者；其余 5 名与烈焰仆从暗置于 6 个街区底下。`)
  return boaOf(state)
}

export function preScenarioSetup(state, events, helperOrApi = {}) {
  void events
  const api = helperOrApi?.api || helperOrApi || {}
  return prepareScenario(state, api)
}

export function setupLocations(state, events, helper = {}) {
  void events
  const api = helper?.api || {}
  const current = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = []
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  return [...current.placedLocationIds]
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

export function afterChaosBagSetup(state, events, helperOrApi = {}) {
  void events
  const api = helperOrApi?.api || helperOrApi || {}
  const current = boaOf(state)
  if (!current.cultistTokensAdded) {
    state.chaosBag ||= []
    state.chaosBag.push('cultist', 'cultist')
    if (state.campaign?.chaosBag) state.campaign.chaosBag.push('cultist', 'cultist')
    setBoa(state, { cultistTokensAdded: true })
    info(api, '🌫️ 迷烟重重导言：向混乱袋永久加入 2 个 [cultist] 标记。')
  }
}

export function afterDeckSetup(state, events = null, helper = {}) {
  void events
  const api = helper?.api || {}
  const current = prepareScenario(state, api)
  if (!state.encounterDeck?.length) state.encounterDeck = [...ENCOUNTER_DECK]
  // 按调查员人数放毁灭 + 若第一章拯救米大再放 1 毁灭
  const extraDoom = investigatorCount(state) + (current.saved ? 1 : 0)
  state.doom = (Number(state.doom) || 0) + extraDoom
  ensureArmitageFromCampaignDeck(state, api)
  info(api, `🌫️ 迷烟重重布置完成：${state.locations.length} 个街区入场，初始密谋毁灭 +${extraDoom}。`)
  return { underLocations: { ...current.underLocations }, doomAdded: extraDoom }
}

export function setupScenario(state, api = {}) {
  state.locations = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.boa
  const report = prepareScenario(state, api)
  state.scenarioZones ||= {}
  state.scenarioZones.setAside = [...SET_ASIDE_ALIASES]
  state.scenarioZones.setAsideLocations = []
  for (const id of report.placedLocationIds) {
    const def = LOCATIONS[id]
    const instance = { ...clone(def), clues: 0, revealed: true, connections: [...def.connections] }
    state.locations.push(instance)
    locationPlaced(state, instance, api)
  }
  const startId = startLocation(state)
  state.investigators ||= []
  for (const inv of state.investigators) if (!inv.location) inv.location = startId
  state.encounterDeck = [...ENCOUNTER_DECK]
  afterChaosBagSetup(state, null, { api })
  afterDeckSetup(state, null, { api })
  return { ...report, placedIds: state.locations.map(loc => loc.id) }
}

// ---------------------------------------------------------------------------
// 抄本 1–6 与场景行动
// ---------------------------------------------------------------------------
function resolveCodexEntry(state, inv, enemy, api) {
  const code = codeOf(enemy)
  if (code === DAVID_RENFIELD_CODE) {
    const loc = locationOf(state, enemy.location)
    const connected = (loc?.connections || []).filter(id => locationOf(state, id))
    const emptyConnected = connected.filter(id => !activeInvestigators(state).some(item => item.location === id))
    const choices = emptyConnected.length ? emptyConnected : connected
    const targetLoc = choices.length > 1 ? api.choose({
      kind: 'location', seat: inv.seat, source: code, prompt: '选择伦费尔德逃往的连接地点。',
      options: choices.map(id => ({ id, label: locationOf(state, id).name })),
    }) : choices[0]
    if (targetLoc) api.moveEnemy(enemy, targetLoc, { cause: 'effect' })
    info(api, `📖 抄本 1（大卫·伦费尔德）：伦费尔德逃往「${locationOf(state, enemy.location)?.name || enemy.location}」。`)
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  if (code === CORNELIA_AKELY_CODE) {
    api.readyEnemy(enemy)
    api.healHorror(inv.seat, 1)
    info(api, `📖 抄本 2（柯妮丽娅·阿克里）：重整阿克里，${inv.name} 治愈 1 点恐惧。`)
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  if (code === NAOMI_OBANNION_CODE) {
    const candidates = state.enemies.filter(item => !hasTrait(item, 'Humanoid'))
    if (candidates.length) {
      const targetId = api.choose({
        kind: 'target', source: code, seat: inv.seat, canSkip: true,
        prompt: '可选择击败一名在场非类人敌人。',
        options: [{ id: 'skip', label: '不击败敌人' }, ...candidates.map(enemy => ({ id: enemy.id, label: enemy.name }))],
      })
      const target = candidates.find(enemy => enemy.id === targetId)
      if (target) api.defeatEnemy(target, { seat: inv.seat })
    }
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  if (code === SGT_EARL_MONROE_CODE) {
    api.healDamage(inv.seat, 1)
    info(api, `📖 抄本 4（厄尔·门罗警司）：${inv.name} 治愈 1 点伤害。`)
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  if (code === ABIGAIL_FOREMAN_CODE) {
    api.addCluesToLocation(enemy.location, 1)
    api.drawCards(inv.seat, 1)
    info(api, `📖 抄本 5（阿比盖尔·福尔曼）：地点放 1 线索，${inv.name} 抽 1 张牌。`)
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  if (code === MARGARET_LIU_CODE) {
    if (state.encounterDeck?.length) {
      const [top] = api.lookEncounterTop(inv.seat, 1, { source: MARGARET_LIU_CODE })
      const choice = api.choose({
          kind: 'choice',
          source: MARGARET_LIU_CODE,
          seat: inv.seat,
          prompt: `抄本 6（柳玛丽）：查看遭遇牌库顶「${cardLabel(top)}」，是否弃置？`,
          options: [{ id: 'discard', label: '弃置该遭遇牌' }, { id: 'keep', label: '保留在牌库顶' }],
        })
      if (choice === 'discard') api.discardEncounterTop(1, { reshuffle: false })
    }
    info(api, '📖 抄本 6（柳玛丽）：你成功吸引了驻唱歌手的注意。')
    addLeadAndMaybeComplete(state, enemy, api)
    return true
  }
  return false
}

function offerCodex(state, inv, enemy, api) {
  const code = codeOf(enemy)
  const answer = api.choose({
    kind: 'reaction', source: code, seat: inv.seat, canSkip: true,
    prompt: `是否结算「${cardLabel(code)}」的抄本？`,
    options: [{ id: 'resolve', label: '结算抄本' }, { id: 'skip', label: '不发动' }],
  })
  if (answer === 'resolve') resolveCodexEntry(state, inv, enemy, api)
}

export function afterTest(state, inv, result, api, { test, testLocation } = {}) {
  if (!result.success || inv.defeated || inv.resigned) return
  const investigationLocation = test?.actionKind === 'investigate'
    ? test.target?.id ?? testLocation : null
  for (const enemy of state.enemies.slice()) {
    if (!state.enemies.includes(enemy)) continue
    const code = codeOf(enemy)
    if ((code === DAVID_RENFIELD_CODE && enemy.location === investigationLocation)
      || (code === MARGARET_LIU_CODE && enemy.location === testLocation && result.value - result.difficulty >= 2)) {
      offerCodex(state, inv, enemy, api)
    }
  }
}

export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = boaOf(state)
  const neededRevealClues = 2 * investigatorCount(state)

  // 场景 1a：共同花费 2[per_investigator] 线索，抽取所在地点底下的暗置卡牌。
  if (currentActCode(state) === ACT1_CODE && current.underLocations?.[inv.location]) {
    moves.push({
      action: 'scenarioAction',
      rule: 'boaDrawBeneathLocation',
      locationId: inv.location,
      actions: 1,
      label: `共同花费 ${neededRevealClues} 线索：抽取本地点底下的暗置嫌疑人`,
      reason: groupClues(state) >= neededRevealClues ? null : `团队需要 ${neededRevealClues} 个线索（现有 ${groupClues(state)}）`,
    })
  }

  // 同地点的六位市民抄本互动行动
  for (const enemy of state.enemies || []) {
    if (enemy.location !== inv.location) continue
    const code = codeOf(enemy)
    if (code === NAOMI_OBANNION_CODE) {
      const cost = investigatorCount(state)
      moves.push({
        action: 'scenarioAction', rule: 'boaCodex3Naomi', enemyId: enemy.id, locationId: inv.location,
        actions: 1, actionKind: 'parley', noOpportunityAttack: true,
        label: `抄本 3（内奥米·欧巴尼恩）：花费 ${cost} 资源谈判`,
        reason: (Number(inv.resources) || 0) >= cost ? null : `需要 ${cost} 资源`,
      })
    } else if (code === SGT_EARL_MONROE_CODE) {
      const diff = Math.max(0, 4 - (Number(enemy.damageTaken) || 0))
      moves.push({
        action: 'scenarioAction', rule: 'boaCodex4Monroe', enemyId: enemy.id, locationId: inv.location,
        actions: 1, actionKind: 'parley', noOpportunityAttack: true,
        label: `抄本 4（厄尔·门罗警司）：谈判并检定战斗（${diff}）`,
      })
    } else if (code === ABIGAIL_FOREMAN_CODE) {
      const diff = Number(locationOf(state, inv.location)?.clues) || 0
      moves.push({
        action: 'scenarioAction', rule: 'boaCodex5Foreman', enemyId: enemy.id, locationId: inv.location,
        actions: 1, actionKind: 'parley', noOpportunityAttack: true,
        label: `抄本 5（阿比盖尔·福尔曼）：谈判并检定智力（${diff}）`,
      })
    }
  }

  // 密谋 1 & 2 正面：任意地点可撤退
  moves.push({
    action: 'scenarioAction',
    rule: 'boaSmokeResign',
    locationId: inv.location,
    actions: 1,
    noOpportunityAttack: true,
    label: '撤退：返回与阿米蒂奇博士比对笔记',
  })

  return moves
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const current = boaOf(state)

  if (move.rule === 'boaDrawBeneathLocation') {
    const code = current.underLocations?.[inv.location]
    const cost = 2 * investigatorCount(state)
    if (!code || !api.payClues(cost)) return false
    const updated = { ...(current.underLocations || {}) }
    delete updated[inv.location]
    setBoa(state, { underLocations: updated })
    const def = ALL_CARDS[code] || {}
    const isAloof = /\bAloof\./.test(def.text || '')
    const spawned = spawnEnemyFallback(state, code, inv.location, { engagedSeat: isAloof ? null : inv.seat }, api)
    if (spawned) api.takeFromSetAside(code)
    info(api, `🕵️ ${inv.name} 翻开了「${locationOf(state, inv.location)?.name || inv.location}」底下的嫌疑人：「${cardLabel(code)}」！`)
    return true
  }

  if (move.rule === 'boaCodex3Naomi') {
    const enemy = (state.enemies || []).find(item => item.id === move.enemyId || codeOf(item) === NAOMI_OBANNION_CODE)
    const cost = investigatorCount(state)
    if (!enemy || enemy.location !== inv.location || (Number(inv.resources) || 0) < cost) return false
    api.spendResources(inv.seat, cost)
    return resolveCodexEntry(state, inv, enemy, api)
  }

  if (move.rule === 'boaCodex4Monroe') {
    const enemy = (state.enemies || []).find(item => item.id === move.enemyId || codeOf(item) === SGT_EARL_MONROE_CODE)
    if (!enemy || enemy.location !== inv.location) return false
    const diff = Math.max(0, 4 - (Number(enemy.damageTaken) || 0))
    if (typeof api?.test === 'function') {
      api.test(inv.seat, 'combat', diff, result => {
        if (result?.success) resolveCodexEntry(state, inv, enemy, api)
        else info(api, `📖 ${inv.name} 与厄尔·门罗警司的谈判检定失败。`)
      }, 0, { code: SGT_EARL_MONROE_CODE, name: '抄本 4：厄尔·门罗警司' })
    } else {
      resolveCodexEntry(state, inv, enemy, api)
    }
    return true
  }

  if (move.rule === 'boaCodex5Foreman') {
    const enemy = (state.enemies || []).find(item => item.id === move.enemyId || codeOf(item) === ABIGAIL_FOREMAN_CODE)
    if (!enemy || enemy.location !== inv.location) return false
    const diff = Number(locationOf(state, inv.location)?.clues) || 0
    if (typeof api?.test === 'function') {
      api.test(inv.seat, 'intellect', diff, result => {
        if (result?.success) resolveCodexEntry(state, inv, enemy, api)
        else info(api, `📖 ${inv.name} 与阿比盖尔·福尔曼的谈判检定失败。`)
      }, 0, { code: ABIGAIL_FOREMAN_CODE, name: '抄本 5：阿比盖尔·福尔曼' })
    } else {
      resolveCodexEntry(state, inv, enemy, api)
    }
    return true
  }

  if (move.rule === 'boaSmokeResign') {
    if (typeof api?.resign === 'function') api.resign(inv.seat)
    else inv.resigned = true
    info(api, `🚕 ${inv.name} 撤退前往维尔玛小餐馆与阿米蒂奇博士汇合。`)
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 触发钩子（躲避阿克里 / 烈焰仆从抄本 Φ / 一片火海阶段末伤害 / 俄洛寇斯印记）
// ---------------------------------------------------------------------------
export function enemyEvadedSuccessfully(state, inv, enemy, api = {}) {
  if (codeOf(enemy) === CORNELIA_AKELY_CODE && state.enemies.includes(enemy)) {
    offerCodex(state, inv, enemy, api)
  }
}

export function enemyDefeated(state, enemy, api = {}, context = {}) {
  const code = codeOf(enemy)
  if (code === SERVANT_OF_FLAME_CODE) {
    const active = activeInvestigators(state)
    const collector = active.find(inv => inv.seat === context.sourceSeat)
      || active.find(inv => inv.seat === state.campaign?.leadSeat) || active[0]
    const choice = typeof api?.choose === 'function'
      ? api.choose({
        kind: 'choice',
        source: 'codexPhiServant',
        seat: collector?.seat ?? 0,
        prompt: '抄本 Φ：烈焰仆从倒在脚边。将其加入胜利区还是留作审问？',
        options: [
          { id: 'addToVictory', label: '加入胜利区（全员抽 3 张牌）' },
          { id: 'placeUnderAct', label: '置于场景底下（全员获得 1 线索）' },
        ],
      })
      : 'addToVictory'

    if (choice === 'placeUnderAct') {
      placeEnemyUnderAct(state, enemy, api)
      for (const inv of active) api.gainClues(inv.seat, 1)
      info(api, '📖 抄本 Φ：将烈焰仆从置于场景底下，每位调查员获得 1 个线索。')
      checkObjectives(state, api)
      return true
    }

    for (const inv of active) if (!inv.defeated && !inv.resigned) api.drawCards(inv.seat, 3)
    info(api, '📖 抄本 Φ：将烈焰仆从加入胜利区，每位调查员抽取 3 张牌。')
    return false
  }

  if (PEOPLE_OF_ARKHAM_CODES.includes(code)) {
    state.victoryDisplay ||= []
    if (!state.victoryDisplay.some(entry => codeOf(entry) === code)) {
      state.victoryDisplay.push({ id: code, code, originalCode: code, name: cardLabel(code), victory: 1 })
    }
    info(api, `⚔️ 「${cardLabel(code)}」被武力击倒并加入胜利区（已查明精英：${totalResolvedElites(state)}/6）。`)
    checkObjectives(state, api)
    return true
  }

  return false
}

export function phaseBegan(state, phase, api = {}) {
  if (phase !== 'enemy') return
  // 米斯卡塔尼克大学（一片火海 12155）：调查阶段结束时对所在地玩家卡牌造成 1 点直接伤害
  resolveFireDamage(state, ['miskatonicUniversityInFlames'], api, { playerCardsOnly: true })
}

// ---------------------------------------------------------------------------
// 幕 / 议程推进
// ---------------------------------------------------------------------------
export function actReveal(state, act, api = {}) {
  if (codeOf(act) !== ACT1_CODE) return false
  info(api, '🔍 幕 1 背面「烈焰预言」：已查明 6 名精英嫌疑人！（→ 结局 1）')
  safeCall(api, 'finish', 'resolution1')
  return true
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)
  if (code === AGENDA1_CODE) {
    const lead = state.campaign?.leadSeat ?? 0
    const count = state.investigators.length
    const order = activeInvestigators(state).sort((a, b) => (a.seat - lead + count) % count - (b.seat - lead + count) % count)
    for (const inv of order) {
      if (api.drawSetAsideWeakness(inv.seat, MARK_OF_ELOKOSS_CODE)) {
        api.campaignCard(MARK_OF_ELOKOSS_CODE, inv.seat, AGENDA1_CODE, { deckSlot: false })
      }
    }
    setBoa(state, { marksDealt: true })
    info(api, '🩸 密谋 1 背面「阿卡姆热火朝天」：每位调查员抽取 1 张「俄洛寇斯印记」置入威胁区并加入牌组。')
    return true
  }
  if (code === AGENDA2_CODE) {
    for (const inv of activeInvestigators(state)) inv.resigned = true
    info(api, '🕛 密谋 2 背面「邪恶渐起」：午夜已至，每位调查员立即撤退。（→ 无结局）')
    safeCall(api, 'finish', 'noResolution')
    return true
  }
  return false
}

export function checkObjectives(state, api = {}) {
  if (currentActCode(state) !== ACT1_CODE) return false
  if (totalResolvedElites(state) >= 6) {
    info(api, '🔍 胜利区与场景底下已有总计 6 名精英敌人。（推进幕 1）')
    safeCall(api, 'advanceAct')
    return true
  }
  return false
}

export function allResigned(state, api = {}) {
  safeCall(api, 'finish', 'noResolution')
}

// ---------------------------------------------------------------------------
// 混乱标记（镜像 SmokeAndMirrors.hs）
// ---------------------------------------------------------------------------
export function resolveChaosToken(state, inv, token) {
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  if (face === 'skull') {
    const elites = totalResolvedElites(state)
    return { delta: -(elites + (hard ? 2 : 0)) }
  }
  if (face === 'cultist') {
    const target = state.skillTest?.target
    const targetEnemy = target?.kind === 'enemy'
      ? state.enemies?.find(enemy => enemy.id === target.id)
      : state.activeTest?.enemy || state.skillTest?.enemy || null
    const vsElite = targetEnemy ? (targetEnemy.elite || hasTrait(targetEnemy, 'Elite') || isEliteCode(codeOf(targetEnemy))) : false
    return { delta: hard ? -3 : -1, drawAnother: vsElite }
  }
  if (face === 'tablet') {
    return {
      delta: hard ? -4 : -3,
      onFail: [{ type: 'scenarioToken', token: 'tablet', mode: 'dropClue' }],
    }
  }
  if (face === 'elderthing') {
    const clues = Number(inv?.clues) || 0
    return { delta: -(hard ? clues * 2 : clues) }
  }
  return null
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect.mode === 'dropClue' && inv && Number(inv.clues) > 0) {
    inv.clues -= 1
    const here = locationOf(state, inv.location)
    if (here) here.clues = (Number(here.clues) || 0) + 1
    state.clues = (state.investigators || []).reduce((sum, item) => sum + (Number(item.clues) || 0), 0)
    info(api, `[tablet]：检定失败，${inv.name} 将 1 个线索放到「${here?.name || inv.location}」。`)
    return true
  }
  return false
}

export function tokenMeanings() {
  return SCENARIO_TEXT.tokens
}

// ---------------------------------------------------------------------------
// 结局（noResolution / resolution1 / resolution2）
// ---------------------------------------------------------------------------
export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const finalKey = String(key)
  const current = boaOf(state)
  const harbingerCode = current.harbingerCode || PEOPLE_OF_ARKHAM_CODES[0]
  const underAct = current.underAct || []
  const servantInVictory = (state.victoryDisplay || []).some(entry => codeOf(entry) === SERVANT_OF_FLAME_CODE)
  const servantUnderAct = underAct.includes(SERVANT_OF_FLAME_CODE)
  const effects = []
  let bonus = 0

  if (finalKey === 'noResolution') {
    effects.push({ recordUnion: { servantOfElokoss: [harbingerCode] } })
    const remainingElites = [
      ...(state.enemies || []).filter(enemy => isEliteCode(codeOf(enemy))).map(enemy => codeOf(enemy)),
      ...Object.values(current.underLocations || {}).filter(code => isEliteCode(code)),
    ]
    const drawPool = shuffleWith(infoApi, [harbingerCode, ...remainingElites])
    const drawn = drawPool[0]
    if (drawn === harbingerCode) {
      effects.push({ record: { investigatorsDiscoveredTheCultsWhereabouts: true } })
    } else {
      effects.push({ record: { investigatorsFailedInTheirSearch: true } })
    }
    if (servantInVictory) effects.push({ record: { investigatorsKilledTheServantOfFlame: true } })
    bonus = underAct.length
    if (servantUnderAct) {
      effects.push({ record: { theServantOfFlameEscaped: true } })
      bonus += 1
    }
    info(infoApi, `无结局：揭示俄洛寇斯的使者为「${cardLabel(harbingerCode)}」，抽检结果「${cardLabel(drawn)}」；场景底下敌人奖励 ${bonus} XP。`)
  } else if (finalKey === 'resolution1') {
    effects.push({ recordUnion: { servantOfElokoss: [harbingerCode] } })
    effects.push({ record: { investigatorsDiscoveredTheCultsWhereabouts: true } })
    if (servantInVictory) effects.push({ record: { investigatorsKilledTheServantOfFlame: true } })
    if (underActEliteCount(state) >= 6) effects.push({ record: { investigatorsScouredArkhamForAnswers: true } })
    if (victoryEliteCount(state) >= 6) effects.push({ record: { investigatorsStirredUpTrouble: true } })
    bonus = underAct.length
    if (servantUnderAct) {
      effects.push({ record: { theServantOfFlameEscaped: true } })
      bonus += 1
    }
    info(infoApi, `结局 1：发现教派藏身处，揭示俄洛寇斯的使者为「${cardLabel(harbingerCode)}」；场景底下敌人奖励 ${bonus} XP。`)
  } else if (finalKey === 'resolution2') {
    effects.push({ record: { theServantOfFlameEscaped: true } })
    bonus = 1
    info(infoApi, '结局 2：记录「烈焰仆从逃离」，每位调查员额外获得 1 点经验。')
  }

  return {
    bonus,
    award: true,
    effects,
    flowData: {
      resolution: finalKey,
      harbingerCode,
      underAct: [...underAct],
      servantUnderAct,
    },
  }
}

export function scenarioSummary(state) {
  const current = boaOf(state)
  return {
    chapter: CHAPTER_ID,
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    harbingerCode: current.harbingerCode || null,
    underLocations: { ...(current.underLocations || {}) },
    underAct: [...(current.underAct || [])],
    resolvedElites: totalResolvedElites(state),
    marksDealt: current.marksDealt === true,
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
  afterChaosBagSetup,
  afterDeckSetup,
  setupScenario,
  actions,
  performAction,
  afterTest,
  enemyEvadedSuccessfully,
  enemyDefeated,
  phaseBegan,
  actReveal,
  agendaReveal,
  checkObjectives,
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
