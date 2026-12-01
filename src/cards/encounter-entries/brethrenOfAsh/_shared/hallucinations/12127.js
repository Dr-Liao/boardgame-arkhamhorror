// 12127 超维幻想
// 归属：战役共用 · brethrenOfAsh（灰烬同袍会）
// 遭遇组：hallucinations
// 卡面：显现-检定[willpower]或[intellect](X)，其中X为你的手牌数。如果你检定失败，受到1点伤害并随机弃掉你1张手牌。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const code = '12127'

export default {
  code, scope: 'treachery', implemented: true,
  encounterResolve(state, inv, card, api) {
    const difficulty = inv.hand.length
    const skill = api.choose({
      kind: 'skill', source: code, seat: inv.seat, prompt: '超维幻想：选择检定的技能。',
      options: [
        { id: 'willpower', label: `意志（${difficulty}）` },
        { id: 'intellect', label: `智识（${difficulty}）` },
      ],
    })
    if (!['willpower', 'intellect'].includes(skill)) return false
    api.test(inv.seat, skill, difficulty, result => {
      if (result.success) return
      api.damage(inv.seat, 1)
      api.discardRandom(inv.seat, 1)
    }, 0, { type: 'encounter', code })
    return false
  },
}
