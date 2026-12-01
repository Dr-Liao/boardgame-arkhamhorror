// 12163 空中追击
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：flying_terrors
// 卡面：涌动。
// 卡面：显现-最近的非[[精英]]敌人向你的地点移动一次。如果其与调查员交战，其立即进行一次攻击。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const CODE = '12163'

export default {
  code: CODE,
  scope: 'treachery',
  implemented: true,
  encounterResolve(state, inv, card, api) {
    const candidates = api.nearestEnemies(inv, { predicate: enemy => !enemy.elite })
    if (!candidates.length) return false
    const id = candidates.length === 1 ? candidates[0].id : api.choice({
      kind: 'enemy', source: CODE, seat: state.campaign?.leadSeat ?? inv.seat,
      prompt: '空中追击：选择一名距离最近的非精英敌人。',
      options: candidates.map(enemy => ({ id: enemy.id, label: enemy.name })),
    })
    const enemy = candidates.find(candidate => candidate.id === id)
    if (!enemy || !api.moveEnemyToward(enemy, inv.location, { source: CODE })?.moved) return false
    const target = state.investigators[enemy.engagedSeat]
    if (state.enemies.includes(enemy) && target && !target.defeated && !target.resigned) {
      api.attack(enemy, target)
    }
    return false
  },
}
