// 72006 巨蛇之杖（Staff of the Serpent: Relic of the Past）
// 归属：关卡专用 · filmFatale/filmFatale（致命电影）· 遭遇组 film_fatale
// 卡面：除下述能力外，伤害不能分配给巨蛇之杖。
//       [action] 如果当前为场景 3（或作为战役奖励资产）：攻击。你本次攻击将 [willpower] 加入技能值。
//       如果本次攻击击败一名敌人，对巨蛇之杖造成 1 点伤害（如果被击败的敌人为[[精英]]，改为 2 点伤害）。
//
// 读点：actionKind:'fight' + countsAs:'fight' + target:{kind:'enemy'} → api.fight({ addSkill: 'willpower' })；
//   击败后通过 api.scenario.damageAsset 对本资产造成伤害（不直接写状态）；scenarioPlayable: true
//   声明战役奖励入牌组后可打出。
export default {
  code: '72006',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    prop: true,
    featureFilm: 'forgottenIsland',
    traits: ['Item', 'Relic', 'Prop', 'Cursed'],
    damageOnlyByOwnAbility: true,
  },
  abilities: [
    {
      kind: 'action',
      actionKind: 'fight',
      countsAs: 'fight',
      label: '攻击：本次攻击将 [willpower] 加入技能值；若击败敌人则对巨蛇之杖造成 1 点伤害（精英 2 点）',
      cost: { action: true },
      target: { kind: 'enemy' },
      criteria: ({ state }) => {
        if (state?.scenario?.id !== 'filmFatale') return true
        const act = state?.acts?.[state.actIndex ?? 0]
        const code = String(act?.originalCode || act?.code || '')
        return code === '72038' || Number(act?.stage) === 3 || String(act?.stage || '').startsWith('3')
      },
      resolve: ({ state, inv, source, target, api }) => {
        if (!target?.id) {
          api.info('没有可攻击的敌人。')
          return
        }
        const wasElite = target.elite === true
        api.fight(inv.seat, target.id, { addSkill: 'willpower', sourceCode: '72006' })
        const stillInPlay = (state.enemies || []).some(enemy => enemy.id === target.id && !enemy.defeated)
        if (!stillInPlay && source?.id) {
          const selfDamage = wasElite ? 2 : 1
          api.scenario.damageAsset(inv.seat, source.id, selfDamage, { direct: true })
          api.info(`🐍 巨蛇之杖击败「${target.name}」并反噬自身 ${selfDamage} 点伤害。`)
        }
      },
    },
  ],
  modifiers: [],
}
