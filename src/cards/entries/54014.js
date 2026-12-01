// 54014 诅咒缠身（基础弱点，永久）
// 卡面：永久。
// 卡面：每场游戏冒险设置前，从塔罗牌库随机抽取1张卡牌，并将其以逆位放置在你的面前。其他调查员忽略该卡牌的效果。

import { arcanaById } from '../../engine/tarot.js'

export default {
  code: '54014',
  abilities: [
    {
      kind: 'setup',
      label: '冒险设置前：从塔罗牌库随机抽 1 张逆位放置面前',
      resolve: ({ inv, api }) => {
        if (!api.scenario.tarot.info()) api.scenario.tarot.build()
        const [drawn] = api.scenario.tarot.draw(inv.seat, {
          count: 1,
          orientation: 'reverse',
          source: '54014',
        })
        if (!drawn) return
        api.setScenarioFlag(`tarotReading:54014:${inv.seat}`, {
          arcana: drawn.arcana,
          orientation: 'reverse',
          seat: inv.seat,
        })
        const arcana = arcanaById(drawn.arcana)
        api.info(`🔮 「诅咒缠身」：${inv.name} 抽取了逆位「${arcana?.name || drawn.arcana}」（其他调查员忽略其效果）。`)
      },
    },
    {
      kind: 'weakness',
      label: '诅咒缠身（永久弱点）',
      weakness: { type: 'damned' },
      resolve: ({ inv, api }) => {
        api.info(`🔮 「诅咒缠身」为永久弱点，效果已在 ${inv.name} 冒险设置前结算。`)
      },
    },
  ],
  modifiers: [],
}
