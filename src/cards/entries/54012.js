// 54012 月之吊坠 (2)
// 卡面：你拥有额外1个塔罗牌槽位。
// 卡面：你手牌中或投入技能检定中的每张非弱点[[塔罗]]支援获得[wild][wild]。
// 卡面：[reaction]在游戏开始时，如果月之吊坠在你起始手牌中：将其放置入场。

import { ALL_CARDS } from '../cards-data.js'

function isNonWeaknessTarotAsset(code) {
  const def = code ? ALL_CARDS[code] : null
  if (!def || def.type !== 'asset' || def.subtype) return false
  return (def.traits || []).some(trait => String(trait).toLowerCase() === 'tarot')
}

export default {
  code: '54012',
  commitIconBonus: ({ committedCode }) => (isNonWeaknessTarotAsset(committedCode) ? 2 : 0),
  modifiers: [
    { target: 'add:slot', value: 'tarot', amount: 1 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54012')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54012')) return
        if (!api.canEquip(inv, ALL_CARDS['54012'])) {
          api.info('饰品槽已满，保留「月之吊坠」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54012')
      },
    },
  ],
}
