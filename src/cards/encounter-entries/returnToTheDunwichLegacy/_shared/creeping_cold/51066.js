// 51066 莫测寒冷（Creeping Cold）
// 归属：跨关卡共享（重返敦威治遗产 → creeping_cold）
// 卡面：显现 - 检定[agility](4)。失败且每低于难度 1 点，从游戏区域或手牌选择并弃掉 1 张卡牌，
//       或受到 1 点伤害。
export default {
  code: '51066', scope: 'treachery', implemented: true,
  encounterResolveCampaigns: ['dunwich'],
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'agility', 4, result => {
      if (result.success) return
      const failedBy = Math.max(0, 4 - Number(result.value || 0))
      for (let i = 0; i < failedBy && !inv.defeated; i += 1) {
        const hands = [...new Set(api.discardableHandCards(inv.seat).map(card => card.code))]
        const assets = inv.assets.filter(asset => api.canDiscardAsset(inv.seat, asset.id))
        const options = [
          { id: 'damage', label: '受到 1 点伤害' },
          ...hands.map(code => ({ id: `hand:${code}`, label: api.cardName(code), cardCode: code })),
          ...assets.map(asset => ({ id: `asset:${asset.id}`, label: api.cardName(asset.code), cardCode: asset.code })),
        ]
        const choice = options.length === 1 ? 'damage' : api.choose({
          kind: 'effect', source: '51066', seat: inv.seat,
          prompt: `莫测寒冷（${i + 1}/${failedBy}）：选择弃一张牌或受到 1 点伤害。`,
          options,
        })
        const fromHand = hands.find(code => `hand:${code}` === choice)
        const fromPlay = assets.find(asset => `asset:${asset.id}` === choice)
        if (fromHand && api.discardFromHand(inv.seat, fromHand)) continue
        if (fromPlay && api.discardAsset(inv.seat, fromPlay.id)) continue
        api.damage(inv.seat, 1)
      }
    })
    return false
  },
}
