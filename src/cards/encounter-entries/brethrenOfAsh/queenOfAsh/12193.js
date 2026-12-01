const CODE = '12193'
const TYPES = ['asset', 'event', 'skill']

export default {
  code: CODE, scope: 'treachery', implemented: true,
  teamActivatable: true,
  treacheryRule: { threatArea: true },
  encounterResolve(state, inv, card, api) {
    if (inv.threat.some(threat => (threat.originalCode || threat.code) === CODE)) return false
    api.threat(inv.seat, CODE)
    return true
  },
  abilities: [{
    kind: 'forced', trigger: 'turnBegins', label: '你的回合开始时：弃掉牌库顶的卡并结算其类型',
    limit: { scope: 'perTurn', owner: 'instance' },
    criteria: ({ inv, source, context }) => context.seat === inv.seat && inv.threat.includes(source),
    resolve({ inv, api }) {
      const [code] = api.scenario.discardTop(inv.seat, 1)
      if (!code) return
      if (api.scenario.isWeaknessCode(code)) {
        const index = inv.discard.lastIndexOf(code)
        if (index >= 0) api.scenario.drawDiscard(inv.seat, index)
        return
      }
      const type = api.scenario.cardType(code)
      if (!TYPES.includes(type)) return
      api.addEffect({
        sourceCode: CODE,
        duration: 'endOfRound',
        modifiers: [{ target: `capability:play:${type}` }, { target: `capability:commit:${type}` }],
      }, inv.seat)
    },
  }, {
    kind: 'action', actionKind: 'activate', cost: { action: 2 }, label: '弃掉力竭（花费 2 个行动）',
    resolve: ({ source, api }) => api.removeThreat(source),
  }],
}
