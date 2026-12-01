// 重返埃兹特里的覆灭 · 章节行为。
//
// 复用基础 `theDoomOfEztli` 规则，落实 53017 与 53018–53027 的全部重返差异：
//   1. 探索牌库初始仅含 7 处新版遗迹地点（53020–53026），不含诡计；
//   2. 新版探索规则：每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 9 处新版遗迹地点（53019–53027）专属补给互动与强制效果：
//      - 53019 遗迹入口：火把能力可在任意地点使用，可弃敌人或诡计；
//      - 53020 封印通道：埃兹特里之钥直通时间石室并跳至场景 2a；
//      - 53021 彩砖石室：水壶移除场上任意地点 1 毁灭；
//      - 53022 古代墓穴：绳索移动至 3 步内已揭示地点并临时连接；
//      - 53023 王座大厅：有毁灭时视同胜利区计复仇；无线索无毁灭记录“神秘权杖”；
//      - 53024 蛇洞：探索入场生成最多 3 只放一边的蝮蛇（04078），带望远镜可选择不移入；
//      - 53025 古代石厅：入场带 1/人 毁灭，行动/指南针免费把毁灭翻成线索；
//      - 53026 华美石室：带地图且无线索时失去复仇 1、获得胜利 1；
//      - 53027 时间石室：入场附属古代遗物并放 1 毁灭；
//   4. 瓦卢西亚的预示者改用 53018（沉睡者归来）。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { behavior as baseBehavior, poisonSetAsideCount } from '../../../theForgottenAge/scenarios/theDoomOfEztli/behavior.js'
import {
  EXPLORATION_LOCATIONS, PIT_VIPER, POISONED, RELIC_OF_AGES, RETURN_HARBINGER,
} from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, shuffleWithRng,
  syncSymbolConnections,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)
const byCode = (state, code) => (state.locations || []).find(loc => original(loc) === code)

function takeFromSetAside(state, code) {
  const list = state.scenarioZones?.setAside
  if (!Array.isArray(list)) return false
  const idx = list.indexOf(code)
  if (idx < 0) return false
  list.splice(idx, 1)
  return true
}

function prepareReturnChamber(state, api) {
  const chamber = byCode(state, '53027')
  if (!chamber) return false
  const flags = (state.scenarioFlags ||= {})
  if (flags.chamberPrepared) return false
  flags.chamberPrepared = true
  takeFromSetAside(state, RELIC_OF_AGES)
  takeFromSetAside(state, '53027')
  api?.storyAsset?.(RELIC_OF_AGES, chamber.id)
  api?.moveRelicOfAges?.({ location: chamber.id })
  chamber.doom = (chamber.doom || 0) + 1
  api?.info?.('🏺 新版「时间石室」入场：古代遗物已附属到此处并放置 1 点毁灭。')
  return true
}

export function setupPlan(state, helper = {}) {
  const locations = [...EXPLORATION_LOCATIONS]
  return {
    explorationDeck: mixWithHelper(state, helper, locations),
    locations,
    treacheries: [],
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToTheDoomOfEztli',
  introduction: returnToTfaIntroduction('theDoomOfEztli'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const plan = setupPlan(state, helper)
    state.scenarioZones ||= {}
    state.scenarioZones.setAside = [
      RELIC_OF_AGES,
      RETURN_HARBINGER,
      PIT_VIPER, PIT_VIPER, PIT_VIPER,
      ...Array(poisonSetAsideCount(state)).fill(POISONED),
      '53027',
    ]
    state.scenarioZones.removed = ['04060', '04062', '04063', '04064', '04065', '04066', '04067', '04068']
    state.scenarioZones.explorationLocations = [...plan.locations]
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioFlags ||= {}
    state.relicOfAges = { code: RELIC_OF_AGES, location: null, seat: null }
    Object.assign(state.scenarioFlags, {
      chamberPrepared: false,
      harbingerSpawned: false,
      harbingerDamage: 0,
      locationsInLine: false,
      returnExplorationRule: true,
      returnExplorationShuffles: 0,
      resolution4Count: Number(state.campaign?.records?.resolution4Count || 0),
    })
    return ['entryway']
  },

  afterExplore(state, inv, context) {
    if (!state.scenarioFlags?.locationsInLine) syncSymbolConnections(state)
    const api = context?.runtime
    const code = String(context?.code || '')
    if (context?.kind === 'location') {
      inv.tfaExploredThisTurn = true
      if (code === 'ancientHall') {
        const hall = byCode(state, '53025')
        if (hall && !hall.returnDoomInitialized) {
          hall.returnDoomInitialized = true
          hall.doom = (hall.doom || 0) + (state.numInvestigators || 1)
          api?.info?.(`🏛️ 新版古代石厅入场，带有 ${state.numInvestigators || 1} 点毁灭标记。`)
        }
      }
      if (code === 'snakePit') {
        const pit = byCode(state, '53024')
        const count = Math.min(3, state.numInvestigators || 1)
        for (let i = 0; i < count; i++) {
          if (takeFromSetAside(state, PIT_VIPER)) api?.spawn?.(PIT_VIPER, pit?.id || 'snakePit')
        }
        api?.info?.(`🐍 蛇洞入场：生成了 ${count} 只放在一边的蝮蛇。`)
      }
      if (code === 'chamberOfTime' && api) prepareReturnChamber(state, api)
    }
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  locationRevealed(state, loc, api) {
    if (original(loc) === '53027') prepareReturnChamber(state, api)
    if (original(loc) === '53025' && !loc.returnDoomInitialized) {
      loc.returnDoomInitialized = true
      loc.doom = (loc.doom || 0) + (state.numInvestigators || 1)
    }
  },

  enemyStatModifier(state, enemy, stat) {
    return (baseBehavior.enemyStatModifier?.(state, enemy, stat) || 0)
      + returnTfaEncounterHooks.enemyStatModifier(state, enemy, stat)
  },

  locationShroudModifier(state, loc, inv) {
    return (baseBehavior.locationShroudModifier?.(state, loc, inv) || 0)
      + returnTfaEncounterHooks.locationShroudModifier(state, loc, inv)
  },

  enemySpawned(state, enemy, api) {
    baseBehavior.enemySpawned?.(state, enemy, api)
    returnTfaEncounterHooks.enemySpawned(state, enemy, api)
  },

  enemyAttackedSuccessfully(state, inv, enemy, api) {
    returnTfaEncounterHooks.enemyAttackedSuccessfully(state, inv, enemy, api)
    return baseBehavior.enemyAttackedSuccessfully?.(state, inv, enemy, api)
  },

  afterEvade(state, inv, enemy, result, api) {
    returnTfaEncounterHooks.afterEvade(state, inv, enemy, result, api)
    return baseBehavior.afterEvade?.(state, inv, enemy, result, api)
  },

  enemyAttackResolved(state, enemy, inv, api, attack) {
    baseBehavior.enemyAttackResolved?.(state, enemy, inv, api, attack)
    returnTfaEncounterHooks.enemyAttackResolved(state, enemy, inv, api)
  },

  resolveEncounter(state, inv, t, api, context) {
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  roundEnded(state, api) {
    returnTfaEncounterHooks.roundEndedCommon(state, api)
    if (state.scenarioFlags) delete state.scenarioFlags.ancientHallCompassRound
    // 新版古代石厅（53025）不再在轮末把线索翻毁灭，保留 encounterRules 清理。
    baseBehavior.roundEnded?.(state, api)
  },

  actions(state, inv) {
    const moves = []
    const loc = here(state, inv)
    const locCode = original(loc)
    const supplies = state.campaign?.supplies?.[inv.seat] || inv.supplies || []
    // 53019 遗迹入口：撤退仅在入口；火把能力在任意地点可用。
    if (locCode === '53019') {
      moves.push({ action: 'scenarioAction', rule: 'resignEntryway', label: '🚪 撤退：你暂时……逃出来了' })
    }
    if (supplies.includes('torches') && (state.explorationDeck || []).length > 0) {
      moves.push({ action: 'scenarioAction', rule: 'returnSearchWithTorches', label: '🔥 检查补给：火把查看探索牌库顶 2 张并弃 1 张敌人/诡计（任意地点）' })
    }
    if (locCode === '53020' && supplies.includes('keyOfEztli') && !state.scenarioFlags?.sealedPassageUsed) {
      moves.push({ action: 'scenarioAction', rule: 'sealedPassageKey', label: '🗝️ 封印通道：使用埃兹特里之钥直通时间石室' })
    }
    if (locCode === '53021' && supplies.includes('canteen') && !state.scenarioFlags?.mosaicChamberUsed) {
      moves.push({ action: 'scenarioAction', rule: 'mosaicCanteen', label: '💧 彩砖石室：用水壶移除场上任意地点 1 个毁灭标记' })
    }
    if (locCode === '53023' && (loc.clues || 0) === 0 && (loc.doom || 0) === 0 && !state.scenarioFlags?.throneScepterUsed) {
      moves.push({ action: 'scenarioAction', rule: 'throneScepter', label: '👑 王座大厅：记录补给“神秘权杖”' })
    }
    if (locCode === '53025' && (loc.doom || 0) > 0) {
      moves.push({ action: 'scenarioAction', rule: 'ancientHallFlipDoom', label: '🔄 古代石厅：将 1 个毁灭标记翻到线索面' })
      if (supplies.includes('compass') && state.scenarioFlags?.ancientHallCompassRound !== state.round) {
        moves.push({ action: 'scenarioAction', rule: 'ancientHallCompass', actions: 0, label: '🧭 古代石厅（免费）：用指南针将 1 个毁灭翻到线索面' })
      }
    }
    if (locCode === '53026' && supplies.includes('map') && (loc.clues || 0) === 0 && !state.scenarioFlags?.grandChamberMapped) {
      moves.push({ action: 'scenarioAction', rule: 'grandChamberMap', label: '🗺️ 华美石室：用地图消除复仇 1 并获得胜利 1' })
    }
    return moves
  },

  performAction(state, inv, move, api) {
    const loc = here(state, inv)
    if (move.rule === 'returnSearchWithTorches') {
      const deck = state.explorationDeck || []
      const top = deck.slice(-2).reverse()
      if (!top.length) return
      const kept = []
      let discardedOne = false
      for (const code of top) {
        const card = ALL_CARDS[code]
        const isHazard = card?.type === 'treachery' || card?.type === 'enemy'
        if (isHazard && !discardedOne) {
          discardedOne = true
          state.encounterDiscard.push(code)
          api.info?.(`🔥 火把弃掉了探索牌库中的「${card?.nameZh || code}」。`)
        } else kept.push(code)
      }
      const rest = deck.slice(0, Math.max(0, deck.length - 2))
      state.explorationDeck = shuffleWithRng([...rest, ...kept], () => api.random())
      return
    }
    if (move.rule === 'sealedPassageKey') {
      state.scenarioFlags.sealedPassageUsed = true
      api.place?.('chamberOfTime')
      prepareReturnChamber(state, api)
      const chamber = byCode(state, '53027')
      if (loc && chamber) {
        if (!loc.connections.includes(chamber.id)) loc.connections.push(chamber.id)
        if (!chamber.connections.includes(loc.id)) chamber.connections.push(loc.id)
      }
      if (state.actIndex === 0) api.advanceAct?.()
      return
    }
    if (move.rule === 'mosaicCanteen') {
      state.scenarioFlags.mosaicChamberUsed = true
      const target = (state.locations || []).find(l => (l.doom || 0) > 0)
      if (target) {
        target.doom = Math.max(0, target.doom - 1)
        api.info?.(`💧 彩砖石室：移除「${target.name}」上 1 个毁灭标记。`)
      }
      return
    }
    if (move.rule === 'throneScepter') {
      state.scenarioFlags.throneScepterUsed = true
      api.grantSupplies?.(inv.seat, ['mysteriousScepter'])
      api.info?.('👑 王座大厅：记录补给“神秘权杖”。')
      return
    }
    if (move.rule === 'ancientHallFlipDoom' || move.rule === 'ancientHallCompass') {
      if (move.rule === 'ancientHallCompass') state.scenarioFlags.ancientHallCompassRound = state.round
      if (loc && (loc.doom || 0) > 0) {
        loc.doom -= 1
        loc.clues = (loc.clues || 0) + 1
        api.info?.('🔄 古代石厅：1 个毁灭标记翻到线索面。')
      }
      return
    }
    if (move.rule === 'grandChamberMap') {
      state.scenarioFlags.grandChamberMapped = true
      if (loc) {
        loc.vengeance = 0
        loc.victory = 1
        api.info?.('🗺️ 华美石室失去复仇 1 并获得胜利 1。')
      }
      return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },

  resolution(state, key, events, api) {
    // 53023 王座大厅有毁灭时算入复仇；53018 预示者保留伤害记录。
    const harbinger = (state.enemies || []).find(e => original(e) === RETURN_HARBINGER)
    if (harbinger) {
      state.scenarioFlags ||= {}
      state.scenarioFlags.harbingerDamage = harbinger.damageTaken || 0
    }
    const result = baseBehavior.resolution(state, key, events, api)
    if (harbinger && state.campaign?.records) {
      state.campaign.records.theHarbingerIsAlive = true
      state.campaign.records.theHarbingerIsStillAlive = harbinger.damageTaken || 0
    }
    return result
  },
}
