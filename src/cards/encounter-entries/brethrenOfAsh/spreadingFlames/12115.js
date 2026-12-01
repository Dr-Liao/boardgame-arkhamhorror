// 12115 亨利·阿米蒂奇博士（Dr. Henry Armitage · Head Librarian）
// 归属：灰烬同袍会 · brethrenOfAsh/spreadingFlames
// 卡面：你得到 +1[willpower] 和 +1[intellect]。
//       你每回合执行的第一个行动不会引起趁乱攻击。
//
// 读点：
//   · scenarioPlayable: true 声明剧情支援加入牌组后可打出；
//   · +1[willpower] / +1[intellect] 走声明式 modifiers；
//   · 每轮首个行动不引起趁乱攻击走声明式 assetRule.firstActionNoAoO: 'any'
//     （引擎读点 src/engine/action-history.js#firstActionExemptsOpportunityAttack），0 直写状态。
export default {
  code: '12115',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  uniqueInDeck: true,
  flags: {
    deckPlayable: true,
    cost: 3,
    slot: 'ally',
    traits: ['Ally', 'Miskatonic'],
  },
  modifiers: [
    { target: 'skill:willpower', amount: 1 },
    { target: 'skill:intellect', amount: 1 },
  ],
  assetRule: {
    firstActionNoAoO: 'any',
  },
  note: '《灰烬同袍会》第一章结局 1 剧情盟友支援；+1 意志/+1 智力走 modifiers，每轮首个行动免趁乱攻击走 assetRule.firstActionNoAoO，零直写运行时状态。',
}
