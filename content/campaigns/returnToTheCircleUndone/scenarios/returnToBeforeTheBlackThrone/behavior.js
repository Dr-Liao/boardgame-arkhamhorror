// 重返黑色王座 · 章节行为。
//
// 复用基础《黑色王座》行为，叠加重返差异：
//   1. 宇宙牌库包含全部 15 张宇宙地点（基础 12 张 + 梦魇裂口 54058 / 星际深渊 54059 / 曲折深壑 54060）；
//   2. 新版场景 3a「必竟之事（版本二）」（54057）：队长位于黑色王座且其上无线索时推进，
//      背面按剧本日志遗留记忆支持 R2 / R3 / R6（怪异咒语 + 血树雕刻）/ R4；
//   3. 开局夜魇坐骑（54061 ×4）：若冒险参考卡上至少有 2 个资源（`thePathWindsBeforeYou >= 2`），
//      调查员可选择移除 2 个资源，使每位调查员开局携带 1 张夜魇坐骑剧情支援入场（其余移出游戏）；
//   4. 自动结算关前通用塔罗占卜。
import { behavior as baseBehavior } from '../../../theCircleUndone/scenarios/beforeTheBlackThrone/behavior.js'
import { BLACK_THRONE, COURT, HIDEOUS_PALACE, COSMIC_INGRESS, COSMOS_LAYOUTS, PIPER } from '../../../theCircleUndone/scenarios/beforeTheBlackThrone/definition.js'
import { buildScenarioLocationDeck, drawScenarioLocationDeck } from '../../../../../src/engine/alt-decks.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { withReturnToTarot } from '../../scenario-utils.js'
import {
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ACT_WHAT_MUST_BE_DONE_V2,
  RETURN_COSMOS_DECK_IDS, NIGHTGAUNT_STEED,
} from './definition.js'

function createNightgauntAsset(seat) {
  const def = ALL_CARDS[NIGHTGAUNT_STEED] || {}
  return {
    id: `nightgauntSteed:${seat}`,
    code: NIGHTGAUNT_STEED,
    originalCode: NIGHTGAUNT_STEED,
    name: def.nameZh || '夜魇坐骑',
    type: 'asset',
    traits: [...(def.traits || ['Monster', 'Nightgaunt'])],
    health: def.health ?? 3,
    damageTaken: 0,
    exhausted: false,
    isStoryAsset: true,
  }
}

export const behavior = withReturnToTarot(baseBehavior, {
  id: SCENARIO_ID,
  baseId: BASE_ID,
  referenceCode: REFERENCE_CODE,
  storyTarotRole: 'standard',
  overrides: {
    setupLocations(state, events, helper = {}) {
      const placed = baseBehavior.setupLocations(state, events, helper)
      // 用 15 张重返宇宙地点重建宇宙牌库，保持场景 1 已抽出的 1 张不在重复池中。
      const alreadyPlaced = new Set(placed)
      const remainingCosmos = RETURN_COSMOS_DECK_IDS.filter(id => !alreadyPlaced.has(id))
      buildScenarioLocationDeck(state, 'cosmos', remainingCosmos, {
        shuffle: list => (helper.shuffle
          ? helper.shuffle([...list], () => helper.randomValue(state))
          : [...list]),
      })
      state.scenarioZones ||= {}
      state.scenarioZones.setAside = [
        ...(state.scenarioZones.setAside || []),
        NIGHTGAUNT_STEED, NIGHTGAUNT_STEED, NIGHTGAUNT_STEED, NIGHTGAUNT_STEED,
      ]
      return placed
    },

    afterChaosBagSetup(state, events, api) {
      baseBehavior.afterChaosBagSetup?.(state, events, api)
      const flags = (state.scenarioFlags ||= {})
      const available = Number(flags.referenceResources || 0)
      if (available >= 2 && !flags.nightgauntSteedResolved) {
        flags.nightgauntSteedResolved = true
        const lead = state.campaign?.leadSeat ?? 0
        const choice = typeof api?.choose === 'function'
          ? api.choose({
              kind: 'story',
              source: REFERENCE_CODE,
              seat: lead,
              prompt: '重返黑色王座：是否从冒险参考卡移除 2 个资源，使每位调查员开局拥有 1 张「夜魇坐骑」？',
              options: [
                { id: 'takeSteeds', label: '移除 2 个资源：全员携带夜魇坐骑（54061）入场' },
                { id: 'skipSteeds', label: '不移除资源：将所有夜魇坐骑移出游戏' },
              ],
            })
          : 'takeSteeds'

        const aside = state.scenarioZones?.setAside || []
        const removed = (state.scenarioZones.removed ||= [])
        if (choice === 'takeSteeds') {
          flags.referenceResources = Math.max(0, available - 2)
          flags.nightgauntSteedsTaken = true
          for (const inv of state.investigators || []) {
            const idx = aside.indexOf(NIGHTGAUNT_STEED)
            if (idx >= 0) aside.splice(idx, 1)
            inv.assets ||= []
            if (!inv.assets.some(a => (a.originalCode || a.code) === NIGHTGAUNT_STEED)) {
              inv.assets.push(createNightgauntAsset(inv.seat))
            }
          }
          api?.info?.(`🦇 移除 2 个参考卡资源：每位调查员带着「夜魇坐骑」（54061）踏入虚空（剩余资源 ${flags.referenceResources}）。`)
        }
        // 将所有剩余夜魇坐骑从游戏中移除。
        for (let i = aside.length - 1; i >= 0; i--) {
          if (aside[i] === NIGHTGAUNT_STEED) {
            aside.splice(i, 1)
            removed.push(NIGHTGAUNT_STEED)
          }
        }
      }
    },

    checkObjectives(state, api) {
      const current = state.acts?.[state.actIndex]
      const code = String(current?.originalCode || current?.code || '')
      if (code === ACT_WHAT_MUST_BE_DONE_V2) {
        const lead = state.investigators?.[state.campaign?.leadSeat ?? 0] || state.investigators?.[0]
        const throne = (state.locations || []).find(loc => loc.id === BLACK_THRONE)
        if (lead && throne && lead.location === BLACK_THRONE && (throne.clues || 0) === 0) {
          api?.advanceAct?.()
        }
        return
      }
      return baseBehavior.checkObjectives?.(state, api)
    },

    actReveal(state, act, api) {
      const code = String(act?.originalCode || act?.code || '')
      if (code === ACT_WHAT_MUST_BE_DONE_V2) {
        const records = state.campaign?.records || {}
        const mementos = new Set(Array.isArray(records.mementosDiscovered) ? records.mementosDiscovered : [])
        const r2Score = (records.youHaveAcceptedYourFate ? 1 : 0)
          + (mementos.has('mesmerizingFlute') ? 1 : 0)
          + (mementos.has('ritualComponents') ? 1 : 0)
        const r3Score = (records.youHaveRejectedYourFate ? 1 : 0)
          + (mementos.has('scrapOfTornShadow') ? 1 : 0)
          + (mementos.has('wispOfSpectralMist') ? 1 : 0)
        const r6Ready = mementos.has('strangeIncantation') && mementos.has('bloodyTreeCarvings')

        const options = []
        if (r2Score >= 2) options.push({ id: 'r2', label: '结局 2：加入阿撒托斯的吹笛人' })
        if (r3Score >= 2) options.push({ id: 'r3', label: '结局 3：编织迷雾壁障让阿撒托斯沉眠' })
        if (r6Ready) options.push({ id: 'r6', label: '结局 6：逆转咒语（怪异咒语 + 血树雕刻）' })
        if (!options.length) {
          api?.finish?.('r4')
          return true
        }
        const picked = options.length === 1 || typeof api?.choose !== 'function'
          ? options[0].id
          : api.choose({
              kind: 'story',
              source: ACT_WHAT_MUST_BE_DONE_V2,
              seat: state.campaign?.leadSeat ?? 0,
              prompt: '必竟之事（版本二）：选择你要前往的结局。',
              options,
            })
        api?.finish?.(picked || options[0].id)
        return true
      }
      return baseBehavior.actReveal?.(state, act, api)
    },
  },
})
