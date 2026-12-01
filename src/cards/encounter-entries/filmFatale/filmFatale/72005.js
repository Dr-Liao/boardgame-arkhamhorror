// 72005 赫利俄斯望远镜（Helios Telescope: Gate to the Cosmos）
// 归属：关卡专用 · filmFatale/filmFatale（致命电影）· 遭遇组 film_fatale
// 卡面：使用(0 碎片)。
//       [action] 花费 1 个碎片：弃掉你所在地点一名已横置的非[[精英]]敌人。
//       然后，赫利俄斯望远镜上每有 1 个剩余碎片，对任意地点的一名[[精英]]敌人造成 1 点伤害。
//
// 读点：uses/usesType + cost.uses（能力费用入口）；api.choice / api.scenario.discardEnemy /
//   api.availableUses / api.damageEnemy 全部走 ctx.api，不直接写运行时状态；scenarioPlayable: true
//   声明战役奖励入牌组后可打出。
export default {
  code: '72005',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  uses: 0,
  usesType: 'shards',
  flags: {
    prop: true,
    featureFilm: 'cosmicJourney',
    traits: ['Item', 'Relic', 'Prop', 'Cursed'],
  },
  abilities: [
    {
      kind: 'action',
      actionKind: 'activate',
      label: '花 1 碎片：弃掉同地点 1 名已横置非精英敌人，再按剩余碎片对任意精英敌人造成等量伤害',
      cost: { action: true, uses: 1 },
      resolve: ({ state, inv, source, api }) => {
        const nonElites = (state.enemies || []).filter(enemy => !enemy.defeated
          && enemy.location === inv.location
          && enemy.exhausted === true
          && !enemy.elite)
        if (nonElites.length) {
          const pickedId = nonElites.length === 1 ? nonElites[0].id : api.choice({
            kind: 'target',
            source: '72005',
            seat: inv.seat,
            prompt: '赫利俄斯望远镜：选择你所在地点一名已横置的非精英敌人将其弃掉。',
            options: nonElites.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
          const target = nonElites.find(item => item.id === pickedId) || nonElites[0]
          if (target) {
            api.scenario.discardEnemy(target)
            api.info(`🔭 赫利俄斯望远镜弃掉了「${target.name}」。`)
          }
        }
        const remainingShards = Math.max(0, Number(api.availableUses?.(source) ?? source?.uses ?? 0))
        if (remainingShards <= 0) return
        const elites = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.elite === true)
        if (!elites.length) return
        const eliteId = elites.length === 1 ? elites[0].id : api.choice({
          kind: 'target',
          source: '72005',
          seat: inv.seat,
          prompt: `赫利俄斯望远镜：选择任意地点的一名精英敌人，对其造成 ${remainingShards} 点伤害。`,
          options: elites.map(enemy => ({ id: enemy.id, label: enemy.name })),
        })
        const elite = elites.find(item => item.id === eliteId) || elites[0]
        if (elite) {
          api.damageEnemy(elite, remainingShards, inv.seat, '72005')
          api.info(`🔭 赫利俄斯望远镜向「${elite.name}」射出光束，造成 ${remainingShards} 点伤害。`)
        }
      },
    },
  ],
  modifiers: [],
}
