// 53013 无法拒绝的提议（基础弱点，剧本模式专用）
// 卡面：剧本模式专用。在你成为本弱点的承受者时，获得2经验。
// 卡面：显现 - 失去5资源。如果你不能这么做，将无法拒绝的提议从你的牌库中移除。查找收藏，找出附加条款，并将其放入你的弃牌堆。

export default {
  code: '53013',
  note: '承受者获得 2 点经验属于剧本构筑/弱点分配阶段规则；本条目实现显现时的资源支付与移除替换为衍生弱点 53014（附加条款）。',
  abilities: [
    {
      kind: 'weakness',
      label: '显现：失去 5 资源，否则移除并把「附加条款」放入弃牌堆',
      weakness: { type: 'offerYouCannotRefuse' },
      resolve: ({ inv, api }) => {
        if (api.availableResources(inv.seat) >= 5) {
          api.loseResources(inv.seat, 5)
          api.info(`💰 「无法拒绝的提议」：${inv.name} 失去 5 资源。`)
          return
        }
        const spec = {
          code: '53013',
          nextCode: '53014',
          recordKey: 'offerYouCannotRefuseFailed',
          counterKey: 'offerYouCannotRefuse',
          addedKey: 'finePrintAdded',
        }
        let replaced = api.progressWeakness(inv.seat, spec)
        if (!replaced) replaced = api.progressWeakness(inv.seat, spec)
        if (replaced) {
          api.moveCard({ code: '53014', from: 'deck', to: 'discard', ownerSeat: inv.seat })
        } else {
          api.removeOwnedCopies(inv.seat, '53013')
          api.putIntoDiscard(inv.seat, '53014')
        }
        api.info(`📜 「无法拒绝的提议」：${inv.name} 无法失去 5 资源，移除本卡并将「附加条款」放入弃牌堆。`)
      },
    },
  ],
  modifiers: [],
}
