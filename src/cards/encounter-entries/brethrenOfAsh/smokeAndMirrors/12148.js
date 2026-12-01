// 12148 住宅区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action]：查找你牌库顶的9张卡牌，找出一张[[法术]]或[[仪式]]支援，将其加入你的手牌。混洗你的牌库。如果没有卡牌以此方式加入你的手牌，抽取1张卡牌。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12148',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '查找牌库顶 9 张中的法术或仪式支援，未找到则抽 1 张',
    cost: { action: 1 },
    resolve: ({ inv, api }) => {
      const added = api.lookAt(inv.seat, {
        zone: 'investigatorDeck',
        count: 9,
        choose: 1,
        filter: { type: 'asset', traitsAny: ['Spell', 'Ritual'] },
        returnStrategy: 'shuffle',
        source: '12148',
        prompt: '选择一张法术或仪式支援加入手牌。',
      })
      if (!added.length) api.drawCards(inv.seat, 1)
    },
  }],
}
