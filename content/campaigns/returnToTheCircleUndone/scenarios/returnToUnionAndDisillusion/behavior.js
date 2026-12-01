// 重返聚合幻灭 · 章节行为。
//
// 复用基础《聚合幻灭》行为，叠加重返差异：
//   1. 支持秘社且「伊琳加入了调查员」时，使用新版场景 3a「迷雾彼端（版本五）」（54047）+
//      场景 4「咒缚仪式」（05247）；54047 背面揭示灵怪陷阱、移动未访之岛调查员并生成带 2/人伤害的安妮特；
//   2. 火盆附魔（54048）：放在密谋牌库旁，使地点上的阵法行动检定难度 +2；
//   3. 附加规则 54046b：看守人的攫噬不横置幽灵看守人；
//   4. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/unionAndDisillusion/behavior.js'
import { ISLE_CODES, ANETTE_MASON } from '../../../theCircleUndone/scenarios/unionAndDisillusion/definition.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ACT_BEYOND_V5, BRAZIER_ENCHANTMENT, RETURN_ACT_DECK_V5,
} from './definition.js'

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  watchersGraspNoExhaust: true,
  overrides: {
    preScenarioSetup(state, events, api) {
      baseBehavior.preScenarioSetup?.(state, events, api)
      const records = state.campaign?.records || {}
      if (records.theInvestigatorsSidedWithTheLodge && records.erynnJoinedTheInvestigators) {
        if (Array.isArray(state.acts)) {
          state.acts[2] = structuredClone(RETURN_ACT_DECK_V5[2])
          state.acts[3] = structuredClone(RETURN_ACT_DECK_V5[3])
        }
        state.scenarioFlags ||= {}
        state.scenarioFlags.actVersion = 'v5'
        api?.info?.('🔥 调查员支持秘社且伊琳加入了调查员：启用场景 3a「迷雾彼端（版本五）」（54047）。')
      }
    },

    actReveal(state, act, api) {
      if ((act?.originalCode || act?.code) === ACT_BEYOND_V5) {
        // 54047b：揭示灵怪陷阱、将位于未访之岛地点的每位调查员移至灵怪陷阱，并生成带 2/人伤害的安妮特。
        if (!state.locations?.some(loc => loc.id === 'geistTrap')) api?.place?.('geistTrap')
        api?.reveal?.('geistTrap')
        for (const inv of state.investigators || []) {
          if (inv.defeated || inv.resigned) continue
          const loc = (state.locations || []).find(item => item.id === inv.location)
          if (loc && ISLE_CODES.includes(loc.originalCode || loc.code)) {
            api?.moveInvestigator?.(inv.seat, 'geistTrap')
          }
        }
        const aside = state.scenarioZones?.setAside || []
        const idx = aside.indexOf(ANETTE_MASON)
        if (idx >= 0) aside.splice(idx, 1)
        const anette = api?.spawn?.(ANETTE_MASON, 'geistTrap')
        if (anette) {
          anette.damageTaken = Number(anette.damageTaken || 0) + 2 * Math.max(1, Number(state.numInvestigators || 1))
          api?.info?.(`🧙 安妮特·梅森生成于灵怪陷阱，带有 ${anette.damageTaken} 点伤害。`)
        }
        return true
      }
      return baseBehavior.actReveal?.(state, act, api)
    },

    resolveEncounter(state, inv, treachery, api) {
      if ((treachery?.originalCode || treachery?.code) === BRAZIER_ENCHANTMENT) {
        state.scenarioZones ||= {}
        state.scenarioZones.agendaAside ||= []
        state.scenarioZones.agendaAside.push({
          id: `brazierEnchantment:${state.scenarioZones.agendaAside.length + 1}`,
          code: BRAZIER_ENCHANTMENT,
          originalCode: BRAZIER_ENCHANTMENT,
          name: '火盆附魔',
        })
        api?.info?.('🔥 「火盆附魔」（54048）放置于密谋牌库旁：地点阵法行动难度 +2。')
        return { placed: true }
      }
      return baseBehavior.resolveEncounter?.(state, inv, treachery, api)
    },
  },
})
