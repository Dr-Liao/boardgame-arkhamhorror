// 13093b 兹布拉莫尔特之选 · 嗜血驱使（Chosen of Zburamoarte: Compelled to Feed）
// 归属：关卡专用 · childrenOfBlood/bloodMoney（血钱战役永久双面奖励资产 · 背面）
// 卡面：永久。状态 · 疫病 · 奖励。
//       你得到 +1 [combat] 与 +1 [agility]。
//       [free] 横置本卡并释放其上封印的 1 枚血印记：对你所在地点一名敌人造成 1 点伤害，
//       并治疗你 1 点伤害。若本卡上不再封印任何血印记，将本卡翻面回“抗拒饥渴”（13093a）。
export default {
  code: '13093b',
  name: '兹布拉莫尔特之选',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    permanent: true,
    unique: true,
    linkedCardCode: '13093a',
    traits: ['Condition', 'Blight', 'Reward'],
  },
  modifiers: [
    { target: 'skill:combat', amount: 1 },
    { target: 'skill:agility', amount: 1 },
  ],
  abilities: [
    {
      kind: 'free',
      label: '横置并释放 1 枚封印血印记：对本地点敌人造成 1 伤害并治疗自身 1 伤害',
      cost: { exhaust: true },
      criteria: [({ state, inv, source, api }) => (api.sealedTokensFrom?.(source, 'blood') || 0) > 0
        && (state.enemies || []).some(enemy => !enemy.defeated && enemy.location === inv.location)],
      resolve: ({ state, inv, source, api }) => {
        if (!api.releaseSealedToken?.(source, 'blood')) return
        const enemies = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.location === inv.location)
        const targetId = enemies.length === 1
          ? enemies[0].id
          : api.choice({
            kind: 'target',
            source: '13093b',
            seat: inv.seat,
            prompt: '兹布拉莫尔特之选（嗜血驱使）：选择要造成 1 点伤害的敌人。',
            options: enemies.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
        const target = enemies.find(enemy => enemy.id === targetId) || enemies[0]
        if (target) api.damageEnemy(target, 1, inv.seat, '13093b')
        api.healDamage?.(inv.seat, 1)
        api.info?.(`🩸 嗜血驱使释放血印记：对「${target?.name || '目标'}」造成 1 点伤害并治疗自身 1 点伤害。`)
        if ((api.sealedTokensFrom?.(source, 'blood') || 0) === 0) {
          api.flipAsset?.(source, '13093a')
          api.info?.('🩸 封印的血印记已耗尽，兹布拉莫尔特之选翻回「抗拒饥渴」（13093a）。')
        }
      },
    },
    {
      kind: 'reaction',
      trigger: 'chaosTokenPhysicallyRevealed',
      label: '揭示血印记后：将其封印于本卡',
      criteria: [({ inv, context }) => context?.seat === inv.seat && context?.token === 'blood'],
      resolve: ({ source, api }) => {
        api.sealChaosTokenFromBag?.('blood', source)
      },
    },
  ],
  note: '血钱（13068）战役永久奖励资产背面，+1[战斗]/+1[敏捷] 走 modifier 管线，释放封印与翻面走 ctx.api。',
}
