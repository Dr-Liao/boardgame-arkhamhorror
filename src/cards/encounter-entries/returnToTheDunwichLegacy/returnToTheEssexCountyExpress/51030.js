// 51030 行李车厢（重返疯狂列车）
// 归属：关卡专用 · returnToTheEssexCountyExpress
// 遭遇组：return_to_the_essex_county_express
// 卡面：行李车厢不能被调查；[action] 选择 1 张手牌弃掉：发现行李车厢的 1 个线索。
export default {
  code: '51030', scope: 'location',
  implemented: true,
  locationRule: {
    investigationError() { return '行李车厢不能被调查。' },
  },
  abilities: [{
    kind: 'action', actionKind: 'activate',
    label: '弃掉一张手牌：发现行李车厢的 1 个线索',
    cost: { action: 1, discardHand: 1 },
    criteria: ({ inv, source, helpers }) => source.revealed && helpers.canDiscoverClueAt(inv.seat, source.id),
    resolve: ({ inv, source, api }) => api.discoverClue(inv.seat, 1, source.id),
  }],
}
