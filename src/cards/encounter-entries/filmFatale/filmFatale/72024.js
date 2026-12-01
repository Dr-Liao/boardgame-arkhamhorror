// 72024 安德烈·帕特尔（André Patel: Made for the Spotlight）
// 归属：关卡专用 · filmFatale/filmFatale（致命电影）· 遭遇组 film_fatale
// 卡面：你得到 +1[agility]。
//       [reaction] 你在一次投入了至少 2 张卡牌的技能检定中成功后，横置安德烈·帕特尔：
//       立刻进行一次行动，如同现在是你的回合（本行动不计入你每回合可进行的行动次数）。
//
// 读点：+1[agility] 走 modifiers 声明；reaction 挂在 skillTestSuccess 窗口（cost.exhaust），
//   通过 api.beginImmediateAction（或回落 api.gainAction）授予不计入回合限额的立即行动，
//   全部走 ctx.api，不直接写运行时状态；scenarioPlayable: true 声明战役奖励入牌组后可打出。
export default {
  code: '72024',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    allyReward: true,
    cost: 3,
    slot: 'ally',
    traits: ['Ally', 'Performer'],
  },
  modifiers: [
    { target: 'skill:agility', amount: 1 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'skillTestSuccess',
      label: '投入至少 2 张卡牌的检定成功后横置：立刻执行一次额外行动',
      cost: { exhaust: true },
      criteria: ({ state, inv, context }) => {
        if (!inv || !context) return false
        if (context.seat != null && context.seat !== inv.seat) return false
        const committed = Number(context.committedCount ?? state?.skillTest?.commitments?.length ?? 0)
        return committed >= 2
      },
      resolve: ({ inv, api }) => {
        if (typeof api.beginImmediateAction === 'function') {
          api.beginImmediateAction(inv.seat, { source: '72024' })
        } else {
          api.gainAction(inv.seat, 1)
        }
        api.info(`🎬 安德烈·帕特尔抢占焦点：${inv.name} 立刻获得一次额外行动！`)
      },
    },
  ],
}
