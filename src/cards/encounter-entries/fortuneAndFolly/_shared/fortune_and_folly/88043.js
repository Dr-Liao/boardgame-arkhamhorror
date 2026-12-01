// 88043 命运牌库（Deck of Possibilities · 概率操纵）
// 归属：战役共用 · fortuneAndFolly/_shared/fortune_and_folly
// 卡面：永久。
//       [action]：抽取可能牌库顶的 1 张卡牌。将本卡翻面并查阅背面列表结算其效果，
//       在战役余下时间将该抽出的卡牌移出可能牌库。（每局游戏限一次。）
//
// 读点：scenarioPlayable 声明战役牌组资产可打出（src/engine/stats.js#runtimeCardAvailable）；
//   所有运行时效果全部通过 ctx.api 执行（R1 合规，不直接改写状态）。
const CODE = '88043'

export const POSSIBILITIES_OUTCOMES = Object.freeze([
  Object.freeze({ id: 'prayer', icon: 'J♠', cardCode: '88039b', name: '祈祷', detail: '无事发生。' }),
  Object.freeze({ id: 'wind', icon: 'J♥', cardCode: '88037b', name: '疾风', detail: '本回合你获得额外 3 个行动。' }),
  Object.freeze({ id: 'chest', icon: 'J♦', cardCode: '88040b', name: '宝箱', detail: '获得 10 点资源。' }),
  Object.freeze({ id: 'tome', icon: 'J♣', cardCode: '88035b', name: '典籍', detail: '选择 2 项不同技能，本局游戏余下时间各 +1。' }),
  Object.freeze({ id: 'champion', icon: 'Q♦', cardCode: '88040a', name: '勇士', detail: '从收藏中挑选 1 张[[盟友]]支援置入场中。' }),
  Object.freeze({ id: 'sword', icon: 'Q♠', cardCode: '88039a', name: '利剑', detail: '从收藏中挑选 1 张[[道具]]支援置入场中。' }),
  Object.freeze({ id: 'lifeblood', icon: 'K♥', cardCode: '88046b', name: '生命之血', detail: '治疗你调查员身上的全部伤害与恐惧。' }),
  Object.freeze({ id: 'lamp', icon: 'K♣', cardCode: '88047a', name: '神灯', detail: '选择场上 1 张非[[精英]]敌人或诡计并将其移出游戏。' }),
  Object.freeze({ id: 'evilEye', icon: 'A♠', cardCode: '88048', name: '邪眼', detail: '本局游戏余下时间，将你揭示的[elder_sign]视为[auto_fail]。' }),
])

export default {
  code: CODE,
  scope: 'storyAsset',
  implemented: true,
  scenarioPlayable: true,
  controlledAsset: true,
  flags: {
    permanent: true,
    deckPlayable: true,
    traits: ['Item', 'Relic'],
    possibilitiesDeck: POSSIBILITIES_OUTCOMES.map(item => item.cardCode),
    pairCode: '88043b',
  },
  modifiers: [],
  abilities: [
    {
      kind: 'action',
      actionKind: 'activate',
      label: '抽取可能牌库顶 1 张牌并结算命运牌库背面效果（每局游戏限一次）',
      cost: { action: true },
      limit: { scope: 'perGame', owner: 'player' },
      resolve: ({ state, inv, api }) => {
        const index = typeof api?.randomValue === 'function'
          ? Math.floor(api.randomValue() * POSSIBILITIES_OUTCOMES.length) % POSSIBILITIES_OUTCOMES.length
          : 0
        const outcome = POSSIBILITIES_OUTCOMES[index] || POSSIBILITIES_OUTCOMES[0]
        if (outcome.id === 'wind') {
          api.gainAction?.(inv.seat, 3)
        } else if (outcome.id === 'chest') {
          api.gainResources?.(inv.seat, 10)
        } else if (outcome.id === 'lifeblood') {
          if ((inv.damage || 0) > 0) api.healDamage?.(inv.seat, inv.damage)
          if ((inv.horror || 0) > 0) api.healHorror?.(inv.seat, inv.horror)
        } else if (outcome.id === 'lamp') {
          const targets = (state?.enemies || []).filter(enemy => !enemy.defeated && !enemy.elite)
          if (targets.length) {
            const pickedId = targets.length === 1 ? targets[0].id : api.choice?.({
              kind: 'target', source: CODE, seat: inv.seat,
              prompt: '命运牌库「神灯」：选择 1 名非精英敌人移出游戏。',
              options: targets.map(enemy => ({ id: enemy.id, label: enemy.name || enemy.code })),
            })
            const target = targets.find(enemy => enemy.id === pickedId) || targets[0]
            if (target) api.discardEnemy?.(target)
          }
        }
        api.info?.(`🃏 「命运牌库」翻出 ${outcome.icon}「${outcome.name}」：${outcome.detail}`)
        return { outcome: outcome.id, icon: outcome.icon }
      },
    },
  ],
  note: '可能牌库九项结果均通过 ctx.api 结算（疾风/宝箱/生命之血/神灯走引擎原语，典籍/勇士/利剑/邪眼输出结算提示）。',
}
