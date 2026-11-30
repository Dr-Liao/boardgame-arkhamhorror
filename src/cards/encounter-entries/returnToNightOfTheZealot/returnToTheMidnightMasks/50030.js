import { hasTrait } from '../../../../engine/matcher.js'

const code = '50030'
const targets = state => state.enemies.filter(enemy => !enemy.defeated && enemy.doom > 0 && hasTrait(enemy, 'Cultist'))
const availableCards = (cards, icons) => cards.filter(card => (icons(card.code)?.willpower || 0) > 0)

export default {
  code, scope: 'location', implemented: true,
  abilities: [{
    kind: 'action', actionKind: 'activate', cost: { action: 1 },
    limit: { scope: 'perGame', owner: 'group' },
    label: '弃掉一张有意志图标的手牌，按图标数移除一名异教徒的毁灭',
    criteria: ({ state, helpers }) => targets(state).length > 0
      && availableCards(helpers.discardableHandCards(), cardCode => helpers.cardDef(cardCode)?.icons).length > 0,
    prepay: ({ inv, api }) => {
      const cards = availableCards(api.discardableHandCards(inv.seat), api.cardIcons)
      if (!cards.length) return false
      const id = cards.length === 1 ? String(cards[0].index) : api.choice({
        kind: 'card', source: code, seat: inv.seat, prompt: '选择一张有意志图标的手牌来支付费用。',
        options: cards.map(card => ({ id: String(card.index), cardCode: card.code, label: api.cardName(card.code) })),
      })
      const chosen = cards.find(card => String(card.index) === id)
      if (!chosen || !api.discardHandCardsAsCost(inv.seat, [chosen])) return false
      return api.cardIcons(chosen.code).willpower
    },
    resolve: ({ state, inv, context, api }) => {
      const enemies = targets(state)
      if (!enemies.length) return
      const id = enemies.length === 1 ? enemies[0].id : api.choice({
        kind: 'target', source: code, seat: inv.seat, prompt: '选择要移除毁灭的异教徒敌人。',
        options: enemies.map(enemy => ({ id: enemy.id, label: enemy.name })),
      })
      const target = enemies.find(enemy => enemy.id === id)
      if (target) api.removeDoomFromCard(target, context.prepaid)
    },
  }],
}
