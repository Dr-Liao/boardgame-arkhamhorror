// 12126 禁忌秘密
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：eldritch_lore
// 卡面：显现-如果你没有线索，[禁忌秘密]获得涌动。否则，检定[intellect](3)。你检定失败且每低于难度1点，你必须将你的1个线索放到你所在地点，或受到1点恐惧。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { failedBy } from '../../_shared.js'

const code = '12126'
const difficulty = 3

export default {
  code, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    if (!inv.clues) return { gainSurge: true }
    const seat = inv.seat
    api.test(seat, 'intellect', difficulty, result => {
      if (result.success) return
      const count = failedBy(result, difficulty)
      for (let point = 0; point < count; point += 1) {
        const current = state.investigators[seat]
        if (current.defeated || current.resigned) break
        const choice = current.clues > 0 ? api.choose({
          kind: 'effect', source: code, seat, prompt: `禁忌秘密：请选择（剩余 ${count - point} 次）。`,
          options: [
            { id: 'clue', label: '将自己的 1 个线索放到所在地点' },
            { id: 'horror', label: '受到 1 点恐惧' },
          ],
        }) : 'horror'
        if (choice === 'clue') {
          const amount = api.loseClues(seat, 1)
          if (amount) api.addCluesToLocation(current.location, amount)
        } else {
          api.horror(seat, 1)
        }
      }
    }, 0, { type: 'encounter', code })
    return false
  },
}
