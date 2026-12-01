// 54006 良好人脉 (3)
// 卡面：每位调查员仅限1张。
// 卡面：[free]横置良好人脉：你每有4资源，你本次技能检定得到技能值+1。
// 卡面：[free]花费2资源：重整良好人脉。(每轮仅限一次。)

export default {
  code: '54006',
  limitPerInvestigator: true,
  abilities: [
    {
      kind: 'free',
      trigger: 'test.beforeCommit',
      label: '横置：每 4 资源使本次检定 +1',
      cost: { exhaust: true },
      duringOwnSkillTest: true,
      resolve: ({ inv, api }) => {
        const bonus = Math.floor((inv.resources || 0) / 4)
        if (bonus > 0) api.addPendingTestBonus(bonus)
      },
    },
    {
      kind: 'free',
      label: '花费 2 资源：重整良好人脉（每轮仅限一次）',
      cost: { resources: 2 },
      limit: { scope: 'perRound', owner: 'instance' },
      criteria: [({ source }) => Boolean(source?.exhausted)],
      resolve: ({ inv, source, api }) => {
        if (!source) return
        if (api.assetsCannotReady(inv)) {
          api.info('当前效果禁止支援重整。')
          return
        }
        api.ready(source)
        api.info(`🤝 ${inv.name} 花费 2 资源重整了「良好人脉」。`)
      },
    },
  ],
  modifiers: [],
}
