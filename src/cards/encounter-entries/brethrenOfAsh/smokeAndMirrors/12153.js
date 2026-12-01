// 12153 南区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action][action]：本地点的调查员抽取总计3张卡牌，由这些调查员选择分配。（团队每轮仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12153',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '花费 2 个行动：本地点的调查员合计抽取 3 张卡',
    cost: { action: 2 },
    limit: { scope: 'perRound', owner: 'group' },
    resolve: ({ state, inv, source, api }) => {
      const investigators = state.investigators.filter(other =>
        !other.defeated && !other.resigned && other.location === source.id)
      if (!investigators.length) return
      const drawn = new Map()
      const options = investigators.map(other => ({ id: String(other.seat), label: other.name }))
      for (let remaining = 3; remaining > 0; remaining -= 1) {
        const id = options.length === 1 ? options[0].id : api.choice({
          kind: 'target', source: '12153', seat: inv.seat,
          prompt: `选择下一位抽取卡牌的调查员（剩余 ${remaining} 张）。`, options,
        })
        const seat = Number(id)
        drawn.set(seat, (drawn.get(seat) || 0) + 1)
      }
      for (const [seat, amount] of drawn) api.drawCards(seat, amount)
    },
  }],
}
