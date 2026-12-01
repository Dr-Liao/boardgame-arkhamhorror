// 12124 宇宙恶魔
// 归属：战役共用 · brethrenOfAsh（灰烬同袍会）
// 遭遇组：cosmic_evils
// 卡面：险境。
// 卡面：显现-你必须（选择一项）：
// 卡面：-在当前密谋上放置1个毁灭标记。本效果能导致密谋推进。
// 卡面：-受到1点直接伤害和1点直接恐惧。[宇宙恶魔]获得涌动。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12124'

export default {
  code, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    const choice = api.choose({
      kind: 'effect', source: code, seat: inv.seat, prompt: '宇宙恶魔：选择一项。',
      options: [
        { id: 'doom', label: '在当前密谋放置 1 个毁灭标记' },
        { id: 'harm', label: '受到 1 点直接伤害和 1 点直接恐惧；宇宙恶魔获得涌动' },
      ],
    })
    if (choice === 'doom') {
      api.addDoom(1)
      return false
    }
    if (choice === 'harm') {
      api.harm(inv.seat, { damage: 1, horror: 1, direct: true })
      return { gainSurge: true }
    }
    return false
  },
}
