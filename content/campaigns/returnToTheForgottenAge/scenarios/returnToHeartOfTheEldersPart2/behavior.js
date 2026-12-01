// 重返久远腹地（下）· 章节行为。
//
// 复用基础 `heartOfTheEldersPart2` 规则，落实 53048 与 53049–53052 差异：
//   1. 4 对昆扬地点按连接符号各随机留 1 张，与宽阔步道组成 5 张纯地点探索牌库（不含诡计）；
//   2. 新版探索规则：每次成功探索后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 昆扬之口的「检查补给品（火把）」可在任意地点使用，且可弃敌人与诡计；
//   4. 4 处重返昆扬地点专属机制：53049 昆扬遗迹（指南针 2 行动发现 2 线索）、
//      53050 地下沼泽（水壶免费记录“粘液团”并放 1 毁灭；无小刀调查失败结束回合）、
//      53051 钻地魔虫深渊（最后线索被发现且无火把放 1 毁灭）、
//      53052 险恶坡道（鹤嘴锄减 2 隐藏值，团队限 3 次）；
//   5. 新版瓦卢西亚的预示者（53018）与剧毒仇恨（53078–53080）。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { behavior as baseBehavior } from '../../../theForgottenAge/scenarios/heartOfTheEldersPart2/behavior.js'
import { DESCENT_TO_YOTH, KNYAN_PAIRS, RETURN_HARBINGER } from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, sampleOne, shuffleWithRng,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)

export function setupPlan(state, helper = {}) {
  const chosen = []
  const removed = []
  for (const pair of KNYAN_PAIRS) {
    const picked = sampleOne(state, helper, pair)
    chosen.push(picked.chosen)
    removed.push(...picked.removed)
  }
  const locations = ['vastPassages', ...chosen]
  return {
    explorationDeck: mixWithHelper(state, helper, locations),
    locations,
    treacheries: [],
    removed,
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToHeartOfTheEldersPart2',
  introduction: returnToTfaIntroduction('heartOfTheEldersPart2'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const basePlaced = baseBehavior.setupLocations(state, events, helper)
    const plan = setupPlan(state, helper)
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioZones ||= {}
    state.scenarioZones.removed = [...plan.removed]
    state.scenarioZones.explorationLocations = [...plan.locations]
    // 将放在一边的原版 04062 替换为新版 53018 预示者。
    state.scenarioZones.setAside = (state.scenarioZones.setAside || [])
      .map(code => (code === '04062' ? RETURN_HARBINGER : code))
    if (!state.scenarioZones.setAside.includes(RETURN_HARBINGER)) {
      state.scenarioZones.setAside.push(RETURN_HARBINGER)
    }
    state.scenarioFlags ||= {}
    state.scenarioFlags.returnExplorationRule = true
    state.scenarioFlags.returnExplorationShuffles = 0
    return basePlaced
  },

  afterExplore(state, inv, context) {
    baseBehavior.afterExplore(state, inv, context)
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  cluesRemoved(state, loc, amount, api) {
    baseBehavior.cluesRemoved?.(state, loc, amount, api)
    // 53051 钻地魔虫深渊：最后一个线索被发现后，若本地点无火把则放 1 毁灭。
    if (loc && original(loc) === '53051' && (loc.clues || 0) === 0) {
      const hasTorches = (state.investigators || [])
        .filter(inv => !inv.defeated && !inv.resigned && inv.location === loc.id)
        .some(inv => (state.campaign?.supplies?.[inv.seat] || []).includes('torches'))
      if (!hasTorches) {
        loc.doom = (loc.doom || 0) + 1
        api?.info?.('🕳️ 钻地魔虫深渊：最后线索被发现且无火把，放置 1 个毁灭标记。')
      }
    }
  },

  afterTest(state, inv, result, api) {
    baseBehavior.afterTest(state, inv, result, api)
    // 53050 地下沼泽：调查检定失败且没有折叠小刀 → 失去所有剩余行动并结束回合。
    const loc = here(state, inv)
    if (original(loc) === '53050' && !result?.success && result?.source?.actionKind === 'investigate') {
      const hasKnife = (state.campaign?.supplies?.[inv.seat] || []).includes('pocketknife')
      if (!hasKnife) {
        api?.loseActions?.(inv.seat, 99)
        api?.endTurn?.(inv.seat)
        api?.info?.('🌿 地下沼泽：调查失败且无折叠小刀，失去剩余行动并结束回合。')
      }
    }
  },

  locationShroudModifier(state, loc, inv) {
    let delta = (baseBehavior.locationShroudModifier?.(state, loc, inv) || 0)
      + returnTfaEncounterHooks.locationShroudModifier(state, loc, inv)
    // 53052 险恶坡道：每次用鹤嘴锄降低 2 点隐藏值（最多 3 次）。
    if (loc && original(loc) === '53052') {
      delta -= 2 * Number(state.scenarioFlags?.treacherousDescentPickaxe || 0)
    }
    return delta
  },

  enemyStatModifier(state, enemy, stat) {
    return (baseBehavior.enemyStatModifier?.(state, enemy, stat) || 0)
      + returnTfaEncounterHooks.enemyStatModifier(state, enemy, stat)
  },

  enemySpawned(state, enemy, api) {
    baseBehavior.enemySpawned?.(state, enemy, api)
    returnTfaEncounterHooks.enemySpawned(state, enemy, api)
  },

  enemyAttackedSuccessfully(state, inv, enemy, api) {
    returnTfaEncounterHooks.enemyAttackedSuccessfully(state, inv, enemy, api)
    return baseBehavior.enemyAttackedSuccessfully?.(state, inv, enemy, api)
  },

  afterEvade(state, inv, enemy, result, api) {
    returnTfaEncounterHooks.afterEvade(state, inv, enemy, result, api)
    return baseBehavior.afterEvade?.(state, inv, enemy, result, api)
  },

  resolveEncounter(state, inv, t, api, context) {
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  actions(state, inv) {
    const moves = baseBehavior.actions(state, inv)
    const loc = here(state, inv)
    const code = original(loc)
    const supplies = state.campaign?.supplies?.[inv.seat] || inv.supplies || []
    // 53048b：昆扬之口的检查补给品（火把）可在任意地点使用且可弃敌人与诡计。
    if (supplies.includes('torches') && (state.explorationDeck || []).length > 0) {
      moves.push({
        action: 'scenarioAction', rule: 'returnMouthTorches',
        label: '🔥 昆扬之口（任意地点）：火把查看探索牌库顶 2 张并弃掉敌人或诡计',
      })
    }
    if (code === '53049' && supplies.includes('compass') && !state.scenarioFlags?.ruinsOfKnYanUsed && (loc.clues || 0) > 0) {
      moves.push({ action: 'scenarioAction', rule: 'ruinsOfKnYanCompass', actions: 2, label: '🧭 昆扬遗迹（2 行动）：用指南针发现 2 个线索' })
    }
    if (code === '53050' && supplies.includes('canteen') && (loc.clues || 0) === 0 && !state.scenarioFlags?.swampGoopUsed) {
      moves.push({ action: 'scenarioAction', rule: 'swampStickyGoop', actions: 0, label: '🧪 地下沼泽（免费）：用水壶放置 1 毁灭并记录“粘液团”' })
    }
    if (code === '53052' && supplies.includes('pickaxe') && Number(state.scenarioFlags?.treacherousDescentPickaxe || 0) < 3) {
      moves.push({ action: 'scenarioAction', rule: 'descentPickaxe', label: '⛏️ 险恶坡道：用鹤嘴锄将隐藏值永久 -2（团队限 3 次）' })
    }
    return moves
  },

  performAction(state, inv, move, api) {
    const loc = here(state, inv)
    if (move.rule === 'returnMouthTorches') {
      const deck = state.explorationDeck || []
      const top = deck.slice(-2).reverse()
      const kept = []
      for (const c of top) {
        const card = ALL_CARDS[c]
        if (card?.type === 'enemy' || card?.type === 'treachery') {
          state.encounterDiscard.push(c)
          api.info?.(`🔥 火把弃掉了「${card.nameZh || c}」。`)
        } else kept.push(c)
      }
      const rest = deck.slice(0, Math.max(0, deck.length - 2))
      state.explorationDeck = shuffleWithRng([...rest, ...kept], () => api.random())
      return
    }
    if (move.rule === 'ruinsOfKnYanCompass') {
      state.scenarioFlags.ruinsOfKnYanUsed = true
      const gain = Math.min(2, loc?.clues || 0)
      if (loc && gain > 0) {
        loc.clues -= gain
        inv.clues = (inv.clues || 0) + gain
        api.info?.(`🧭 昆扬遗迹：发现 ${gain} 个线索。`)
      }
      return
    }
    if (move.rule === 'swampStickyGoop') {
      state.scenarioFlags.swampGoopUsed = true
      if (loc) loc.doom = (loc.doom || 0) + 1
      api.grantSupplies?.(inv.seat, ['stickyGoop'])
      api.info?.('🧪 地下沼泽：放置 1 点毁灭，并在补给品中记录“粘液团”。')
      return
    }
    if (move.rule === 'descentPickaxe') {
      state.scenarioFlags.treacherousDescentPickaxe = Number(state.scenarioFlags.treacherousDescentPickaxe || 0) + 1
      api.info?.(`⛏️ 险恶坡道：隐藏值降低 2 点（已使用 ${state.scenarioFlags.treacherousDescentPickaxe}/3 次）。`)
      return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },

  resolution(state, key, events, api) {
    const harbinger = (state.enemies || []).find(e => original(e) === RETURN_HARBINGER)
    const result = baseBehavior.resolution(state, key, events, api)
    if (harbinger && state.campaign?.records) {
      state.campaign.records.theHarbingerIsAlive = true
      state.campaign.records.theHarbingerIsStillAlive = harbinger.damageTaken || 0
    }
    return result
  },
}
