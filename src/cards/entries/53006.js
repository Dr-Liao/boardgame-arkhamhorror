// 53006 柯尔特袖珍手枪 (2)
// 卡面：使用(5子弹)。
// 卡面：[action]花费1子弹：攻击。你本次攻击得到+2[combat]。本次攻击造成+1伤害。
// 卡面：强制 - 当一轮结束时，如果你执行过柯尔特袖珍手枪的“[action]”能力：将其弃掉。

import { attackableEnemies } from './_shared.js'

const usedFlagKey = source => `colt53006UsedRound:${source?.id || '53006'}`

export default {
  code: '53006',
  uses: 5,
  usesType: 'ammo',
  abilities: [
    {
      kind: 'action',
      countsAs: 'fight',
      label: '花费 1 子弹：攻击（战斗 +2，伤害 +1）',
      cost: { action: true, uses: 1 },
      criteria: [({ state, inv }) => attackableEnemies(state, inv).length > 0],
      resolve: ({ state, inv, source, api }) => {
        if (source) api.setScenarioFlag(usedFlagKey(source), state.round)
        const targets = attackableEnemies(state, inv)
        if (!targets.length) {
          api.info('没有可攻击的敌人。')
          return
        }
        const chosen = targets.length === 1 ? targets[0].id
          : api.choice({
            kind: 'target',
            source: '53006',
            seat: inv.seat,
            prompt: '选择要攻击的敌人。',
            options: targets.map(enemy => ({ id: enemy.id, label: enemy.name })),
          })
        const target = targets.find(enemy => enemy.id === chosen) || targets[0]
        api.fight(inv.seat, target.id, { combatBonus: 2, damageBonus: 1, noSpend: true, assetId: source?.id })
      },
    },
    {
      kind: 'forced',
      trigger: 'roundEnds',
      label: '一轮结束时：若本轮执行过本卡主动能力则弃置',
      criteria: [({ state, source }) => Boolean(source && state.scenarioFlags?.[usedFlagKey(source)] === state.round)],
      resolve: ({ inv, source, api }) => {
        if (!source) return
        api.setScenarioFlag(usedFlagKey(source), null)
        api.discardAsset(inv.seat, source)
        api.info(`🔫 「${api.cardName('53006')}」本轮已开火，一轮结束时被弃掉。`)
      },
    },
  ],
  modifiers: [],
}
