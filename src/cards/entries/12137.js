export default {
  code: '12137',
  threatEffect: { sameLocationAction: true, discardToOwner: true, discardCost: { action: 2 } },
  abilities: [{
    kind: 'weakness',
    label: '显现：放入你的威胁区域',
    weakness: { type: 'threat' },
  }, {
    kind: 'forced',
    trigger: 'turnEnded',
    label: '你的回合结束时受到 1 点伤害（能分配给自己控制的支援时必须这样做）',
    criteria: ({ inv, context }) => context.seat === inv.seat,
    resolve: ({ inv, api }) => api.controlledAssetFirstDamage(inv.seat, 1),
  }],
}
