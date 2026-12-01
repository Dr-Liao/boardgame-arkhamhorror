// 12147 住宅区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action]：治愈本地点的调查员和/或[[盟友]]支援总计最多2点伤害。（每场游戏仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { ALL_CARDS, hasTrait } from '../../_shared.js'

function targets(state, locationId) {
  return state.investigators.flatMap(owner => {
    if (owner.defeated || owner.resigned || owner.location !== locationId) return []
    return [
      ...(owner.damage > 0 ? [{ id: `investigator:${owner.seat}`, owner, damage: owner.damage, label: owner.name }] : []),
      ...owner.assets.filter(asset => asset.damage > 0 && hasTrait(ALL_CARDS[asset.code], 'Ally'))
        .map(asset => ({ id: asset.id, owner, asset, damage: asset.damage, label: ALL_CARDS[asset.code]?.nameZh || asset.code })),
    ]
  })
}

export default {
  code: '12147',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '在此分配最多 2 点伤害治疗',
    cost: { action: 1 },
    limit: { scope: 'perGame', owner: 'investigatorInstance' },
    criteria: ({ state, source }) => targets(state, source.id).length > 0,
    resolve: ({ state, inv, source, api }) => {
      const healed = new Map()
      const injured = targets(state, source.id)
      for (let remaining = 2; remaining > 0; remaining -= 1) {
        const candidates = injured.filter(target => target.damage > (healed.get(target) || 0))
        if (!candidates.length) break
        const id = remaining === 2 && candidates.length === 1 ? candidates[0].id : api.choice({
          kind: 'target', source: '12147', seat: inv.seat,
          prompt: `选择要治疗 1 点伤害的调查员或盟友（剩余 ${remaining} 点）。`,
          options: [
            ...candidates.map(({ id, label }) => ({ id, label })),
            ...(remaining === 1 ? [{ id: 'done', label: '完成治疗' }] : []),
          ],
        })
        const target = candidates.find(candidate => candidate.id === id)
        if (!target) break
        healed.set(target, (healed.get(target) || 0) + 1)
      }
      for (const [target, damage] of healed) {
        if (target.asset) api.healAsset(target.asset, { damage, owner: target.owner })
        else api.healDamage(target.owner.seat, damage)
      }
    },
  }],
}
