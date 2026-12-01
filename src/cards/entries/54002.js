// 54002 圣化之镜 (3)
// 卡面：每套牌库仅限一张。
// 卡面：[reaction]在你打出一张舒缓旋律时，将上面的所有的“2”改为“3”，或结算后不弃掉，改为将其洗回你的牌库。
// 卡面：强制 - 在圣化之镜入场后：查找你的绑定卡牌，找出3张舒缓旋律。将其中一张加入你手牌，将其余2张洗入你的牌库。

function healCandidates(state, inv) {
  const out = []
  for (const owner of state.investigators) {
    if (owner.defeated || owner.resigned || owner.location !== inv.location) continue
    if ((owner.damage || 0) > 0) {
      out.push({ id: `dmg:${owner.seat}`, kind: 'damage', seat: owner.seat, label: `${owner.name} 的 1 点伤害` })
    }
    if ((owner.horror || 0) > 0) {
      out.push({ id: `hor:${owner.seat}`, kind: 'horror', seat: owner.seat, label: `${owner.name} 的 1 点恐惧` })
    }
    for (const ally of owner.assets || []) {
      const def = state.cards?.[ally.code]
      const isAlly = (def?.traits || []).some(trait => String(trait).toLowerCase() === 'ally')
      if (!isAlly) continue
      const name = def?.nameZh || def?.name || ally.code
      if ((ally.damage || 0) > 0) {
        out.push({ id: `assetDamage:${ally.id}`, kind: 'assetDamage', asset: ally, owner: owner.seat, label: `${name} 的 1 点伤害` })
      }
      if ((ally.horror || 0) > 0) {
        out.push({ id: `assetHorror:${ally.id}`, kind: 'assetHorror', asset: ally, owner: owner.seat, label: `${name} 的 1 点恐惧` })
      }
    }
  }
  return out
}

export default {
  code: '54002',
  abilities: [
    {
      kind: 'entersPlay',
      label: '入场：检索 3 张舒缓旋律（1 张入手，其余洗回牌库）',
      resolve: ({ inv, api }) => {
        api.bonded.retrieve(inv.seat, '54002')
      },
    },
    {
      kind: 'reaction',
      trigger: 'eventPlayed',
      limit: { scope: 'perWindow', owner: 'instance' },
      label: '打出舒缓旋律时：将“2”改为“3”（额外治疗 1 点），或洗回牌库',
      criteria: [({ inv, context }) => context?.seat === inv.seat && context?.cardCode === '05314'],
      resolve: ({ state, inv, api }) => {
        const answer = api.choice({
          kind: 'effect',
          source: '54002',
          seat: inv.seat,
          prompt: '「圣化之镜」：选择一项强化本次「舒缓旋律」。',
          options: [
            { id: 'upgrade', label: '将卡面“2”改为“3”（额外治愈 1 点伤害或恐惧）' },
            { id: 'shuffle', label: '不弃掉，将「舒缓旋律」洗回你的牌库' },
          ],
        })
        if (answer === 'shuffle') {
          if (api.moveCard({ code: '05314', from: 'discard', to: 'deckTop', ownerSeat: inv.seat })) {
            api.shuffleDeck(inv.seat)
            api.info(`🪞 「圣化之镜」将「舒缓旋律」洗回 ${inv.name} 的牌库。`)
          }
          return
        }
        const candidates = healCandidates(state, inv)
        if (!candidates.length) {
          api.info('🪞 「圣化之镜」：当前没有可额外治愈的伤害或恐惧。')
          return
        }
        const pickedId = candidates.length === 1 ? candidates[0].id : api.choice({
          kind: 'heal',
          source: '54002',
          seat: inv.seat,
          canSkip: true,
          prompt: '「圣化之镜」：选择额外第 3 点治疗的对象（伤害或恐惧）。',
          options: [{ id: 'done', label: '不再治疗' }, ...candidates.map(item => ({ id: item.id, label: item.label }))],
        })
        if (pickedId === 'done' || pickedId === undefined) return
        const picked = candidates.find(item => item.id === pickedId)
        if (!picked) return
        if (picked.kind === 'damage') api.healDamage(picked.seat, 1)
        else if (picked.kind === 'horror') api.healHorror(picked.seat, 1)
        else if (picked.kind === 'assetDamage') api.healAsset(picked.asset, { damage: 1 })
        else if (picked.kind === 'assetHorror') api.healAsset(picked.asset, { horror: 1, owner: state.investigators[picked.owner] })
      },
    },
  ],
  modifiers: [],
}
