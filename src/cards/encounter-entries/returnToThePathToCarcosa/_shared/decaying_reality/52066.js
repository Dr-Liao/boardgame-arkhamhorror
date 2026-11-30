export default {
  code: '52066',
  name: '渗血墙壁',
  scope: 'treachery',
  implemented: true,
  encounterResolve(_state, inv, _card, api) {
    const difficulty = Math.max(0, api.locationShroud(inv.location, inv.seat, { includeLocationState: true }) ?? 0)
    api.test(inv.seat, 'willpower', difficulty, result => {
      if (result.success) return
      api.loseActions(inv.seat, 1)
      api.horror(inv.seat, 1)
    })
    return false
  },
}
