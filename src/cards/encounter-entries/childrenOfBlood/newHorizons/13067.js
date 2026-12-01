// 13067 伪造许可证（Forged Permit）
// 归属：关卡专用 · childrenOfBlood/newHorizons（新地平线上锁密室奖励剧情资产）
// 卡面：道具 · 证据 · 非法（费用 1，无槽位，狂野图标×2）。
//       [free] 弃掉伪造许可证：免费将你手牌中 1 张[[道具]]支援放置入场，
//       随后你可忽略行动费用立即发动该支援上的 1 个行动能力。
export default {
  code: '13067',
  name: '伪造许可证',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    cost: 1,
    traits: ['Item', 'Evidence', 'Illicit'],
  },
  modifiers: [],
  abilities: [
    {
      kind: 'free',
      label: '弃掉本卡：免费将手牌中 1 张[[道具]]支援放置入场',
      cost: { discardSelf: true },
      criteria: [({ inv, api }) => (inv.hand || []).some(code =>
        api.cardType?.(code) === 'asset'
        && (api.cardTraits?.(code) || []).some(trait => String(trait).toLowerCase() === 'item')
        && api.canPlayAssetAtNoCost?.(inv.seat, code))],
      resolve: ({ inv, api }) => {
        const candidates = [...new Set((inv.hand || []).filter(code =>
          api.cardType?.(code) === 'asset'
          && (api.cardTraits?.(code) || []).some(trait => String(trait).toLowerCase() === 'item')
          && api.canPlayAssetAtNoCost?.(inv.seat, code)))]
        if (!candidates.length) return
        const picked = candidates.length === 1
          ? candidates[0]
          : api.choice({
            kind: 'card',
            source: '13067',
            seat: inv.seat,
            prompt: '伪造许可证：选择手牌中要免费放置入场的[[道具]]支援。',
            options: candidates.map(code => ({ id: code, label: api.cardName?.(code) || code })),
          })
        const chosen = candidates.includes(picked) ? picked : candidates[0]
        if (chosen && api.playAssetAtNoCost?.(inv.seat, chosen)) {
          api.info(`📄 伪造许可证免费将「${api.cardName?.(chosen) || chosen}」放置入场！`)
        }
      },
    },
  ],
  note: '新地平线（13031）上锁密室奖励剧情资产，免费入场走 api.playAssetAtNoCost。',
}
