// 54009 权杖九 (3)
// 卡面：[reaction]在你抽取一张非弱点遭遇卡牌时，横置权杖九：取消该卡牌的所有效果，将其洗回遭遇牌库。然后，抽取遭遇牌库顶的卡牌。
// 卡面：[reaction]在游戏开始时，如果权杖九在你起始手牌中：将其放置入场。

import { ALL_CARDS } from '../cards-data.js'

function isNonWeaknessCode(state, code) {
  const def = code ? (state?.cards?.[code] || ALL_CARDS[code]) : null
  return Boolean(def) && !def.subtype
}

export default {
  code: '54009',
  abilities: [
    {
      kind: 'reaction',
      trigger: 'encounterDrawn',
      label: '横置：取消刚抽到的非弱点遭遇卡并洗回重抽',
      cost: { exhaust: true },
      criteria: [({ state, inv, context }) => context?.seat === inv.seat
        && context?.cancelled !== true
        && context?.cannotCancel !== true
        && !context?.weakness
        && isNonWeaknessCode(state, context?.cardCode)],
      resolve: ({ inv, api }) => {
        api.cancelEncounterDraw(inv.seat, { redraw: true, shuffleBack: true })
      },
    },
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54009')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54009')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「权杖九」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54009')
      },
    },
  ],
  modifiers: [],
}
