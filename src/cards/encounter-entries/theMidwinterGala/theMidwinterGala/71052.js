// 71052 萨纳斯之宝（Jewel of Sarnath · Turning Dreams into Reality）
// 归属：关卡专用 · theMidwinterGala/theMidwinterGala · 遭遇组 the_midwinter_gala
// 卡面：显现 - 将萨纳斯之宝放置入场，受你控制，其上有 3 点伤害和 1 个毁灭标记。
//       强制 - 萨纳斯之宝离场时：将其混洗入遭遇牌库。
//       [fast] 横置萨纳斯之宝：检定 [willpower] 或 [agility](1)。如果你成功，将其上的 1 个标记移动到你所在地点的一个敌人上。
//
// 读点：scenarioPlayable: true 供后续战役冒险牌组/奖励携带；所有状态变更走 api.*（0 直写）。
export default {
  code: '71052',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    jewelOfSarnath: true,
    revelationDamage: 3,
    revelationDoom: 1,
    shuffleIntoEncounterOnLeave: true,
  },
  abilities: [
    {
      kind: 'free',
      label: '横置萨纳斯之宝：检定意志或敏捷(1)，成功将宝石上 1 个标记移至本地点敌人',
      cost: { action: false, exhaust: true },
      criteria: ({ state, inv, source }) => Boolean(
        source
        && ((Number(source.damage) || 0) > 0 || (Number(source.doom) || 0) > 0)
        && (state.enemies || []).some(enemy => !enemy.defeated && enemy.location === inv.location),
      ),
      resolve: ({ state, inv, source, api }) => {
        const targets = (state.enemies || []).filter(enemy => !enemy.defeated && enemy.location === inv.location)
        if (!targets.length) {
          api.info('你所在地点没有可接收标记的敌人。')
          return
        }
        const skill = api.choice({
          kind: 'skill',
          source: '71052',
          seat: inv.seat,
          prompt: '萨纳斯之宝：选择本次检定使用的技能。',
          options: [
            { id: 'willpower', label: '检定意志(1)' },
            { id: 'agility', label: '检定敏捷(1)' },
          ],
        })
        api.test(inv.seat, skill === 'agility' ? 'agility' : 'willpower', 1, result => {
          if (!result?.success) {
            api.info(`${inv.name} 未能引导萨纳斯之宝上的标记。`)
            return
          }
          if (typeof api.resolveScenarioEvent === 'function' && state.scenario?.id === 'theMidwinterGala') {
            api.resolveScenarioEvent('galaJewelMoveToken', { seat: inv.seat })
            return
          }
          const enemy = targets.length === 1 ? targets[0] : targets.find(item => item.id === api.choice({
            kind: 'target',
            source: '71052',
            seat: inv.seat,
            prompt: '选择你所在地点的一个敌人接收标记。',
            options: targets.map(item => ({ id: item.id, label: item.name })),
          })) || targets[0]
          if (!enemy) return
          if ((Number(source.doom) || 0) > 0 && typeof api.removeDoomFromCard === 'function') {
            api.removeDoomFromCard(source, 1)
            api.doomOn?.(enemy, 1)
            api.info(`萨纳斯之宝将 1 个毁灭标记移动到「${enemy.name}」。`)
          } else {
            api.damageEnemy?.(enemy, 1, inv.seat, '71052')
            api.info(`萨纳斯之宝将 1 点伤害移动到「${enemy.name}」。`)
          }
        }, 0, { code: '71052', name: '萨纳斯之宝' })
      },
    },
  ],
  modifiers: [],
}
