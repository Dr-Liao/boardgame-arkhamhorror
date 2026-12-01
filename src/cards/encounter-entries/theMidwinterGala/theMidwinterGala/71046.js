// 71046 苍白灯笼（The Pale Lantern · Hypnotic Glow / Beguiling Aura）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 遭遇组 the_midwinter_gala
// 卡面（催眠微光 71046）：[action] 如果无血者有 1 点或更多伤害或位于胜利区：检定[combat]或[agility](3)。
//   成功则控制苍白灯笼并将其翻面。强制 - 将要离场时：改为附属到其所在地点。
// 卡面（迷人的光环 71046b）：[action] 将你所在地点一张被咒缚的卡牌翻面。
//   [action] 横置：检定[combat]或[agility](2)，成功在其上放置 1 点伤害；满 4 点时打碎并加入胜利区，翻回每张被咒缚卡牌。
//
// 读点：所有状态变更经由 api.resolveScenarioEvent 交给剧本行为结算（0 直写）。
export default {
  code: '71046',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  flags: {
    paleLantern: true,
    beguilingCode: '71046b',
    attachToLocationOnLeave: true,
    breakThreshold: 4,
  },
  abilities: [
    {
      kind: 'action',
      actionKind: 'activate',
      label: '苍白灯笼：将你所在地点一张被咒缚的卡牌翻回正面',
      cost: { action: true },
      criteria: ({ state, inv }) => Boolean(
        state.scenario?.id === 'theMidwinterGala'
        && (state.scenarioFlags?.gala?.guests || []).some(g => g.spellbound && g.location === inv.location),
      ),
      resolve: ({ inv, api }) => {
        api.resolveScenarioEvent?.('galaLanternFlip', { seat: inv.seat })
      },
    },
    {
      kind: 'action',
      actionKind: 'activate',
      label: '横置苍白灯笼：检定战斗或敏捷(2)尝试打碎灯笼（累计 4 伤害加入胜利区并解除全场咒缚）',
      cost: { action: true, exhaust: true },
      criteria: ({ state }) => state.scenario?.id === 'theMidwinterGala'
        && state.scenarioFlags?.gala?.paleLantern?.face === 'beguiling',
      resolve: ({ inv, api }) => {
        api.resolveScenarioEvent?.('galaLanternBreak', { seat: inv.seat })
      },
    },
  ],
  modifiers: [],
}
