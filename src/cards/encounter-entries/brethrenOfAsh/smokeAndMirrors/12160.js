// 12160 疑窦丛生
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：dead_ends
// 卡面：显现-在最近的没有毁灭标记的敌人上放置1个毁灭标记。如果未因本效果放置毁灭标记，[疑窦丛生]获得涌动。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const CODE = '12160'

export default {
  code: CODE,
  scope: 'treachery',
  implemented: true,
  encounterResolve(state, inv, card, api) {
    const candidates = api.nearestEnemies(inv, { predicate: enemy => !(enemy.doom > 0) })
    if (!candidates.length) return { gainSurge: true }
    const id = candidates.length === 1 ? candidates[0].id : api.choice({
      kind: 'enemy', source: CODE, seat: state.campaign?.leadSeat ?? inv.seat,
      prompt: '疑窦丛生：选择一名距离最近且没有毁灭标记的敌人。',
      options: candidates.map(enemy => ({ id: enemy.id, label: enemy.name })),
    })
    const enemy = candidates.find(candidate => candidate.id === id)
    if (!enemy || !api.doomOn(enemy, 1)) return { gainSurge: true }
    api.info(`「疑窦丛生」在「${enemy.name}」上放置 1 个毁灭标记。`)
    return false
  },
}
