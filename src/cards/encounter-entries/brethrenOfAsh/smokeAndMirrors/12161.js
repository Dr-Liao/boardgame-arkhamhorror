// 12161 障眼诱饵
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：dead_ends
// 卡面：显现-检定[intellect](2)。如果你控制至少2个线索，本次检定难度+2。如果你检定失败，受到1点恐惧并将你的1个线索放到你所在地点。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12161',
  scope: 'treachery',
  implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'intellect', inv.clues >= 2 ? 4 : 2, result => {
      if (result.success) return
      api.horror(inv.seat, 1)
      const here = state.locations.find(location => location.id === inv.location)
      if (here && inv.clues > 0) {
        api.addCluesToLocation(here.id, api.loseClues(inv.seat, 1))
      }
    })
    return false
  },
}
