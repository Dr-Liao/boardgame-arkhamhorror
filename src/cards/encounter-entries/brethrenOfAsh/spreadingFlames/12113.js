// 12113 朋友的房间
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：spreading_flames
// 卡面：[action]：交战。选择连接地点的一个敌人。该敌人移动到本地点并于你交战。本行动不会引起趁乱攻击。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12113'
const candidates = (state, source) => state.enemies.filter(enemy =>
  (source.connections || []).includes(enemy.location) && !enemy.massive && !enemy.enemyLocation
  && !enemy.hostId && !enemy.partOf)

export default {
  code, scope: 'location', implemented: true,
  abilities: [{
    kind: 'action', actionKind: 'engage', cost: { action: 1 }, noOpportunityAttack: true,
    label: '使连接地点的一名敌人移动到此处并与你交战',
    criteria: ({ state, source, helpers }) =>
      !helpers.capabilityBlocked('engage') && candidates(state, source).length > 0,
    prepay: ({ state, inv, source, api }) => {
      const enemies = candidates(state, source).filter(enemy => api.canMoveEnemyTo(enemy, source.id))
      if (!enemies.length) return false
      return enemies.length === 1 ? enemies[0].id : api.choice({
        kind: 'enemy', source: code, seat: inv.seat, prompt: '选择要引到朋友房间交战的敌人。',
        options: enemies.map(enemy => ({ id: enemy.id, label: enemy.name })),
      })
    },
    resolve: ({ state, inv, source, context, api }) => {
      const enemy = candidates(state, source).find(item => item.id === context.prepaid)
      if (!enemy) return
      const result = api.moveEnemy(enemy, source.id, { cause: 'effect', skipAutoEngage: true })
      if (result?.moved && state.enemies.includes(enemy) && enemy.location === source.id) {
        api.engage(enemy, inv.seat)
      }
    },
  }],
}
