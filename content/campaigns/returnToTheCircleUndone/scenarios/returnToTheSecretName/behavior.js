// 重返隐秘之名 · 章节行为。
//
// 复用基础《隐秘之名》行为，叠加重返差异：
//   1. 10 张非遗址「未知地点」池（原版 6 张 + 重返 4 张：拉莱耶神庙/普莱斯庄园/第九区/埃勃拉图书馆）
//      随机移出 4 张，剩余 6 张按 3+巫宅遗址（底）/ 3（顶）组成 7 张未知地点牌库；
//   2. 第九区（54032）闹鬼脚本 `the9thWardHaunted`（本轮不能离开、回合期间隐藏值 -1）；
//   3. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/theSecretName/behavior.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ALL_UNKNOWN_PLACES,
} from './definition.js'

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  overrides: {
    setupLocations(state, events, helper = {}) {
      const placed = baseBehavior.setupLocations(state, events, helper)
      const random = typeof helper.randomValue === 'function' ? () => helper.randomValue(state) : () => 0.5
      const shuffle = typeof helper.shuffle === 'function'
        ? list => helper.shuffle([...list], random)
        : list => [...list]

      // 10 张非遗址未知地点混洗 → 移出 4 张，留 6 张与巫宅遗址组 7 张牌库。
      const pool = shuffle([...ALL_UNKNOWN_PLACES])
      const removedIds = pool.slice(0, 4)
      const kept = pool.slice(4)
      const bottom = shuffle(['witchHouseRuins', ...kept.slice(0, 3)])
      const top = shuffle(kept.slice(3))
      state.extraLocationDecks ||= {}
      state.extraLocationDecks.unknownPlaces = { deck: [...bottom, ...top], discard: [] }
      state.scenarioZones ||= {}
      state.scenarioZones.removed = removedIds
        .map(id => state.scenario?.locations?.[id]?.originalCode)
        .filter(Boolean)
      state.scenarioFlags ||= {}
      state.scenarioFlags.removedUnknownPlaces = removedIds
      return placed
    },

    hauntedScript(state, inv, location, clause, api) {
      if (clause?.id === 'the9thWardHaunted') {
        state.scenarioFlags ||= {}
        state.scenarioFlags.the9thWardLockedRound = Number(state.round || 1)
        state.scenarioFlags.the9thWardLockedSeat = inv.seat
        api?.info?.('🌫️ 第九区（闹鬼）：本轮不能离开第九区，且回合期间第九区隐藏值 -1。')
        return true
      }
      return baseBehavior.hauntedScript?.(state, inv, location, clause, api)
    },

    moveError(state, inv, destLoc) {
      const flags = state.scenarioFlags || {}
      if (inv?.location === 'the9thWard'
        && flags.the9thWardLockedSeat === inv.seat
        && Number(flags.the9thWardLockedRound) === Number(state.round || 1)) {
        return '第九区（闹鬼）：本轮不能离开第九区。'
      }
      return baseBehavior.moveError?.(state, inv, destLoc)
    },
  },
})
