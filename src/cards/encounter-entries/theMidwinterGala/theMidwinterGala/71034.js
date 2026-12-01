// 71034 卡尔·桑福德（Carl Sanford · Lusting for Power）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 银暮秘社领袖剧情支援
// 卡面：你得到 +1[willpower]。你有一个额外法术槽位。
//       [reaction] 一张非缺陷诡计的显现效果被取消后，横置卡尔·桑福德：将该诡计加入胜利区。抽取 1 张卡牌。
//       强制 - 离场时：将其从游戏中移除。
export default {
  code: '71034',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  removeFromGameOnLeave: true,
  passive: { stats: { willpower: 1 }, extraSlots: { arcane: 1 } },
  flags: {
    faction: 'theSilverTwilightLodge',
    leaderGuest: true,
    additionalArcaneSlot: 1,
  },
  abilities: [
    {
      kind: 'reaction',
      trigger: 'cardCancelled',
      label: '横置卡尔·桑福德：将被取消显现的非缺陷诡计加入胜利区并抽 1 张牌',
      cost: { exhaust: true },
      criteria: ({ context }) => Boolean(context && context.cardCode && context.isWeakness !== true),
      resolve: ({ inv, context, api }) => {
        if (context?.cardCode) api.addStoryToVictory?.(context.cardCode)
        api.drawCards?.(inv.seat, 1)
        api.info(`卡尔·桑福德汲取被取消诡计的奥秘：${inv.name} 抽 1 张卡牌。`)
      },
    },
  ],
  modifiers: [],
}
