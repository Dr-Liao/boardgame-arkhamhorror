// 53002 求生匕首 (2)
// 卡面：[action]：攻击。你本次攻击得到+2[combat]。
// 卡面：[reaction]在敌军阶段期间，敌人攻击你时(在此次攻击结算前)，横置求生匕首：攻击。本次攻击以刚刚发起攻击的敌人为目标。本次攻击你得到+2[combat]并造成+1伤害。

export default {
  code: '53002',
  abilities: [
    {
      kind: 'action',
      label: '攻击（战斗 +2）',
      cost: { action: true },
      effect: { type: 'fight', combatBonus: 2, damageBonus: 0 },
    },
    {
      kind: 'reaction',
      trigger: 'enemyAttack',
      countsAs: 'fight',
      label: '敌军阶段敌人攻击你前横置反击（战斗 +2，伤害 +1）',
      cost: { exhaust: true },
      criteria: [({ state, inv, context }) => state.phase === 'enemy'
        && context?.seat === inv.seat
        && Boolean(context?.enemy)
        && state.enemies.includes(context.enemy)],
      resolve: ({ inv, api, context }) => {
        const attacker = context?.enemy
        if (!attacker || !api.isEnemyInPlay(attacker)) return
        api.fight(inv.seat, attacker.id, { combatBonus: 2, damageBonus: 1, noSpend: true })
      },
    },
  ],
  modifiers: [],
}
