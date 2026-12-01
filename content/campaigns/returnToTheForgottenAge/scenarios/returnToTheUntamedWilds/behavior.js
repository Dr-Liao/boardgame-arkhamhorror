// 重返荒莽密林 · 章节行为。
//
// 复用基础 `theUntamedWilds` 完整行为，落实 53016 的四项重返差异：
//   1. 4 对雨林地点按连接符号各随机保留 1 张，与河流峡谷组成 5 张纯地点探索牌库（不含诡计）；
//   2. 新版探索规则：每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 探险营地（04050）的「检查补给品（地图）」能力可在任意地点使用；
//   4. 接入重返雨林地点（53067–53070）与厄运远征（53074–53075）行为钩子。
import { behavior as baseBehavior } from '../../../theForgottenAge/scenarios/theUntamedWilds/behavior.js'
import { locationRuleFor } from '../../../../../src/cards/card-rules.js'
import { scenario as baseScenario } from '../../../theForgottenAge/scenarios/theUntamedWilds/definition.js'
import {
  RAINFOREST_PAIRS, mixWithHelper, sampleOne, returnTfaEncounterHooks, returnToTfaIntroduction,
} from '../../scenario-utils.js'

const AGENTS_OF_YIG = Object.values(baseScenario.agentSets || {}).flat()

export function setupPlan(state, helper = {}) {
  const chosen = []
  const removed = []
  for (const pair of RAINFOREST_PAIRS) {
    const picked = sampleOne(state, helper, pair)
    chosen.push(picked.chosen)
    removed.push(...picked.removed)
  }
  const locations = [...chosen, 'riverCanyon']
  return {
    explorationDeck: mixWithHelper(state, helper, locations),
    locations,
    treacheries: [],
    removed,
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToTheUntamedWilds',
  introduction: returnToTfaIntroduction('theUntamedWilds'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const plan = setupPlan(state, helper)
    state.scenarioZones ||= {}
    state.scenarioZones.setAside = [
      '04051', '04052', '04053', '04074', '04075', '04102', '04102', '04102', '04102',
      ...AGENTS_OF_YIG,
    ]
    state.scenarioZones.removed = [...plan.removed]
    state.scenarioZones.explorationLocations = [...plan.locations]
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioFlags ||= {}
    state.scenarioFlags.ichtacaSpawned = false
    state.scenarioFlags.returnExplorationRule = true
    state.scenarioFlags.returnExplorationShuffles = 0
    return ['expeditionCamp']
  },

  afterExplore(state, inv, context) {
    baseBehavior.afterExplore(state, inv, context)
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  cluesRemoved(state, loc, amount, api) {
    baseBehavior.cluesRemoved?.(state, loc, amount, api)
    returnTfaEncounterHooks.cluesRemovedCommon(state, loc, amount, api)
  },

  afterTest(state, inv, result, api) {
    baseBehavior.afterTest(state, inv, result, api)
    returnTfaEncounterHooks.afterTestCommon(state, inv, result, api)
  },

  locationShroudModifier(state, loc, inv) {
    return (baseBehavior.locationShroudModifier?.(state, loc, inv) || 0)
      + returnTfaEncounterHooks.locationShroudModifier(state, loc, inv)
  },

  enemyDamageAllowed(state, enemy, source, seat) {
    if (!returnTfaEncounterHooks.enemyDamageAllowed(state, enemy)) return false
    return baseBehavior.enemyDamageAllowed?.(state, enemy, source, seat) !== false
  },

  resolveEncounter(state, inv, t, api, context) {
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  actions(state, inv) {
    const moves = baseBehavior.actions(state, inv)
    // 53016b：探险营地（04050）的「检查补给品（地图）」能力可以在任意地点使用。
    if (inv.location !== 'expeditionCamp' && !moves.some(m => m.rule === 'mapSupplies')) {
      const supplies = state.campaign?.supplies?.[inv.seat] || inv.supplies || []
      if (supplies.includes('map')) {
        moves.push({ action: 'scenarioAction', rule: 'mapSupplies', label: '🗺️ 检查补给：用地图查看探索牌库顶 3 张（任意地点可用）' })
      }
    }
    return moves
  },

  performAction(state, inv, move, api) {
    if (move.rule === 'mapSupplies') {
      if (locationRuleFor('04050')?.performAction?.(state, inv, move, api)) return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },
}
