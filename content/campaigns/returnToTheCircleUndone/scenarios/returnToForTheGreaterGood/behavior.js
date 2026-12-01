// 重返崇高利益 · 章节行为。
//
// 复用基础《崇高利益》行为，叠加重返差异：
//   1. 两版休息室（05210 / 54043）随机二选一入场，另一张移出游戏；
//   2. 遗物储藏室（54044）与隐秘档案室（54045）加入放在一边区域；
//   3. 附加规则 54042b：场景 3a 目标可选、溢出钥匙改用未使用（+/-）混乱标记并于结局计入胜利点；
//   4. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/forTheGreaterGood/behavior.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, LOUNGE_RETURN, RELIC_STORAGE, SHROUDED_ARCHIVE,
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
      const useReturnLounge = random() >= 0.5
      const chosenLounge = useReturnLounge ? 'loungeReturn' : 'lounge'
      const removedLoungeCode = useReturnLounge ? '05210' : LOUNGE_RETURN

      const nextPlaced = placed.map(id => (id === 'lounge' ? chosenLounge : id))
      const zones = (state.scenarioZones ||= {})
      zones.setAside = [...new Set([...(zones.setAside || []), RELIC_STORAGE, SHROUDED_ARCHIVE])]
      zones.removed = [...new Set([...(zones.removed || []), removedLoungeCode])]

      state.scenarioFlags ||= {}
      state.scenarioFlags.chosenLounge = chosenLounge
      state.scenarioFlags.actThreeObjectiveOptional = true
      state.scenarioFlags.overflowKeyRule = true
      state.scenarioFlags.overflowKeysHeld = []
      return nextPlaced
    },

    resolution(state, key, events, api) {
      const overflow = state.scenarioFlags?.overflowKeysHeld || []
      if (overflow.length) {
        state.victoryDisplay ||= []
        overflow.forEach((token, idx) => {
          state.victoryDisplay.push({
            id: `overflow-key:${idx}:${token}`,
            code: REFERENCE_CODE,
            name: `溢出混乱标记钥匙（${token}）`,
            victory: 1,
          })
        })
      }
      return baseBehavior.resolution?.(state, key, events, api)
    },
  },
})
