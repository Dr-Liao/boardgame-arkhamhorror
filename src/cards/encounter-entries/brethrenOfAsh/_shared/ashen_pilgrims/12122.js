// 12122 地狱猎犬
// 归属：战役共用 · brethrenOfAsh（灰烬同袍会）
// 遭遇组：ashen_pilgrims
// 卡面：猎手。
// 卡面：强制-[地狱猎犬]在敌军阶段期间攻击你后：选择并弃掉1张你控制的支援。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12122'

export default {
  code, scope: 'enemy', implemented: true,
  abilities: [{
    kind: 'forced', trigger: 'enemyAttacked',
    label: '地狱猎犬在敌军阶段攻击你后，选择并弃掉一张你控制的支援',
    criteria: ({ state, inv, source, context }) => state.phase === 'enemy'
      && context.enemy?.id === source.id && context.seat === inv.seat && !context.attackCancelled,
    resolve: ({ inv, api }) => {
      const assets = inv.assets.filter(asset => api.scenario.canDiscardAsset(inv.seat, asset.id))
      if (!assets.length) return
      const id = assets.length === 1 ? assets[0].id : api.choice({
        kind: 'asset', source: code, seat: inv.seat, prompt: '选择一张由你控制的支援弃掉。',
        options: assets.map(asset => ({ id: asset.id, label: api.cardName(asset.code) })),
      })
      if (assets.some(asset => asset.id === id)) api.scenario.discardAsset(inv.seat, id)
    },
  }],
}
