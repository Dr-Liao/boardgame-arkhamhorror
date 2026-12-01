// 12120 奥恩图书馆
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：miskatonic_university
// 卡面：[action][action]：抽取3张卡牌。（每场游戏仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12120', scope: 'location', implemented: true,
  abilities: [{
    kind: 'action', actionKind: 'activate', cost: { action: 2 },
    label: '抽取三张卡牌',
    limit: { scope: 'perGame', owner: 'investigatorInstance' },
    resolve: ({ inv, api }) => api.drawCards(inv.seat, 3),
  }],
}
