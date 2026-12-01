// 53003 去伪存真 (2)
// 卡面：在你所在地点的调查员控制的支援卡牌上放置总计2秘密。(如果你所在地点有线索，改为3秘密。)

export default {
  code: '53003',
  abilities: [
    {
      kind: 'played',
      label: '在同地点调查员控制的支援上放置总计 2（地点有线索则 3）秘密',
      resolve: ({ state, inv, api }) => {
        const here = state.locations.find(location => location.id === inv.location)
        const total = (here?.clues || 0) > 0 ? 3 : 2
        const secretAssets = () => api.investigatorsAt(inv.location).flatMap(owner =>
          (owner.assets || [])
            .filter(asset => String(asset.usesType || '').toLowerCase() === 'secrets')
            .map(asset => ({ owner, asset })))
        const initial = secretAssets()
        if (!initial.length) {
          api.info('你所在地点没有可放置秘密的支援。')
          return
        }
        let placed = 0
        for (let step = 0; step < total; step++) {
          const candidates = secretAssets()
          if (!candidates.length) break
          const chosenId = candidates.length === 1
            ? candidates[0].asset.id
            : api.choice({
              kind: 'target',
              source: '53003',
              seat: inv.seat,
              prompt: `「去伪存真」：选择放置第 ${step + 1}/${total} 点秘密的支援。`,
              options: candidates.map(({ owner, asset }) => ({
                id: asset.id,
                label: `${owner.name} 的「${api.cardName(asset.code)}」`,
              })),
            })
          const picked = candidates.find(item => item.asset.id === chosenId) || candidates[0]
          api.addUses(picked.asset, 1)
          placed++
        }
        api.info(`「去伪存真」共放置了 ${placed} 点秘密。`)
      },
    },
  ],
  modifiers: [],
}
