// 53007 拉莱耶迷雾 (2)
// 卡面：使用(5充能)。
// 卡面：[action]花费1充能：躲避。本次躲避尝试不使用[agility]，改为使用[willpower]。你本次躲避尝试得到+1[willpower]。如果你检定成功，在躲避所选敌人后，你可以移动到一个连接地点。如果本次躲避尝试期间揭示了[skull]、[cultist]、[tablet]、[elder_thing]或[auto_fail]符号，从你手牌中选择并弃掉一张卡牌。

import { CHAOS_SYMBOLS } from './_shared.js'

const code = '53007'

export default {
  code,
  uses: 5,
  usesType: 'charges',
  abilities: [
    {
      kind: 'action',
      label: '意志闪避（意志 +1）',
      cost: { action: true, uses: 1 },
      countsAs: 'evade',
      resolve: ({ state, inv, api }) => {
        const targets = state.enemies.filter(enemy => enemy.engagedSeat === inv.seat
          || (enemy.massive && enemy.location === inv.location))
        if (!targets.length) {
          api.info('没有可躲避的交战敌人。')
          return
        }
        const chosen = targets.length === 1 ? targets[0].id
          : api.choice({
            kind: 'target',
            source: code,
            seat: inv.seat,
            prompt: '选择要躲避的敌人。',
            options: targets.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
        const result = api.evade(inv.seat, { enemyId: chosen, skill: 'willpower', bonus: 1, moveAfterEvade: true })
        if (result?.drawn?.some(token => CHAOS_SYMBOLS.includes(token))) {
          const hand = api.discardableHandCards(inv.seat)
          if (hand.length) {
            const pickId = hand.length === 1 ? '0' : api.choice({
              kind: 'discard',
              source: code,
              seat: inv.seat,
              prompt: '「拉莱耶迷雾」揭示了负面符号：选择并弃掉 1 张手牌。',
              options: hand.map((item, idx) => ({ id: String(idx), cardCode: item.code, label: api.cardName(item.code) })),
            })
            const picked = hand[Number(pickId)] || hand[0]
            if (picked) api.discardFromHand(inv.seat, picked.code)
          }
        }
      },
    },
  ],
  modifiers: [],
}
