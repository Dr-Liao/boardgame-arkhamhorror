// 重返幽嘶深渊 · 章节行为。
//
// 复用基础 `theDepthsOfYoth` 规则，落实 53059 与 53060 差异：
//   1. 布置建立探索牌库后洗入「幽嘶险境」（53060），每层探索牌库为 5 地点 + 53060；
//   2. 场景 1b 重建探索牌库时重新搜索所有区域找出 53060 并洗入新探索牌库；
//   3. 53060 幽嘶险境显现：险境二选一——放一边（本次探索失败），或放一边并承受等于当前深度等级的伤害/恐惧后继续探索；
//   4. 瓦卢西亚的预示者改用新版 53018（沉睡者归来），接入剧毒仇恨与厄运远征钩子。
import {
  behavior as baseBehavior, setupPlan as baseSetupPlan, harbingerStartingDamage,
} from '../../../theForgottenAge/scenarios/theDepthsOfYoth/behavior.js'
import { PERILS_OF_YOTH, PIT_WARDEN, RETURN_HARBINGER, YIG, agendaCodesFor } from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, shuffleWithRng,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const depthOf = state => Math.max(1, Number(state.scenarioFlags?.depthLevel || 1))

function shufflePerilsIntoExploration(state, helperOrApi) {
  for (const pile of [state.encounterDeck, state.encounterDiscard, state.scenarioZones?.setAside]) {
    if (!Array.isArray(pile)) continue
    const idx = pile.indexOf(PERILS_OF_YOTH)
    if (idx >= 0) pile.splice(idx, 1)
  }
  state.explorationDeck ||= []
  if (!state.explorationDeck.includes(PERILS_OF_YOTH)) {
    state.explorationDeck.push(PERILS_OF_YOTH)
  }
  state.explorationDeck = mixWithHelper(state, helperOrApi, state.explorationDeck)
}

export function setupPlan(state, helper = {}) {
  const base = baseSetupPlan(state, helper)
  return {
    ...base,
    explorationDeck: mixWithHelper(state, helper, [...base.explorationDeck, PERILS_OF_YOTH]),
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToTheDepthsOfYoth',
  introduction: returnToTfaIntroduction('theDepthsOfYoth'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const placed = baseBehavior.setupLocations(state, events, helper)
    shufflePerilsIntoExploration(state, helper)
    state.scenarioFlags ||= {}
    state.scenarioFlags.perilsOfYothActive = true
    return placed
  },

  setupEnemies(state, events, helper = {}) {
    baseBehavior.setupEnemies(state, events, helper)
    const zones = (state.scenarioZones ||= {})
    // 将追击区或放一边的原版 04062 替换为新版 53018 预示者。
    if (Array.isArray(zones.pursuit)) {
      for (const entry of zones.pursuit) {
        if (entry?.code === '04062') entry.code = RETURN_HARBINGER
      }
    }
    if (zones.harbingerAside?.code === '04062') {
      zones.harbingerAside.code = RETURN_HARBINGER
    }
    const harbingerDamage = harbingerStartingDamage(state)
    const fury = Number(state.campaign?.records?.yigsFury || 0)
    const agendaCodes = agendaCodesFor(fury)
    if (harbingerDamage === 0 && !zones.setAside?.includes(RETURN_HARBINGER)
      && agendaCodes[0] !== '04282' && agendaCodes[0] !== '04283') {
      zones.setAside ||= []
      zones.setAside.push(RETURN_HARBINGER)
    }
  },

  actReveal(state, act, api) {
    baseBehavior.actReveal(state, act, api)
    // 53059b：场景 1b 创建新探索牌库后，查找所有区域将 53060 幽嘶险境重新洗入探索牌库。
    if (original(act) === '04285') {
      shufflePerilsIntoExploration(state, api)
      api?.info?.('🕳️ 幽嘶险境（53060）已重新洗入新探索牌库。')
    }
  },

  resolveEncounter(state, inv, t, api, context) {
    if (original(t) === PERILS_OF_YOTH) {
      const depth = depthOf(state)
      state.scenarioZones ||= {}
      state.scenarioZones.setAside ||= []
      if (!state.scenarioZones.setAside.includes(PERILS_OF_YOTH)) {
        state.scenarioZones.setAside.push(PERILS_OF_YOTH)
      }
      const choice = typeof api.choose === 'function' ? api.choose({
        kind: 'treachery', source: PERILS_OF_YOTH, seat: inv.seat, peril: true,
        prompt: `幽嘶险境（当前深度 ${depth}）：选择令本次探索失败，或承受 ${depth} 点伤害/恐惧并继续探索。`,
        options: [
          { id: 'fail', label: '将幽嘶险境放在一边（本次探索失败）' },
          { id: 'damage', label: `承受 ${depth} 点伤害并继续探索` },
          { id: 'horror', label: `承受 ${depth} 点恐惧并继续探索` },
        ],
      }) : 'fail'
      if (choice === 'damage') {
        api.damage?.(inv.seat, depth)
        api.resumeExplore?.(inv.seat)
      } else if (choice === 'horror') {
        api.horror?.(inv.seat, depth)
        api.resumeExplore?.(inv.seat)
      } else {
        api.info?.('🕳️ 幽嘶险境放在一边，本次探索失败。')
      }
      return true
    }
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  afterExplore(state, inv, context) {
    baseBehavior.afterExplore(state, inv, context)
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: false })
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

  resolution(state, key, events, api) {
    const harbinger = (state.enemies || []).find(e => original(e) === RETURN_HARBINGER)
    const result = baseBehavior.resolution(state, key, events, api)
    if (harbinger && state.campaign?.records) {
      state.campaign.records.theHarbingerIsAlive = true
      state.campaign.records.theHarbingerIsStillAlive = harbinger.damageTaken || 0
    }
    return result
  },
}
