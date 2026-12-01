// 54003 世界·XXI (3)
// 卡面：[free]如果你拥有8张或更多手牌，横置世界·XXI：抽取1张卡牌。
// 卡面：[reaction]在游戏开始时，如果世界·XXI在你起始手牌中：将其放置入场。

export default {
  code: '54003',
  abilities: [
    {
      kind: 'free',
      label: '若你有 8 张或更多手牌，横置：抽 1 张牌',
      cost: { exhaust: true },
      criteria: [({ inv }) => (inv.hand || []).length >= 8],
      resolve: ({ inv, api }) => {
        api.drawCardsLogged(inv.seat, 1)
      },
    },
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54003')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54003')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「世界·XXI」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54003')
      },
    },
  ],
  modifiers: [],
}
