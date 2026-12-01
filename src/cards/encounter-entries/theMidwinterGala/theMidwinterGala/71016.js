// 71016 瓦莱里娅·安东诺娃（Valeriya Antonova · Wants Out of Here）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 基金会领袖剧情支援
// 卡面：你得到 +1[combat]。
//       [action] 横置瓦莱里娅·安东诺娃：重整你所在地点的另一个[[宾客]]支援。本轮你的下次技能检定+X（X 为本地点宾客数）。
//       强制 - 离场时：将其从游戏中移除。
export default {
  code: '71016',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  removeFromGameOnLeave: true,
  passive: { stats: { combat: 1 } },
  flags: {
    faction: 'theFoundation',
    leaderGuest: true,
  },
  abilities: [
    {
      kind: 'action',
      actionKind: 'activate',
      label: '横置瓦莱里娅·安东诺娃：振奋本地点宾客，本轮下次检定获本地点宾客数量的技能加值',
      cost: { action: true, exhaust: true },
      resolve: ({ state, inv, api }) => {
        const guests = (state.scenarioFlags?.gala?.guests || [])
          .filter(g => !g.spellbound && (g.controllerSeat != null
            ? state.investigators?.[g.controllerSeat]?.location === inv.location
            : g.location === inv.location))
        const bonus = Math.max(1, guests.length)
        api.addNextTestBonus?.(inv.seat, bonus)
        api.info(`瓦莱里娅·安东诺娃鼓舞在场宾客：${inv.name} 本轮下次技能检定得到 +${bonus}。`)
      },
    },
  ],
  modifiers: [],
}
