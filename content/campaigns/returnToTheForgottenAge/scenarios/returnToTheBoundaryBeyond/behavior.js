// 重返界限彼端 · 章节行为。
//
// 复用基础 `theBoundaryBeyond` 规则，落实 53038 的全部重返差异：
//   1. 6 处现代墨西哥城地点从原版（04168–04173）与重返版（53039–53044）随机各选 1 张入场，另 6 张移出游戏；
//   2. 探索牌库仅包含 12 张单面[[古代]]地点（不含 4 张诡计）；
//   3. 6 处新版现代地点（53039–53044）的探索行动与触发能力；
//   4. 条件遭遇组替换为纳克特教团 / 剧毒仇恨，时间洪流替换为时间猎手，预示者替换为 53018。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import { randomValue } from '../../../../../src/engine/rules-state.js'
import { behavior as baseBehavior } from '../../../theForgottenAge/scenarios/theBoundaryBeyond/behavior.js'
import {
  CONDITIONAL_DECKS, EXPLORATION_LOCATIONS, PLAYER_SET_ASIDE, POISON_CODE,
  PRESENT_LOCATIONS, RETURN_HARBINGER, RETURN_PRESENT_CODES,
} from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, sampleOne, shuffleWithRng,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)

// 53039–53044 的探索规格（行动类；53039 与 53043 另带反应触发）。
const RETURN_EXPLORE_SPECS = Object.freeze({
  '53039': { actions: 1, label: '神庙遗迹（重返）：调查成功后可探索' },
  '53040': { actions: 1, label: '大都会教堂（重返）：若至少 10 资源则探索', requiresResources: 10 },
  '53041': { actions: 1, label: '查普尔特佩克公园（重返）：检定敏捷(3) 探索', test: { skill: 'agility', difficulty: 3 } },
  '53042': { actions: 1, label: '索卡洛广场（重返）：弃掉至少 4 个图标手牌探索', discardIcons: 4 },
  '53043': { actions: 1, label: '霍奇米尔科（重返）：攻击或躲避成功后可探索' },
  '53044': { actions: 1, label: '科约阿坎区（重返）：总计至少 5 点伤害/恐惧时探索', requiresHarm: 5 },
})

function poisonedAlreadyInDecks(state) {
  let count = 0
  for (const record of Object.values(state.campaign?.investigators || {})) {
    for (const code of record?.deck || []) if (code === POISON_CODE) count += 1
  }
  return Math.min(4, count)
}

export function setupPlan(state, helper = {}) {
  const chosenVariants = {}
  const removed = []
  for (const [id, spec] of Object.entries(PRESENT_LOCATIONS)) {
    const picked = sampleOne(state, helper, [spec.code, RETURN_PRESENT_CODES[id]])
    chosenVariants[id] = picked.chosen
    removed.push(...picked.removed)
  }
  return {
    explorationDeck: mixWithHelper(state, helper, [...EXPLORATION_LOCATIONS]),
    locations: [...EXPLORATION_LOCATIONS],
    treacheries: [],
    chosenVariants,
    removed,
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToTheBoundaryBeyond',
  introduction: returnToTfaIntroduction('theBoundaryBeyond'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const plan = setupPlan(state, helper)
    state.scenarioFlags ||= {}
    state.scenarioFlags.firstAncientPlaced = false
    state.scenarioFlags.returnPresentVariants = { ...plan.chosenVariants }
    state.scenarioZones ||= {}
    state.scenarioZones.removed = [...plan.removed]
    state.scenarioZones.explorationTreacheries = []
    state.scenarioZones.setAside = [
      ...PLAYER_SET_ASIDE,
      ...Array(4 - poisonedAlreadyInDecks(state)).fill(POISON_CODE),
      RETURN_HARBINGER,
    ]
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.locationVariants = {}
    for (const [id, code] of Object.entries(plan.chosenVariants)) {
      const variants = state.scenario.locationVariants?.[id] || []
      const matched = variants.find(v => original(v) === code)
      if (matched) state.locationVariants[id] = structuredClone(matched)
    }
    state.acts = state.scenario.acts.slice(0, 2).map(card => structuredClone(card))
    state.agendas = state.scenario.agendas.slice(0, 2).map(card => structuredClone(card))
    return Object.keys(PRESENT_LOCATIONS)
  },

  afterChaosBagSetup(state) {
    const bag = state.chaosBag?.length ? state.chaosBag : (state.campaign?.chaosBag || [])
    const count = token => bag.filter(value => value === token).length
    const cultist = count('cultist')
    const tablet = count('tablet')
    const groups = []
    const cards = []
    if (cultist >= 2) { groups.push('brotherhood'); cards.push(...CONDITIONAL_DECKS.brotherhood) }
    if (tablet >= 2) { groups.push('time'); cards.push(...CONDITIONAL_DECKS.time) }
    if (cultist < 2 && tablet < 2) { groups.push('fallback'); cards.push(...CONDITIONAL_DECKS.fallback) }
    state.scenarioZones ||= {}
    state.scenarioZones.conditionalGroups = groups
    if (!cards.length) return
    state.encounterDeck = shuffleWithRng([...state.encounterDeck, ...cards], () => randomValue(state))
  },

  actions(state, inv) {
    const moves = baseBehavior.actions(state, inv)
    const loc = here(state, inv)
    const code = original(loc)
    const spec = RETURN_EXPLORE_SPECS[code]
    if (spec && (state.explorationDeck || []).length > 0) {
      let reason = null
      if (spec.requiresResources && (inv.resources || 0) < spec.requiresResources) {
        reason = `需要至少 ${spec.requiresResources} 资源`
      }
      if (spec.requiresHarm && ((inv.damage || 0) + (inv.horror || 0)) < spec.requiresHarm) {
        reason = `需要至少 ${spec.requiresHarm} 点伤害/恐惧`
      }
      moves.push({
        action: 'scenarioAction',
        rule: 'returnExploreHere',
        actions: spec.actions || 1,
        label: `🧭 ${spec.label}`,
        reason,
      })
    }
    if (code === '53040') {
      moves.push({ action: 'scenarioAction', rule: 'returnCathedralResources', label: '⛪ 大都会教堂（重返）：受到 1 点恐惧获得 2 资源' })
    }
    return moves
  },

  performAction(state, inv, move, api) {
    const loc = here(state, inv)
    const code = original(loc)
    if (move.rule === 'returnCathedralResources') {
      api.horror?.(inv.seat, 1)
      inv.resources = (inv.resources || 0) + 2
      api.info?.(`⛪ 大都会教堂（重返）：${inv.name} 受到 1 点恐惧，获得 2 资源。`)
      return
    }
    if (move.rule === 'returnExploreHere') {
      const spec = RETURN_EXPLORE_SPECS[code]
      if (!spec) return
      const runExplore = () => {
        // 复用重返/原版共同的符号探索流程（探索牌库抽到同符号古代地点覆盖格位）。
        const deck = state.explorationDeck || []
        const slotSymbol = loc?.symbols?.front?.symbol
        const idx = deck.findIndex(id => state.scenario.locations?.[id]?.symbols?.front?.symbol === slotSymbol)
        if (idx >= 0) {
          const [ancientId] = deck.splice(idx, 1)
          const ancient = state.scenario.locations[ancientId]
          if (ancient && loc) {
            Object.assign(loc, {
              ...structuredClone(ancient),
              id: loc.id,
              revealed: true,
              clues: (ancient.cluesPerInvestigator || 0) * (state.numInvestigators || 1),
              underneath: [...(loc.underneath || []), { code: original(loc), name: loc.name }],
            })
            inv.tfaExploredThisTurn = true
            api.info?.(`🕳️ 时间折叠：「${ancient.name}」覆盖了当前格位。`)
          }
        }
      }
      if (spec.test) {
        api.test(inv.seat, spec.test.skill, spec.test.difficulty, result => {
          if (result.success) runExplore()
          else if (code === '53041') api.damage?.(inv.seat, 1)
        })
        return
      }
      runExplore()
      return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },

  enemyStatModifier(state, enemy, stat) {
    return (baseBehavior.enemyStatModifier?.(state, enemy, stat) || 0)
      + returnTfaEncounterHooks.enemyStatModifier(state, enemy, stat)
  },

  locationShroudModifier(state, loc, inv) {
    return (baseBehavior.locationShroudModifier?.(state, loc, inv) || 0)
      + returnTfaEncounterHooks.locationShroudModifier(state, loc, inv)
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

  enemyAttackResolved(state, enemy, inv, api, attack) {
    baseBehavior.enemyAttackResolved?.(state, enemy, inv, api, attack)
    returnTfaEncounterHooks.enemyAttackResolved(state, enemy, inv, api)
  },

  resolveEncounter(state, inv, t, api, context) {
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  roundEnded(state, api) {
    baseBehavior.roundEnded(state, api)
    returnTfaEncounterHooks.roundEndedCommon(state, api)
  },
}
