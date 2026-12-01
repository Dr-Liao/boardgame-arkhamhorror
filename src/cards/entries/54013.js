// 54013 赐福注目 (4，永久)
// 卡面：永久。每位调查员仅限1张。
// 卡面：每场游戏冒险设置前，从塔罗牌库随机抽取3张卡牌并选择其中1张。将其以正位放置在你的面前。其他调查员忽略该卡牌的效果。将其余卡牌洗回塔罗牌库。

import { arcanaById } from '../../engine/tarot.js'

export default {
  code: '54013',
  limitPerInvestigator: true,
  abilities: [
    {
      kind: 'setup',
      label: '冒险设置前：从塔罗牌库抽 3 选 1 正位放置面前，其余洗回',
      resolve: ({ inv, api }) => {
        if (!api.scenario.tarot.info()) api.scenario.tarot.build()
        const chosen = api.scenario.tarot.choose(inv.seat, {
          count: 3,
          orientation: 'upright',
          source: '54013',
          prompt: '「赐福注目」：从抽取的 3 张塔罗牌中选择 1 张正位放置于你面前。',
        })
        if (!chosen) return
        api.scenario.tarot.shuffleInto({ entries: [] })
        api.setScenarioFlag(`tarotReading:54013:${inv.seat}`, {
          arcana: chosen.arcana,
          orientation: 'upright',
          seat: inv.seat,
        })
        const arcana = arcanaById(chosen.arcana)
        api.info(`🔮 「赐福注目」：${inv.name} 占卜得到正位「${arcana?.name || chosen.arcana}」（其他调查员忽略其效果），其余牌洗回塔罗牌库。`)
      },
    },
  ],
  modifiers: [],
}
