// 53001 鲜血失色 (1)
// 卡面：作为打出鲜血失色的额外费用，受到2点伤害。
// 卡面：攻击。本次攻击不使用[combat]，改为使用[willpower]。本次攻击得到+2[willpower]并造成+2伤害。

import { attackableEnemies } from './_shared.js'

export default {
  code: '53001',
  playCondition: [{
    when: ({ state, inv }) => attackableEnemies(state, inv).length > 0,
    message: '所在地点没有可攻击的敌人（冷漠敌人需要先主动交战，或使用忽略冷漠的攻击）',
  }],
  abilities: [
    {
      kind: 'played',
      label: '鲜血失色：额外受到 2 点伤害，以意志 +2 攻击并造成 +2 伤害',
      countsAs: 'fight',
      resolve: ({ state, inv, api }) => {
        api.damage(inv.seat, 2)
        if (inv.defeated) return
        const targets = attackableEnemies(state, inv)
        if (!targets.length) {
          api.info('没有可攻击的敌人。')
          return
        }
        const chosen = targets.length === 1 ? targets[0].id
          : api.choice({
            kind: 'target',
            source: '53001',
            seat: inv.seat,
            prompt: '选择攻击目标。',
            options: targets.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
        const target = targets.find(enemy => enemy.id === chosen) || targets[0]
        api.fight(inv.seat, target.id, { skill: 'willpower', combatBonus: 2, damageBonus: 2 })
      },
    },
  ],
  modifiers: [],
}
