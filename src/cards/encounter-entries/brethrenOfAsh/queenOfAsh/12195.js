const CODE = '12195'

export default {
  code: CODE, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    api.test(inv.seat, 'willpower', 3, result => {
      if (result.success) return
      const type = api.choose({
        kind: 'effect', source: CODE, seat: inv.seat, prompt: '指定一种所有调查员都要弃掉 1 张牌的手牌类型。',
        options: [{ id: 'asset', label: '支援' }, { id: 'event', label: '事件' }, { id: 'skill', label: '技能' }],
      })
      for (const investigator of state.investigators) {
        if (investigator.defeated || investigator.resigned) continue
        const matching = investigator.hand.map((code, index) => ({ code, id: String(index) }))
          .filter(({ code }) => !investigator.hiddenCards?.includes(code) && api.cardType(code) === type)
        if (!matching.length) continue
        const id = matching.length === 1 ? matching[0].id : api.choose({
          kind: 'discard', source: CODE, seat: investigator.seat, prompt: '选择要弃掉的 1 张指定类型手牌。',
          options: matching.map(({ code, id }) => ({ id, cardCode: code, label: api.cardName(code) })),
        })
        const chosen = matching.find(candidate => candidate.id === id)
        if (chosen) api.discardFromHand(investigator.seat, chosen.code)
      }
    }, 0, { type: 'encounter', code: CODE, name: card.name }, { peril: true })
    return false
  },
}
