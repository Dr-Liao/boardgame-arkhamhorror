// 12157 奥术锁
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arcane_lock
// 卡面：显现-将[奥术锁]附属到你所在地点。每个地点仅限1张。
// 卡面：作为进入或离开所附属地点的额外费用，你必须花费1个行动。
// 卡面：[action]：检定[willpower]或[intellect](4)。如果你检定成功，弃掉[奥术锁]。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const CODE = '12157'

export default {
  code: CODE,
  scope: 'treachery',
  implemented: true,
  treacheryRule: {
    movementActionCost: 1,
    attachmentAbilities: [{
      kind: 'action',
      actionKind: 'activate',
      label: '意志或智力检定（4），成功则弃掉奥术锁',
      cost: { action: 1 },
      resolve: ({ inv, source, api }) => {
        const skill = api.choice({
          kind: 'skill', source: CODE, seat: inv.seat,
          prompt: '奥术锁：选择要检定的技能。',
          options: [{ id: 'willpower', label: '意志' }, { id: 'intellect', label: '智力' }],
        })
        if (skill !== 'willpower' && skill !== 'intellect') return
        api.test(inv.seat, skill, 4, {
          source: { type: 'treachery', code: CODE, ability: true },
          resolve: result => { if (result.success) api.scenario.discardAttachment(source) },
        })
      },
    }],
  },
  encounterResolve(state, inv, card, api, { location }) {
    if (!location || location.attachments?.some(item => (item.originalCode || item.code) === CODE)) {
      return false
    }
    return Boolean(api.attachToLocation(location.id, { code: CODE, id: `${CODE}:${location.id}` }))
  },
}
