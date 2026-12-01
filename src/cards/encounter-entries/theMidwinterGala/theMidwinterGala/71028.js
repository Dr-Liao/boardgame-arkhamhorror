// 71028 约翰尼·瓦隆（Johnny Valone · Ready to Make a Deal）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 辛迪加领袖剧情支援
// 卡面：你得到 +1[agility]。
//       [reaction] 你通过卡牌效果获得 1 个或更多资源后，横置约翰尼·瓦隆：抽取 1 张卡牌并获得 1 资源。
//       强制 - 离场时：将其从游戏中移除。
export default {
  code: '71028',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  removeFromGameOnLeave: true,
  passive: { stats: { agility: 1 } },
  flags: {
    faction: 'theSyndicate',
    leaderGuest: true,
  },
  abilities: [
    {
      kind: 'reaction',
      trigger: 'resourcesGained',
      label: '横置约翰尼·瓦隆：抽取 1 张卡牌并获得 1 资源',
      cost: { exhaust: true },
      criteria: ({ inv, context }) => Boolean(context && context.seat === inv.seat && (Number(context.amount) || 0) >= 1),
      resolve: ({ inv, api }) => {
        api.drawCards?.(inv.seat, 1)
        api.gainResources?.(inv.seat, 1)
        api.info(`约翰尼·瓦隆顺手做了一笔交易：${inv.name} 抽 1 张牌并获得 1 资源。`)
      },
    },
  ],
  modifiers: [],
}
