const CODE = '12194'

export default {
  code: CODE, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'willpower', 3, result => {
      if (result.success) return
      api.loseActions(inv.seat, 1)
      const type = api.choose({
        kind: 'effect', source: CODE, seat: inv.seat, prompt: '选择要弃掉的非弱点手牌类型。',
        options: [{ id: 'asset', label: '支援' }, { id: 'event', label: '事件' }, { id: 'skill', label: '技能' }],
      })
      const cards = api.discardableHandCards(inv.seat).filter(({ code }) => api.cardType(code) === type)
      for (const { code } of cards) api.discardFromHand(inv.seat, code)
    }, 0, { type: 'encounter', code: CODE, name: card.name })
    return false
  },
}
