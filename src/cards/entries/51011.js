export default {
  code: '51011',
  abilities: [{
    kind: 'weakness',
    weakness: { type: 'discardAfterResolve' },
    label: '抽取牌库顶的卡，若非弱点则移出该卡及自己拥有的同标题副本',
    resolve: ({ inv, api }) => {
      const drawnCodes = []
      api.drawCardsLogged(inv.seat, 1, { drawnCodes })
      const [code] = drawnCodes
      if (code && !api.isWeaknessCode(code)) api.removeOwnedCopies(inv.seat, code, { byTitle: true })
    },
  }],
}
