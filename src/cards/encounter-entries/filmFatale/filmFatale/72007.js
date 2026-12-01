// 72007 受诅咒的斗篷（Accursed Cape: Shroud of Chaos）
// 归属：关卡专用 · filmFatale/filmFatale（致命电影）· 遭遇组 film_fatale
// 卡面：受诅咒的斗篷得到 +2[per_investigator] 生命值。
//       附属敌人将要被放置伤害时，改为将其中 1 点伤害放置在受诅咒的斗篷上。
//       强制 - 受诅咒的斗篷被击败时：将其放入胜利区。
//
// 读点：leavesPlayTo:'victory' 声明离场/击败去向，assetDefeated 强制窗口通过
//   api.scenario.addStoryToVictory('72007') 写入胜利区（不直接写状态）；scenarioPlayable: true
//   声明战役奖励入牌组后可打出。
export default {
  code: '72007',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  leavesPlayTo: 'victory',
  flags: {
    prop: true,
    featureFilm: 'abominableContessa',
    traits: ['Item', 'Relic', 'Prop', 'Cursed'],
    bonusHealthPerInvestigator: 2,
    redirectsOneAttachedEnemyDamage: true,
  },
  abilities: [
    {
      kind: 'forced',
      trigger: 'assetDefeated',
      label: '受诅咒的斗篷被击败时：将其放入胜利区',
      criteria: ({ source, context }) => Boolean(context && (
        context.asset?.id === source?.id
        || String(context.assetCode || context.asset?.code || '') === '72007'
      )),
      resolve: ({ api }) => {
        api.scenario.addStoryToVictory('72007')
        api.info('🦇 受诅咒的斗篷已被击败，置入胜利区。')
      },
    },
  ],
  modifiers: [],
}
