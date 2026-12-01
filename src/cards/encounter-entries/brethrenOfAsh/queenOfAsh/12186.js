export default {
  code: '12186', scope: 'location', implemented: true,
  abilities: [{
    kind: 'reaction', trigger: 'turnEnded', label: '在此结束回合：获得 1 个资源',
    criteria: ({ inv, source, context, helpers }) => context.seat === inv.seat
      && context.location === source.id && helpers.canGainResources(),
    resolve: ({ inv, api }) => api.gainResources(inv.seat, 1),
  }],
}
