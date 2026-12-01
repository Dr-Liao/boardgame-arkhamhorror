// 重返巫异时刻 · 章节行为。
//
// 复用基础《巫异时刻》完整行为（含安娜·卡斯洛引言分支、8 张固定战役占卜表、面前地点规则、
// 结局 1–5 写入与遗留记忆），叠加重返差异：
//   1. 从 9 张女巫作祟之林中随机选择 5 张分配到调查员面前，其余 4 张移出游戏；
//   2. 阿卡姆密林移除静谧空地（01155），把 54021–54023 放一边；
//   3. 双版本场景 4（05056 + 54018）：推进至场景 4 时同时启用两张卡的文本，
//      若女巫圆环上有超过 `1 * numInvestigators` 个横置女巫敌人且花费线索，触发 54018 → 结局 5；
//   4. 剧情塔罗衔接：保留安娜引言与 8 张战役占卜并桥接到通用塔罗占卜系统（`storyTarotRole: 'witchingHour'`）。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/theWitchingHour/behavior.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, RETURN_ACT_FOUR, RETURN_WOODS, RETURN_ARKHAM_WOODS,
} from './definition.js'

const isWitchEnemy = enemy => {
  const traits = ALL_CARDS[enemy?.originalCode || enemy?.code]?.traits || enemy?.traits || []
  return traits.some(t => String(t).toLowerCase() === 'witch')
}

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'witchingHour',
  overrides: {
    setupLocations(state, events, helper = {}) {
      const random = typeof helper.randomValue === 'function' ? () => helper.randomValue(state) : () => 0.5
      const shuffle = typeof helper.shuffle === 'function'
        ? list => helper.shuffle([...list], random)
        : list => [...list]

      const allWoods = shuffle(RETURN_WOODS.map(entry => entry.id))
      const placed = allWoods.slice(0, 5)
      const removed = allWoods.slice(5)
      const seats = (state.investigators || []).map(inv => inv.seat)
      const flags = (state.scenarioFlags ||= {})
      flags.frontOf = {}
      const frontsBySeat = new Map(seats.map(seat => [seat, []]))
      placed.forEach((id, index) => {
        const seat = seats[index % Math.max(1, seats.length)]
        flags.frontOf[id] = seat
        frontsBySeat.get(seat)?.push(id)
      })
      for (const inv of state.investigators || []) {
        const fronts = frontsBySeat.get(inv.seat) || []
        if (fronts.length) inv.location = fronts[Math.min(fronts.length - 1, Math.floor(random() * fronts.length))]
      }
      const zones = (state.scenarioZones ||= {})
      zones.setAside = [
        '05057', '05088', '01179', '01180', '01180', '01180',
        '05089', '05089', '05089',
        ...RETURN_ARKHAM_WOODS.map(entry => entry.code),
        '05055b',
      ]
      zones.removed = [
        '01155',
        ...removed.map(id => RETURN_WOODS.find(entry => entry.id === id)?.code).filter(Boolean),
      ]
      flags.frontsUnlocked = false
      flags.mineSwapRound = 0
      flags.lonelyTreeRound = 0
      flags.barnRedirect = null
      flags.dualActFourCodes = ['05056', RETURN_ACT_FOUR]
      // 仅前 4 幕放进主序列，54018 与 05056 合并为双场景 4 运行态。
      if (Array.isArray(state.acts) && state.acts.length > 4) {
        state.acts = state.acts.slice(0, 4)
      }
      return placed
    },

    actions(state, inv) {
      const moves = baseBehavior.actions ? baseBehavior.actions(state, inv) : []
      // 双场景 4（54018）：女巫圆环上有 > 1*人数 个横置女巫敌人时，可共同花费线索进入结局 5。
      if ((state.actIndex ?? 0) === 3 && inv?.location === 'witchesCircle') {
        const exhaustedWitches = (state.enemies || []).filter(e =>
          !e.defeated && e.location === 'witchesCircle' && e.exhausted && isWitchEnemy(e))
        const required = Math.max(1, state.numInvestigators || 1)
        const circleClues = (state.investigators || [])
          .filter(p => !p.defeated && !p.resigned && p.location === 'witchesCircle')
          .reduce((sum, p) => sum + Number(p.clues || 0), 0)
        if (exhaustedWitches.length > required && circleClues >= required) {
          moves.push({
            action: 'scenarioAction',
            rule: 'returnActFourPeacefulAdvance',
            actions: 0,
            label: `🌙 未毁之环（54018）：花费 ${required} 个线索与女巫沟通（→结局 5）`,
          })
        }
      }
      return moves
    },

    performAction(state, inv, move, api) {
      if (move.rule === 'returnActFourPeacefulAdvance') {
        const required = Math.max(1, state.numInvestigators || 1)
        api?.payClues?.(required)
        api?.info?.('🌙 调查员通过新版场景 4（54018）与女巫达成理解，进入结局 5。')
        api?.finish?.('resolution5')
        return
      }
      return baseBehavior.performAction(state, inv, move, api)
    },
  },
})
