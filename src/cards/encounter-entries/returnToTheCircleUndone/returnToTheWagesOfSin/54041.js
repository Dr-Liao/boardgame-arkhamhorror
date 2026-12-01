// 54041 伊琳·麦考伊（Erynn MacAoidh: Devoted Enchantress · 虔诚女巫）
// 归属：重返恶罪报应 · returnToTheCircleUndone/returnToTheWagesOfSin
// 卡面：使用（3 秘密）。
//       你得到 +1[willpower]。
//       [reaction] 在你抽取一张非弱点[[诅咒]]或[[力量]]诡计时，花费 1 秘密并横置伊琳·麦考伊：
//       取消该卡牌的显现效果。
//
// 读点：
//   · scenarioPlayable: true 声明战役奖励加入牌组后可打出；
//   · +1[willpower] 走声明式 modifiers；
//   · 反应挂在 encounterDrawn 窗口（cost: { exhaust: true, uses: 1 }），通过 api.cancelEncounterDraw
//     取消显现效果，零直写运行时状态。
import { ALL_CARDS, hasTrait } from '../../_shared.js'

const isCancelableTreachery = code => {
  const card = ALL_CARDS[code]
  if (!card || card.type !== 'treachery') return false
  if (['weakness', 'basicweakness'].includes(card.subtype)) return false
  return hasTrait(card, 'Curse') || hasTrait(card, 'Power')
}

export default {
  code: '54041',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  uses: 3,
  usesType: 'secrets',
  flags: {
    allyReward: true,
    cost: 2,
    slot: 'ally',
    traits: ['Ally', 'Witch'],
  },
  modifiers: [
    { target: 'skill:willpower', amount: 1 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'encounterDrawn',
      label: '花费 1 秘密并横置伊琳·麦考伊：取消非弱点[[诅咒]]或[[力量]]诡计的显现效果',
      cost: { exhaust: true, uses: 1 },
      criteria: [({ inv, context }) => {
        if (!inv || !context?.cardCode) return false
        if (context.seat != null && context.seat !== inv.seat) return false
        if (context.weakness) return false
        return isCancelableTreachery(context.cardCode)
      }],
      resolve: ({ inv, context, api }) => {
        api.cancelEncounterDraw?.(inv.seat)
        api.info?.(`🧙 伊琳·麦考伊消耗 1 秘密，取消了「${api.cardName?.(context.cardCode) || context.cardCode}」的显现效果。`)
      },
    },
  ],
  note: '《重返恶罪报应》结局 3 剧情盟友奖励，可跨章节携带与打出；全部状态变更经由 ctx.api 完成。',
}
