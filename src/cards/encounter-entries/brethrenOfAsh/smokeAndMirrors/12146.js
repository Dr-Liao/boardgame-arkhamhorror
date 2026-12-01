// 12146 商业区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[reaction]你发现本地点的线索后：治愈本地点的一位调查员或一个[[盟友]]支援1点恐惧。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { ALL_CARDS, hasTrait } from '../../_shared.js'

function targets(state, locationId) {
  return state.investigators.flatMap(owner => {
    if (owner.defeated || owner.resigned || owner.location !== locationId) return []
    return [
      ...(owner.horror > 0 ? [{ id: `investigator:${owner.seat}`, owner, label: owner.name }] : []),
      ...owner.assets.filter(asset => asset.horror > 0 && hasTrait(ALL_CARDS[asset.code], 'Ally'))
        .map(asset => ({ id: asset.id, owner, asset, label: ALL_CARDS[asset.code]?.nameZh || asset.code })),
    ]
  })
}

export default {
  code: '12146',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'reaction',
    trigger: 'clueDiscovered',
    label: '在此发现线索后：治疗此处 1 点恐惧',
    criteria: ({ state, inv, source, context }) =>
      context.seat === inv.seat && context.location === source.id && context.amount > 0
        && targets(state, source.id).length > 0,
    resolve: ({ state, inv, source, api }) => {
      const candidates = targets(state, source.id)
      const id = candidates.length === 1 ? candidates[0].id : api.choice({
        kind: 'target', source: '12146', seat: inv.seat,
        prompt: '选择要治疗 1 点恐惧的调查员或盟友。',
        options: candidates.map(({ id, label }) => ({ id, label })),
      })
      const target = candidates.find(candidate => candidate.id === id)
      if (!target) return
      if (target.asset) api.healAsset(target.asset, { horror: 1, owner: target.owner })
      else api.healHorror(target.owner.seat, 1)
    },
  }],
}
