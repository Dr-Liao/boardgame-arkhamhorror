// 重返暮色庄园失踪事件 · 章节行为。
//
// 复用基础序章行为（4 位故事调查员设置、原剧情塔罗抽牌、审判·XX 命运记录与证据统计），
// 叠加重返差异：
//   1. 幽灵版酒窖（54028）开局放置入场，并结算其闹鬼脚本 `wineCellarSpectralHaunted`；
//   2. 加弗瑞拉的开局诡计同步兼容重返版「愚人的命运」（54067）；
//   3. 附加规则 54016b：看守人的攫噬不横置幽灵看守人（`watchersGraspNoExhaust: true`）；
//   4. 保留原剧情塔罗抽牌并在不冲突的前提下叠加通用塔罗占卜（`storyTarotRole: 'prologue'`）。
import {
  behavior as baseBehavior,
  chosenStoryInvestigators,
} from '../../../theCircleUndone/scenarios/disappearanceAtTheTwilightEstate/behavior.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, RETURN_FATE_OF_ALL_FOOLS,
} from './definition.js'

const hasSilverTwilightTrait = enemy => {
  const traits = ALL_CARDS[enemy?.originalCode || enemy?.code]?.traits || enemy?.traits || []
  return traits.some(t => String(t).toLowerCase() === 'silver twilight')
}

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'prologue',
  watchersGraspNoExhaust: true,
  overrides: {
    setupLocations(state, events, helper = {}) {
      const placed = baseBehavior.setupLocations(state, events, helper)
      if (!placed.includes('wineCellar')) placed.push('wineCellar')
      return placed
    },

    modifyDeck(state, deck, events, helper) {
      const next = baseBehavior.modifyDeck(state, deck, events, helper)
      const chosen = chosenStoryInvestigators(state).map(entry => entry.code)
      if (chosen.includes('05046')) {
        const idx = next.indexOf(RETURN_FATE_OF_ALL_FOOLS)
        if (idx >= 0) next.splice(idx, 1)
      }
      return next
    },

    setupEnemies(state, events, helper = {}) {
      baseBehavior.setupEnemies(state, events, helper)
      const chosen = chosenStoryInvestigators(state)
      for (const entry of chosen) {
        if (entry.code !== '05046') continue
        const inv = state.investigators?.[entry.seat]
        if (!inv) continue
        // 将加弗瑞拉威胁区的 05108 同步为重返版愚人的命运（54067）。
        inv.threat = (inv.threat || []).map(card => {
          if ((card.originalCode || card.code) !== '05108') return card
          const def = ALL_CARDS[RETURN_FATE_OF_ALL_FOOLS]
          return {
            ...card,
            code: RETURN_FATE_OF_ALL_FOOLS,
            originalCode: RETURN_FATE_OF_ALL_FOOLS,
            name: def?.nameZh || def?.name || card.name,
          }
        })
      }
    },

    hauntedScript(state, inv, location, clause, api) {
      if (clause?.id === 'wineCellarSpectralHaunted') {
        const silverEnemies = (state.enemies || []).filter(e => !e.defeated && hasSilverTwilightTrait(e))
        if (silverEnemies.length && typeof api?.choose === 'function') {
          const choice = api.choose({
            kind: 'haunted', source: '54028', seat: inv.seat,
            prompt: '幽灵酒窖（闹鬼）：在场上一个银暮秘社敌人上放置 1 个毁灭标记，或受到 1 点直接恐惧。',
            options: [
              { id: 'doom', label: '在一个银暮秘社敌人上放置 1 个毁灭标记' },
              { id: 'horror', label: '受到 1 点直接恐惧' },
            ],
          })
          if (choice === 'doom') {
            silverEnemies[0].doom = Number(silverEnemies[0].doom || 0) + 1
            api.info?.(`🩸 幽灵酒窖闹鬼：在「${silverEnemies[0].name}」上放置 1 个毁灭标记。`)
            return true
          }
        }
        api?.directHorror?.(inv.seat, 1) ?? api?.horror?.(inv.seat, 1)
        return true
      }
      return baseBehavior.hauntedScript?.(state, inv, location, clause, api)
    },
  },
})
