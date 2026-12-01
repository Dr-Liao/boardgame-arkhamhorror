// 54011 愚者·0 (3)
// 卡面：[reaction]在你打出一张卡牌时，横置愚者·0：该卡牌费用减1。
// 卡面：[reaction]在游戏开始时，如果愚者·0在你起始手牌中：将其放置入场。

export default {
  code: '54011',
  playCostReductionProvider: (_state, _inv, _def, asset) => (asset && !asset.exhausted ? 1 : 0),
  abilities: [
    {
      kind: 'reaction',
      trigger: 'beforePlayCost',
      label: '横置：打出该卡牌的费用减 1',
      cost: { exhaust: true },
      criteria: [({ inv, context }) => context?.seat === inv.seat && Boolean(context?.cardCode)],
      resolve: ({ api, context }) => {
        api.playerTools.modifyPlay(context, { discount: 1 })
      },
    },
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54011')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54011')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「愚者·0」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54011')
      },
    },
  ],
  modifiers: [],
}
