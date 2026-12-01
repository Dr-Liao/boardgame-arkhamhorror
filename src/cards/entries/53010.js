// 53010 自食其力 (3，永久，卓越)
// 卡面：卓越。永久。
// 卡面：你的调查员获得：“牌库构建限制：无占用盟友槽位的支援。”
// 卡面：[reaction]在你打出一张[survivor]事件时，横置自食其力：该事件费用减2。
//
// 永久卡开局入场由 cards-data 的 permanent:true 与 setup.js 处理，构筑限制由 cards-data 的 deckOptions 表达；
// 本条目声明 survivorEventDiscount（与 04236 同源读点，无弃置自毁条款）。

export default {
  code: '53010',
  survivorEventDiscount: true,
  limitPerInvestigator: true,
  abilities: [],
  modifiers: [],
}
