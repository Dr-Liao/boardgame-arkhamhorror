// 53015 出卖灵魂（衍生弱点，来自 53014 附加条款）
// 卡面：显现 - 失去10资源。如果你不能这么做，你的黑暗恩主将你的意识从躯体中剥离。你发疯。

export default {
  code: '53015',
  upgradesFrom: 'finePrint',
  abilities: [
    {
      kind: 'weakness',
      label: '显现：失去 10 资源，否则发疯',
      weakness: { type: 'sellYourSoul' },
      resolve: ({ inv, api }) => {
        if (api.availableResources(inv.seat) >= 10) {
          api.loseResources(inv.seat, 10)
          api.info(`💰 「出卖灵魂」：${inv.name} 失去 10 资源。`)
          return
        }
        api.info(`☠️ 「出卖灵魂」：${inv.name} 无法失去 10 资源，意识被黑暗恩主剥离——发疯。`)
        if (!api.scenario.driveInsane(inv.seat)) {
          api.defeatWithMentalTrauma(inv.seat, Math.max(1, api.maxSanity(inv.seat)))
        }
      },
    },
  ],
  modifiers: [],
}
