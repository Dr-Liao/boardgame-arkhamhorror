// 《灰烬同袍会》（Brethren of Ash · 战役 12 · 2026 核心盒战役侧 12105–12195）· 战役共享数据与工具。
//
// 权威参考：
//   Campaign/Campaigns/BrethrenOfAsh.hs
//   Campaigns/BrethrenOfAsh/{CampaignSteps,ChaosBag,Key}.hs
//   Scenario/Scenarios/BrethrenOfAsh/{SpreadingFlames,SmokeAndMirrors,QueenOfAsh}.hs
//   Location/CardDefs/BrethrenOfAsh/{SpreadingFlames,MiskatonicUniversity,Arkham,QueenOfAsh}.hs
//   frontend/src/locales/{en,zh}/brethrenOfAsh/
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { nearestLocations } from '../../../src/engine/map-graph.js'
import { bindScenarioIdentities } from '../../identities.js'

export const CAMPAIGN_ID = 'brethrenOfAsh'
export const CAMPAIGN_NAME = '灰烬同袍会'
export const CAMPAIGN_NAME_EN = 'Brethren of Ash'
export const REFERENCE_CAMPAIGN_ID = '12'
export const PACK_ID = 'boaCampaign'
export const SCENARIO_IDS = Object.freeze(['spreadingFlames', 'smokeAndMirrors', 'queenOfAsh'])

// ---------------------------------------------------------------------------
// 混乱袋（四档，逐枚镜像 Campaigns/BrethrenOfAsh/ChaosBag.hs）
// ---------------------------------------------------------------------------
export const CHAOS_BAGS = Object.freeze({
  easy: Object.freeze([
    '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
    'skull', 'skull', 'elderthing', 'tablet', 'autofail', 'eldersign',
  ]),
  standard: Object.freeze([
    '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
    'skull', 'skull', 'elderthing', 'tablet', 'autofail', 'eldersign',
  ]),
  hard: Object.freeze([
    '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
    'skull', 'skull', 'elderthing', 'tablet', 'autofail', 'eldersign',
  ]),
  expert: Object.freeze([
    '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
    'skull', 'skull', 'elderthing', 'tablet', 'autofail', 'eldersign',
  ]),
})

// ---------------------------------------------------------------------------
// 战役日志记录（镜像 Campaigns/BrethrenOfAsh/Key.hs + 战役奖励/持有状态）
// ---------------------------------------------------------------------------
export const RECORD_TYPES = Object.freeze({
  investigatorsDefeatedTheirMaskedPursuer: 'boolean',
  investigatorsSavedMiskatonicUniversity: 'boolean',
  miskatonicUniversityBurned: 'boolean',
  drHenryArmitageBearer: 'string',
  servantOfElokoss: 'string[]',
  investigatorsDiscoveredTheCultsWhereabouts: 'boolean',
  investigatorsFailedInTheirSearch: 'boolean',
  investigatorsKilledTheServantOfFlame: 'boolean',
  investigatorsScouredArkhamForAnswers: 'boolean',
  investigatorsStirredUpTrouble: 'boolean',
  theServantOfFlameEscaped: 'boolean',
  elokossWasReborn: 'boolean',
  investigatorsDefeatedElokossAndTheBrethrenOfAsh: 'boolean',
  investigatorsStoppedElokosssGloriousRebirth: 'boolean',
  investigatorsFloodedTheBrethrenOfAshsSummoningRitual: 'boolean',
  collectorEarned: 'boolean',
})

export const RECORD_LABELS = Object.freeze({
  investigatorsDefeatedTheirMaskedPursuer: '调查员击败了戴面具的追兵',
  investigatorsSavedMiskatonicUniversity: '调查员拯救了米斯卡塔尼克大学',
  miskatonicUniversityBurned: '米斯卡塔尼克大学化为火海',
  drHenryArmitageBearer: '亨利·阿米蒂奇博士持有者',
  servantOfElokoss: '俄洛寇斯的使者',
  investigatorsDiscoveredTheCultsWhereabouts: '调查员发现了教派的藏身之处',
  investigatorsFailedInTheirSearch: '调查员搜查失败',
  investigatorsKilledTheServantOfFlame: '调查员杀死了烈焰仆从',
  investigatorsScouredArkhamForAnswers: '调查员搜遍了阿卡姆寻找答案',
  investigatorsStirredUpTrouble: '调查员捅了篓子',
  theServantOfFlameEscaped: '烈焰仆从逃离',
  elokossWasReborn: '俄洛寇斯重生',
  investigatorsDefeatedElokossAndTheBrethrenOfAsh: '调查员击败了俄洛寇斯和灰烬同袍会',
  investigatorsStoppedElokosssGloriousRebirth: '调查员阻止了俄洛寇斯的辉煌重生',
  investigatorsFloodedTheBrethrenOfAshsSummoningRitual: '调查员淹没了灰烬同袍会的召唤仪式',
  collectorEarned: '已解锁收藏家战役奖励',
})

// ---------------------------------------------------------------------------
// 跨章共用卡号常量
// ---------------------------------------------------------------------------
export const ARMITAGE_CODE = '12115'
export const FIRE_CODE = '12129'
export const NOXIOUS_SMOKE_CODE = '12130'
export const ASHEN_REBIRTH_CODE = '12176'
export const MARK_OF_ELOKOSS_CODE = '12137'
export const COLLECTOR_CODE = '12181'

export const PEOPLE_OF_ARKHAM_CODES = Object.freeze([
  '12139', // David Renfield
  '12140', // Cornelia Akely
  '12141', // Naomi O'Bannion
  '12142', // Sgt. Earl Monroe
  '12143', // Abigail Foreman
  '12144', // Margaret Liu
])

// ---------------------------------------------------------------------------
// 卡面印刷数据助手（权威数据来自 cards-data）
// ---------------------------------------------------------------------------
export function printed(code) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Brethren of Ash card: ${code}`)
  return {
    code,
    originalCode: code,
    name: card.nameZh || card.name,
    nameEn: card.name,
    subname: card.subnameZh || card.subname || '',
    subnameEn: card.subname || '',
    text: card.textZh || card.text || '',
    textEn: card.text || '',
    backText: card.backTextZh || card.backText || '',
    backTextEn: card.backText || '',
    backName: card.backNameZh || card.backName || '',
    backNameEn: card.backName || '',
    type: card.type,
    traits: [...(card.traits || [])],
    ...(card.victory != null ? { victory: card.victory } : {}),
    ...(card.health != null ? { health: card.health } : {}),
    ...(card.healthPerInvestigator ? { healthPerInvestigator: true } : {}),
    ...(card.fight != null ? { fight: card.fight } : {}),
    ...(card.evade != null ? { evade: card.evade } : {}),
    ...(card.shroud != null ? { shroud: card.shroud } : {}),
    ...(card.clues != null ? { clues: card.clues } : {}),
    ...(card.type !== 'agenda' && card.doom != null ? { doom: card.doom } : {}),
    ...(card.stage != null ? { stage: card.stage } : {}),
  }
}

export function location({ id, code, connections = [], symbol = null, links = [], extra = {} }) {
  const data = printed(code)
  const card = ALL_CARDS[code]
  return {
    ...data,
    id,
    code,
    shroud: card.shroud,
    connections: [...connections],
    ...(symbol ? { symbols: { front: { symbol, links: [...links] } } } : {}),
    ...extra,
  }
}

export function stage(code, { number, doom = undefined, doomPerInvestigator = null, objective = null } = {}) {
  const card = ALL_CARDS[code]
  if (!card) throw new RangeError(`Unknown Brethren of Ash stage: ${code}`)
  const data = printed(code)
  const result = {
    ...data,
    id: `${card.type}${code}`,
    type: card.type,
    stage: `${number ?? card.stage ?? 1}a`,
    reveal: { type: 'campaignRule' },
  }
  if (card.type === 'agenda') {
    if (doomPerInvestigator != null) {
      result.doomThresholdPerInvestigator = Number(doomPerInvestigator)
    } else if (doom === null) {
      result.doomThreshold = null
    } else {
      const value = doom !== undefined ? doom : card.doom
      result.doomThreshold = value != null ? Number(value) : null
    }
  }
  if (objective) result.objective = objective
  return result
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

export function encounterDefinitions(codes) {
  const enemies = {}
  const treacheries = {}
  const storyAssets = {}
  for (const code of new Set(codes)) {
    const card = ALL_CARDS[code]
    if (!card) throw new RangeError(`Unknown Brethren of Ash encounter definition: ${code}`)
    const base = printed(code)
    if (card.type === 'enemy') {
      const keywords = String(card.text || '')
      enemies[code] = {
        ...base,
        fight: card.fight ?? null,
        evade: card.evade ?? null,
        health: card.health ?? null,
        ...(card.healthPerInvestigator ? { healthPerInvestigator: card.health } : {}),
        damage: card.damage || 0,
        horror: card.horror || 0,
        ...(card.victory != null ? { victory: card.victory } : {}),
        ...Object.fromEntries(
          ['Hunter', 'Aloof', 'Massive', 'Retaliate', 'Alert', 'Elusive', 'Doomed']
            .filter(keyword => new RegExp(`\\b${keyword}\\.`).test(keywords))
            .map(keyword => [keyword.toLowerCase(), true]),
        ),
        elite: (card.traits || []).includes('Elite'),
        ...(/\bPrey \(lowest \[agility\]\)\./.test(keywords) ? { prey: 'lowestAgility' } : {}),
        ...(/\bPrey \(most resources\)\./.test(keywords) ? { prey: 'mostResources' } : {}),
      }
    } else if (card.type === 'treachery') {
      treacheries[code] = {
        ...base,
        entryRevelation: true,
        ...([FIRE_CODE, NOXIOUS_SMOKE_CODE, ASHEN_REBIRTH_CODE].includes(code) ? { effect: { kind: 'campaignRule' } } : {}),
        peril: /^Peril\./m.test(card.text || ''),
        surge: /^Surge\./m.test(card.text || ''),
      }
    } else if (card.type === 'asset' || card.type === 'story') {
      storyAssets[code] = {
        ...base,
        global: true,
        ...(card.health != null ? { health: card.health } : {}),
        ...(card.sanity != null ? { sanity: card.sanity } : {}),
        ...(card.slot ? { slot: card.slot.toLowerCase() } : {}),
      }
    }
  }
  return { enemies, treacheries, storyAssets }
}

export function identitiesFor(scenarioData) {
  const identity = value => ({
    originalCode: value.originalCode || value.code,
    artCode: value.originalCode || value.code,
  })
  return Object.fromEntries(
    ['locations', 'enemies', 'treacheries', 'storyAssets', 'acts', 'agendas'].map(category => [
      category,
      Object.fromEntries(
        Object.values(scenarioData[category] || {}).map(value => [value.id || value.code, identity(value)]),
      ),
    ]),
  )
}

export function bindIdentities(scenarioData) {
  const identities = identitiesFor(scenarioData)
  bindScenarioIdentities(scenarioData, identities)
  return identities
}

export function expandDeckByQuantity(codes) {
  return Object.freeze(
    codes.flatMap(code => Array(Math.max(1, Number(ALL_CARDS[code]?.quantity) || 1)).fill(code)),
  )
}

// ---------------------------------------------------------------------------
// 通用运行时只读/轻量状态工具
// ---------------------------------------------------------------------------
export const codeOf = value => String(value?.originalCode || value?.code || '')
export const cardLabel = code => ALL_CARDS[code]?.nameZh || ALL_CARDS[code]?.name || String(code || '')
export const activeInvestigators = state => (state?.investigators || []).filter(inv => inv && !inv.defeated && !inv.resigned)
export const investigatorCount = state => Number(state?.numInvestigators) || (state?.investigators || []).length || 1
export const isHardSide = state => state?.difficulty === 'hard' || state?.difficulty === 'expert'
export const flagsFor = state => (state.scenarioFlags ||= {})
export const boaOf = state => (flagsFor(state).boa || {})
export const setBoa = (state, patch) => {
  flagsFor(state).boa = { ...boaOf(state), ...patch }
  return flagsFor(state).boa
}
export const locationOf = (state, id) => (state?.locations || []).find(item => item.id === id) || null
export const hasTrait = (entity, trait) => (entity?.traits || [])
  .some(item => String(item).toLowerCase() === String(trait).toLowerCase())

export function shuffleWith(api, list) {
  if (typeof api?.shuffle === 'function') return api.shuffle([...list])
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

export function spendGroupClues(state, amount, locationId = null) {
  const eligible = activeInvestigators(state).filter(inv => !locationId || inv.location === locationId)
  const total = eligible.reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
  if (total < amount) return false
  let remaining = amount
  for (const inv of eligible) {
    if (remaining <= 0) break
    const spend = Math.min(Number(inv.clues) || 0, remaining)
    inv.clues -= spend
    remaining -= spend
  }
  state.clues = (state.investigators || []).reduce((sum, inv) => sum + (Number(inv.clues) || 0), 0)
  return true
}

export function attachFireToLocation(state, locationId, api = {}, seat = null) {
  const firesInPlay = new Set(boaOf(state).fires || [])
  const candidates = nearestLocations(state.locations || [], locationId, location =>
    !firesInPlay.has(location.id) && !location.attachments?.some(attachment => codeOf(attachment) === FIRE_CODE))
  const targetId = candidates.length > 1 && seat != null && api.choose
    ? api.choose({
      kind: 'location', source: FIRE_CODE, seat, prompt: '选择一处距离最近且尚未着火的地点。',
      options: candidates.map(location => ({ id: location.id, label: location.name || location.id })),
    })
    : candidates[0]?.id
  if (!targetId) return null
  const fires = [...new Set([...(boaOf(state).fires || []), targetId])]
  setBoa(state, { fires })
  const loc = locationOf(state, targetId)
  if (loc) {
    loc.fire = true
    loc.attachments ||= []
    if (!loc.attachments.some(att => codeOf(att) === FIRE_CODE)) {
      loc.attachments.push({ id: `${FIRE_CODE}-${targetId}`, code: FIRE_CODE, originalCode: FIRE_CODE, name: cardLabel(FIRE_CODE) })
    }
  }
  api?.info?.(`🔥 「着火了！」蔓延至「${loc?.name || targetId}」。`)
  return targetId
}

export function extinguishFireAtLocation(state, locationId, api = {}) {
  const fires = (boaOf(state).fires || []).filter(id => id !== locationId)
  setBoa(state, { fires })
  const loc = locationOf(state, locationId)
  if (loc) {
    loc.fire = false
    if (Array.isArray(loc.attachments)) {
      loc.attachments = loc.attachments.filter(att => codeOf(att) !== FIRE_CODE)
    }
  }
  state.encounterDiscard ||= []
  state.encounterDiscard.push(FIRE_CODE)
  api?.info?.(`💧 「${loc?.name || locationId}」上的「着火了！」被扑灭并弃入遭遇弃牌堆。`)
  return true
}

export function drawTopFireFromDiscard(state, inv, api) {
  const discard = state.encounterDiscard || []
  const index = discard.lastIndexOf(FIRE_CODE)
  if (!inv || index < 0) return false
  discard.splice(index, 1)
  api.drawEncounter(inv.seat, { code: FIRE_CODE, from: 'discard' })
  return true
}

export function resolveFireEncounter(state, inv, code, api) {
  if (code === FIRE_CODE) return !!attachFireToLocation(state, inv.location, api, inv.seat)
  if (code !== NOXIOUS_SMOKE_CODE) return false
  const skill = api.choose({
    kind: 'skill', source: code, seat: inv.seat, prompt: '选择本次检定的技能。',
    options: [{ id: 'willpower', label: '意志' }, { id: 'agility', label: '敏捷' }],
  })
  api.test(inv.seat, skill, 3, result => {
    if (!result.success) api.damage(inv.seat, Math.max(0, 3 - result.value))
  }, 0, { type: 'encounter', code, label: '遭遇检定', scenarioAbility: true })
  return false
}

export function resolveFireDamage(state, locationIds, api, { playerCardsOnly = false } = {}) {
  const fires = new Set(locationIds)
  if (!fires.size) return
  for (const inv of activeInvestigators(state)) {
    if (!fires.has(inv.location)) continue
    const targetIds = (inv.assets || []).filter(asset => (ALL_CARDS[codeOf(asset)]?.health || 0) > 0)
      .map(asset => asset.id)
    for (const id of targetIds) api.damageAsset(inv.seat, id, 1, { direct: true })
    api.directDamage(inv.seat, 1)
  }
  if (playerCardsOnly) return
  for (const asset of [...(state.storyAssets || [])]) {
    if (fires.has(asset.location) && asset.controllerSeat == null && (ALL_CARDS[codeOf(asset)]?.health || 0) > 0) {
      api.damageUncontrolledStoryAsset(asset.id, 1)
    }
  }
  for (const enemy of [...(state.enemies || [])]) {
    if (fires.has(enemy.location) && !enemy.elite && enemy.health != null) {
      api.damageEnemy(enemy.id, 1, null, FIRE_CODE)
    }
  }
}

export function spawnEnemyFallback(state, code, locId, { engagedSeat = null, healthOverride = null } = {}, api = {}) {
  if (typeof api?.spawn === 'function') {
    const spawned = api.spawn(code, locId)
    if (spawned && engagedSeat != null && spawned.engagedSeat !== engagedSeat) api.engage(spawned, engagedSeat)
    if (spawned && healthOverride != null) spawned.health = healthOverride
    return spawned
  }
  state.enemies ||= []
  const def = (state.scenario?.enemies || {})[code] || ALL_CARDS[code] || {}
  const perInv = def.healthPerInvestigator ? investigatorCount(state) : 1
  const health = healthOverride ?? (def.health != null ? Number(def.health) * perInv : 3)
  const enemy = {
    id: `${code}-${state.round || 1}-${state.enemies.length + 1}`,
    code,
    originalCode: code,
    name: cardLabel(code),
    fight: def.fight ?? 3,
    evade: def.evade ?? 3,
    health,
    damage: def.damage || 0,
    horror: def.horror || 0,
    damageTaken: 0,
    doom: 0,
    location: locId,
    engagedSeat,
    exhausted: false,
    traits: [...(def.traits || [])],
    ...(def.hunter ? { hunter: true } : {}),
    ...(def.aloof ? { aloof: true } : {}),
    ...(def.massive ? { massive: true } : {}),
    ...(def.retaliate ? { retaliate: true } : {}),
    ...(def.alert ? { alert: true } : {}),
    ...(def.elusive ? { elusive: true } : {}),
    ...(def.elite ? { elite: true } : {}),
    ...(def.victory != null ? { victory: def.victory } : {}),
  }
  state.enemies.push(enemy)
  if (engagedSeat != null && state.investigators?.[engagedSeat]) {
    state.investigators[engagedSeat].engaged ||= []
    state.investigators[engagedSeat].engaged.push(enemy.id)
  }
  return enemy
}
