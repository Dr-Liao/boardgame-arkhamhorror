// 53012 植形异变（基础弱点）
// 卡面：显现 - 将植形异变放置入场，放到你的威胁区域。植形异变上没有伤害时不能离场。
// 卡面：[free]受到1点直接伤害：对植形异变造成1点伤害。

export default {
  code: '53012',
  cannotLeavePlayWhile: (_state, _inv, asset) => (asset?.damage || 0) <= 0,
  abilities: [
    {
      kind: 'weakness',
      label: '显现：放置入场到威胁区域（占用双手槽位）',
      weakness: { type: 'threat' },
    },
    {
      kind: 'free',
      label: '受到 1 点直接伤害：对植形异变造成 1 点伤害',
      resolve: ({ inv, source, api }) => {
        api.directDamage(inv.seat, 1)
        if (inv.defeated || !source) return
        const damage = api.investigatorTools.setAssetDamage(source, 1)
        api.info(`🌿 「植形异变」受到 1 点伤害（当前 ${damage}）。`)
        if (damage >= 1) {
          api.moveCard({ id: source.id, from: 'threat', to: 'discard', ownerSeat: inv.seat })
          api.info('🌿 「植形异变」被击败并离开威胁区域。')
        }
      },
    },
  ],
  modifiers: [],
}
