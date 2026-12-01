import { hasTrait } from '../../_shared.js'

const CODE = '12190'

export default {
  code: CODE, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'willpower', 3, result => {
      if (result.success) return
      const failedBy = result.failedBy ?? Math.max(0, 3 - result.value)
      let placed = false
      for (let index = 0; index < failedBy && !inv.defeated && !inv.resigned; index += 1) {
        const cultists = state.enemies.filter(enemy => !enemy.doom && !enemy.defeated
          && !enemy.removedFromGame && enemy.location != null && hasTrait(enemy, 'Cultist')
          && api.canPlaceDoomOn(enemy))
        if (!cultists.length) break
        const id = cultists.length === 1 ? cultists[0].id : api.choose({
          kind: 'enemy', source: CODE, seat: inv.seat,
          prompt: '选择一名没有毁灭标记的异教徒。',
          options: cultists.map(enemy => ({ id: enemy.id, label: enemy.name })),
        })
        const target = cultists.find(enemy => enemy.id === id)
        if (!target) break
        if (api.doomOn(target, 1) && target.doom > 0) placed = true
      }
      if (placed || inv.defeated || inv.resigned) return
      const drawn = api.findAndDrawEncounterCard(inv.seat, {
        type: 'enemy', trait: 'Cultist', source: CODE, shuffleEncounterDeck: true,
      })
      if (!drawn) api.shuffleEncounterDeck()
    }, 0, { type: 'encounter', code: CODE, name: card.name })
    return false
  },
}
