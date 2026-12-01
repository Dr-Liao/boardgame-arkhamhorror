// 12145 商业区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[reaction]你发现本地点的线索后：获得1资源。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12145',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'reaction',
    trigger: 'clueDiscovered',
    label: '在此发现线索后：获得 1 个资源',
    criteria: ({ inv, source, context }) =>
      context.seat === inv.seat && context.location === source.id && context.amount > 0,
    resolve: ({ inv, api }) => api.gainResources(inv.seat, 1),
  }],
}
