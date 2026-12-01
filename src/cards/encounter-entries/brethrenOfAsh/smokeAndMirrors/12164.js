// 12164 独行无赖
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：gangs_of_arkham
// 卡面：猎手。猎物（资源最多）。反击。
// 卡面：强制-[独行无赖]与你交战后：失去1资源。如果你不能这么做，本敌人攻击你。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12164',
  scope: 'enemy',
  implemented: true,
  abilities: [{
    kind: 'forced',
    trigger: 'enemyEngaged',
    silent: true,
    label: '交战后：失去 1 个资源，若无法失去则受到攻击',
    criteria: ({ inv, source, context }) => source.id === context.enemy?.id && inv.seat === context.seat,
    resolve: ({ inv, source, api }) => {
      if (inv.resources >= 1) api.loseResources(inv.seat, 1)
      else api.scenario.attack(source, inv)
    },
  }],
}
