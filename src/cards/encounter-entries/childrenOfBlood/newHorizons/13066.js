// 13066 猩红之歌（Sanguine Song）
// 归属：关卡专用 · childrenOfBlood/newHorizons（新地平线隐秘实验室奖励剧情资产）
// 卡面：法术（费用 3，法术槽，使用 4 充能，智力图标×2）。
//       [action]：调查。本次调查中你得到 +3 [intellect]。
//       你可花费 1 充能以额外揭示 1 枚混乱标记；若本次调查揭示了血印记，则额外发现 1 个线索。
export default {
  code: '13066',
  name: '猩红之歌',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  uses: 4,
  usesType: 'charges',
  flags: {
    cost: 3,
    slot: 'arcane',
    traits: ['Spell'],
  },
  modifiers: [],
  abilities: [
    {
      kind: 'action',
      countsAs: 'investigate',
      label: '调查（+3 智力；可花 1 充能追加揭示，揭示血印记时额外发现 1 线索）',
      cost: { action: true },
      resolve: ({ state, inv, source, api }) => {
        let extraToken = false
        const charges = Number(api.availableUses?.(source) ?? 0)
        if (charges > 0) {
          const decision = api.choice({
            kind: 'option',
            source: '13066',
            seat: inv.seat,
            prompt: '猩红之歌：是否花费 1 充能额外揭示 1 枚混乱标记？',
            options: [
              { id: 'spend', label: '花费 1 充能：额外揭示 1 枚混乱标记' },
              { id: 'skip', label: '不花费充能' },
            ],
          })
          if (decision === 'spend' && api.spendUses?.(source, 1)) {
            extraToken = true
          }
        }
        const beforeCount = (state.chaos?.revealed || []).length
        const result = api.investigate(inv.seat, {
          skillBonus: 3,
          ...(extraToken ? { extraTokens: 1 } : {}),
        })
        const revealedBlood = (state.chaos?.revealed || []).slice(beforeCount).includes('blood')
        if (result?.success && revealedBlood) {
          api.discoverClue(inv.seat, 1, inv.location)
          api.info('🩸 猩红之歌共鸣血印记，额外发现了 1 个线索！')
        }
      },
    },
  ],
  note: '新地平线（13031）奥术符号手稿奖励法术，调查与充能消耗全部走 ctx.api。',
}
