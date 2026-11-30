// 51068 暴力命令（Erratic Fear）
// 归属：跨关卡共享（重返敦威治遗产 → erratic_fear）
// 卡面：显现 - 将暴力命令放置入场，放到你的威胁区域。
//       [action]：对你所在地点的一位调查员造成 2 点伤害，弃掉暴力命令。
export default {
  code: '51068', scope: 'treachery', implemented: true,
  treacheryRule: { threatArea: true, sharedThreatAction: true },
  encounterResolveCampaigns: ['dunwich'],
  encounterResolve(state, inv, card, api) {
    api.threat(inv.seat, card.code)
    return true
  },
  abilities: [{
    kind: 'action', actionKind: 'activate',
    cost: { action: 1 },
    target: { kind: 'investigator' },
    label: '对同地点的一位调查员造成 2 点伤害，弃掉暴力命令',
    resolve: ({ source, target, api }) => {
      api.damage(target.entity.seat, 2)
      api.removeThreat(source)
    },
  }, {
    kind: 'forced', trigger: 'turnEnded',
    label: '持有者回合结束：意志检定失败则受到 1 点恐惧',
    criteria: ({ inv, source, context }) => context.seat === inv.seat && inv.threat.includes(source),
    resolve: ({ inv, api }) => {
      api.test(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code: '51068', scenarioAbility: true },
        resolve: result => { if (!result.success) api.horror(inv.seat, 1) },
      })
    },
  }],
}
