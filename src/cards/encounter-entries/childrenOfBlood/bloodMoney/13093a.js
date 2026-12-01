// 13093a 兹布拉莫尔特之选 · 抗拒饥渴（Chosen of Zburamoarte: Fighting the Hunger）
// 归属：关卡专用 · childrenOfBlood/bloodMoney（血钱战役永久双面奖励资产 · 正面）
// 卡面：永久。状态 · 疫病 · 奖励。
//       强制 - 游戏开始时：往混乱袋加入至多 5 枚血印记（全局上限 12 枚）。
//       当你的技能检定揭示血印记时，将其封印于本卡上并将本卡翻面为“嗜血驱使”（13093b）。
export default {
  code: '13093a',
  name: '兹布拉莫尔特之选',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    permanent: true,
    unique: true,
    linkedCardCode: '13093b',
    traits: ['Condition', 'Blight', 'Reward'],
  },
  modifiers: [],
  abilities: [
    {
      kind: 'setup',
      label: '游戏开始时：往混乱袋加入至多 5 枚血印记（全局上限 12）',
      resolve: ({ state, api }) => {
        const currentTotal = (state.chaosBag || []).filter(token => token === 'blood').length
          + (state.chaos?.sealed || []).filter(entry => entry?.token === 'blood').length
        const toAdd = Math.max(0, Math.min(5, 12 - currentTotal))
        for (let i = 0; i < toAdd; i += 1) api.addChaosToken?.('blood')
        if (toAdd > 0) api.info?.(`🩸 兹布拉莫尔特之选（抗拒饥渴）：往混乱袋加入了 ${toAdd} 枚血印记。`)
      },
    },
    {
      kind: 'reaction',
      trigger: 'chaosTokenPhysicallyRevealed',
      label: '揭示血印记后：将其封印于本卡并翻面为“嗜血驱使”（13093b）',
      criteria: [({ inv, context }) => context?.seat === inv.seat && context?.token === 'blood'],
      resolve: ({ source, api }) => {
        api.sealChaosTokenFromBag?.('blood', source)
        api.flipAsset?.(source, '13093b')
        api.info?.('🩸 兹布拉莫尔特之选封印了血印记，翻面为「嗜血驱使」（13093b）！')
      },
    },
  ],
  note: '血钱（13068）战役永久奖励资产正面，血印记封印与双面翻面走 api.sealChaosTokenFromBag / api.flipAsset。',
}
