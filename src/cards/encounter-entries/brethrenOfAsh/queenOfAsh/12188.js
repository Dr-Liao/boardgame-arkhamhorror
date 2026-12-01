export default {
  code: '12188', scope: 'enemy', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'enemySpawn', label: '入场后：在自身放置 1 个毁灭标记',
    criteria: ({ source, context }) => context.enemy?.id === source.id,
    resolve: ({ source, api }) => api.doomOn(source, 1),
  }],
}
