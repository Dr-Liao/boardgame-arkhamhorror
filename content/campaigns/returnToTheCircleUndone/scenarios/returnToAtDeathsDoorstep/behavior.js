// 重返死亡门前 · 章节行为。
//
// 复用基础《死亡门前》行为，叠加重返差异：
//   1. 酒窖（54027）入场，幽灵版酒窖（54028）与惘界组（54068×2, 54069×2）放在一边；
//   2. 开局在入口大厅生成纳撒尼尔·罗兹参议员（54025），带 1/人个线索；
//   3. 幕 1b 推进洗入幽灵领域时，将惘界组（54068/54069）替原冥界组洗入遭遇牌库；
//   4. 附加规则 54024b：看守人的攫噬不横置幽灵看守人；
//   5. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/atDeathsDoorstep/behavior.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, SENATOR_NATHANIEL_RHODES,
  WINE_CELLAR_SPECTRAL, UNSTABLE_REALM_CODES,
} from './definition.js'

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  watchersGraspNoExhaust: true,
  overrides: {
    setupLocations(state, events, helper = {}) {
      const placed = baseBehavior.setupLocations(state, events, helper)
      if (!placed.includes('wineCellar')) placed.push('wineCellar')
      const zones = (state.scenarioZones ||= {})
      // 用惘界组（54068×2, 54069×2）替换放在一边的冥界组（05105×2, 05106×2），并加入幽灵酒窖 54028。
      zones.setAside = [
        ...(zones.setAside || []).filter(code => code !== '05105' && code !== '05106'),
        ...UNSTABLE_REALM_CODES,
        WINE_CELLAR_SPECTRAL,
      ]
      return placed
    },

    setupEnemies(state, events, helper = {}) {
      baseBehavior.setupEnemies?.(state, events, helper)
      const senator = helper.spawnEnemy?.(state, SENATOR_NATHANIEL_RHODES, 'entryHall', null, true)
      if (senator) {
        senator.clues = Math.max(1, Number(state.numInvestigators || 1))
        helper.info?.(state, events, `🎩 纳撒尼尔·罗兹参议员（54025）生成于入口大厅，带有 ${senator.clues} 个线索。`)
      }
    },

    actReveal(state, act, api) {
      const result = baseBehavior.actReveal?.(state, act, api)
      // 幕 1b（05068）洗入惘界组：把仍在 setAside 中的 54068/54069 移入遭遇牌库并混洗。
      if ((act?.originalCode || act?.code) === '05068') {
        const aside = state.scenarioZones?.setAside || []
        const moved = []
        for (let i = aside.length - 1; i >= 0; i--) {
          if (aside[i] === '54068' || aside[i] === '54069') {
            moved.push(aside.splice(i, 1)[0])
          }
        }
        if (moved.length) {
          state.encounterDeck.push(...moved)
          api?.shuffleEncounterDeck?.()
          api?.info?.(`🌫️ 惘界遭遇组（${moved.length} 张）已洗入遭遇牌库。`)
        }
      }
      return result
    },

    locationFlipped(state, location, api) {
      baseBehavior.locationFlipped?.(state, location, api)
      if (location?.id === 'wineCellar' && (location.spectralFace === 'spectral' || location.spectral === true)) {
        location.haunted = [{
          text: '闹鬼 - 你必须在场上一个[[银暮密社]]敌人上放置1个毁灭标记，或受到1点直接恐惧。',
          effect: [{ kind: 'directHorror', amount: 1 }],
        }]
      }
    },
  },
})
