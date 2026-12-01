// 12154 法兰西山
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action]选择并弃掉你1张手牌：在你控制的一个支援上放置1充能或1秘密。（每轮仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12154',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '弃掉 1 张手牌：为你控制的支援放置 1 个充能或秘密',
    cost: { action: 1, discardHand: 1 },
    limit: { scope: 'perRound', owner: 'investigatorInstance' },
    target: { kind: 'asset', query: ({ inv, entity }) => inv.assets.includes(entity) },
    resolve: ({ inv, target, api }) => {
      const type = api.choice({
        kind: 'effect', source: '12154', seat: inv.seat,
        prompt: '选择要放置的标记。',
        options: [{ id: 'charge', label: '充能' }, { id: 'secret', label: '秘密' }],
      })
      if (type === 'charge') api.placeUse(target.entity, 'charge', 1)
      if (type === 'secret') api.placeUse(target.entity, 'secret', 1)
    },
  }],
}
