// 13030 兹布拉莫尔特之牙（Fang of Zburamoarte）
// 归属：关卡专用 · childrenOfBlood/riverOfBlood（血河祭祀匕首奖励剧情资产）
// 卡面：道具 · 武器 · 遗物（费用 3，手部槽，使用 4 充能，战斗图标×2）。
//       [action]：攻击。本次攻击中你得到 +3 [combat]。
//       你可花费 1 充能以额外揭示 1 枚混乱标记；若本次攻击揭示了血印记，则造成 +1 点伤害。
export default {
  code: '13030',
  name: '兹布拉莫尔特之牙',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  uses: 4,
  usesType: 'charges',
  flags: {
    cost: 3,
    slot: 'hand',
    traits: ['Item', 'Weapon', 'Relic'],
    unique: true,
  },
  modifiers: [],
  abilities: [
    {
      kind: 'action',
      countsAs: 'fight',
      label: '攻击（+3 战斗；可花 1 充能追加揭示，揭示血印记时 +1 伤害）',
      cost: { action: true },
      criteria: [({ state, inv }) => (state.enemies || []).some(enemy =>
        !enemy.defeated && enemy.location === inv.location)],
      resolve: ({ state, inv, source, api }) => {
        const enemies = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.location === inv.location)
        if (!enemies.length) return
        const targetId = enemies.length === 1
          ? enemies[0].id
          : api.choice({
            kind: 'target',
            source: '13030',
            seat: inv.seat,
            prompt: '兹布拉莫尔特之牙：选择要攻击的敌人。',
            options: enemies.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
        const target = enemies.find(enemy => enemy.id === targetId) || enemies[0]
        if (!target) return
        let extraToken = false
        const charges = Number(api.availableUses?.(source) ?? 0)
        if (charges > 0) {
          const decision = api.choice({
            kind: 'option',
            source: '13030',
            seat: inv.seat,
            prompt: '兹布拉莫尔特之牙：是否花费 1 充能额外揭示 1 枚混乱标记？',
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
        const result = api.fight(inv.seat, target.id, {
          skillBonus: 3,
          noSpend: true,
          ...(extraToken ? { extraTokens: 1 } : {}),
        })
        const revealedBlood = (state.chaos?.revealed || []).slice(beforeCount).includes('blood')
        if (result?.success && revealedBlood && !target.defeated) {
          api.damageEnemy(target, 1, inv.seat, '13030')
          api.info(`🩸 兹布拉莫尔特之牙共鸣血印记，对「${target.name}」额外造成 1 点伤害！`)
        }
      },
    },
  ],
  note: '血河（13001）祭祀匕首奖励武器，攻击与充能消耗全部走 ctx.api。',
}
