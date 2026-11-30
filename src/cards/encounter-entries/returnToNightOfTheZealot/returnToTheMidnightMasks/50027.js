const code = '50027'
const targets = (state, inv) => [...inv.assets,
  ...(state.storyAssets || []).filter(card => card.controllerSeat === inv.seat)]
  .filter(card => ['ammo', 'supply', 'supplies'].includes(card.usesType))

export default {
  code, scope: 'location', implemented: true,
  abilities: [{
    kind: 'action', actionKind: 'activate', cost: { action: 1 },
    limit: { scope: 'perGame', owner: 'investigatorInstance' },
    label: '为你控制的一张支援添加 2 个弹药或补给',
    criteria: ({ state, inv }) => targets(state, inv).length > 0,
    resolve: ({ state, inv, api }) => {
      const cards = targets(state, inv)
      if (!cards.length) return
      const id = cards.length === 1 ? cards[0].id : api.choice({
        kind: 'asset', source: code, seat: inv.seat, prompt: '选择要补充弹药或补给的支援。',
        options: cards.map(card => ({ id: card.id, cardCode: card.code, label: api.cardName(card.code) })),
      })
      const chosen = cards.find(card => card.id === id)
      if (chosen) api.addUses(chosen, 2)
    },
  }],
}
