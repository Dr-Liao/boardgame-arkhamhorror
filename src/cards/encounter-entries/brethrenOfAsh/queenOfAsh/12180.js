const code = '12180'

export default {
  code, scope: 'enemy', implemented: true,
  abilities: [{
    kind: 'forced',
    trigger: 'enemyDefeated',
    label: '被击败时，结算抄本 Φ',
    criteria: ({ source, context }) => context.enemy?.id === source.id,
    resolve({ state, api }) {
      const runtime = api.scenario
      const harbinger = state.campaign?.records?.servantOfElokoss?.[0] || '12139'
      runtime.info('📖 结算抄本 Φ：烈焰仆从。')
      for (const inv of state.investigators.filter(inv => !inv.defeated && !inv.resigned)) {
        const { seat } = inv
        switch (harbinger) {
          case '12140':
            runtime.healDamage(seat, 3)
            break
          case '12141':
            runtime.gainResources(seat, 5)
            break
          case '12142':
            runtime.searchAndPlayFromDeck(seat, { source: code, type: 'asset', trait: 'Weapon', free: true })
            break
          case '12143': {
            const count = Number(runtime.choose({
              kind: 'draw', source: code, seat, prompt: '抄本 Φ：选择抽取的牌数。',
              options: [0, 1, 2, 3].map(n => ({ id: String(n), label: `抽取 ${n} 张牌` })),
            }))
            if (count > 0) runtime.drawCards(seat, count)
            break
          }
          case '12144':
            runtime.healHorror(seat, 3)
            break
          default:
            runtime.searchAndPlayFromDeck(seat, { source: code, traitsAny: ['Tome', 'Spell'], free: true })
            break
        }
      }
      runtime.setScenarioFlag('boa', { ...state.scenarioFlags?.boa, codexPhiResolvedFor: harbinger })
    },
  }],
}
