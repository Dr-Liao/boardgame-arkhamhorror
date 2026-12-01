export default {
  code: '12185', scope: 'location', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'turnEnded', label: '在此结束回合：受到 1 点恐惧',
    criteria: ({ inv, source, context }) => context.seat === inv.seat && context.location === source.id,
    resolve: ({ inv, api }) => api.horror(inv.seat, 1),
  }],
}
