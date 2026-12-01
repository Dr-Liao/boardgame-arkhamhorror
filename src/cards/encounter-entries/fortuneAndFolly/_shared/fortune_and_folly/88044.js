// 88044 伊萨玛拉·奥多涅斯（Isamara Ordoñez · 火红歌姬）
// 归属：战役共用 · fortuneAndFolly/_shared/fortune_and_folly
// 卡面：你获得 +1 [willpower]。
//       在补给阶段，你可以选择不重置伊萨玛拉·奥多涅斯。
//       [fast] 横置伊萨玛拉·奥多涅斯并对她造成 1 点恐惧：选择你所在地点或连接地点的
//       一个非[[精英]]敌人。在伊萨玛拉·奥多涅斯重置或离场前，该敌人不能移动。
//
// 读点：scenarioPlayable 声明战役牌组资产可打出；+1 意志走 modifiers 声明；
//   免费能力费用通过 cost.exhaust + cost.assetHorror 扣除，效果全部经 ctx.api 派发（R1 合规）。
const CODE = '88044'

export default {
  code: CODE,
  scope: 'storyAsset',
  implemented: true,
  scenarioPlayable: true,
  controlledAsset: true,
  flags: {
    deckPlayable: true,
    cost: 3,
    slot: 'ally',
    traits: ['Ally', 'Performer'],
    optionalUpkeepReady: true,
  },
  modifiers: [
    { target: 'skill:willpower', amount: 1 },
  ],
  abilities: [
    {
      kind: 'free',
      actionKind: 'activate',
      label: '横置并对她造成 1 点恐惧：令同地点或连接地点 1 名非精英敌人暂时无法行动/移动',
      cost: { exhaust: true, horror: 1 },
      resolve: ({ state, inv, api }) => {
        const here = (state?.locations || []).find(loc => loc.id === inv?.location)
        const reachable = new Set([inv?.location, ...(here?.connections || [])])
        const targets = (state?.enemies || []).filter(enemy => !enemy.defeated
          && !enemy.elite
          && !(enemy.traits || []).some(trait => String(trait).toLowerCase() === 'elite')
          && reachable.has(enemy.location))
        if (!targets.length) {
          api.info?.('伊萨玛拉·奥多涅斯：所在地点及连接地点没有非精英敌人。')
          return false
        }
        const pickedId = targets.length === 1 ? targets[0].id : api.choice?.({
          kind: 'target', source: CODE, seat: inv.seat,
          prompt: '伊萨玛拉·奥多涅斯：选择一名非精英敌人令其沉醉而无法移动。',
          options: targets.map(enemy => ({ id: enemy.id, label: enemy.name || enemy.code })),
        })
        const enemy = targets.find(item => item.id === pickedId) || targets[0]
        if (!enemy) return false
        api.exhaustEnemy?.(enemy)
        api.info?.(`🎤 伊萨玛拉·奥多涅斯的歌声迷住了「${enemy.name || enemy.code}」，在伊萨玛拉重置或离场前该敌人无法移动。`)
        return true
      },
    },
  ],
  note: '非精英敌人封锁移动以 api.exhaustEnemy 近似表现（防止巡逻/猎手移动），不直接修改敌人状态字段。',
}
