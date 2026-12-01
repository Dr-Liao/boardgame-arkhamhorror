import { ALL_CARDS } from '../../_shared.js'

const CODE = '12192'

export default {
  code: CODE, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'agility', 3, result => {
      if (result.success) return
      api.horror(inv.seat, 1)
      if (inv.defeated || inv.resigned) return
      const assets = inv.assets.filter(asset => !asset.isStoryAsset
        && !ALL_CARDS[asset.originalCode || asset.code]?.isStoryAsset
        && api.canDiscardAsset(inv.seat, asset.id))
      if (!assets.length) return
      const id = assets.length === 1 ? assets[0].id : api.choose({
        kind: 'asset', source: CODE, seat: inv.seat,
        prompt: '选择一个由你控制的非剧情支援弃掉。',
        options: assets.map(asset => ({ id: asset.id, label: asset.name || api.cardName(asset.code) })),
      })
      if (assets.some(asset => asset.id === id)) api.discardAsset(inv.seat, id)
    }, 0, { type: 'encounter', code: CODE, name: card.name })
    return false
  },
}
