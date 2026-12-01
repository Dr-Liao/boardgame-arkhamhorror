// 12159 暴洪骤来
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：bad_weather
// 卡面：显现-将[暴洪骤来]附属到你所在地点。
// 卡面：附属地点的隐藏值+4。
// 卡面：强制-在一轮结束时：弃掉[暴洪骤来]。
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const CODE = '12159'

export default {
  code: CODE,
  scope: 'treachery',
  implemented: true,
  modifiers: [{ target: 'locationShroud', amount: 4 }],
  treacheryRule: { discardAtRoundEnd: true },
  encounterResolve(state, inv, card, api, { location }) {
    if (!location) return false
    const occupied = new Set(location.attachments?.map(item => item.id))
    let copy = 1
    while (occupied.has(`${CODE}:${location.id}:${copy}`)) copy += 1
    const attached = api.attachToLocation(location.id, { code: CODE, id: `${CODE}:${location.id}:${copy}` })
    if (attached) api.info(`「暴洪骤来」附属到「${api.locationName(inv.location)}」，帷幕 +4。`)
    return Boolean(attached)
  },
}
