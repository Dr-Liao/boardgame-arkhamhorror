// 12156 米斯卡塔尼克大学
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action]：从你弃牌堆打出一张[[书籍]]或[[法术]]支援，其费用减2。（每场游戏仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const DISCARD_PLAY = { source: '12156', traits: ['Tome', 'Spell'], zones: ['discard'], discount: 2 }

export default {
  code: '12156',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '从弃牌堆打出一张书籍或法术支援，费用减少 2',
    cost: { action: 1 },
    limit: { scope: 'perGame', owner: 'investigatorInstance' },
    criteria: ({ inv, helpers }) => helpers.canSearchPlayableAsset(inv, DISCARD_PLAY),
    resolve: ({ inv, api }) => api.searchPlayableAsset(inv.seat, DISCARD_PLAY),
  }],
}
