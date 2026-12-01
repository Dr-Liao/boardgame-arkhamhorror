// 12158 大雨倾盆
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：bad_weather
// 卡面：显现-检定[agility](3)。你检定失败且每低于难度1点，你必须失去1个行动，或将你的1个线索放到你所在地点。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { failedBy } from '../../_shared.js'

const CODE = '12158'
const DIFFICULTY = 3

export default {
  code: CODE,
  scope: 'treachery',
  implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'agility', DIFFICULTY, result => {
      if (result.success) return
      const failures = failedBy(result, DIFFICULTY)
      for (let i = 0; i < failures; i += 1) {
        if (inv.defeated || inv.resigned) break
        const here = state.locations.find(location => location.id === inv.location)
        const options = []
        if (state.phase !== 'investigation' || inv.actionsLeft > 0) {
          options.push({ id: 'action', label: '失去 1 个行动' })
        }
        if (here && inv.clues > 0) {
          options.push({ id: 'clue', label: '将 1 个线索放到此地点' })
        }
        const answer = options.length > 1 ? api.choice({
          kind: 'effect', source: CODE, seat: inv.seat,
          prompt: `大雨倾盆：选择失败效果（剩余 ${failures - i} 次）。`, options,
        }) : options[0]?.id
        if (answer === 'action') api.loseActions(inv.seat, 1)
        if (answer === 'clue') api.addCluesToLocation(here.id, api.loseClues(inv.seat, 1))
      }
    })
    return false
  },
}
