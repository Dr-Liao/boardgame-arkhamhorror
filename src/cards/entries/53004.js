// 53004 古代巨石 · 一瞬思绪 (4)
// 卡面：研究完成。使用(X秘密)。X为“你鉴定了古代巨石”旁括号内的数字。
// 卡面：[reaction]在你抽取任意数量的卡牌时，花费等量的秘密：移动等量的次数。

const drawnAmount = context => {
  if (Array.isArray(context?.drawnCodes)) return context.drawnCodes.length
  return Math.max(0, Number(context?.count) || 0)
}

export default {
  code: '53004',
  usesFromStoneRecord: true,
  usesType: 'secrets',
  researchRequirement: 'identifiedTheAncientStone',
  abilities: [
    {
      kind: 'reaction',
      trigger: 'cardsDrawn',
      limit: { scope: 'perWindow', owner: 'instance' },
      label: '抽牌时花费等量秘密：移动等量次数',
      criteria: [({ inv, source, context }) => {
        const count = drawnAmount(context)
        return context?.seat === inv.seat && count > 0 && (source?.uses || 0) >= count
      }],
      resolve: ({ inv, source, context, api }) => {
        const count = drawnAmount(context)
        if (!source || count < 1 || !api.spendUses(source, count)) return
        let moved = 0
        for (let step = 0; step < count; step++) {
          const destinations = api.moveDestinations(inv.seat)
          if (!destinations.length) break
          const chosen = destinations.length === 1 ? destinations[0]
            : api.choice({
              kind: 'location',
              source: '53004',
              seat: inv.seat,
              prompt: `「古代巨石」：选择第 ${step + 1}/${count} 次移动的目标地点。`,
              options: destinations.map(id => ({ id, label: api.locationName(id) })),
            })
          if (!destinations.includes(chosen)) break
          api.moveInvestigator(inv.seat, chosen)
          moved++
        }
        api.info(`🗿 「古代巨石」花费 ${count} 秘密，${inv.name} 移动了 ${moved} 次。`)
      },
    },
  ],
  modifiers: [],
}
