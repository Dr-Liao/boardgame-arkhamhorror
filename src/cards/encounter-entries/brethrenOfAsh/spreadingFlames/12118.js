// 12118 科技馆
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：miskatonic_university
// 卡面：强制-你发现科技馆的线索后：选择并弃掉你1张手牌。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12118'

export default {
  code, scope: 'location', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'clueDiscovered',
    label: '在科技馆发现线索后，选择并弃掉一张手牌',
    criteria: ({ inv, source, context }) =>
      context.seat === inv.seat && context.location === source.id && context.amount > 0,
    resolve: ({ inv, api }) => api.discardChosen(inv.seat, 1, code),
  }],
}
