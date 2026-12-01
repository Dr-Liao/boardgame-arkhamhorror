// 71040 威廉·班恩（William Bain · Looking for Those Lost）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 金斯波特居民领袖剧情支援
// 卡面：你执行的技能检定中有 1 张或更多卡牌投入时，你每项技能得到 +1。
//       [reaction] 你向一次技能检定投入 1 张或更多卡牌后，花费 1[per_investigator] 资源并横置威廉·班恩：
//       揭示宾客牌库顶的卡牌，并将其放置入场，放在门厅。
//       强制 - 离场时：将其从游戏中移除。
export default {
  code: '71040',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  removeFromGameOnLeave: true,
  flags: {
    faction: 'localsOfKingsport',
    leaderGuest: true,
    commitAllSkillsBonus: 1,
  },
  abilities: [
    {
      kind: 'action',
      actionKind: 'activate',
      label: '横置威廉·班恩并花费 1[per_investigator] 资源：揭示宾客牌库顶并置入门厅',
      cost: { action: false, exhaust: true },
      criteria: ({ state, inv }) => Boolean(
        state.scenario?.id === 'theMidwinterGala'
        && (state.scenarioFlags?.gala?.guestDeck || []).length > 0
        && (Number(inv.resources) || 0) >= (Number(state.numInvestigators) || 1),
      ),
      resolve: ({ state, inv, api }) => {
        const cost = Number(state.numInvestigators) || 1
        api.spendResources?.(inv.seat, cost)
        api.resolveScenarioEvent?.('galaRevealGuestAtLobby', { seat: inv.seat })
      },
    },
  ],
  modifiers: [],
}
