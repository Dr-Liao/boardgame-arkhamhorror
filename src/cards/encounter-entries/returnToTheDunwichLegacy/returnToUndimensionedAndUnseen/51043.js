export default {
  code: '51043', scope: 'enemy', implemented: true,
  enemyRule: { damageOnlyFrom: '02254', brood: true },
  modifiers: [{
    target: 'enemyHealth',
    amount: ({ state }) => -2 * state.numInvestigators,
    condition: { blankedThisRound: true },
  }],
}
