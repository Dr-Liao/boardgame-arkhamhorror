// 12132 突变实验体
// 归属：关卡专用 · spreadingFlames（烈火渐起 · Spreading Flames）
// 遭遇组：mad_science
// 卡面：强制-在本敌人被击败时：其所在地点的每位调查员受到1点恐惧。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12132', scope: 'enemy', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'enemyDefeated',
    label: '突变实验体被击败时，其所在地点的每位调查员受到 1 点恐惧',
    criteria: ({ source, context }) => source.id === context.enemy?.id,
    resolve: ({ source, api }) => {
      for (const inv of api.investigatorsAt(source.location)) api.horror(inv.seat, 1)
    },
  }],
}
