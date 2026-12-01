export default {
  code: '12187', scope: 'location', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'turnEnded', label: '在此结束回合：选择并弃掉 1 张手牌',
    criteria: ({ inv, source, context }) => context.seat === inv.seat && context.location === source.id,
    resolve: ({ inv, api }) => api.discardChosen(inv.seat, 1, '12187'),
  }],
}
