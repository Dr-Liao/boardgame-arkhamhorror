const CODE = '12189'

export default {
  code: CODE, scope: 'enemy', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'enemyRoundEnd', label: '轮末：在最近的无毁灭敌人上放置 1 个毁灭标记',
    criteria: ({ source, context }) => context.enemy?.id === source.id,
    resolve({ state, inv, source, api }) {
      const eligible = state.enemies.filter(enemy => enemy.location != null && !enemy.defeated
        && !enemy.removedFromGame && !enemy.doom)
      const locations = api.mechanics.map.nearest(source.location,
        location => eligible.some(enemy => enemy.location === location.id))
      const nearest = eligible.filter(enemy => locations.includes(enemy.location))
      if (!nearest.length) return
      const chosen = nearest.length === 1 ? nearest[0].id : api.choose({
        kind: 'enemy', source: CODE, seat: inv.seat,
        prompt: '选择一名同样近的无毁灭敌人。',
        options: nearest.map(enemy => ({ id: enemy.id, label: enemy.name })),
      })
      const target = nearest.find(enemy => enemy.id === chosen)
      if (target) api.doomOn(target, 1)
    },
  }],
}
