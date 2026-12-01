// 54015 恶魔·XV（基础弱点，塔罗）
// 卡面：恶魔·XV在你手牌中时，你不能打出其他支援。
// 卡面：如果冒险设置期间你抽取了恶魔·XV作为你起始手牌(不论在重调之前还是之后)，你不能将其替换。其必须留在你的起始手牌中。

import { ALL_CARDS } from '../cards-data.js'

export default {
  code: '54015',
  cannotMulliganAway: true,
  weaknessStaysInHand: true,
  playableWeakness: true,
  staysInOpeningHand: true,
  weaknessHandNote: '「恶魔·XV」留在手中：你不能打出除恶魔·XV以外的其他支援。',
  note: '在手牌中封锁打出其它支援由 sourceInHand 的 playCost 修正实现（把其他支援的打出费用抬升至不可支付，使它们从 legalMoves/validateMove 被阻断，同时不阻断事件与恶魔·XV 自身）。',
  abilities: [
    {
      kind: 'weakness',
      label: '恶魔·XV',
      weakness: { type: 'theDevil' },
      resolve: ({ inv, api }) => {
        api.info(`「恶魔·XV」：${inv.name} 揭示了这张塔罗基础弱点（没有显现效果）。`)
      },
    },
  ],
  modifiers: [
    {
      target: 'playCost',
      condition: { sourceInHand: true },
      amount: ({ cardCode }) => (cardCode && cardCode !== '54015' && ALL_CARDS[cardCode]?.type === 'asset'
        ? 1_000_000_000
        : 0),
    },
  ],
}
