export default {
  code: '50015',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'forced',
    trigger: 'investigateFail',
    label: '调查卧室失败后随机弃掉 1 张手牌',
    criteria: [({ source, context }) => context.location === source.id],
    resolve: ({ inv, api }) => api.scenario.discardRandom(inv.seat, 1),
  }],
}
