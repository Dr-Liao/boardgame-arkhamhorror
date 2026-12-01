// 13105 查理·凯恩 · 门路广博（Charlie Kane: Knows a Guy）
// 归属：关卡专用 · childrenOfBlood/bloodMoney（幕间“暗处之友”授予并在血钱中使用的剧情盟友资产）
// 卡面：盟友 · 资助人（费用 3，盟友槽，2 生命 / 2 理智，敏捷图标×2）。
//       你获得 2 个额外盟友槽位。
//       [reaction] 查理·凯恩入场后：从手牌打出 1 张[[盟友]]支援，其费用减少 2。
export default {
  code: '13105',
  name: '查理·凯恩',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    cost: 3,
    slot: 'ally',
    health: 2,
    sanity: 2,
    extraAllySlots: 2,
    traits: ['Ally', 'Patron'],
    unique: true,
  },
  modifiers: [
    { target: 'slot:ally', amount: 2 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'assetEnteredPlay',
      label: '入场后：可从手牌打出 1 张[[盟友]]支援，费用减少 2',
      criteria: [({ inv, source, context, api }) =>
        context?.seat === inv.seat
        && (context?.asset === source || context?.cardCode === '13105')
        && (inv.hand || []).some(code =>
          api.cardType?.(code) === 'asset'
          && (api.cardTraits?.(code) || []).some(trait => String(trait).toLowerCase() === 'ally')
          && api.canPlayAsEffect?.(inv.seat, code, { discount: 2 }))],
      resolve: ({ inv, api }) => {
        const candidates = [...new Set((inv.hand || []).filter(code =>
          api.cardType?.(code) === 'asset'
          && (api.cardTraits?.(code) || []).some(trait => String(trait).toLowerCase() === 'ally')
          && api.canPlayAsEffect?.(inv.seat, code, { discount: 2 })))]
        if (!candidates.length) return
        const picked = api.choice({
          kind: 'card',
          source: '13105',
          seat: inv.seat,
          prompt: '查理·凯恩：可选择 1 张手牌中的[[盟友]]支援，以费用 -2 打出。',
          options: [
            ...candidates.map(code => ({ id: code, label: api.cardName?.(code) || code })),
            { id: 'skip', label: '跳过' },
          ],
        })
        if (picked && picked !== 'skip' && candidates.includes(picked)) {
          api.playAsEffect?.(inv.seat, picked, { discount: 2 })
          api.info?.(`🤝 查理·凯恩动用人脉，减费 2 点打出了「${api.cardName?.(picked) || picked}」。`)
        }
      },
    },
  ],
  note: '幕间“暗处之友”授予的剧情盟友资产，+2 盟友槽走 slot:ally modifier，入场减费打出走 api.playAsEffect。',
}
