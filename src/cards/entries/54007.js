// 54007 教皇·V (3)
// 卡面：你拥有额外1个法术槽位。
// 卡面：你的法术槽位可以携带占用饰品槽位的支援，反之亦然。
// 卡面：[reaction]在游戏开始时，如果教皇·V在你起始手牌中：将其放置入场。

export default {
  code: '54007',
  restrictedSlots: [
    { slots: ['arcane', 'accessory'], count: 1 },
  ],
  note: 'restrictedSlots 声明 1 个可在法术与饰品间动态分配的额外槽位；基础法术/饰品槽全量双向互换需引擎槽位池原语支持。',
  abilities: [
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54007')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54007')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「教皇·V」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54007')
      },
    },
  ],
  modifiers: [],
}
