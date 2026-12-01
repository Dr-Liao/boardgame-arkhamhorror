// 12165 交火
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：gangs_of_arkham
// 卡面：显现-检定[agility](3)。如果你检定失败，你所在地点的每位调查员受到1点伤害。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12165',
  scope: 'treachery',
  implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'agility', 3, result => {
      if (result.success) return
      const affected = state.investigators.filter(other =>
        !other.defeated && !other.resigned && other.location === inv.location)
      for (const other of affected) api.damage(other.seat, 1)
    })
    return false
  },
}
