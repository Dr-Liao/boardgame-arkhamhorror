// 重返时间倒流 · 章节行为。
//
// 复用基础 `turnBackTime` 规则，落实 53066 的全部重返差异：
//   1. 探索牌库初始仅含 7 处新版遗迹地点（53020–53026），不含诡计；
//   2. 新版探索规则：每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 9 处新版遗迹地点（53019–53027）与 3 张放一边的蝮蛇（04078）、新版预示者（53018）；
//   4. 接入剧毒仇恨（53078–53080）与时间猎手（53076–53077）共享钩子。
import { behavior as baseBehavior } from '../../../theForgottenAge/scenarios/turnBackTime/behavior.js'
import {
  CHAMBER_OF_TIME, EXPLORATION_LOCATIONS, PIT_VIPER, RELIC_OF_AGES, RETURN_HARBINGER, YIG,
} from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, syncSymbolConnections,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const byCode = (state, code) => (state.locations || []).find(loc => original(loc) === code)

function takeFromSetAside(state, code) {
  const list = state.scenarioZones?.setAside
  if (!Array.isArray(list)) return false
  const idx = list.indexOf(code)
  if (idx < 0) return false
  list.splice(idx, 1)
  return true
}

function prepareReturnChamber(state, loc, api) {
  if (!loc || original(loc) !== '53027') return false
  state.scenarioFlags ||= {}
  if (state.scenarioFlags.chamberOfTimePrepared) return false
  state.scenarioFlags.chamberOfTimePrepared = true
  takeFromSetAside(state, RELIC_OF_AGES)
  if (api?.moveRelicOfAges) api.moveRelicOfAges({ code: RELIC_OF_AGES, location: loc.id })
  else state.relicOfAges = { code: RELIC_OF_AGES, location: loc.id, seat: null }
  loc.doom = (loc.doom || 0) + 1
  api?.info?.(`🏺 新版「${loc.name}」入场：古代遗物（重拾往昔）已附属到此地点并放置 1 点毁灭。`)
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
  id: 'returnToTurnBackTime',
  introduction: returnToTfaIntroduction('turnBackTime'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const placed = baseBehavior.setupLocations(state, events, helper)
    const plan = setupPlan(state, helper)
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioZones ||= {}
    state.scenarioZones.removed = ['04060', '04062', '04063', '04064', '04065', '04066', '04067', '04068']
    state.scenarioZones.explorationLocations = [...plan.locations]
    state.scenarioZones.setAsideLocations = [CHAMBER_OF_TIME]
    state.scenarioZones.setAside = [
      ...(state.scenarioZones.setAside || []).map(c => (c === '04062' ? RETURN_HARBINGER : c)),
      PIT_VIPER, PIT_VIPER, PIT_VIPER,
    ]
    state.scenarioFlags ||= {}
    state.scenarioFlags.returnExplorationRule = true
    state.scenarioFlags.returnExplorationShuffles = 0
    return placed
  },

  afterExplore(state, inv, context) {
    syncSymbolConnections(state)
    const api = context?.runtime
    inv.tfaExploredThisTurn = true
    if (context?.kind === 'location') {
      if (context.code === 'ancientHall') {
        const hall = byCode(state, '53025')
        if (hall && !hall.returnDoomInitialized) {
          hall.returnDoomInitialized = true
          hall.doom = (hall.doom || 0) + (state.numInvestigators || 1)
        }
      }
      if (context.code === 'snakePit') {
        const count = Math.min(3, state.numInvestigators || 1)
        for (let i = 0; i < count; i++) {
          if (takeFromSetAside(state, PIT_VIPER)) api?.spawn?.(PIT_VIPER, 'snakePit')
        }
      }
      if (context.code === 'chamberOfTime') {
        prepareReturnChamber(state, byCode(state, '53027'), api)
      }
    }
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  locationRevealed(state, loc, api) {
    if (original(loc) === '53027') prepareReturnChamber(state, loc, api)
    if (original(loc) === '53025' && !loc.returnDoomInitialized) {
      loc.returnDoomInitialized = true
      loc.doom = (loc.doom || 0) + (state.numInvestigators || 1)
    }
    baseBehavior.locationRevealed?.(state, loc, api)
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
    baseBehavior.roundEnded?.(state, api)
    returnTfaEncounterHooks.roundEndedCommon(state, api)
  },
}
