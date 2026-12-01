// 54001 星星·XVII (3)
// 卡面：你控制的每个有生命值的支援得到+1生命值。
// 卡面：你控制的每个有神智值的支援得到+1神智值。
// 卡面：[reaction]在游戏开始时，如果星星·XVII在你起始手牌中：将其放置入场。

export default {
  code: '54001',
  passive: {
    assetHealthBonus: 1,
    assetSanityBonus: 1,
  },
  note: 'passive.assetHealthBonus / assetSanityBonus 声明对受控有生命/神智支援的 +1 上限光环（待引擎 assetHarmCapacity 读取）；开局起始手牌入场走 scenarioStarts 反应窗口。',
  abilities: [
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54001')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54001')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「星星·XVII」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54001')
      },
    },
  ],
  modifiers: [],
}
