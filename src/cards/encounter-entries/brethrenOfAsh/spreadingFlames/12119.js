// 12119 沃伦天文台
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：miskatonic_university
// 卡面：[reaction]你发现本地点的线索后：抽取1张卡牌。（每轮仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12119', scope: 'location', implemented: true,
  abilities: [{
    kind: 'reaction', trigger: 'clueDiscovered',
    label: '在沃伦天文台发现线索后，抽取一张卡牌',
    limit: { scope: 'perRound', owner: 'investigatorInstance' },
    criteria: ({ inv, source, context }) =>
      context.seat === inv.seat && context.location === source.id && context.amount > 0,
    resolve: ({ inv, api }) => api.drawCards(inv.seat, 1),
  }],
}
