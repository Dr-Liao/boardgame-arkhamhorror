// 12125 不可说的真相
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：eldritch_lore
// 卡面：显现-将[不可说的真相]放置入场，位于你的威胁区域。每位调查员仅限1张。
// 卡面：强制-你发现线索后：受到1点恐惧。
// 卡面：[action][action]：弃掉[不可说的真相]。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12125'

export default {
  code, scope: 'treachery', implemented: true,
  treacheryRule: { threatArea: true, sharedThreatAction: true },
  encounterResolve(state, inv, card, api) {
    if (inv.threat.some(threat => (threat.originalCode || threat.code) === code)) return false
    return Boolean(api.threat(inv.seat, code))
  },
  abilities: [{
    kind: 'forced', trigger: 'clueDiscovered',
    label: '发现线索后受到 1 点恐惧',
    criteria: ({ inv, source, context }) => context.seat === inv.seat
      && context.amount > 0 && inv.threat.includes(source),
    resolve: ({ inv, api }) => api.horror(inv.seat, 1),
  }, {
    kind: 'action', actionKind: 'activate', cost: { action: 2 },
    label: '弃掉不可说的真相',
    resolve: ({ source, api }) => api.removeThreat(source),
  }],
}
