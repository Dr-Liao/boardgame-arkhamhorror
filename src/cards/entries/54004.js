// 54004 密教词典 (3)
// 卡面：每套牌库仅限一张。
// 卡面：[reaction]在你打出一张鲜血仪式时，将上面的所有的“2”改为“3”，或结算后不弃掉，改为将其洗回你的牌库。
// 卡面：强制 - 在密教词典入场后：查找你的绑定卡牌，找出3张鲜血仪式。将其中一张加入你手牌，将其余2张洗入你的牌库。

export default {
  code: '54004',
  abilities: [
    {
      kind: 'entersPlay',
      label: '入场：检索 3 张鲜血仪式（1 张入手，其余洗回牌库）',
      resolve: ({ inv, api }) => {
        api.bonded.retrieve(inv.seat, '54004')
      },
    },
    {
      kind: 'reaction',
      trigger: 'eventPlayed',
      limit: { scope: 'perWindow', owner: 'instance' },
      label: '打出鲜血仪式时：将“2”改为“3”（额外抽 1 并可再弃 1），或洗回牌库',
      criteria: [({ inv, context }) => context?.seat === inv.seat && context?.cardCode === '05317'],
      resolve: ({ state, inv, api }) => {
        const answer = api.choice({
          kind: 'effect',
          source: '54004',
          seat: inv.seat,
          prompt: '「密教词典」：选择一项强化本次「鲜血仪式」。',
          options: [
            { id: 'upgrade', label: '将卡面“2”改为“3”（额外抽 1 张牌，并可再弃 1 张手牌结算效果）' },
            { id: 'shuffle', label: '不弃掉，将「鲜血仪式」洗回你的牌库' },
          ],
        })
        if (answer === 'shuffle') {
          if (api.moveCard({ code: '05317', from: 'discard', to: 'deckTop', ownerSeat: inv.seat })) {
            api.shuffleDeck(inv.seat)
            api.info(`📖 「密教词典」将「鲜血仪式」洗回 ${inv.name} 的牌库。`)
          }
          return
        }
        api.drawCards(inv.seat, 1)
        const hand = state.investigators[inv.seat].hand
        if (!hand.length) return
        const discardPick = api.choice({
          kind: 'discard',
          source: '54004',
          seat: inv.seat,
          canSkip: true,
          prompt: '「密教词典」：可再弃掉 1 张手牌（换取 1 资源或花 1 资源造成 1 点伤害）。',
          options: [
            { id: 'done', label: '不再弃牌' },
            ...hand.map((code, index) => ({ id: String(index), cardCode: code, label: api.cardName(code) })),
          ],
        })
        if (discardPick === 'done' || discardPick === undefined) return
        const code = hand[Number(discardPick)]
        if (!code) return
        api.discardFromHand(inv.seat, code)
        const follow = api.choice({
          kind: 'effect',
          source: '54004',
          seat: inv.seat,
          prompt: `「${api.cardName(code)}」被弃掉：获得 1 资源，或花 1 资源造成 1 点伤害。`,
          options: [
            { id: 'resource', label: '获得 1 资源' },
            { id: 'damage', label: '花费 1 资源，对所在地点一个敌人造成 1 点伤害' },
            { id: 'skip', label: '不结算' },
          ],
        })
        if (follow === 'resource') {
          api.gainResources(inv.seat, 1)
        } else if (follow === 'damage') {
          if (api.availableResources(inv.seat) < 1) {
            api.info(`资源不足，无法用「${api.cardName(code)}」造成伤害。`)
            return
          }
          const enemies = state.enemies.filter(enemy => enemy.location === inv.location)
          if (!enemies.length) {
            api.info('这里没有可伤害的敌人。')
            return
          }
          api.spendResources(inv.seat, 1)
          const target = enemies.length === 1 ? enemies[0]
            : enemies.find(enemy => enemy.id === api.choice({
              kind: 'target',
              source: '54004',
              seat: inv.seat,
              prompt: '选择要伤害的敌人。',
              options: enemies.map(enemy => ({ id: enemy.id, label: enemy.name })),
            }))
          if (target) api.damageEnemy(target, 1, inv.seat)
        }
      },
    },
  ],
  modifiers: [],
}
