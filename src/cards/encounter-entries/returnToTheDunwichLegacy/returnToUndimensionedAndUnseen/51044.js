export default {
  code: '51044', scope: 'enemy', implemented: true,
  enemyRule: { damageOnlyFrom: '02254', brood: true },
  modifiers: [{
    target: 'enemyHealth',
    amount: ({ state }) => -state.numInvestigators,
    condition: { blankedThisRound: true },
  }],
}
