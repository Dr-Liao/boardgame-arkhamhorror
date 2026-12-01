// 53008 钻地魔虫之石 · 幽暗的路标 (3)
// 卡面：封印([skull]、[cultist]、[tablet]或[elder_thing])。使用(3充能)。如果钻地魔虫之石没有充能，将其返回你的手牌。
// 卡面：强制 - 你在技能检定中揭示[auto_fail]符号后：移除钻地魔虫之石上的1充能。

export default {
  code: '53008',
  sealOnEnterChoice: 'symbol',
  uses: 3,
  usesType: 'charges',
  onUsesEmptied: ({ inv, source, api }) => {
    api.returnAssetToHand(inv.seat, source)
    api.info(`🪨 「${api.cardName('53008')}」充能耗尽，返回 ${inv.name} 的手牌。`)
  },
  abilities: [
    {
      kind: 'forced',
      trigger: 'symbolRevealed',
      label: '揭示自动失败符号后：移除 1 充能',
      criteria: [({ inv, source, context }) => context?.seat === inv.seat
        && context?.token === 'autofail'
        && (source?.uses || 0) > 0],
      resolve: ({ inv, source, api }) => {
        if (!source) return
        api.spendUses(source, 1)
        if (inv.assets.includes(source)) {
          api.info(`🪨 「${api.cardName('53008')}」因揭示自动失败移除 1 充能（剩余 ${source.uses || 0}）。`)
        }
      },
    },
  ],
  modifiers: [],
}
