// 12131 突变！
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：mad_science
// 卡面：显现-检定[willpower](2)。如果你所在地点有敌人，本次检定难度+2。如果你检定失败，你必须受到2点伤害，或你所在地点的每位调查员受到1点恐惧。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12131'

export default {
  code, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    const seat = inv.seat
    const difficulty = state.enemies.some(enemy => enemy.location === inv.location) ? 4 : 2
    api.test(seat, 'willpower', difficulty, result => {
      if (result.success) return
      const location = state.investigators[seat].location
      const choice = api.choose({
        kind: 'effect', source: code, seat, prompt: '突变！选择一项。',
        options: [
          { id: 'damage', label: '受到 2 点伤害' },
          { id: 'horror', label: '所在地点的每位调查员受到 1 点恐惧' },
        ],
      })
      if (choice === 'damage') api.damage(seat, 2)
      if (choice === 'horror') {
        const investigators = state.investigators.filter(other =>
          !other.defeated && !other.resigned && other.location === location)
        for (const other of investigators) api.horror(other.seat, 1)
      }
    }, 0, { type: 'encounter', code })
    return false
  },
}
