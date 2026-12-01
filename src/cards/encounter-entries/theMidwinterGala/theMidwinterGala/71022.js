// 71022 考德威尔·菲利普斯（Caldwell Philips · Enthralled by Legends）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 密斯卡托尼克大学领袖剧情支援
// 卡面：你得到 +1[intellect]。
//       [reaction] 你发现 1 个或更多线索后，横置考德威尔·菲利普斯：抽取等同所发现线索数量的卡牌（最多 3 张）。
//       强制 - 离场时：将其从游戏中移除。
export default {
  code: '71022',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  removeFromGameOnLeave: true,
  passive: { stats: { intellect: 1 } },
  flags: {
    faction: 'miskatonicUniversity',
    leaderGuest: true,
  },
  abilities: [
    {
      kind: 'reaction',
      trigger: 'cluesDiscovered',
      label: '横置考德威尔·菲利普斯：抽取等同所发现线索数量的卡牌（最多 3 张）',
      cost: { exhaust: true },
      criteria: ({ inv, context }) => Boolean(context && context.seat === inv.seat && (Number(context.amount) || 0) >= 1),
      resolve: ({ inv, context, api }) => {
        const count = Math.min(3, Math.max(1, Number(context?.amount) || 1))
        api.drawCards?.(inv.seat, count)
        api.info(`考德威尔·菲利普斯记下线索推演：${inv.name} 抽取 ${count} 张卡牌。`)
      },
    },
  ],
  modifiers: [],
}
