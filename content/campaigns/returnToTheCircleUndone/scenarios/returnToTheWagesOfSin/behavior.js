// 重返恶罪报应 · 章节行为。
//
// 复用基础《恶罪报应》行为，叠加重返差异：
//   1. 伊琳·麦考伊（54041）剧情支援放一边；若剧本日志记录 `erynnWantsToMeet`，使用新场景 1a
//      「追寻答案」（54035）替换原场景 1a，并在推进至场景 2 时激活双版本场景 2（05165 + 54036）；
//   2. 绞刑者河从 05166 / 54037 中随机二选一入场（另一张移出游戏），调查员从选中的版本开始；
//   3. 异端者池扩展为 8 张（原版 6 张 + 54038 + 54039），随机 4 张放一边、4 张移出游戏；
//   4. 幽灵遭遇牌库采用替换后的重返幽灵牌组（`RETURN_SPECTRAL_DECK_CODES`）；
//   5. 附加规则 54034b：看守人的攫噬不横置幽灵看守人；
//   6. 结局 R3 时将伊琳·麦考伊（54041）剧情支援加入指定调查员战役牌组；
//   7. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/theWagesOfSin/behavior.js'
import { setExtraDeckPiles } from '../../../../../src/engine/alt-decks.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ERYNN_MACAOIDH,
  ACT_IN_PURSUIT_OF_ANSWERS, ACT_IN_PURSUIT_OF_THE_BEYOND,
  RETURN_ACT_ONE, RETURN_ACT_TWO,
  RETURN_HERETIC_ENEMY_CODES, RETURN_SPECTRAL_DECK_CODES,
} from './definition.js'

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  watchersGraspNoExhaust: true,
  overrides: {
    startLocation(state) {
      return state?.scenarioFlags?.chosenHangmansBrook || 'hangmansBrook'
    },

    preScenarioSetup(state, events, api) {
      baseBehavior.preScenarioSetup?.(state, events, api)
      const records = state.campaign?.records || {}
      state.scenarioFlags ||= {}
      if (records.erynnWantsToMeet) {
        state.scenarioFlags.erynnPathActive = true
        state.scenarioFlags.dualActTwoCodes = ['05165', ACT_IN_PURSUIT_OF_THE_BEYOND]
        state.scenarioFlags.hereticsBeneathErynn = []
        state.scenarioFlags.hereticsBeneathActTwoReturn = []
        if (Array.isArray(state.acts) && state.acts.length) {
          state.acts[0] = structuredClone(RETURN_ACT_ONE)
        }
        api?.info?.('🕯️ 「伊琳想要会面」：使用新版场景 1a「追寻答案」（54035）与双版本场景 2（05165 / 54036）。')
      }
    },

    setupLocations(state, events, helper = {}) {
      const random = () => (helper.randomValue ? helper.randomValue(state) : 0.5)
      const shuffle = list => (helper.shuffle ? helper.shuffle([...list], random) : [...list])
      const selected = baseBehavior.setupLocations(state, events, helper)

      // 绞刑者河二选一（05166 / 54037）。
      const brookOrder = shuffle(['hangmansBrook', 'hangmansBrookReturn'])
      const chosenBrook = brookOrder[0]
      const removedBrook = brookOrder[1]
      const replaced = selected.map(id => (id === 'hangmansBrook' ? chosenBrook : id))
      const selectedSet = new Set(replaced)
      for (const id of replaced) {
        const def = state.scenario?.locations?.[id]
        if (!def) continue
        def.connections = (def.connections || []).filter(conn => selectedSet.has(conn))
      }
      for (const inv of state.investigators || []) inv.location = chosenBrook

      // 8 张异端者中随机 4 张放一边、4 张移出游戏。
      const hereticOrder = shuffle([...RETURN_HERETIC_ENEMY_CODES])
      const hereticPool = hereticOrder.slice(0, 4)
      const hereticsRemoved = hereticOrder.slice(4)

      const flags = (state.scenarioFlags ||= {})
      flags.chosenHangmansBrook = chosenBrook
      flags.hereticPool = hereticPool
      flags.hereticsRemoved = hereticsRemoved
      flags.erynnInPlay = false

      const zones = (state.scenarioZones ||= {})
      zones.setAside = [
        ...hereticPool,
        '05177', '05177', '05177', '05177',
        '05086', '05087', '05087',
        ERYNN_MACAOIDH,
      ]
      zones.removed = [
        ...(zones.removed || []),
        removedBrook === 'hangmansBrookReturn' ? '54037' : '05166',
        ...hereticsRemoved,
      ]

      // 使用重返后的幽灵遭遇牌库。
      setExtraDeckPiles(state, 'spectral', { deck: shuffle([...RETURN_SPECTRAL_DECK_CODES]), discard: [] })
      return replaced
    },

    actReveal(state, act, api) {
      if ((act?.originalCode || act?.code) === ACT_IN_PURSUIT_OF_ANSWERS) {
        // 54035b：与原幕 1b 同样生成 4 个异端者、放线索与幽灵迷网，额外把伊琳·麦考伊放到闹鬼农田。
        baseBehavior.actReveal?.(state, { ...act, originalCode: '05164', advanceRule: 'inPursuitOfTheDead' }, api)
        const aside = state.scenarioZones?.setAside || []
        const idx = aside.indexOf(ERYNN_MACAOIDH)
        if (idx >= 0) aside.splice(idx, 1)
        state.scenarioFlags ||= {}
        state.scenarioFlags.erynnInPlay = true
        state.scenarioFlags.erynnLocation = 'hauntedFields'
        state.scenarioFlags.actTwoReturnCard = structuredClone(RETURN_ACT_TWO)
        api?.info?.('🧙 伊琳·麦考伊（54041）在闹鬼农田现身，并启用「追寻彼岸」（54036）。')
        return true
      }
      return baseBehavior.actReveal?.(state, act, api)
    },

    resolution(state, key, events, api) {
      const result = baseBehavior.resolution?.(state, key, events, api)
      if (key === 'r3') {
        const lead = state.campaign?.leadSeat ?? 0
        api?.campaignCard?.(ERYNN_MACAOIDH, lead, '重返恶罪报应结局 3')
        api?.info?.('🧙 伊琳·麦考伊（54041）已加入战役牌组。')
      }
      return result
    },
  },
})
