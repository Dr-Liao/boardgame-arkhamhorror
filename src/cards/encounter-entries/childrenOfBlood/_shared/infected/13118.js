// 13118 血疫（The Blood Blight）
// 归属：战役共用 · childrenOfBlood/_shared/infected（在血河/新地平线/血钱三章 treacheries 中均有声明）
// 卡面：永久。弱点。诅咒 · 疫病。
//       显现 - 将血疫放置入场，置于你的威胁区域。
//       强制 - 一轮结束时：将混乱袋中 1 枚血印记封印在你的调查员卡上（上限 3 枚）。
//       [action]：选择你身上封印的 1–3 枚血印记，对你所在地点的一名调查员造成等量伤害并释放这些标记
//       （若以此方式释放了 3 枚血印记，再从混乱袋移除 1 枚血印记）。
export default {
  code: '13118',
  name: '血疫',
  scope: 'treachery',
  implemented: true,
  treacheryRule: { threatArea: true },
  flags: {
    permanent: true,
    weakness: true,
    traits: ['Curse', 'Blight'],
  },
  encounterResolve(_state, inv, card, api) {
    api.threat(inv.seat, card.code)
    return true
  },
  abilities: [
    {
      kind: 'forced',
      trigger: 'roundEnds',
      label: '一轮结束时：从混乱袋封印 1 枚血印记到本卡（上限 3 枚）',
      criteria: [({ state, inv, source, api }) => (inv.threat || []).includes(source)
        && (api.sealedTokensFrom?.(source, 'blood') || 0) < 3
        && (state.chaosBag || []).includes('blood')],
      resolve: ({ source, api }) => {
        if (api.sealChaosTokenFromBag?.('blood', source)) {
          api.info?.('🩸 血疫发作：从混乱袋封印了 1 枚血印记。')
        }
      },
    },
    {
      kind: 'action',
      actionKind: 'activate',
      label: '释放 1–3 枚封印血印记：对同地点一名调查员造成等量伤害（释放 3 枚则另移除袋中 1 枚血印记）',
      cost: { action: true },
      criteria: [({ inv, source, api }) => (inv.threat || []).includes(source)
        && (api.sealedTokensFrom?.(source, 'blood') || 0) > 0],
      resolve: ({ state, inv, source, api }) => {
        const sealedCount = Math.min(3, api.sealedTokensFrom?.(source, 'blood') || 0)
        if (sealedCount <= 0) return
        const amountOptions = Array.from({ length: sealedCount }, (_, i) => ({
          id: String(i + 1),
          label: `释放 ${i + 1} 枚血印记并造成 ${i + 1} 点伤害${i + 1 === 3 ? '（额外移除袋中 1 枚血印记）' : ''}`,
        }))
        const pickedAmount = sealedCount === 1
          ? 1
          : Number(api.choice({
            kind: 'option',
            source: '13118',
            seat: inv.seat,
            prompt: '血疫：选择要释放的血印记数量（1–3 枚）。',
            options: amountOptions,
          }) || 1)
        const count = Math.max(1, Math.min(sealedCount, pickedAmount))
        const colocated = (state.investigators || []).filter(member =>
          member && !member.defeated && !member.resigned && member.location === inv.location)
        const targetSeat = colocated.length <= 1
          ? inv.seat
          : Number(api.choice({
            kind: 'target',
            source: '13118',
            seat: inv.seat,
            prompt: `血疫：选择同地点承受 ${count} 点伤害的调查员。`,
            options: colocated.map(member => ({ id: String(member.seat), label: member.name })),
          }) ?? inv.seat)
        api.damage(targetSeat, count)
        for (let i = 0; i < count; i += 1) api.releaseSealedToken?.(source, 'blood')
        if (count === 3 && (state.chaosBag || []).includes('blood')) {
          api.removeChaosToken?.('blood')
          api.info?.('🩸 血疫净化：释放 3 枚血印记后额外从混乱袋移除了 1 枚血印记！')
        }
      },
    },
  ],
  note: '《血之子》战役专属永久弱点，在三章 treacheries 均有声明，精准归属 childrenOfBlood/_shared/infected/13118.js。',
}
