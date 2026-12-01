// 12128 狂野冲动
// 归属：战役共用 · brethrenOfAsh（灰烬同袍会）
// 遭遇组：hallucinations
// 卡面：显现-检定[willpower](3)。你检定失败且每低于难度1点，你必须随机弃掉你1张手牌，或失去1资源。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { failedBy } from '../../../_shared.js'

const code = '12128'
const difficulty = 3

export default {
  code, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    const seat = inv.seat
    api.test(seat, 'willpower', difficulty, result => {
      if (result.success) return
      const count = failedBy(result, difficulty)
      for (let point = 0; point < count; point += 1) {
        const current = state.investigators[seat]
        if (current.defeated || current.resigned) break
        const options = []
        if (current.hand.some(handCode => !current.hiddenCards?.includes(handCode))) {
          options.push({ id: 'discard', label: '随机弃掉 1 张手牌' })
        }
        if (current.resources > 0) options.push({ id: 'resource', label: '失去 1 个资源' })
        if (!options.length) break
        const choice = options.length === 1 ? options[0].id : api.choose({
          kind: 'effect', source: code, seat, prompt: `狂野冲动：请选择（剩余 ${count - point} 次）。`,
          options,
        })
        if (choice === 'discard') api.discardRandom(seat, 1)
        if (choice === 'resource') api.loseResources(seat, 1)
      }
    }, 0, { type: 'encounter', code })
    return false
  },
}
