// 53009 改变命运 (1)
// 卡面：选择并弃掉场上一张没有附属到[[精英]]敌人上的非弱点诡计卡牌。

export default {
  code: '53009',
  abilities: [
    {
      kind: 'played',
      label: '弃掉场上一张未附属到[[精英]]敌人的非弱点诡计',
      resolve: ({ inv, api }) => {
        const hostLabel = entry => {
          if (entry.hostType === 'investigator') return entry.host?.name || '调查员'
          if (entry.hostType === 'location') return entry.host?.name || '地点'
          if (entry.hostType === 'enemy') return entry.host?.name || '敌人'
          return entry.hostType === 'agenda' ? '密谋' : '冒险'
        }
        const cards = api.cardsInPlayTreacheries()
          .filter(entry => api.isNonWeakness(entry.code)
            && !(entry.hostType === 'enemy' && entry.host?.elite))
        if (!cards.length) {
          api.info('场上没有可弃掉的诡计。')
          return
        }
        const chosen = cards.length === 1 ? cards[0].attachment.id
          : api.choice({
            kind: 'target',
            source: '53009',
            seat: inv.seat,
            prompt: '选择要弃掉的诡计。',
            options: cards.map(entry => ({
              id: entry.attachment.id,
              label: `${api.cardName(entry.code)}（${hostLabel(entry)}）`,
            })),
          })
        const entry = cards.find(item => item.attachment.id === chosen) || cards[0]
        if (!api.discardCardInPlay(entry)) {
          api.info('这张诡计已经不在场上了。')
          return
        }
        api.info(`「${api.cardName(entry.code)}」被「改变命运」弃掉。`)
      },
    },
  ],
  modifiers: [],
}
