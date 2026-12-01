// 「重返失落的时代」十章的共享数据助手、新版探索规则与重返遭遇组共享行为。
//
// 设计口径（对齐 returnToThePathToCarcosa/scenario-utils.js）：
//   - 遭遇组：基础组 + 重返替换组（cult_of_pnakotus / doomed_expedition /
//     temporal_hunters / venomous_hate）+ 各章专属 return_to_* 组；
//   - 新版探索规则（参考 53016b / 53017b / 53045b / 53048b / 53061b / 53066b）：
//     探索牌库初始只放地点、不含诡计；每次成功探索进入新地点后，从遭遇牌库顶
//     取 1 张洗入探索牌库；
//   - 共享遭遇卡：53018 瓦卢西亚的预示者（沉睡者归来）、53067–53070 重返雨林地点、
//     53071–53080 四个重返替换遭遇组的运行期行为统一写在此处，各章 behavior 复用。
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { nonPlayerEntryFor } from '../../../src/cards/encounter-abilities.js'
import { bindScenarioIdentities } from '../../identities.js'
import {
  GROUP_ALIASES, printed, location, stages, encounterCards, encounterDefinitions,
  encounterDeck, storyCards, identitiesFor, linkSymbolLocations, syncSymbolConnections,
  symbolConnections,
} from '../theForgottenAge/card-data.js'
import { TFA_STORY_TEXT } from '../theForgottenAge/story-text.js'
import { TFA_STORY_ROLES } from '../theForgottenAge/story-roles.js'
import { encounterRules } from '../theForgottenAge/encounter-rules.js'

export {
  printed, location, stages, encounterCards, encounterDefinitions, encounterDeck,
  storyCards, identitiesFor, linkSymbolLocations, syncSymbolConnections, symbolConnections,
}

const original = card => card?.originalCode || card?.code
const active = state => (state.investigators || []).filter(inv => !inv.defeated && !inv.resigned)
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)
const traitsOf = card => (ALL_CARDS[original(card)]?.traits || card?.traits || []).map(t => String(t).toLowerCase())
const hasTrait = (card, trait) => traitsOf(card).includes(String(trait).toLowerCase())

// 重返盒遭遇组 id 统一 camelCase（与 content/packs/returnCampaign/manifests.js 的 encounterGroupId 一致）。
export function camelGroup(encounterCode) {
  const ascii = String(encounterCode || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const parts = ascii.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (!parts.length) throw new Error(`无法从遭遇组编码生成 ID：${encounterCode}`)
  return parts[0].toLowerCase() + parts.slice(1).map(part => part[0].toUpperCase() + part.slice(1)).join('')
}

// 基础遭遇组 → 重返遭遇组：replace 为整组替换，add 为额外收录的重返新组。
export function returnToGroups(baseGroups, { replace = {}, add = [] } = {}) {
  return [...new Set([...baseGroups.map(group => replace[group] || group), ...add])]
}

// 从遭遇组收集可进遭遇牌库的卡（敌人/诡计）；允许只含地点/剧本卡的重返遭遇组。
export function gather(groups) {
  const normalized = new Set(groups.map(group => GROUP_ALIASES[group] || group))
  return Object.values(ALL_CARDS)
    .filter(card => normalized.has(card.encounterCode) && ['enemy', 'treachery'].includes(card.type))
    .sort((a, b) => a.code.localeCompare(b.code))
}

export function mergeDefinitions(baseScenario, cards) {
  const added = encounterDefinitions(cards)
  return {
    enemies: { ...(baseScenario.enemies || {}), ...added.enemies },
    treacheries: { ...(baseScenario.treacheries || {}), ...added.treacheries },
  }
}

export function deckFrom(cards) {
  return encounterDeck(cards)
}

export function deriveScenario(baseScenario, overrides = {}, cards = []) {
  const definitions = mergeDefinitions(baseScenario, cards)
  const scenario = {
    ...baseScenario,
    ...overrides,
    locations: overrides.replaceLocations
      ? { ...(overrides.locations || {}) }
      : { ...baseScenario.locations, ...(overrides.locations || {}) },
    locationVariants: { ...(baseScenario.locationVariants || {}), ...(overrides.locationVariants || {}) },
    storyAssets: { ...(baseScenario.storyAssets || {}), ...(overrides.storyAssets || {}) },
    ...definitions,
  }
  delete scenario.replaceLocations
  if (overrides.enemies) scenario.enemies = { ...definitions.enemies, ...overrides.enemies }
  if (overrides.treacheries) scenario.treacheries = { ...definitions.treacheries, ...overrides.treacheries }
  return scenario
}

export function finishScenario(scenario) {
  const missingTreacheryCards = [...new Set(scenario.encounterDeck || [])].flatMap(code => {
    if (scenario.treacheries[code] || ALL_CARDS[code]?.type !== 'treachery') return []
    const entry = nonPlayerEntryFor(code)
    return entry?.encounterResolve || entry?.treacheryRule?.test ? [ALL_CARDS[code]] : []
  })
  const { treacheries } = encounterDefinitions(missingTreacheryCards)
  for (const [code, definition] of Object.entries(treacheries)) {
    scenario.treacheries[code] = { ...definition, entryRevelation: true }
  }
  const identities = identitiesFor(scenario)
  bindScenarioIdentities(scenario, identities)
  return { scenario, identities }
}

export function card(code) {
  const value = ALL_CARDS[code]
  if (!value) throw new RangeError(`重返失落的时代：未知卡号 ${code}`)
  return value
}

export function shuffleWithRng(list, rng = Math.random) {
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index--) {
    const target = Math.floor(rng() * (index + 1))
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
  }
  return copy
}

export function mixWithHelper(state, helper, list) {
  if (helper?.shuffle && helper?.randomValue) {
    return helper.shuffle([...list], () => helper.randomValue(state))
  }
  if (typeof helper?.random === 'function') return shuffleWithRng(list, () => helper.random())
  if (typeof helper?.randomValue === 'function') return shuffleWithRng(list, () => helper.randomValue(state))
  return [...list]
}

export function sampleOne(state, helper, pair) {
  const mixed = mixWithHelper(state, helper, pair)
  return { chosen: mixed[0], removed: mixed.slice(1) }
}

// ---------------------------------------------------------------------------
// 重返 TFA 新版探索规则：
// 「强制 - 在一次成功的探索结束后：将遭遇牌库顶的 1 张卡牌洗入探索牌库。」
// ---------------------------------------------------------------------------
export function shuffleTopEncounterIntoExploration(state, api, count = 1) {
  state.encounterDeck ||= []
  state.encounterDiscard ||= []
  state.explorationDeck ||= []
  const moved = []
  const rng = () => (typeof api?.random === 'function'
    ? api.random()
    : (typeof api?.randomValue === 'function' ? api.randomValue(state) : 0.5))

  for (let i = 0; i < count; i++) {
    if (!state.encounterDeck.length && state.encounterDiscard.length) {
      state.encounterDeck = shuffleWithRng(state.encounterDiscard.splice(0), rng)
    }
    if (!state.encounterDeck.length) break
    const top = state.encounterDeck.pop()
    state.explorationDeck.push(top)
    moved.push(top)
  }
  if (moved.length) {
    state.explorationDeck = shuffleWithRng(state.explorationDeck, rng)
    state.scenarioFlags ||= {}
    state.scenarioFlags.returnExplorationShuffles = (state.scenarioFlags.returnExplorationShuffles || 0) + moved.length
    api?.info?.(`🧭 重返探索规则：已将遭遇牌库顶 ${moved.length} 张牌洗入探索牌库（当前 ${state.explorationDeck.length} 张）。`)
  }
  return moved
}

// ---------------------------------------------------------------------------
// 53018 瓦卢西亚的预示者（沉睡者归来）定义与共享规则
// ---------------------------------------------------------------------------
export const RETURN_HARBINGER = '53018'

export function returnHarbingerDefinition() {
  const base = encounterDefinitions([card(RETURN_HARBINGER)]).enemies[RETURN_HARBINGER]
  return {
    ...base,
    healthPerInvestigator: 10,
    vengeance: 5,
    alert: true,
    hunter: true,
    retaliate: true,
  }
}

function handleReturnHarbingerProgress(state, enemy, api) {
  if (original(enemy) !== RETURN_HARBINGER) return
  enemy.resources = (enemy.resources || 0) + 1
  const threshold = 2 * (state.numInvestigators || 1)
  if (enemy.resources < threshold) return
  state.scenarioFlags ||= {}
  state.scenarioFlags.harbingerDamage = enemy.damageTaken || 0
  const idx = (state.enemies || []).indexOf(enemy)
  if (idx >= 0) state.enemies.splice(idx, 1)
  for (const inv of state.investigators || []) {
    if (inv.engaged) inv.engaged = inv.engaged.filter(id => id !== enemy.id)
  }
  state.scenarioZones ||= {}
  state.scenarioZones.setAside ||= []
  if (!state.scenarioZones.setAside.includes(RETURN_HARBINGER)) {
    state.scenarioZones.setAside.push(RETURN_HARBINGER)
  }
  api?.info?.(`🐍 瓦卢西亚的预示者（沉睡者归来）积满 ${threshold} 点资源，发出嘶嘶声遁去身影（保留 ${enemy.damageTaken || 0} 点伤害）。`)
}

// ---------------------------------------------------------------------------
// 53067–53070 重返雨林地点定义（荒莽密林 / 久远腹地上 共用）
// ---------------------------------------------------------------------------
export function returnRainforestLocations() {
  return {
    riversideTemple: location('riversideTemple', '53067', {
      symbol: 'square', links: ['circle', 'diamond', 'triangle', 'squiggle'],
    }),
    waterfall: location('waterfall', '53068', {
      symbol: 'moon', links: ['circle', 'diamond', 'heart', 't'],
    }),
    trailOfTheDead: location('trailOfTheDead', '53069', {
      symbol: 'triangle', links: ['squiggle', 'square', 'diamond', 'hourglass'],
    }),
    cloudForest: location('cloudForest', '53070', {
      symbol: 'heart', links: ['hourglass', 'diamond', 'moon', 't'],
    }),
  }
}

export const RAINFOREST_PAIRS = Object.freeze([
  ['pathOfThorns', 'riversideTemple'],
  ['ropeBridge', 'waterfall'],
  ['serpentsHaven', 'trailOfTheDead'],
  ['circuitousTrail', 'cloudForest'],
])

// ---------------------------------------------------------------------------
// 53019–53027 重返埃兹特里的覆灭地点定义（埃兹特里的覆灭 / 时间倒流 共用）
// ---------------------------------------------------------------------------
export function returnEztliLocations() {
  const locs = {
    entryway: location('entryway', '53019', {
      symbol: 'circle', links: ['square', 'diamond', 'star'],
    }),
    sealedPassage: location('sealedPassage', '53020', {
      symbol: 'diamond', links: ['circle', 'square', 'star'],
    }),
    mosaicChamber: location('mosaicChamber', '53021', {
      symbol: 'heart', links: ['square', 'plus', 't', 'triangle'],
    }),
    tombOfTheAncients: location('tombOfTheAncients', '53022', {
      symbol: 'triangle', links: ['heart', 'plus', 't', 'hourglass'],
    }),
    throneRoom: location('throneRoom', '53023', {
      symbol: 'plus', links: ['star', 'heart', 't', 'triangle'], victory: 1, vengeance: 1,
    }),
    snakePit: location('snakePit', '53024', {
      symbol: 't', links: ['heart', 'plus', 'triangle', 'hourglass'],
    }),
    ancientHall: location('ancientHall', '53025', {
      symbol: 'square', links: ['circle', 'diamond', 'heart'],
    }),
    grandChamber: location('grandChamber', '53026', {
      symbol: 'star', links: ['circle', 'diamond', 'plus'], vengeance: 1,
    }),
    chamberOfTime: location('chamberOfTime', '53027', {
      symbol: 'hourglass', links: ['squiggle', 'triangle', 't'], victory: 2, vengeance: 2,
    }),
  }
  linkSymbolLocations(locs)
  return locs
}

export const RETURN_EZTLI_EXPLORATION_LOCATIONS = Object.freeze([
  'sealedPassage', 'mosaicChamber', 'tombOfTheAncients', 'throneRoom',
  'snakePit', 'ancientHall', 'grandChamber',
])

// ---------------------------------------------------------------------------
// 共享重返遭遇卡行为钩子（53018、53067–53080）
// ---------------------------------------------------------------------------
function hasSupplyAtLocation(state, locationId, supply) {
  return active(state)
    .filter(inv => inv.location === locationId)
    .some(inv => (state.campaign?.supplies?.[inv.seat] || inv.supplies || []).includes(supply))
}

function refreshReturnEnemies(state) {
  const vengeance = encounterRules.inPlayVengeance(state)
  for (const enemy of state.enemies || []) {
    const code = original(enemy)
    if (code === '53079') {
      if (vengeance >= 3) {
        enemy.printedAloof = false
        enemy.aloof = false
        enemy.hunter = true
      }
    }
  }
}

export const returnTfaEncounterHooks = {
  enemyStatModifier(state, enemy, stat) {
    const code = original(enemy)
    let delta = 0
    // 53018 瓦卢西亚的预示者（沉睡者归来）：受伤 >= 5/人 时 +2 攻击、-2 躲避。
    if (code === RETURN_HARBINGER) {
      const damaged = (enemy.damageTaken || 0) >= 5 * (state.numInvestigators || 1)
      if (damaged && stat === 'fight') delta += 2
      if (damaged && stat === 'evade') delta -= 2
    }
    // 53072 被窃取的思维：每有 1 个毁灭标记 +1 攻击值。
    if (code === '53072' && stat === 'fight') delta += (enemy.doom || 0)
    return delta
  },

  locationShroudModifier(state, loc, inv) {
    let delta = 0
    // 53079 蛇族守卫：未交战时所在地点隐藏值 +2。
    if (loc && (state.enemies || []).some(e => original(e) === '53079' && e.location === loc.id && e.engagedSeat == null)) {
      delta += 2
    }
    // 53068 瀑布：调查时若本地点调查员带绳索，隐藏值 -3。
    if (loc && original(loc) === '53068' && hasSupplyAtLocation(state, loc.id, 'rope')) {
      delta -= 3
    }
    return delta
  },

  enemyDamageAllowed(state, enemy) {
    // 53070 云雾林：本地点敌人将受伤害时，若本地点无火把则取消伤害。
    const loc = (state.locations || []).find(l => l.id === enemy?.location)
    if (loc && original(loc) === '53070' && !hasSupplyAtLocation(state, loc.id, 'torches')) {
      return false
    }
    return true
  },

  enemySpawned(state, enemy, api) {
    const code = original(enemy)
    refreshReturnEnemies(state)
    if (code === RETURN_HARBINGER) {
      enemy.resources = enemy.resources || 0
      if (!enemy.damageTaken && state.scenarioFlags?.harbingerDamage) {
        enemy.damageTaken = state.scenarioFlags.harbingerDamage
      }
      return
    }
    // 53071 兄弟会侍僧：入场后在其所在地点的每个其他异教徒敌人上放置 1 个毁灭。
    if (code === '53071') {
      for (const other of state.enemies || []) {
        if (other.id !== enemy.id && other.location === enemy.location && hasTrait(other, 'Cultist')) {
          other.doom = (other.doom || 0) + 1
        }
      }
    }
    // 53078 复仇蛇人：抽取后把胜利区中每张复仇蛇人一并拉回场上。
    if (code === '53078') {
      const vd = state.victoryDisplay || []
      const returning = vd.filter(entry => original(entry) === '53078')
      for (const entry of returning) {
        const idx = vd.indexOf(entry)
        if (idx >= 0) vd.splice(idx, 1)
        api?.spawn?.('53078', enemy.location)
      }
    }
  },

  enemyAttackedSuccessfully(state, inv, enemy, api) {
    handleReturnHarbingerProgress(state, enemy, api)
  },

  afterEvade(state, inv, enemy, result, api) {
    if (result?.success !== false) handleReturnHarbingerProgress(state, enemy, api)
  },

  enemyAttackResolved(state, enemy, inv, api) {
    // 53077 廷达洛斯头犬：攻击后将调查员 1 张非剧情支援洗回牌库（转移伤害/恐惧），然后弃掉头犬。
    if (original(enemy) !== '53077') return
    const assets = (inv?.assets || []).filter(a => !a.isStoryAsset)
    if (assets.length) {
      const target = assets[0]
      const dmg = target.damage || 0
      const hor = target.horror || 0
      inv.assets.splice(inv.assets.indexOf(target), 1)
      inv.deck ||= []
      inv.deck.push(target.code)
      if (dmg > 0) api?.damage?.(inv.seat, dmg)
      if (hor > 0) api?.horror?.(inv.seat, hor)
    }
    const idx = (state.enemies || []).indexOf(enemy)
    if (idx >= 0) state.enemies.splice(idx, 1)
    if (inv?.engaged) inv.engaged = inv.engaged.filter(id => id !== enemy.id)
    state.encounterDiscard ||= []
    state.encounterDiscard.push('53077')
    api?.info?.('🐺 廷达洛斯头犬撕裂时间后消失，弃入遭遇弃牌堆。')
  },

  resolveReturnEncounter(state, inv, t, api) {
    const code = original(t)
    const loc = here(state, inv)
    // 53073 来自另一个时代
    if (code === '53073') {
      api.test(inv.seat, 'intellect', 4, result => {
        if (result.success) return
        const failedBy = Math.max(1, 4 - (result.value ?? 0))
        const cultists = (state.enemies || []).filter(e => !e.defeated && hasTrait(e, 'Cultist'))
        if (cultists.length) {
          for (let i = 0; i < failedBy; i++) {
            const target = cultists[i % cultists.length]
            target.doom = (target.doom || 0) + 1
          }
          api.info?.(`🌑 「来自另一个时代」：在场上异教徒敌人上平均放置 ${failedBy} 个毁灭标记。`)
        } else {
          const deck = state.encounterDeck || []
          const discard = state.encounterDiscard || []
          const foundIdx = deck.findIndex(c => hasTrait({ code: c }, 'Cultist'))
          if (foundIdx >= 0) {
            const [picked] = deck.splice(foundIdx, 1)
            api.spawn?.(picked, inv.location)
          } else {
            const dIdx = discard.findIndex(c => hasTrait({ code: c }, 'Cultist'))
            if (dIdx >= 0) {
              const [picked] = discard.splice(dIdx, 1)
              api.spawn?.(picked, inv.location)
            }
          }
        }
      })
      return true
    }
    // 53074 怨愤荒野
    if (code === '53074') {
      api.horror?.(inv.seat, 1)
      const target = (state.locations || []).find(l => l.id === inv.location && !(l.attachments || []).some(a => original(a) === '53074'))
        || (state.locations || []).find(l => !(l.attachments || []).some(a => original(a) === '53074'))
      if (target) {
        target.attachments ||= []
        target.attachments.push({ id: `att-53074-${Date.now()}`, code: '53074', originalCode: '53074', name: '怨愤荒野', vengeance: 1 })
        api.info?.(`🌿 「怨愤荒野」附属到「${target.name}」。`)
      }
      return true
    }
    // 53075 最精心的计划
    if (code === '53075') {
      const choice = typeof api.choose === 'function' ? api.choose({
        kind: 'treachery', source: '53075', seat: inv.seat, peril: true,
        prompt: '最精心的计划：失去 2 个行动，或将遭遇牌库顶的卡牌洗入探索牌库。',
        options: [
          { id: 'shuffle', label: '将遭遇牌库顶 1 张牌洗入探索牌库' },
          { id: 'actions', label: '失去 2 个行动' },
        ],
      }) : 'shuffle'
      if (choice === 'actions') api.loseActions?.(inv.seat, 2)
      else shuffleTopEncounterIntoExploration(state, api, 1)
      return true
    }
    // 53076 时间线合并
    if (code === '53076') {
      const top = (inv.deck || []).splice(-5)
      const titles = new Set(top.map(c => ALL_CARDS[c]?.name || c))
      for (const c of top) {
        const sub = ALL_CARDS[c]?.subtype
        if (sub === 'weakness' || sub === 'basicweakness') inv.deck.unshift(c)
        else (inv.discard ||= []).push(c)
      }
      const matching = (inv.hand || []).filter(c => titles.has(ALL_CARDS[c]?.name || c))
      for (const c of matching) {
        const idx = inv.hand.indexOf(c)
        if (idx >= 0) inv.hand.splice(idx, 1)
        const sub = ALL_CARDS[c]?.subtype
        if (sub === 'weakness' || sub === 'basicweakness') inv.deck.unshift(c)
        else (inv.discard ||= []).push(c)
        api.loseActions?.(inv.seat, 1)
      }
      api.info?.(`⏳ 「时间线合并」：弃掉牌库顶 ${top.length} 张，同名手牌 ${matching.length} 张被弃并失去等量行动。`)
      return true
    }
    // 53080 伊格的怒火
    if (code === '53080') {
      const diff = 2 + encounterRules.inPlayVengeance(state)
      api.test(inv.seat, 'willpower', diff, result => {
        if (result.success) return
        const setAside = state.scenarioZones?.setAside || []
        const idx = setAside.indexOf('04102')
        if (idx >= 0 && !inv.poisoned) {
          setAside.splice(idx, 1)
          api.poison?.(inv.seat)
        } else {
          api.damage?.(inv.seat, 2)
        }
      })
      return true
    }
    return false
  },

  afterExploreCommon(state, inv, context, { useReturnExplorationRule = false } = {}) {
    const api = context?.runtime
    const loc = here(state, inv)
    // 53069 亡者之径：探索后若本地点无双筒望远镜，受 1 点恐惧。
    if (loc && original(loc) === '53069' && !hasSupplyAtLocation(state, loc.id, 'binoculars')) {
      api?.horror?.(inv.seat, 1)
    }
    if (context?.kind === 'location') {
      // 53074 怨愤荒野：在附属地点探索成功后，将怨愤荒野加入胜利区（复仇 1）。
      for (const l of state.locations || []) {
        const attIdx = (l.attachments || []).findIndex(a => original(a) === '53074')
        if (attIdx >= 0 && (l.id === context.fromLocation || l.id === inv.location)) {
          const [att] = l.attachments.splice(attIdx, 1)
          state.victoryDisplay ||= []
          state.victoryDisplay.push({ id: att.id, code: '53074', originalCode: '53074', name: '怨愤荒野', victory: 0, vengeance: 1 })
          api?.info?.('🌿 「怨愤荒野」因探索成功进入胜利区（复仇 1）。')
        }
      }
      if (useReturnExplorationRule) {
        shuffleTopEncounterIntoExploration(state, api, 1)
      }
    }
  },

  cluesRemovedCommon(state, loc, amount, api) {
    // 53067 河畔神庙：发现线索后若本地点无粉笔，将等量遭遇牌库顶洗入探索牌库。
    if (loc && original(loc) === '53067' && amount > 0 && !hasSupplyAtLocation(state, loc.id, 'chalk')) {
      shuffleTopEncounterIntoExploration(state, api, amount)
    }
  },

  afterTestCommon(state, inv, result, api) {
    const loc = here(state, inv)
    if (!loc) return
    const code = original(loc)
    // 53068 瀑布：调查检定失败后随机弃 1 张手牌。
    if (code === '53068' && !result?.success && result?.source?.actionKind === 'investigate') {
      api?.discardRandom?.(inv.seat, 1)
    }
    // 53069 亡者之径：调查后若本地点无双筒望远镜，受 1 点恐惧。
    if (code === '53069' && result?.source?.actionKind === 'investigate' && !hasSupplyAtLocation(state, loc.id, 'binoculars')) {
      api?.horror?.(inv.seat, 1)
    }
  },

  roundEndedCommon(state, api) {
    refreshReturnEnemies(state)
    // 53072 被窃取的思维：每轮放 1 个毁灭；53077 廷达洛斯头犬：敌军阶段/轮末弃掉。
    for (const enemy of [...(state.enemies || [])]) {
      const code = original(enemy)
      if (code === '53072') {
        enemy.doom = (enemy.doom || 0) + 1
        api?.info?.('🌑 「被窃取的思维」放置 1 个毁灭标记。')
      } else if (code === '53077') {
        const idx = state.enemies.indexOf(enemy)
        if (idx >= 0) state.enemies.splice(idx, 1)
        for (const inv of state.investigators || []) {
          if (inv.engaged) inv.engaged = inv.engaged.filter(id => id !== enemy.id)
        }
        state.encounterDiscard ||= []
        state.encounterDiscard.push('53077')
      }
    }
  },
}

// ---------------------------------------------------------------------------
// 章节导入正文（沿用基础《失落的时代》TFA_STORY_TEXT）
// ---------------------------------------------------------------------------
const splitParagraphs = text => String(text || '').split(/\n{2,}/).map(part => part.trim()).filter(Boolean)

function tfaIntroSections(baseId, records = {}, context = null) {
  const source = TFA_STORY_TEXT.introductions?.[baseId]
  if (!source) return null
  const sections = []
  const add = (title, keys) => {
    const paragraphs = [keys].flat().flatMap(key => source.sections?.[key] || [])
    if (paragraphs.length) sections.push({ title: title ?? source.title, paragraphs })
  }
  const has = key => Boolean((source.sections?.[key] || []).length)
  const supplies = () => Object.values(context?.campaign?.supplies || context?.supplies || {})
    .flat().filter(Boolean)
  if (baseId === 'theUntamedWilds') {
    add(source.title, ['body'])
  } else if (baseId === 'theDoomOfEztli' || baseId === 'turnBackTime') {
    if (records.theInvestigatorsWereForcedToWaitForAdditionalSupplies) add(source.title, ['intro1'])
    else if (records.theInvestigatorsClearedAPathToTheEztliRuins) add(source.title, ['intro2'])
    else add(source.title, ['intro1'])
  } else if (baseId === 'threadsOfFate') {
    add(source.title, ['intro1'])
    const alejandro = records.theInvestigatorsGaveCustodyOfTheRelicToAlejandro || records.alejandroRecoveredTheRelicOfAges
    const harlan = records.theInvestigatorsGaveCustodyOfTheRelicToHarlanEarnstone
    if (alejandro) add(null, ['intro2'])
    else if (harlan) add(null, ['intro3'])
    add(null, ['intro4'])
    if (harlan) add(null, ['intro5'])
    else if (!alejandro) add(null, ['intro6'])
    add(null, ['intro7'])
  } else if (baseId === 'theBoundaryBeyond') {
    add(source.title, ['part1'])
    if (records.theInvestigatorsForgedABondWithIchtaca) add(null, ['ichtaca.ichtacasQuest'])
    else if (records.ichtacaIsInTheDark) add(null, ['ichtaca.silentJourney'])
    if (records.theInvestigatorsFoundTheMissingRelic) add(null, ['missingRelic.arcaneThrumming'])
    else if (records.theRelicIsMissing) add(null, ['missingRelic.growingConcern'])
    if (records.theInvestigatorsRescuedAlejandro) add(null, ['alejandro.alejandrosThoughts'])
    else if (records.alejandroIsMissing) add(null, ['alejandro.anEmptySeat'])
    if (!supplies().includes('gasoline')) add(null, ['gas.outOfGas'])
    add(null, ['part2'])
  } else if (baseId === 'heartOfTheEldersPart1') {
    add(source.title, ['intro1'])
    const flags = context?.scenarioFlags || {}
    const hasCard = code => Object.values(context?.campaign?.investigators || {})
      .some(record => (record?.deck || []).includes(code))
    if (flags.ichtacaPresent ?? hasCard(TFA_STORY_ROLES.ichtaca)) add(null, ['intro2'])
    if (flags.alejandroPresent ?? hasCard(TFA_STORY_ROLES.alejandro)) add(null, ['intro3'])
    if (flags.journalPresent ?? hasCard(TFA_STORY_ROLES.journal)) add(null, ['intro4'])
  } else if (baseId === 'theCityOfArchives') {
    add(source.title, ['intro1'])
    if (records.theInvestigatorsCooperatedWithTheYithians) add(null, ['intro2'])
    else if (records.theInvestigatorsResistedCaptivity) add(null, ['intro3'])
  } else if (baseId === 'theDepthsOfYoth') {
    add(source.title, ['intro1.body'])
    if (records.youAreForgingYourOwnWay) add(null, ['intro1.forgingYourOwnPath'])
    else if (records.ichtacasFaithIsRestored) add(null, ['intro1.faithIsRestored'])
    else if (has('intro1.otherwise')) add(null, ['intro1.otherwise'])
  } else if (baseId === 'shatteredAeons') {
    if (records.theBraziersAreLit) add(source.title, ['theBraziersAreLit', 'intro1'])
    else if (records.theBraziersRemainUnlit) add(source.title, ['theBraziersRemainUnlit', 'intro2'])
    else add(source.title, ['intro1'])
  }
  return sections.length ? sections : null
}

export function returnToTfaIntroduction(baseId) {
  return function introduction(sc, records = {}, context = null) {
    const sections = tfaIntroSections(baseId, records, context)
      || [{ title: sc.name, paragraphs: splitParagraphs(sc.intro) }]
    return {
      version: 3,
      title: sc.name,
      sections,
      paragraphs: sections.flatMap(section => section.paragraphs),
      code: sc.acts?.[0]?.originalCode || sc.acts?.[0]?.code,
    }
  }
}
