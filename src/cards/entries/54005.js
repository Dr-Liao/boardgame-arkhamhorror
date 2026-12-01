// 54005 宝剑骑士 (3)
// 卡面：[reaction]在你技能检定将要成功时：你本次技能检定得到+1技能值。你可以弃掉宝剑骑士，改为得到+3技能值。
// 卡面：[reaction]在游戏开始时，如果宝剑骑士在你起始手牌中：将其放置入场。

export default {
  code: '54005',
  abilities: [
    {
      kind: 'reaction',
      trigger: 'wouldSucceedTest',
      label: '检定将要成功时：技能值 +1（可弃置自身改为 +3）',
      limit: { scope: 'perTest', owner: 'instance' },
      criteria: [({ inv, context }) => context?.seat === inv.seat
        && Number(context.testValue) >= Number(context.difficulty)],
      resolve: ({ inv, source, context, api }) => {
        const canDiscard = Boolean(source && api.investigatorTools.canDiscardAsset(inv.seat, source))
        const options = [{ id: 'keep', label: '保留宝剑骑士（本次检定 +1 技能值）' }]
        if (canDiscard) options.push({ id: 'discard', label: '弃掉宝剑骑士（改为本次检定 +3 技能值）' })
        const answer = options.length === 1 ? 'keep' : api.choice({
          kind: 'effect',
          source: '54005',
          seat: inv.seat,
          prompt: '「宝剑骑士」：选择本次技能检定的加值方式。',
          options,
        })
        let delta = 1
        if (answer === 'discard' && source && api.discardAsset(inv.seat, source)) {
          delta = 3
        }
        api.setReactionFlag('testBonus', (Number(context.testBonus) || 0) + delta, context)
        api.info(`⚔️ 「宝剑骑士」：${inv.name} 本次技能检定得到 +${delta} 技能值。`)
      },
    },
    {
      kind: 'reaction',
      trigger: 'scenarioStarts',
      label: '游戏开始时若在起始手牌中：放置入场',
      fromHand: true,
      noPlayCost: true,
      criteria: [({ inv }) => (inv.hand || []).includes('54005')],
      resolve: ({ inv, api }) => {
        if (!inv.hand.includes('54005')) return
        const slot = api.tarotSlotInfo(inv)
        if (slot.free <= 0) {
          api.info('塔罗槽已满，保留「宝剑骑士」在手牌。')
          return
        }
        api.putIntoPlay(inv.seat, '54005')
      },
    },
  ],
  modifiers: [],
}
