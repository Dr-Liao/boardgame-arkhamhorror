// 独立支线《致命电影》（Film Fatale · 72001）· 引擎行为钩子。
//
// 参考（权威）：
//   Scenario/Scenarios/FilmFatale.hs + Scenarios/FilmFatale/Helpers.hs
//   Act/Cards/FilmFatale/*.hs + Agenda/Cards/FilmFatale/*.hs
//   Location/CardDefs/FilmFatale.hs
//
// 引擎读点（全部走既有钩子，不改引擎）：
//   preScenarioSetup / startLocation / setupLocations / locationPlaced / afterDeckSetup
//   actions / performAction / actReveal / agendaReveal / checkObjectives / roundEnded
//   encounterDrawn / investigatorEntryError / enemyDamageAllowed / enemyDamageAmount
//   enemyStatModifier / enemyDefeated / storyAssetLeftPlay
//   resolveChaosToken / applyTokenEffect / tokenMeanings / resolution
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { registeredEntry } from '../../../../../src/engine/ability.js'
import {
  ACCURSED_CAPE_CODE, ANDRE_PATEL_CODE, BRANCH_BY_PROP, BRANCH_KEYS, FEATURE_FILMS,
  HELIOS_TELESCOPE_CODE, PROP_CODES, STAFF_OF_THE_SERPENT_CODE,
  activeInvestigators, codeOf, filmStateOf, investigatorCount, isHardSide,
  locationOf, setFilmState, shuffleWith,
} from '../../shared.js'
import {
  ACT1_CODE, ACT_STAGES, AGENDA1_CODE, AGENDA2_CODE, ALLOSAURUS_BACK_CODE, ALLOSAURUS_CODE,
  BLEEDING_REALITY_CODE, CENTRAL_LOT_BLURRED_CODE, CENTRAL_LOT_CODE, CHAPTER_ID,
  CONTESSA_BACK_CODE, CONTESSA_CODE, COSMIC_ACT2_CODE, COSMIC_ACT3_CODE, COSMIC_LOCATION_IDS,
  ENCOUNTER_DECK, GOTHIC_ACT2_CODE, GOTHIC_ACT3_CODE, GOTHIC_LOCATION_IDS,
  JUNGLE_ACT2_CODE, JUNGLE_ACT3_CODE, JUNGLE_LOCATION_IDS, LOCATIONS,
  POSSESSED_EXTRA_CODES, ROCKET_SHIP_CODE, SATURNITE_MONARCH_BACK_CODE,
  SATURNITE_MONARCH_CODE, SCENARIO_TEXT, SET_ASIDE_ALIASES, SET_ASIDE_LOCATION_IDS,
  SETUP_LOCATION_IDS, START_LOCATION,
} from './definition.js'

const clone = value => structuredClone(value)
const info = (api, message) => api?.info?.(message)
const safeCall = (api, name, ...args) => (typeof api?.[name] === 'function' ? api[name](...args) : null)
const currentActCode = state => codeOf((state.acts || [])[state.actIndex ?? 0])
const currentAgendaCode = state => codeOf((state.agendas || [])[state.agendaIndex ?? 0])
const currentAgendaNumber = state => {
  const code = currentAgendaCode(state)
  if (code === AGENDA2_CODE) return 2
  if (code === AGENDA1_CODE) return 1
  return (state.agendaIndex ?? 0) + 1
}
const label = code => ALL_CARDS[code]?.nameZh || ALL_CARDS[code]?.name || code
const groupClues = state => activeInvestigators(state).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
const hasTrait = (entity, trait) => {
  const lower = String(trait || '').toLowerCase()
  const traits = entity?.traits || ALL_CARDS[codeOf(entity)]?.traits || []
  return traits.some(item => String(item).toLowerCase() === lower)
}
const spendGroupClues = (state, amount) => {
  if (groupClues(state) < amount) return false
  let remaining = amount
  for (const inv of activeInvestigators(state)) {
    if (remaining <= 0) break
    const spend = Math.min(Number(inv.clues) || 0, remaining)
    inv.clues -= spend
    remaining -= spend
  }
  return true
}

function addCardToVictory(state, code, api = {}) {
  state.victoryDisplay ||= []
  if (state.victoryDisplay.some(entry => codeOf(entry) === code)) return false
  if (typeof api?.addStoryToVictory === 'function') {
    api.addStoryToVictory(code)
    return true
  }
  const card = ALL_CARDS[code] || {}
  state.victoryDisplay.push({
    id: code,
    code,
    originalCode: code,
    name: label(code),
    ...(card.victory != null ? { victory: card.victory } : {}),
  })
  return true
}

function removeCardFromVictory(state, code) {
  if (!Array.isArray(state.victoryDisplay)) return false
  const before = state.victoryDisplay.length
  state.victoryDisplay = state.victoryDisplay.filter(entry => codeOf(entry) !== code)
  return state.victoryDisplay.length !== before
}

function spawnEnemyAt(state, code, locationId, api = {}, options = {}) {
  const def = (state.scenario?.enemies || {})[code] || ALL_CARDS[code] || {}
  const per = investigatorCount(state)
  let baseHealth = def.health ?? null
  if (def.healthPerInvestigator && Number.isFinite(baseHealth)) baseHealth *= per
  // 72044b 异特龙（横冲直撞的掠食者）：6 + 2[per_investigator] 生命值。
  if (code === ALLOSAURUS_BACK_CODE) baseHealth = 6 + 2 * per

  if (typeof api?.spawn === 'function') {
    const spawned = api.spawn(code, locationId, options)
    if (spawned) {
      if (code === ALLOSAURUS_BACK_CODE) spawned.health = 6 + 2 * per
      return spawned
    }
  }
  state.enemies ||= []
  const enemy = {
    id: `${code}-${state.round || 1}-${state.enemies.length + 1}`,
    code,
    originalCode: code,
    name: label(code),
    fight: def.fight ?? 1,
    evade: def.evade ?? 1,
    health: baseHealth,
    damage: def.damage || 0,
    horror: def.horror || 0,
    damageTaken: 0,
    doom: 0,
    location: locationId ?? null,
    engagedSeat: options.engagedSeat ?? null,
    exhausted: false,
    traits: [...(def.traits || [])],
    elite: Boolean(def.elite || (def.traits || []).includes('Elite')),
    hunter: Boolean(def.hunter),
    aloof: Boolean(def.aloof),
    massive: Boolean(def.massive),
    retaliate: Boolean(def.retaliate),
    alert: Boolean(def.alert),
    elusive: Boolean(def.elusive),
    ...(def.victory != null ? { victory: def.victory } : {}),
  }
  state.enemies.push(enemy)
  if (options.engagedSeat != null) {
    const owner = (state.investigators || [])[options.engagedSeat]
    if (owner) {
      owner.engaged ||= []
      owner.engaged.push(enemy.id)
    }
  }
  return enemy
}

function discardAllEnemiesInPlay(state, exceptPredicate = null) {
  const kept = []
  const removedIds = new Set()
  for (const enemy of state.enemies || []) {
    if (exceptPredicate && exceptPredicate(enemy)) {
      kept.push(enemy)
    } else {
      removedIds.add(enemy.id)
    }
  }
  state.enemies = kept
  for (const inv of state.investigators || []) {
    inv.engaged = (inv.engaged || []).filter(id => !removedIds.has(id))
  }
}

function giveStoryAssetToInvestigator(state, seat, code, extra = {}) {
  const inv = (state.investigators || [])[seat] || activeInvestigators(state)[0]
  if (!inv) return null
  inv.assets ||= []
  const existing = inv.assets.find(asset => codeOf(asset) === code)
  if (existing) {
    Object.assign(existing, extra)
    return existing
  }
  const card = ALL_CARDS[code] || {}
  const instance = {
    id: `${code}-story-${inv.seat}`,
    code,
    originalCode: code,
    name: label(code),
    slot: extra.noSlot ? null : (card.slot || null),
    traits: [...(card.traits || [])],
    health: card.health ?? null,
    sanity: card.sanity ?? null,
    damage: 0,
    horror: 0,
    exhausted: false,
    ...extra,
  }
  inv.assets.push(instance)
  return instance
}

function findControlledAsset(state, code) {
  for (const inv of state.investigators || []) {
    const found = (inv.assets || []).find(asset => codeOf(asset) === code)
    if (found) return { inv, asset: found }
  }
  return null
}

function removeControlledAsset(state, code) {
  let removed = false
  for (const inv of state.investigators || []) {
    const before = (inv.assets || []).length
    inv.assets = (inv.assets || []).filter(asset => codeOf(asset) !== code)
    if (inv.assets.length !== before) removed = true
  }
  return removed
}

function placeBranchLocation(state, id, { revealed = true, cluesOverride = null } = {}) {
  if (locationOf(state, id)) return locationOf(state, id)
  const template = LOCATIONS[id]
  if (!template) return null
  const card = ALL_CARDS[template.code] || {}
  const per = investigatorCount(state)
  let clues = 0
  if (cluesOverride != null) clues = cluesOverride
  else if (card.cluesFixed) clues = Number(card.clues) || 0
  else if (Number.isFinite(Number(card.clues))) clues = Number(card.clues) * per
  const instance = {
    ...clone(template),
    revealed,
    clues,
    connections: [...template.connections],
  }
  state.locations ||= []
  state.locations.push(instance)
  return instance
}

// ---------------------------------------------------------------------------
// 布置
// ---------------------------------------------------------------------------
export function prepareScenario(state, api = {}) {
  if (filmStateOf(state).setup) return filmStateOf(state)
  const shuffledProps = shuffleWith(api, [...PROP_CODES])
  const initial = {
    setup: true,
    featureFilm: null,
    propsBeneathCentralLot: shuffledProps,
    propsInVictory: [],
    setAsideProps: [],
    andreControlled: false,
    andreSeat: null,
    andreRemoved: false,
    madeCallTime: false,
    reelDeck: [],
    bleedingRealityTriggeredRound: null,
    centralLotBlurred: false,
    setAsideSetLocations: [],
    // 太空片场状态
    heliosShards: 0,
    heliosControlled: false,
    heliosSeat: null,
    rocketShipLocation: null,
    rocketShipFlipped: false,
    monarchParleyResources: 0,
    monarchInVictory: false,
    monarchSpawnedAct3: false,
    monarchDefeated: false,
    tothisShard: 0,
    shardsClaimed: { bastion: false, teetawn: false, tothis: false },
    // 丛林片场状态
    ruinsSeals: 0,
    allosaurusSeals: 0,
    allosaurusFlipped: false,
    staffControlled: false,
    staffSeat: null,
    staffDamage: 0,
    staffDefeated: false,
    // 哥特片场状态
    throneUnlocked: false,
    capeAttachedToContessa: false,
    capeDamage: 0,
    capeInVictory: false,
    contessaSpawnedAct3: false,
    contessaDefeated: false,
  }
  setFilmState(state, initial)
  info(api, '致命电影：3 件受诅咒道具已洗混面朝下压在中央片场下方；安德烈·帕特尔与三大片场遭遇组放一边。')
  return filmStateOf(state)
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
  info(api, `致命电影布置：中央片场（片场静场）与三座布景入场；遭遇牌库 ${state.encounterDeck.length} 张。`)
  return [...SETUP_LOCATION_IDS]
}

export function locationPlaced(state, location, api = {}, seat = null) {
  void api
  void seat
  if (!location) return
  location.revealed = true
  const card = ALL_CARDS[codeOf(location)] || {}
  if (card.cluesFixed) location.clues = Number(card.clues) || 0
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
  return {
    locations: state.locations?.length || 0,
    propsBeneathCentralLot: [...(filmStateOf(state).propsBeneathCentralLot || [])],
  }
}

/** 单测/直调入口（不经过大厅）。 */
export function setupScenario(state, api = {}) {
  state.locations = []
  state.scenarioFlags ||= {}
  delete state.scenarioFlags.filmFatale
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
  return { ...report, placedIds: state.locations.map(loc => loc.id) }
}

// ---------------------------------------------------------------------------
// 片场分支切换（幕间：再来一条）与返回模糊中央片场（幕 2 背面）
// ---------------------------------------------------------------------------
export function enterFeatureFilmBranch(state, branchKey, api = {}) {
  const branch = FEATURE_FILMS[branchKey]
  if (!branch) throw new RangeError(`未知片场分支：${branchKey}`)

  // 1. 弃掉场上所有敌人。
  discardAllEnemiesInPlay(state)

  // 2. 将所有存活调查员移动到对应片场布景，并移除其余三座 [[布景]] 地点（放到一边）。
  const keepSetId = branch.setLocationId
  for (const inv of activeInvestigators(state)) inv.location = keepSetId
  const removedSets = SETUP_LOCATION_IDS.filter(id => id !== keepSetId)
  state.locations = (state.locations || []).filter(loc => loc.id === keepSetId)

  // 3. 置入该片场 5 张专属地点。
  for (const locId of branch.locationIds) {
    const startsUnrevealed = locId === 'throneOfBlood' || locId === 'ruinsOfTheSerpentKing'
    placeBranchLocation(state, locId, { revealed: !startsUnrevealed })
  }

  // 4. 动态装入对应片场的幕 2 与幕 3。
  const act1 = state.acts?.[0] || clone(ACT_STAGES[ACT1_CODE])
  state.acts = [
    act1,
    clone(ACT_STAGES[branch.act2Code]),
    clone(ACT_STAGES[branch.act3Code]),
  ]

  // 5. 将对应片场遭遇组 + 遭遇弃牌堆洗入遭遇牌库；其余两片场单面遭遇卡洗成「胶片牌库」。
  state.encounterDeck = shuffleWith(api, [
    ...(state.encounterDeck || []),
    ...(state.encounterDiscard || []),
    ...branch.encounterDeckCodes,
  ])
  state.encounterDiscard = []

  const reelPool = BRANCH_KEYS
    .filter(key => key !== branchKey)
    .flatMap(key => FEATURE_FILMS[key].encounterDeckCodes)
  const reelDeck = shuffleWith(api, reelPool)

  // 6. 加入该片场的 2 枚混乱标记。
  state.chaosBag ||= []
  for (const token of branch.addedTokens) state.chaosBag.push(token)

  const patch = {
    featureFilm: branchKey,
    reelDeck,
    setAsideSetLocations: [...removedSets],
  }

  // 7. 三大片场各自开场布置。
  const per = investigatorCount(state)
  if (branchKey === 'cosmicJourney') {
    const spaceSet = locationOf(state, 'spaceSet')
    if (spaceSet) spaceSet.clues = Math.max(Number(spaceSet.clues) || 0, per)
    spawnEnemyAt(state, SATURNITE_MONARCH_CODE, 'highRulersBastion', api)
    patch.rocketShipLocation = 'spaceSet'
    patch.heliosShards = 0
    info(api, `🚀 进入《宇宙之旅》太空片场：置入 5 座宇宙地点、火箭飞船与土星人君主，加入 2 枚 [tablet]，胶片牌库 ${reelDeck.length} 张。`)
  } else if (branchKey === 'forgottenIsland') {
    const ruins = locationOf(state, 'ruinsOfTheSerpentKing')
    if (ruins) ruins.seals = 4
    spawnEnemyAt(state, ALLOSAURUS_CODE, 'jungleRiver', api)
    patch.ruinsSeals = 4
    patch.allosaurusSeals = 0
    info(api, `🦖 进入《被遗忘的岛屿》丛林片场：置入 5 座丛林地点，巨蛇王遗迹放置 4 枚封印，异特龙现身于丛林河，加入 2 枚 [elder_thing]，胶片牌库 ${reelDeck.length} 张。`)
  } else if (branchKey === 'abominableContessa') {
    const gothicSet = locationOf(state, 'gothicSet')
    if (gothicSet) gothicSet.clues = Math.max(Number(gothicSet.clues) || 0, per)
    spawnEnemyAt(state, CONTESSA_CODE, 'throneOfBlood', api)
    info(api, `🧛 进入《可憎的伯爵夫人》哥特片场：置入 5 座城堡地点，伯爵夫人现身于鲜血王座，加入 2 枚 [cultist]，胶片牌库 ${reelDeck.length} 张。`)
  }

  setFilmState(state, patch)
  return filmStateOf(state)
}

function returnToCentralLotBlurred(state, branch, api = {}) {
  const per = investigatorCount(state)
  // 1. 将无剩余线索且带胜利 X 的片场地点加入胜利区。
  for (const loc of state.locations || []) {
    if (branch.locationIds.includes(loc.id) && Number(loc.victory) > 0 && (Number(loc.clues) || 0) <= 0) {
      addCardToVictory(state, codeOf(loc), api)
    }
  }

  // 2. 移除片场地点，仅保留原布景，并恢复另外两座布景 + 中央片场（模糊 72008b）。
  const keepSetId = branch.setLocationId
  state.locations = (state.locations || []).filter(loc => loc.id === keepSetId)
  for (const inv of activeInvestigators(state)) {
    inv.location = keepSetId
    inv.clues = 0
  }
  for (const setId of ['spaceSet', 'jungleSet', 'gothicSet']) {
    if (setId !== keepSetId) placeBranchLocation(state, setId, { revealed: false })
  }
  const blurredCard = ALL_CARDS[CENTRAL_LOT_BLURRED_CODE] || {}
  const blurredLot = {
    ...clone(LOCATIONS.centralLot),
    code: CENTRAL_LOT_BLURRED_CODE,
    originalCode: CENTRAL_LOT_BLURRED_CODE,
    name: blurredCard.nameZh || '中央片场',
    subname: blurredCard.subnameZh || '模糊',
    shroud: blurredCard.shroud ?? 4,
    clues: (Number(blurredCard.clues) || 1) * per,
    traits: [...(blurredCard.traits || ['Set', 'Central', 'Extradimensional'])],
    revealed: true,
    blurred: true,
    connections: [...LOCATIONS.centralLot.connections],
  }
  state.locations.push(blurredLot)

  // 3. 将胶片牌库顶 2 张 + 遭遇弃牌堆洗入遭遇牌库。
  const current = filmStateOf(state)
  const reelDeck = [...(current.reelDeck || [])]
  const pulled = reelDeck.splice(0, 2)
  state.encounterDeck = shuffleWith(api, [
    ...(state.encounterDeck || []),
    ...(state.encounterDiscard || []),
    ...pulled,
  ])
  state.encounterDiscard = []

  // 4. 在混乱袋中加入 1 [cultist]、1 [tablet]、1 [elder_thing]。
  state.chaosBag ||= []
  state.chaosBag.push('cultist', 'tablet', 'elderthing')

  setFilmState(state, {
    reelDeck,
    centralLotBlurred: true,
    setAsideSetLocations: [],
  })
}

// ---------------------------------------------------------------------------
// 幕 / 议程揭示
// ---------------------------------------------------------------------------
export function actReveal(state, act, api = {}) {
  const code = codeOf(act)
  const current = filmStateOf(state)

  // 幕 1 背面：安德烈的请求 → 幕间：再来一条
  if (code === ACT1_CODE) {
    for (const inv of activeInvestigators(state)) inv.clues = 0
    const remainingBeneath = [...(current.propsBeneathCentralLot || [])]
    const setAsideProps = [...new Set([...(current.setAsideProps || []), ...remainingBeneath])]
    let propsInVictory = [...(current.propsInVictory || [])]

    // 安德烈·帕特尔入场（不占盟友槽位）
    const active = activeInvestigators(state)
    let andreSeat = active[0]?.seat ?? 0
    if (active.length > 1 && typeof api?.choose === 'function') {
      const picked = api.choose({
        kind: 'choice',
        source: 'andresRequestTakeAndre',
        seat: active[0].seat,
        prompt: '选择一位调查员控制安德烈·帕特尔（不占盟友槽位）：',
        options: active.map(inv => ({ id: String(inv.seat), label: inv.name })),
      })
      if (picked != null && Number.isInteger(Number(picked))) andreSeat = Number(picked)
    }
    giveStoryAssetToInvestigator(state, andreSeat, ANDRE_PATEL_CODE, { noSlot: true })
    setFilmState(state, {
      propsBeneathCentralLot: [],
      setAsideProps,
      andreControlled: true,
      andreSeat,
    })

    // 若 3 件道具全在胜利区：混乱袋加入 1 枚 "0"，并由调查员选择 1 件放到一边（决定主导片场）。
    if (PROP_CODES.every(prop => propsInVictory.includes(prop))) {
      state.chaosBag ||= []
      state.chaosBag.push('0')
      const defaultPick = HELIOS_TELESCOPE_CODE
      const chosenProp = typeof api?.choose === 'function'
        ? api.choose({
          kind: 'choice',
          source: 'filmFataleSelectBranch',
          seat: active[0]?.seat ?? 0,
          prompt: '三件道具均已在胜利区：混乱袋已加入「0」，请选择一件道具放到一边以决定进入哪座片场：',
          options: [
            { id: HELIOS_TELESCOPE_CODE, label: '赫利俄斯望远镜（→ 太空片场《宇宙之旅》）' },
            { id: STAFF_OF_THE_SERPENT_CODE, label: '巨蛇之杖（→ 丛林片场《被遗忘的岛屿》）' },
            { id: ACCURSED_CAPE_CODE, label: '受诅咒的斗篷（→ 哥特片场《可憎的伯爵夫人》）' },
          ],
        })
        : defaultPick
      const pick = PROP_CODES.includes(chosenProp) ? chosenProp : defaultPick
      propsInVictory = propsInVictory.filter(prop => prop !== pick)
      removeCardFromVictory(state, pick)
      setFilmState(state, {
        propsInVictory,
        setAsideProps: [...new Set([...setAsideProps, pick])],
      })
    }

    // 按未在胜利区的那件道具决定进入哪座片场。
    const missingProp = PROP_CODES.find(prop => !propsInVictory.includes(prop)) || HELIOS_TELESCOPE_CODE
    const branchKey = BRANCH_BY_PROP[missingProp] || 'cosmicJourney'
    enterFeatureFilmBranch(state, branchKey, api)
    return true
  }

  // 太空片场幕 2 背面：从宇宙归来
  if (code === COSMIC_ACT2_CODE) {
    discardAllEnemiesInPlay(state)
    returnToCentralLotBlurred(state, FEATURE_FILMS.cosmicJourney, api)
    removeCardFromVictory(state, SATURNITE_MONARCH_CODE)
    spawnEnemyAt(state, SATURNITE_MONARCH_BACK_CODE, 'centralLot', api)
    const ownerSeat = activeInvestigators(state)[0]?.seat ?? 0
    const shards = Math.max(1, Number(filmStateOf(state).heliosShards) || 3)
    giveStoryAssetToInvestigator(state, ownerSeat, HELIOS_TELESCOPE_CODE, { uses: shards, usesType: 'shards' })
    setFilmState(state, {
      heliosControlled: true,
      heliosSeat: ownerSeat,
      heliosShards: shards,
      monarchSpawnedAct3: true,
      rocketShipLocation: null,
    })
    info(api, `🌠 幕 2 背面「从宇宙归来」：中央片场（模糊）入场，土星人君主（身处异乡）现身；赫利俄斯望远镜（${shards} 碎片）交由调查员控制。`)
    return true
  }

  // 太空片场幕 3 背面：破碎的望远镜（强制→R1 / 目标→R2）
  if (code === COSMIC_ACT3_CODE) {
    const shards = Number(filmStateOf(state).heliosShards) || 0
    const viaForced = shards <= 0 && !filmStateOf(state).monarchDefeated
    if (viaForced) {
      info(api, '💥 赫利俄斯望远镜失去所有碎片，土星人君主夺走望远镜！（→ 结局 1）')
      safeCall(api, 'finish', 'resolution1')
    } else {
      addCardToVictory(state, HELIOS_TELESCOPE_CODE, api)
      info(api, '🌠 推翻土星人君主，赫利俄斯望远镜加入胜利区！（→ 结局 2）')
      safeCall(api, 'finish', 'resolution2')
    }
    return true
  }

  // 丛林片场幕 2 背面：从丛林归来
  if (code === JUNGLE_ACT2_CODE) {
    const hadAllosaurus = (state.enemies || []).some(enemy =>
      codeOf(enemy) === ALLOSAURUS_CODE || codeOf(enemy) === ALLOSAURUS_BACK_CODE)
    discardAllEnemiesInPlay(state)
    returnToCentralLotBlurred(state, FEATURE_FILMS.forgottenIsland, api)
    if (hadAllosaurus || !filmStateOf(state).allosaurusFlipped) {
      spawnEnemyAt(state, ALLOSAURUS_BACK_CODE, 'centralLot', api)
    }
    setFilmState(state, { allosaurusFlipped: true })
    info(api, '🦖 幕 2 背面「从丛林归来」：中央片场（模糊）入场，横冲直撞的异特龙现身于中央片场！')
    return true
  }

  // 丛林片场幕 3 背面：现实复原 → 结局 3
  if (code === JUNGLE_ACT3_CODE) {
    addCardToVictory(state, STAFF_OF_THE_SERPENT_CODE, api)
    info(api, '🐍 巨蛇之杖已被击碎，现实恢复如常！（→ 结局 3）')
    safeCall(api, 'finish', 'resolution3')
    return true
  }

  // 哥特片场幕 2 背面：从城堡归来
  if (code === GOTHIC_ACT2_CODE) {
    discardAllEnemiesInPlay(state)
    returnToCentralLotBlurred(state, FEATURE_FILMS.abominableContessa, api)
    removeCardFromVictory(state, ACCURSED_CAPE_CODE)
    spawnEnemyAt(state, CONTESSA_BACK_CODE, 'centralLot', api)
    setFilmState(state, {
      capeAttachedToContessa: true,
      capeDamage: 0,
      capeInVictory: false,
      contessaSpawnedAct3: true,
    })
    info(api, '🦇 幕 2 背面「从城堡归来」：中央片场（模糊）入场，愤怒的伯爵夫人披上受诅咒的斗篷现身中央片场！')
    return true
  }

  // 哥特片场幕 3 背面：撕裂的斗篷 → 结局 4
  if (code === GOTHIC_ACT3_CODE) {
    info(api, '🩸 伯爵夫人已被彻底击败！（→ 结局 4）')
    safeCall(api, 'finish', 'resolution4')
    return true
  }

  return false
}

export function agendaReveal(state, agenda, api = {}) {
  const code = codeOf(agenda)
  const current = filmStateOf(state)

  if (code === AGENDA1_CODE) {
    if (currentActCode(state) === ACT1_CODE) {
      // 尚未完成幕 1：全员受 1 伤 1 恐；随机 1 件放一边，其余入胜利区，直接推进幕 1b。
      for (const inv of activeInvestigators(state)) {
        if (typeof api?.damage === 'function') api.damage(inv.seat, 1)
        else inv.damage = (Number(inv.damage) || 0) + 1
        if (typeof api?.horror === 'function') api.horror(inv.seat, 1)
        else inv.horror = (Number(inv.horror) || 0) + 1
      }
      const beneath = shuffleWith(api, [...(current.propsBeneathCentralLot || [])])
      const setAsideProps = [...(current.setAsideProps || [])]
      const propsInVictory = [...(current.propsInVictory || [])]
      if (beneath.length) {
        const [aside, ...rest] = beneath
        setAsideProps.push(aside)
        for (const prop of rest) {
          if (!propsInVictory.includes(prop)) propsInVictory.push(prop)
          addCardToVictory(state, prop, api)
        }
      }
      setFilmState(state, {
        propsBeneathCentralLot: [],
        setAsideProps: [...new Set(setAsideProps)],
        propsInVictory,
      })
      info(api, '🎬 密谋 1 背面「报到时间」：全员受 1 伤 1 恐，随机 1 件道具放到一边，其余加入胜利区并直接推进至幕 1b。')
      safeCall(api, 'advanceAct')
    } else {
      // 已过幕 1：记录「调查员完成了报到」，每位调查员检定最低技能(2)。
      setFilmState(state, { madeCallTime: true })
      for (const inv of activeInvestigators(state)) {
        const skills = ['willpower', 'intellect', 'combat', 'agility']
        skills.sort((a, b) => (Number(inv[a]) || 0) - (Number(inv[b]) || 0))
        const lowest = skills[0]
        if (typeof api?.test === 'function') {
          api.test(inv.seat, lowest, 2, result => {
            if (!result?.success) {
              inv.resources = Math.max(0, (Number(inv.resources) || 0) - 2)
              inv.actionLossNextTurn = (Number(inv.actionLossNextTurn) || 0) + 1
            }
          }, 0, { code: AGENDA1_CODE, name: '报到时间' })
        }
      }
      info(api, '🎬 密谋 1 背面「报到时间」：记录「调查员完成了报到」（杀青全员 +1 额外经验）。')
    }
    return true
  }

  if (code === AGENDA2_CODE) {
    for (const inv of activeInvestigators(state)) {
      inv.mentalTrauma = (Number(inv.mentalTrauma) || 0) + 1
      inv.defeated = true
    }
    info(api, '☠️ 密谋 2 背面「银幕惊声」：每位调查员被击败并承受 1 点精神创伤。（→ 无结局）')
    safeCall(api, 'finish', 'noResolution')
    return true
  }

  return false
}

// ---------------------------------------------------------------------------
// 行动与目标判定
// ---------------------------------------------------------------------------
export function actions(state, inv) {
  if (!inv || inv.defeated || inv.resigned) return []
  const moves = []
  const current = filmStateOf(state)
  const act = currentActCode(state)
  const per = investigatorCount(state)
  const totalClues = groupClues(state)

  // 幕 1：中央片场花费 1[per_investigator] 线索将最上方道具加入胜利区。
  if (act === ACT1_CODE && inv.location === 'centralLot' && (current.propsBeneathCentralLot || []).length > 0) {
    moves.push({
      action: 'scenarioAction',
      rule: 'filmInvestigateProp',
      locationId: 'centralLot',
      actions: 1,
      label: `中央片场：共同花费 ${per} 个线索，将中央片场下方最上方的道具加入胜利区`,
      reason: totalClues >= per ? null : `团队需要 ${per} 个线索（现有 ${totalClues}）`,
    })
  }
  if (act === ACT1_CODE && (current.propsInVictory || []).length >= 2) {
    moves.push({
      action: 'scenarioAction',
      rule: 'filmAdvanceAct1',
      locationId: inv.location,
      actions: 0,
      label: '推进幕 1：进入幕间「再来一条」并开启主导片场分支',
      reason: null,
    })
  }

  // 太空片场幕 2：火箭飞船起飞、与土星人君主谈判、收集望远镜碎片。
  if (act === COSMIC_ACT2_CODE) {
    if (current.rocketShipLocation === inv.location) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmRocketBlastOff',
        locationId: inv.location,
        actions: 0,
        label: `火箭飞船：共同花费 ${per} 个线索，发射前往一处宇宙地点`,
        reason: totalClues >= per ? null : `团队需要 ${per} 个线索`,
      })
    }
    if (inv.location === 'highRulersBastion' && (state.enemies || []).some(e => codeOf(e) === SATURNITE_MONARCH_CODE)) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmParleyMonarch',
        locationId: 'highRulersBastion',
        actions: 1,
        label: '谈判（土星人君主）：意志检定(4)，成功放置 1 枚资源，达每人 1 枚后加入胜利区',
        reason: null,
      })
    }
    if (inv.location === 'highRulersBastion' && current.monarchInVictory && !current.shardsClaimed?.bastion) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmClaimBastionShard',
        locationId: 'highRulersBastion',
        actions: 0,
        label: '至尊统治者堡垒：在赫利俄斯望远镜上放置 1 个碎片',
        reason: null,
      })
    }
    const teetawn = locationOf(state, 'teetawnPassage')
    if (inv.location === 'teetawnPassage' && teetawn && (Number(teetawn.clues) || 0) <= 0 && !current.shardsClaimed?.teetawn) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmClaimTeetawnShard',
        locationId: 'teetawnPassage',
        actions: 0,
        label: '提托恩通道：在赫利俄斯望远镜上放置 1 个碎片',
        reason: null,
      })
    }
    if (inv.location === 'ritualSiteTothis' && (Number(current.tothisShard) || 0) <= 0) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmDisturbTothis',
        locationId: 'ritualSiteTothis',
        actions: 0,
        label: '托西斯仪式地：扰动仪式地并在托西斯荒原放置 1 个碎片',
        reason: null,
      })
    }
    const tothis = locationOf(state, 'tothisBarrens')
    if (inv.location === 'tothisBarrens' && tothis && (Number(tothis.clues) || 0) <= 0
      && (Number(current.tothisShard) || 0) > 0 && !current.shardsClaimed?.tothis) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmClaimTothisShard',
        locationId: 'tothisBarrens',
        actions: 1,
        label: '托西斯荒原：将荒原上的 1 个碎片移动到赫利俄斯望远镜',
        reason: null,
      })
    }
  }

  // 太空片场幕 3：共同花费 1[per_investigator] 线索给望远镜补充 1 个碎片。
  if (act === COSMIC_ACT3_CODE) {
    moves.push({
      action: 'scenarioAction',
      rule: 'filmAddHeliosShard',
      locationId: inv.location,
      actions: 1,
      label: `共同花费 ${per} 个线索：在赫利俄斯望远镜上放置 1 个碎片`,
      reason: totalClues >= per ? null : `团队需要 ${per} 个线索`,
    })
  }

  // 丛林片场幕 2：移动封印、夺取巨蛇之杖。
  if (act === JUNGLE_ACT2_CODE) {
    if (JUNGLE_LOCATION_IDS.includes(inv.location) && (Number(current.ruinsSeals) || 0) > 0) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmMoveSeal',
        locationId: inv.location,
        actions: 0,
        label: `共同花费 ${per} 个线索：将巨蛇王遗迹上的 1 枚封印移到异特龙上`,
        reason: totalClues >= per ? null : `团队需要 ${per} 个线索`,
      })
    }
    if (inv.location === 'ruinsOfTheSerpentKing' && !current.staffControlled) {
      moves.push({
        action: 'scenarioAction',
        rule: 'filmWrestStaff',
        locationId: 'ruinsOfTheSerpentKing',
        actions: 1,
        label: '巨蛇王遗迹：检定意志+战斗(6)，成功夺取巨蛇之杖的控制权',
        reason: null,
      })
    }
  }

  // 丛林片场幕 3：查找遭遇牌库顶 6 张生成一名敌人。
  if (act === JUNGLE_ACT3_CODE) {
    moves.push({
      action: 'scenarioAction',
      rule: 'filmSummonEnemyForStaff',
      locationId: inv.location,
      actions: 0,
      label: `共同花费 ${per} 个线索：查找遭遇牌库顶 6 张卡牌并生成一名敌人`,
      reason: totalClues >= per ? null : `团队需要 ${per} 个线索`,
    })
  }

  // 哥特片场幕 2：在哥特布景共同花费 4[per_investigator] 线索解锁鲜血王座。
  if (act === GOTHIC_ACT2_CODE && inv.location === 'gothicSet' && !current.throneUnlocked) {
    const cost = 4 * per
    moves.push({
      action: 'scenarioAction',
      rule: 'filmUnlockThrone',
      locationId: 'gothicSet',
      actions: 0,
      label: `哥特布景：共同花费 ${cost} 个线索开启鲜血王座（伯爵夫人装备受诅咒的斗篷）`,
      reason: totalClues >= cost ? null : `团队需要 ${cost} 个线索`,
    })
  }

  // 哥特片场幕 3：花费 1 个线索对所在地点一名敌人造成 1 点伤害。
  if (act === GOTHIC_ACT3_CODE && (Number(inv.clues) || 0) >= 1) {
    moves.push({
      action: 'scenarioAction',
      rule: 'filmBloodbathDamage',
      locationId: inv.location,
      actions: 0,
      label: '血浴：花费 1 个线索，对你所在地点的一名敌人造成 1 点伤害',
      reason: null,
    })
  }

  return moves
}

export function performAction(state, inv, move, api = {}) {
  if (!move || !inv || inv.defeated || inv.resigned) return false
  const rule = String(move.rule || '')
  const current = filmStateOf(state)
  const per = investigatorCount(state)

  if (rule === 'filmInvestigateProp') {
    const beneath = [...(current.propsBeneathCentralLot || [])]
    if (!beneath.length || !spendGroupClues(state, per)) return false
    const topProp = beneath.shift()
    const propsInVictory = [...new Set([...(current.propsInVictory || []), topProp])]
    addCardToVictory(state, topProp, api)
    setFilmState(state, { propsBeneathCentralLot: beneath, propsInVictory })
    info(api, `🎞️ ${inv.name} 查明了受诅咒道具「${label(topProp)}」并将其加入胜利区（${propsInVictory.length}/3）。`)
    return true
  }

  if (rule === 'filmAdvanceAct1') {
    if ((current.propsInVictory || []).length < 2) return false
    safeCall(api, 'advanceAct')
    return true
  }

  if (rule === 'filmRocketBlastOff') {
    if (!spendGroupClues(state, per)) return false
    const destinations = ['highRulersBastion', 'teetawnPassage', 'tothisBarrens']
      .filter(id => id !== current.rocketShipLocation && locationOf(state, id))
    const target = destinations.length > 1 && typeof api?.choose === 'function'
      ? api.choose({
        kind: 'move',
        source: 'rocketShipBlastOff',
        seat: inv.seat,
        prompt: '火箭飞船发射！选择要前往的宇宙地点：',
        options: destinations.map(id => ({ id, label: LOCATIONS[id]?.name || id })),
      })
      : destinations[0]
    const dest = destinations.includes(target) ? target : destinations[0]
    if (!dest) return false
    for (const active of activeInvestigators(state)) active.location = dest
    setFilmState(state, { rocketShipLocation: dest })
    info(api, `🚀 火箭飞船发射，载着调查员抵达「${LOCATIONS[dest]?.name || dest}」！`)
    return true
  }

  if (rule === 'filmParleyMonarch') {
    const monarch = (state.enemies || []).find(enemy => codeOf(enemy) === SATURNITE_MONARCH_CODE)
    if (!monarch) return false
    const succeed = () => {
      const nextCount = (Number(filmStateOf(state).monarchParleyResources) || 0) + 1
      if (nextCount >= per) {
        state.enemies = state.enemies.filter(enemy => enemy !== monarch)
        addCardToVictory(state, SATURNITE_MONARCH_CODE, api)
        setFilmState(state, { monarchParleyResources: nextCount, monarchInVictory: true })
        info(api, '👽 谈判成功：土星人君主满意地将通行许可授予你们并进入胜利区。')
      } else {
        setFilmState(state, { monarchParleyResources: nextCount })
        info(api, `👽 谈判成功：土星人君主上放置 1 枚资源（${nextCount}/${per}）。`)
      }
    }
    if (typeof api?.test === 'function') {
      api.test(inv.seat, 'willpower', 4, result => { if (result?.success) succeed() }, 0, { code: SATURNITE_MONARCH_CODE, name: '谈判' })
    } else succeed()
    return true
  }

  if (rule === 'filmClaimBastionShard' || rule === 'filmClaimTeetawnShard' || rule === 'filmClaimTothisShard') {
    const slot = rule === 'filmClaimBastionShard' ? 'bastion' : rule === 'filmClaimTeetawnShard' ? 'teetawn' : 'tothis'
    const claimed = { ...(current.shardsClaimed || {}) }
    if (claimed[slot]) return false
    claimed[slot] = true
    const nextShards = (Number(current.heliosShards) || 0) + 1
    setFilmState(state, {
      shardsClaimed: claimed,
      heliosShards: nextShards,
      ...(slot === 'tothis' ? { tothisShard: Math.max(0, (Number(current.tothisShard) || 1) - 1) } : {}),
    })
    info(api, `✨ 赫利俄斯望远镜获得 1 个碎片（现 ${nextShards}/3）。`)
    return true
  }

  if (rule === 'filmDisturbTothis') {
    const discarded = (state.encounterDeck || []).splice(0, per)
    for (const cardCode of discarded) {
      if (ALL_CARDS[cardCode]?.type === 'enemy') spawnEnemyAt(state, cardCode, 'tothisBarrens', api)
      else (state.encounterDiscard ||= []).push(cardCode)
    }
    setFilmState(state, { tothisShard: 1 })
    info(api, '🌌 扰动托西斯仪式地：在托西斯荒原上放置了 1 个碎片。')
    return true
  }

  if (rule === 'filmAddHeliosShard') {
    if (!spendGroupClues(state, per)) return false
    const nextShards = (Number(current.heliosShards) || 0) + 1
    setFilmState(state, { heliosShards: nextShards })
    const controlled = findControlledAsset(state, HELIOS_TELESCOPE_CODE)
    if (controlled?.asset) controlled.asset.uses = nextShards
    info(api, `✨ 团队为赫利俄斯望远镜补充了 1 个碎片（现 ${nextShards}）。`)
    return true
  }

  if (rule === 'filmMoveSeal') {
    if ((Number(current.ruinsSeals) || 0) <= 0 || !spendGroupClues(state, per)) return false
    const ruinsSeals = Math.max(0, Number(current.ruinsSeals) - 1)
    const allosaurusSeals = (Number(current.allosaurusSeals) || 0) + 1
    const ruins = locationOf(state, 'ruinsOfTheSerpentKing')
    if (ruins) ruins.seals = ruinsSeals
    let allosaurusFlipped = Boolean(current.allosaurusFlipped)
    if (allosaurusSeals >= 4) {
      const allo = (state.enemies || []).find(enemy => codeOf(enemy) === ALLOSAURUS_CODE)
      const loc = allo?.location || 'jungleRiver'
      if (allo) state.enemies = state.enemies.filter(enemy => enemy !== allo)
      spawnEnemyAt(state, ALLOSAURUS_BACK_CODE, loc, api)
      allosaurusFlipped = true
      setFilmState(state, { ruinsSeals, allosaurusSeals: 0, allosaurusFlipped })
      info(api, '🦖 异特龙身上的 4 枚封印碎裂，它翻面为「横冲直撞的掠食者」！巨蛇王遗迹封印已全部解除。')
    } else {
      setFilmState(state, { ruinsSeals, allosaurusSeals, allosaurusFlipped })
      info(api, `🗿 1 枚封印从巨蛇王遗迹转移至异特龙（遗迹剩余 ${ruinsSeals}，异特龙 ${allosaurusSeals}/4）。`)
    }
    return true
  }

  if (rule === 'filmWrestStaff') {
    const grant = () => {
      giveStoryAssetToInvestigator(state, inv.seat, STAFF_OF_THE_SERPENT_CODE, { health: 6, damage: 0 })
      setFilmState(state, { staffControlled: true, staffSeat: inv.seat })
      info(api, `🐍 ${inv.name} 从祭坛上夺得了巨蛇之杖！`)
    }
    if (typeof api?.test === 'function') {
      api.test(inv.seat, 'willpower', 6, result => { if (result?.success) grant() }, Number(inv.combat) || 0, {
        code: STAFF_OF_THE_SERPENT_CODE, name: '夺取巨蛇之杖',
      })
    } else grant()
    return true
  }

  if (rule === 'filmSummonEnemyForStaff') {
    if (!spendGroupClues(state, per)) return false
    const top = (state.encounterDeck || []).slice(0, 6)
    const enemyIdx = top.findIndex(cardCode => ALL_CARDS[cardCode]?.type === 'enemy')
    if (enemyIdx >= 0) {
      const [enemyCode] = state.encounterDeck.splice(enemyIdx, 1)
      spawnEnemyAt(state, enemyCode, inv.location, api)
      info(api, `🐍 巨蛇之杖引出了敌人「${label(enemyCode)}」！`)
    } else {
      info(api, '🐍 遭遇牌库顶 6 张卡牌中没有敌人。')
    }
    return true
  }

  if (rule === 'filmUnlockThrone') {
    const cost = 4 * per
    if (!spendGroupClues(state, cost)) return false
    const throne = locationOf(state, 'throneOfBlood')
    if (throne) throne.revealed = true
    const contessa = (state.enemies || []).find(enemy => codeOf(enemy) === CONTESSA_CODE)
    if (contessa) {
      contessa.location = 'throneOfBlood'
      contessa.damageTaken = 0
    }
    setFilmState(state, {
      throneUnlocked: true,
      capeAttachedToContessa: true,
      capeDamage: 0,
    })
    info(api, '🩸 鲜血王座开启！伯爵夫人恢复所有伤害并披上受诅咒的斗篷。')
    return true
  }

  if (rule === 'filmBloodbathDamage') {
    if ((Number(inv.clues) || 0) < 1) return false
    const targets = (state.enemies || []).filter(enemy => enemy.location === inv.location && !enemy.defeated)
    if (!targets.length) return false
    inv.clues -= 1
    const target = targets[0]
    if (typeof api?.damageEnemy === 'function') api.damageEnemy(target.id, 1, inv.seat, GOTHIC_ACT3_CODE)
    else {
      target.damageTaken = (Number(target.damageTaken) || 0) + 1
      if (Number.isFinite(target.health) && target.damageTaken >= target.health) {
        state.enemies = state.enemies.filter(enemy => enemy !== target)
        enemyDefeated(state, target, api)
      }
    }
    info(api, `🩸 血浴：${inv.name} 花费 1 个线索对「${target.name}」造成 1 点伤害。`)
    return true
  }

  return false
}

export function checkObjectives(state, api = {}) {
  const act = currentActCode(state)
  const current = filmStateOf(state)

  if (act === ACT1_CODE) {
    const count = (current.propsInVictory || []).length
    if (count >= 3 || (count >= 2 && state._roundEndWindow)) {
      info(api, `🎞️ 胜利区已有 ${count} 件受诅咒道具，推进幕 1「安德烈的请求」。`)
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === COSMIC_ACT2_CODE) {
    if ((Number(current.heliosShards) || 0) >= 3) {
      info(api, '🌠 赫利俄斯望远镜已集齐 3 个碎片，推进幕 2「宇宙之旅」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === COSMIC_ACT3_CODE) {
    const controlled = findControlledAsset(state, HELIOS_TELESCOPE_CODE)
    if (controlled?.asset && Number.isFinite(controlled.asset.uses)) {
      setFilmState(state, { heliosShards: controlled.asset.uses })
    }
    const updated = filmStateOf(state)
    const monarchAlive = (state.enemies || []).some(enemy => codeOf(enemy) === SATURNITE_MONARCH_BACK_CODE)
    if (updated.monarchDefeated || (updated.monarchSpawnedAct3 && !monarchAlive)) {
      setFilmState(state, { monarchDefeated: true })
      info(api, '🌠 土星人君主已被击败，推进幕 3「它们从何而来」。')
      safeCall(api, 'advanceAct')
      return true
    }
    if ((Number(updated.heliosShards) || 0) <= 0) {
      info(api, '💥 赫利俄斯望远镜已无剩余碎片，强制推进幕 3「它们从何而来」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === JUNGLE_ACT2_CODE) {
    const active = activeInvestigators(state)
    const allAtJungleSet = active.length > 0 && active.every(inv => inv.location === 'jungleSet')
    if (allAtJungleSet && current.staffControlled) {
      info(api, '🌴 全员携带巨蛇之杖返回丛林布景，推进幕 2「被遗忘的岛屿」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === JUNGLE_ACT3_CODE) {
    const controlled = findControlledAsset(state, STAFF_OF_THE_SERPENT_CODE)
    const staffDamage = controlled?.asset ? Number(controlled.asset.damage || 0) : Number(current.staffDamage || 0)
    const inVictory = (state.victoryDisplay || []).some(entry => codeOf(entry) === STAFF_OF_THE_SERPENT_CODE)
    if (current.staffDefeated || staffDamage >= 6 || inVictory) {
      setFilmState(state, { staffDefeated: true, staffDamage: Math.max(6, staffDamage) })
      removeControlledAsset(state, STAFF_OF_THE_SERPENT_CODE)
      info(api, '🐍 巨蛇之杖已被击败，推进幕 3「摧毁源头」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === GOTHIC_ACT2_CODE) {
    const inVictory = (state.victoryDisplay || []).some(entry => codeOf(entry) === ACCURSED_CAPE_CODE)
    if (current.capeInVictory || inVictory) {
      setFilmState(state, { capeInVictory: true })
      info(api, '🦇 受诅咒的斗篷已进入胜利区，推进幕 2「可憎的伯爵夫人」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  if (act === GOTHIC_ACT3_CODE) {
    const contessaAlive = (state.enemies || []).some(enemy => codeOf(enemy) === CONTESSA_BACK_CODE)
    if (current.contessaDefeated || (current.contessaSpawnedAct3 && !contessaAlive)) {
      setFilmState(state, { contessaDefeated: true })
      info(api, '🩸 伯爵夫人已被击败，推进幕 3「血浴」。')
      safeCall(api, 'advanceAct')
      return true
    }
    return false
  }

  return false
}

// ---------------------------------------------------------------------------
// 地点进入限制 / 敌人修正与伤害转嫁 / 回合结束与流血的现实
// ---------------------------------------------------------------------------
export function investigatorEntryError(state, location, inv) {
  void inv
  const id = location?.id
  const current = filmStateOf(state)
  if (id === 'ruinsOfTheSerpentKing' && (Number(current.ruinsSeals) || 0) > 0) {
    return `巨蛇王遗迹上仍有 ${current.ruinsSeals} 枚封印，无法进入。`
  }
  if (id === 'throneOfBlood' && !current.throneUnlocked) {
    return '必须先在哥特布景共同花费 4[per_investigator] 个线索开启鲜血王座。'
  }
  return null
}

export function enemyDamageAllowed(state, enemy) {
  const code = codeOf(enemy)
  if (code === ALLOSAURUS_CODE) return false
  if (currentActCode(state) === GOTHIC_ACT2_CODE && enemy?.exhausted) return false
  return true
}

export function enemyDamageAmount(state, enemy, amount, api = {}) {
  const code = codeOf(enemy)
  const current = filmStateOf(state)
  if ((code === CONTESSA_CODE || code === CONTESSA_BACK_CODE) && current.capeAttachedToContessa && amount > 0) {
    const capeMax = 4 + 2 * investigatorCount(state)
    const nextCapeDamage = (Number(current.capeDamage) || 0) + 1
    if (nextCapeDamage >= capeMax) {
      addCardToVictory(state, ACCURSED_CAPE_CODE, api)
      setFilmState(state, { capeDamage: nextCapeDamage, capeAttachedToContessa: false, capeInVictory: true })
      info(api, `🦇 受诅咒的斗篷吸收了 1 点伤害并被击败，加入胜利区（${nextCapeDamage}/${capeMax}）！`)
    } else {
      setFilmState(state, { capeDamage: nextCapeDamage })
      info(api, `🦇 受诅咒的斗篷替伯爵夫人承受了 1 点伤害（${nextCapeDamage}/${capeMax}）。`)
    }
    return Math.max(0, amount - 1)
  }
  return amount
}

export function enemyStatModifier(state, enemy, stat) {
  const code = codeOf(enemy)
  const act = currentActCode(state)
  if (POSSESSED_EXTRA_CODES.includes(code)) {
    if (stat === 'fight') {
      if (act === COSMIC_ACT3_CODE || act === GOTHIC_ACT2_CODE) return 1
      if (act === GOTHIC_ACT3_CODE) return 2
    }
    if (stat === 'evade') {
      if (act === COSMIC_ACT3_CODE || act === JUNGLE_ACT2_CODE) return 1
      if (act === JUNGLE_ACT3_CODE) return 2
    }
  }
  if (code === SATURNITE_MONARCH_BACK_CODE && stat === 'fight') {
    const others = (state.enemies || []).filter(other => other !== enemy && !other.defeated).length
    return Math.min(3, others)
  }
  return 0
}

export function enemyDefeated(state, enemy, api = {}) {
  const code = codeOf(enemy)
  if (code === SATURNITE_MONARCH_BACK_CODE) {
    setFilmState(state, { monarchDefeated: true })
    info(api, '🌠 土星人君主（身处异乡）已被击败！')
    return true
  }
  if (code === CONTESSA_BACK_CODE) {
    setFilmState(state, { contessaDefeated: true })
    info(api, '🩸 伯爵夫人（愤怒）已被击败！')
    return true
  }
  return false
}

export function storyAssetLeftPlay(state, asset, api = {}) {
  const code = codeOf(asset)
  if (code === STAFF_OF_THE_SERPENT_CODE && currentActCode(state) === JUNGLE_ACT3_CODE) {
    setFilmState(state, { staffDefeated: true })
    addCardToVictory(state, STAFF_OF_THE_SERPENT_CODE, api)
    info(api, '🐍 巨蛇之杖已被击碎并加入胜利区！')
    return true
  }
  if (code === ANDRE_PATEL_CODE) {
    setFilmState(state, { andreControlled: false, andreSeat: null })
    return true
  }
  return false
}

export function encounterDrawn(state, inv, code, api = {}) {
  if (code !== BLEEDING_REALITY_CODE) return false
  if (currentAgendaCode(state) !== AGENDA2_CODE) return false
  const current = filmStateOf(state)
  if (current.bleedingRealityTriggeredRound === state.round) return false
  const reelDeck = [...(current.reelDeck || [])]
  if (!reelDeck.length) return false
  const drawn = reelDeck.shift()
  setFilmState(state, { reelDeck, bleedingRealityTriggeredRound: state.round })
  info(api, `🎞️ 现实碰撞：抽到「流血的现实」，额外从胶片牌库顶翻出「${label(drawn)}」（胶片牌库余 ${reelDeck.length} 张）。`)
  if (typeof api?.drawEncounterCard === 'function') api.drawEncounterCard(drawn, inv?.seat ?? 0)
  return true
}

export function roundEnded(state, api = {}) {
  const current = filmStateOf(state)
  const per = investigatorCount(state)
  const centralLot = locationOf(state, 'centralLot')
  if (centralLot && (centralLot.blurred || codeOf(centralLot) === CENTRAL_LOT_BLURRED_CODE) && (Number(centralLot.clues) || 0) <= 0) {
    centralLot.clues = per
  }
  const bastion = locationOf(state, 'highRulersBastion')
  if (bastion && (Number(bastion.clues) || 0) <= 0) bastion.clues = per
  // 幕 3 太空片场：若土星人君主与赫利俄斯望远镜位于同一地点，移除 1 个碎片。
  if (currentActCode(state) === COSMIC_ACT3_CODE) {
    const monarch = (state.enemies || []).find(enemy => codeOf(enemy) === SATURNITE_MONARCH_BACK_CODE)
    const controlled = findControlledAsset(state, HELIOS_TELESCOPE_CODE)
    if (monarch && controlled && monarch.location === controlled.inv.location) {
      const nextShards = Math.max(0, (Number(current.heliosShards) || 0) - 1)
      controlled.asset.uses = nextShards
      setFilmState(state, { heliosShards: nextShards })
      info(api, `👽 土星人君主干扰了赫利俄斯望远镜，移除 1 个碎片（剩余 ${nextShards}）。`)
    }
  }
  return true
}

// ---------------------------------------------------------------------------
// 混乱标记（参考 FilmFatale.hs & 72001 卡面）
// ---------------------------------------------------------------------------
export function resolveChaosToken(state, inv, token) {
  const face = String(token || '').toLowerCase().replace('_', '')
  const hard = isHardSide(state)
  const agendaNum = currentAgendaNumber(state)
  const locId = inv?.location
  const enemiesHere = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.location === locId)

  if (face === 'skull') {
    return { delta: -(agendaNum + (hard ? 2 : 1)) }
  }
  if (face === 'cultist') {
    const hasMonster = enemiesHere.some(enemy => hasTrait(enemy, 'Monster'))
    const penalty = hard ? (hasMonster ? 6 : 4) : (hasMonster ? 5 : 3)
    return { delta: -penalty }
  }
  if (face === 'tablet') {
    const hasSaturnite = enemiesHere.some(enemy => hasTrait(enemy, 'Saturnite'))
    return { delta: hard ? -4 : -3, drawAnother: hasSaturnite }
  }
  if (face === 'elderthing') {
    return {
      delta: hard ? -4 : -3,
      onFail: [{ type: 'scenarioToken', token: 'elderthing', mode: 'dinosaurAttack' }],
    }
  }
  return null
}

export function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect.mode !== 'dinosaurAttack') return false
  const locId = inv?.location
  const dinos = (state.enemies || []).filter(enemy =>
    !enemy.defeated && enemy.location === locId && hasTrait(enemy, 'Dinosaur'))
  if (!dinos.length) return false
  const target = dinos[0]
  target.exhausted = false
  if (typeof api?.enemyAttack === 'function') {
    api.enemyAttack(target, inv.seat)
  } else {
    if (Number(target.damage) > 0) inv.damage = (Number(inv.damage) || 0) + Number(target.damage)
    if (Number(target.horror) > 0) inv.horror = (Number(inv.horror) || 0) + Number(target.horror)
  }
  info(api, `🦖 [elder_thing]：重整「${target.name}」，该恐龙敌人攻击 ${inv.name}！`)
  return true
}

export function tokenMeanings() {
  return SCENARIO_TEXT.tokens
}

// ---------------------------------------------------------------------------
// 结局与战役记录写入（R1–R5 / NoResolution + Fin）
// ---------------------------------------------------------------------------
export function resolution(state, key, events = null, api = {}) {
  void events
  const infoApi = api?.info ? api : api?.api || {}
  const finalKey = String(key)
  const current = filmStateOf(state)
  const madeCallTime = current.madeCallTime === true
  const bonus = madeCallTime ? 1 : 0
  const effects = []

  if (current.featureFilm) {
    effects.push({ record: { featureFilm: current.featureFilm } })
  }
  if (madeCallTime) {
    effects.push({ record: { theInvestigatorsMadeTheirCallTime: true } })
  }

  let andreControlled = Boolean(current.andreControlled && !current.andreRemoved && findControlledAsset(state, ANDRE_PATEL_CODE))

  if (finalKey === 'noResolution') {
    effects.push({ record: { lotCFellToMadness: true } })
    info(infoApi, '🎬 无结局：C 片场陷入疯狂；每位调查员获得一张随机基础[[疯狂]]或[[缺陷]]弱点。')
  } else if (finalKey === 'resolution1') {
    removeControlledAsset(state, ANDRE_PATEL_CODE)
    setFilmState(state, { andreControlled: false, andreRemoved: true })
    andreControlled = false
    effects.push({ record: { featureFilm: 'cosmicJourney', andrePatelDisappearedOnLotC: true } })
    info(infoApi, '🎬 结局 1：土星人君主夺走望远镜，安德烈·帕特尔在光束中失踪并移出游戏。')
  } else if (finalKey === 'resolution2') {
    effects.push({
      record: {
        featureFilm: 'cosmicJourney',
        cosmicJourneyCompleted: true,
        earnedRelicProps: [HELIOS_TELESCOPE_CODE],
      },
    })
    info(infoApi, '🎬 结局 2 → 结局 5：《宇宙之旅》顺利杀青！可领取赫利俄斯望远镜或安德烈·帕特尔。')
  } else if (finalKey === 'resolution3') {
    effects.push({
      record: {
        featureFilm: 'forgottenIsland',
        forgottenIslandCompleted: true,
        earnedRelicProps: [STAFF_OF_THE_SERPENT_CODE],
      },
    })
    info(infoApi, '🎬 结局 3 → 结局 5：《被遗忘的岛屿》顺利杀青！可领取巨蛇之杖或安德烈·帕特尔。')
  } else if (finalKey === 'resolution4') {
    effects.push({
      record: {
        featureFilm: 'abominableContessa',
        abominableContessaCompleted: true,
        earnedRelicProps: [ACCURSED_CAPE_CODE],
      },
    })
    info(infoApi, '🎬 结局 4 → 结局 5：《可憎的伯爵夫人》顺利杀青！可领取受诅咒的斗篷或安德烈·帕特尔。')
  } else if (finalKey === 'resolution5') {
    info(infoApi, '🎬 结局 5 → 剧终：埃丽卡·斯特兰德苏醒，安德烈·帕特尔向你们挥手告别。')
  }

  if (andreControlled) {
    effects.push({ record: { andrePatelJoinedTheInvestigators: true } })
  }

  return {
    bonus,
    award: true,
    effects,
    flowData: {
      resolution: finalKey,
      featureFilm: current.featureFilm || null,
      madeCallTime,
      andreControlled,
    },
  }
}

// ---------------------------------------------------------------------------
// 只读投影 / 具名助手
// ---------------------------------------------------------------------------
export function scenarioSummary(state) {
  const current = filmStateOf(state)
  return {
    act: currentActCode(state),
    agenda: currentAgendaCode(state),
    featureFilm: current.featureFilm || null,
    propsBeneathCentralLot: [...(current.propsBeneathCentralLot || [])],
    propsInVictory: [...(current.propsInVictory || [])],
    reelDeckCount: (current.reelDeck || []).length,
    andreControlled: Boolean(current.andreControlled && !current.andreRemoved),
    madeCallTime: current.madeCallTime === true,
    centralLotBlurred: current.centralLotBlurred === true,
    heliosShards: Number(current.heliosShards) || 0,
    ruinsSeals: Number(current.ruinsSeals) || 0,
    allosaurusSeals: Number(current.allosaurusSeals) || 0,
    capeDamage: Number(current.capeDamage) || 0,
    capeInVictory: current.capeInVictory === true,
  }
}

export function implementedEntryFlags(code) {
  return registeredEntry(String(code || ''))?.flags || {}
}

export const events = {
  filmInvestigateProp(state, payload = {}, api = {}) {
    const inv = (state.investigators || [])[payload.seat || 0]
    return inv ? performAction(state, inv, { rule: 'filmInvestigateProp' }, api) : false
  },
  filmEnterBranch(state, payload = {}, api = {}) {
    return payload.branch ? enterFeatureFilmBranch(state, payload.branch, api) : null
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
  enterFeatureFilmBranch,
  actions,
  performAction,
  actReveal,
  agendaReveal,
  checkObjectives,
  investigatorEntryError,
  enemyDamageAllowed,
  enemyDamageAmount,
  enemyStatModifier,
  enemyDefeated,
  storyAssetLeftPlay,
  encounterDrawn,
  roundEnded,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings,
  resolution,
  events,
  scenarioSummary,
  currentActCode,
  currentAgendaCode,
  filmStateOf,
  codeOf,
}
