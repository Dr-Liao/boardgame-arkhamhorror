const turnEndingSymbols = ['skull', 'cultist', 'tablet', 'autofail']

export default {
  code: '50016',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'forced',
    trigger: 'chaosTokenPhysicallyRevealed',
    label: '调查浴室时揭示指定符号，失去所有剩余行动并结束回合',
    criteria: [({ state, source, context }) => state.skillTest?.actionKind === 'investigate'
      && state.skillTest.target?.id === source.id
      && turnEndingSymbols.includes(context.token)],
    resolve: ({ inv, api }) => api.scenario.endTurn(inv.seat),
  }],
}
