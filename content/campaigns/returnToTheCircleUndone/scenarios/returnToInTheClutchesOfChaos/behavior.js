// 重返混沌魔掌 · 章节行为。
//
// 复用基础《混沌魔掌》行为，叠加重返差异：
//   1. 6 个阿卡姆街区均从 3 个版本（A / B / C，含 54050–54055）中随机抽 1 张入场、其余 2 张移出游戏；
//   2. 遭遇牌库按分支过滤时采用替换后的 `cityOfTheDamned` / `hexcraft`；
//   3. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/inTheClutchesOfChaos/behavior.js'
import { VARIANT, VARIANT_ACTS, PIPER } from '../../../theCircleUndone/scenarios/inTheClutchesOfChaos/definition.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, RETURN_LOCATION_TRIPLES, returnDeckCodesForVariant,
} from './definition.js'

function mix(state, helper, list) {
  if (helper?.shuffle && helper?.randomValue) return helper.shuffle([...list], () => helper.randomValue(state))
  return [...list]
}

function variantFor(state) {
  const records = state.campaign?.records || {}
  return records.anetteMasonIsPossessedByEvil ? VARIANT.music : VARIANT.secrets
}

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  overrides: {
    setupLocations(state, events, helper = {}) {
      const flags = (state.scenarioFlags ||= {})
      const variant = variantFor(state)
      flags.variant = variant.id
      state.acts = structuredClone(VARIANT_ACTS[variant.id])

      // 6 街区三选一（A / B / C），确保起始地点为被选中的南区版本。
      const chosen = RETURN_LOCATION_TRIPLES.map(triple => mix(state, helper, triple.ids)[0])
      const startId = chosen.find(id => id.startsWith('southside')) || 'southsideA'
      flags.startLocation = startId
      for (const investigator of state.investigators || []) investigator.location = startId

      const placed = [...new Set([...chosen, ...variant.placeLocations])]
      const removed = Object.keys(state.scenario.locations).filter(id => !placed.includes(id))
      flags.chosenLocations = placed
      flags.removedLocations = removed

      for (const id of placed) {
        const base = state.scenario.locations[id]
        base.connections = (base.connections || []).filter(conn => placed.includes(conn))
      }

      const count = Number(state.numInvestigators) || 2
      const plan = []
      const rounds = count === 4 ? 3 : count
      const perRound = count === 4 ? 3 : 2
      for (let i = 0; i < rounds; i++) plan.push(perRound)
      flags.setupBreachPlan = plan
      flags.incursionGuard = { round: state.round, phase: state.phase, ids: [] }
      flags.bossSpawned = null

      state.scenarioZones ||= {}
      state.scenarioZones.setAside = [PIPER]
      state.scenarioZones.removed = removed
        .map(id => state.scenario.locations[id]?.originalCode)
        .filter(Boolean)
      return placed
    },

    modifyDeck(state, deck) {
      const variantId = state.scenarioFlags?.variant || variantFor(state).id
      const allowed = new Set(returnDeckCodesForVariant(variantId))
      return deck.filter(code => allowed.has(code))
    },
  },
})
