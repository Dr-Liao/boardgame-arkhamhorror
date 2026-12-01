export default {
  code: '12183', scope: 'location', implemented: true,
  locationRule: {
    onEnter: {
      effect(state, location, api, inv) {
        const deck = api.encounterDeckCards()
        const enemyIndex = deck.findLastIndex(code => api.cardType(code) === 'enemy')
        const discarded = api.discardEncounterTop(deck.length - Math.max(0, enemyIndex), {
          reshuffle: false, seat: inv.seat,
        })
        if (enemyIndex < 0 || inv.defeated || inv.resigned) return
        const enemy = discarded.at(-1)
        if (enemy && api.takeEncounterDiscard(enemy, { toDeck: true })) api.drawEncounter(inv.seat)
      },
    },
  },
}
