// 53014 附加条款（衍生弱点，来自 53013 无法拒绝的提议）
// 卡面：显现 - 失去7资源。如果你不能这么做，将附加条款从你的牌库中移除。查找收藏，找出出卖灵魂，并将其放入你的弃牌堆。

export default {
  code: '53014',
  upgradesFrom: 'offerYouCannotRefuse',
  abilities: [
    {
      kind: 'weakness',
      label: '显现：失去 7 资源，否则移除并把「出卖灵魂」放入弃牌堆',
      weakness: { type: 'finePrint' },
      resolve: ({ inv, api }) => {
        if (api.availableResources(inv.seat) >= 7) {
          api.loseResources(inv.seat, 7)
          api.info(`💰 「附加条款」：${inv.name} 失去 7 资源。`)
          return
        }
        const spec = {
          code: '53014',
          nextCode: '53015',
          recordKey: 'finePrintFailed',
          counterKey: 'finePrint',
          addedKey: 'sellYourSoulAdded',
        }
        let replaced = api.progressWeakness(inv.seat, spec)
        if (!replaced) replaced = api.progressWeakness(inv.seat, spec)
        if (replaced) {
          api.moveCard({ code: '53015', from: 'deck', to: 'discard', ownerSeat: inv.seat })
        } else {
          api.removeOwnedCopies(inv.seat, '53014')
          api.putIntoDiscard(inv.seat, '53015')
        }
        api.info(`📜 「附加条款」：${inv.name} 无法失去 7 资源，移除本卡并将「出卖灵魂」放入弃牌堆。`)
      },
    },
  ],
  modifiers: [],
}
