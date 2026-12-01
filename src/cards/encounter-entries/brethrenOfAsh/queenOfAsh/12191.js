const CODE = '12191'

export default {
  code: CODE, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'willpower', 4, result => {
      if (result.success) return
      const assets = inv.assets.filter(asset => api.canPlaceDoomOn(asset))
      const id = assets.length ? api.choose({
        kind: 'effect', source: CODE, seat: inv.seat,
        prompt: '选择一个由你控制的支援放置 1 个毁灭标记，或受到 2 点伤害。',
        options: [
          { id: 'damage', label: '受到 2 点伤害' },
          ...assets.map(asset => ({ id: asset.id, label: `在「${asset.name || api.cardName(asset.code)}」放置 1 个毁灭标记` })),
        ],
      }) : 'damage'
      if (id === 'damage') api.damage(inv.seat, 2)
      else {
        const asset = assets.find(candidate => candidate.id === id)
        if (asset) api.doomOn(asset, 1)
      }
    }, 0, { type: 'encounter', code: CODE, name: card.name })
    return false
  },
}
