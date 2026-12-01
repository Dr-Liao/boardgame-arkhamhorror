// 12181 收藏家（Collector）
// 归属：灰烬同袍会 · brethrenOfAsh/queenOfAsh
// 卡面：永久。奖励。每套牌库仅限 1 张。仅当构建牌库时购买。
//       你得到牌库卡牌张数 +5。
//       你调查员的牌库构建选项获得：「一张任意职阶（[guardian]、[seeker]、[rogue]、[mystic] 或 [survivor]）的等级 0-3 其他 [[遗物]] 或 [[守护]] 支援。」
//
// 读点：
//   · scenarioPlayable: true 声明战役奖励加入牌组/卡池后可用；
//   · deckConstruction 声明 +5 牌组张数与 1 张 0-3 级任意职阶遗物/守护支援构筑选项
//     （引擎读点 src/engine/ability.js → web/deck-rules.js#registerDeckCardRule），0 直写状态。
export default {
  code: '12181',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    permanent: true,
    reward: true,
    deckLimit: 1,
    purchaseAtCreationOnly: true,
    traits: ['Talent'],
  },
  deckConstruction: {
    sizeBonus: 5,
    options: [
      {
        factions: ['guardian', 'seeker', 'rogue', 'mystic', 'survivor'],
        types: ['asset'],
        traits: ['Relic', 'Charm'],
        level: { min: 0, max: 3 },
        limit: 1,
      },
    ],
  },
  note: '《灰烬同袍会》第三章结局 1/2/3 战役奖励永久支援；牌组张数 +5 与 0-3 级遗物/守护构筑扩展走 deckConstruction，零直写运行时状态。',
}
