// 重返破碎永世 · 章节行为。
//
// 复用基础 `shatteredAeons` 规则，落实 53061 差异：
//   1. 探索牌库初始仅含 4 处单面[[异界]]地点（含 53062 塞拉伊诺大图书馆），不含诡计；
//   2. 新版探索规则：每次成功探索结束后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 场景 2b 将放在一边的 2 处重返[[破碎]]地点（53063 布宜诺斯艾利斯、53064 极北之地）一并洗入探索牌库；
//   4. 53062 塞拉伊诺大图书馆（移动后放 1 毁灭看牌库顶并可弃掉）、53063 布宜诺斯艾利斯（每毁灭 -2 隐藏值、轮末放 1 毁灭）、
//      53064 极北之地（入场封印旧印标记）、53065 不可知的过去（险境二选一）；
//   5. 接入时间猎手（53076–53077）与纳克特教团（53071–53073）共享钩子。
import { behavior as baseBehavior } from '../../../theForgottenAge/scenarios/shatteredAeons/behavior.js'
import { EXPLORATION_LOCATIONS, SET_ASIDE_LOCATIONS, UNKNOWABLE_PAST } from './definition.js'
import {
  mixWithHelper, returnTfaEncounterHooks, returnToTfaIntroduction, shuffleWithRng,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const SYMBOLS = new Set(['skull', 'cultist', 'tablet', 'elderthing', 'autofail'])

export function setupPlan(state, helper = {}) {
  const locations = [...EXPLORATION_LOCATIONS]
  return {
    explorationDeck: mixWithHelper(state, helper, locations),
    locations,
    treacheries: [],
  }
}

function sealElderSignOnUltimaThule(state, loc, api) {
  if (!loc || original(loc) !== '53064' || loc.elderSignSealed) return
  loc.elderSignSealed = true
  const idx = (state.chaosBag || []).indexOf('eldersign')
  if (idx >= 0) {
    state.chaosBag.splice(idx, 1)
    loc.sealed = [...(loc.sealed || []), 'eldersign']
    api?.info?.('❄️ 极北之地（53064）入场：将混乱袋中的旧印标记封印在此地点上。')
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToShatteredAeons',
  introduction: returnToTfaIntroduction('shatteredAeons'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const placed = baseBehavior.setupLocations(state, events, helper)
    const plan = setupPlan(state, helper)
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioZones ||= {}
    state.scenarioZones.setAsideLocations = [...SET_ASIDE_LOCATIONS]
    state.scenarioFlags ||= {}
    state.scenarioFlags.returnExplorationRule = true
    state.scenarioFlags.returnExplorationShuffles = 0
    return placed
  },

  actReveal(state, act, api) {
    baseBehavior.actReveal(state, act, api)
    // 场景 2b：将新增的 2 处破碎地点（buenosAires / ultimaThule）一并洗入探索牌库。
    if (original(act) === '04319') {
      const added = []
      for (const id of ['buenosAires', 'ultimaThule']) {
        const list = state.scenarioZones?.setAsideLocations || []
        const idx = list.indexOf(id)
        if (idx >= 0) list.splice(idx, 1)
        if (!(state.explorationDeck || []).includes(id) && !(state.locations || []).some(l => l.id === id)) {
          added.push(id)
        }
      }
      if (added.length) {
        state.explorationDeck = shuffleWithRng([...(state.explorationDeck || []), ...added], () => api?.random?.() ?? 0.5)
        api?.info?.('🌀 重返场景 2b：布宜诺斯艾利斯与极北之地已洗入探索牌库。')
      }
    }
  },

  afterExplore(state, inv, context) {
    baseBehavior.afterExplore(state, inv, context)
    if (context?.kind === 'location' && context?.code === 'ultimaThule') {
      const ultima = (state.locations || []).find(l => l.id === 'ultimaThule')
      sealElderSignOnUltimaThule(state, ultima, context?.runtime)
    }
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  locationRevealed(state, loc, api) {
    baseBehavior.locationRevealed?.(state, loc, api)
    sealElderSignOnUltimaThule(state, loc, api)
  },

  locationEntered(state, inv, loc, api) {
    baseBehavior.locationEntered?.(state, inv, loc, api)
    // 53062 塞拉伊诺大图书馆：移动进入后可放置 1 毁灭查看遭遇/探索牌库顶并可弃掉。
    if (original(loc) === '53062' && typeof api?.choose === 'function') {
      const answer = api.choose({
        kind: 'reaction', source: '53062', seat: inv.seat, canSkip: true,
        prompt: '塞拉伊诺大图书馆：是否放置 1 个毁灭标记以查看探索或遭遇牌库顶并可将其弃掉？',
        options: [
          { id: 'skip', label: '不发动' },
          { id: 'exploration', label: '放 1 毁灭查看并弃探索牌库顶' },
          { id: 'encounter', label: '放 1 毁灭查看并弃遭遇牌库顶' },
        ],
      })
      if (answer === 'exploration' && (state.explorationDeck || []).length) {
        loc.doom = (loc.doom || 0) + 1
        const top = state.explorationDeck.pop()
        state.encounterDiscard.push(top)
        api.info?.('📚 塞拉伊诺大图书馆：放置 1 毁灭并弃掉探索牌库顶 1 张牌。')
      } else if (answer === 'encounter' && (state.encounterDeck || []).length) {
        loc.doom = (loc.doom || 0) + 1
        const top = state.encounterDeck.pop()
        state.encounterDiscard.push(top)
        api.info?.('📚 塞拉伊诺大图书馆：放置 1 毁灭并弃掉遭遇牌库顶 1 张牌。')
      }
    }
  },

  locationShroudModifier(state, loc, inv) {
    let mod = baseBehavior.locationShroudModifier?.(state, loc, inv) || 0
    // 53063 布宜诺斯艾利斯：每有 1 个毁灭标记隐藏值 -2。
    if (loc && original(loc) === '53063') mod -= 2 * (loc.doom || 0)
    return mod
  },

  resolveEncounter(state, inv, t, api, context) {
    if (original(t) === UNKNOWABLE_PAST) {
      const fromExplore = context?.from === 'exploration'
      const canShuffle = !fromExplore && (inv.hand || []).length > 0
      const choice = canShuffle && typeof api.choose === 'function' ? api.choose({
        kind: 'treachery', source: UNKNOWABLE_PAST, seat: inv.seat, peril: true,
        prompt: '不可知的过去：揭示 4 个混乱标记，或弃 1 张手牌将本卡洗入探索牌库。',
        options: [
          { id: 'tokens', label: '揭示 4 个混乱标记（每有符号受 1 伤 1 恐）' },
          { id: 'shuffle', label: '弃 1 张手牌并将不可知的过去洗入探索牌库' },
        ],
      }) : 'tokens'
      if (choice === 'shuffle') {
        api.discardChosen?.(inv.seat, 1, UNKNOWABLE_PAST)
        state.explorationDeck = shuffleWithRng([...(state.explorationDeck || []), UNKNOWABLE_PAST], () => api?.random?.() ?? 0.5)
        api.info?.('⏳ 「不可知的过去」已洗入探索牌库。')
        return true
      }
      const bag = state.chaosBag || []
      const pool = shuffleWithRng(bag, () => api?.random?.() ?? 0.5).slice(0, 4)
      const hits = pool.filter(tok => SYMBOLS.has(tok)).length
      if (hits > 0) {
        api.damage?.(inv.seat, hits)
        api.horror?.(inv.seat, hits)
      }
      api.info?.(`⏳ 「不可知的过去」揭示 4 个混乱标记，命中 ${hits} 个符号，受到 ${hits} 伤 ${hits} 恐。`)
      return true
    }
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  enemyStatModifier(state, enemy, stat) {
    return (baseBehavior.enemyStatModifier?.(state, enemy, stat) || 0)
      + returnTfaEncounterHooks.enemyStatModifier(state, enemy, stat)
  },

  enemySpawned(state, enemy, api) {
    baseBehavior.enemySpawned?.(state, enemy, api)
    returnTfaEncounterHooks.enemySpawned(state, enemy, api)
  },

  enemyAttackResolved(state, enemy, inv, api, attack) {
    baseBehavior.enemyAttackResolved?.(state, enemy, inv, api, attack)
    returnTfaEncounterHooks.enemyAttackResolved(state, enemy, inv, api)
  },

  roundEnded(state, api) {
    baseBehavior.roundEnded(state, api)
    returnTfaEncounterHooks.roundEndedCommon(state, api)
    // 53063 布宜诺斯艾利斯：每轮放 1 个毁灭标记。
    const ba = (state.locations || []).find(l => original(l) === '53063')
    if (ba) {
      ba.doom = (ba.doom || 0) + 1
      api?.info?.('🌑 布宜诺斯艾利斯放置 1 个毁灭标记。')
    }
  },
}
