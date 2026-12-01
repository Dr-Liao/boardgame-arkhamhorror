// 12150 东城区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[reaction]你发现[东城区]最后的线索：查找你的牌库，找出一张[[盟友]]支援并将其打出（支付其费用）。混洗你的牌库。（每场游戏仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

const ALLY_SEARCH = { source: '12150', traits: ['Ally'], zones: ['deck'] }

export default {
  code: '12150',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'reaction',
    trigger: 'clueDiscovered',
    label: '在此发现最后一个线索后：查找并付费打出一张盟友支援',
    limit: { scope: 'perGame', owner: 'investigatorInstance' },
    criteria: ({ inv, source, context }) =>
      context.seat === inv.seat && context.location === source.id && context.lastClue === true,
    resolve: ({ inv, api }) => api.searchPlayableAsset(inv.seat, ALLY_SEARCH),
  }],
}
