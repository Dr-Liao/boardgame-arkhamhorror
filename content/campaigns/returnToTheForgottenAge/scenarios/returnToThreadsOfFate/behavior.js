// 重返命运之线 · 章节行为。
//
// 复用基础 `threadsOfFate` 规则，落实 53028 与第四条「g/h」幕牌库：
//   1. 布置时增加第四条「g/h」幕牌库选择（寻找新闻来源 53030 / 寻找问题根源 53029）；
//   2. 维护 4 本幕牌库同时在场（ab / cd / ef / gh），支持切换焦点与各自目标推进；
//   3. 完整支持 53029b 黑斯廷斯庄园（划药品拿全部线索）、53030b 默尔·加文谈判、
//      53032b 克林顿·弗里曼谈判、53034b 装货码头（4 资源倒计时封线索）与 53035/53036 控制薇达·惠茨利（53037）；
//   4. 结局时：完成 g/h 线记录 `theInvestigatorsRecruitedTheHelpOfAnotherExpedition = true`
//      并将 53037 薇达·惠茨利加入调查员战役牌组；同时接入纳克特教团（53071–53073）与新版预示者（53018）。
import { behavior as baseBehavior, setupPlan as baseSetupPlan } from '../../../theForgottenAge/scenarios/threadsOfFate/behavior.js'
import { ACTS_BY_CODE, RETURN_HARBINGER, START_LOCATIONS, THREAD_IDS, VEDA_WHITSLEY } from './definition.js'
import { returnTfaEncounterHooks, returnToTfaIntroduction, sampleOne } from '../../scenario-utils.js'

const active = state => (state.investigators || []).filter(inv => !inv.defeated && !inv.resigned)
const original = card => card?.originalCode || card?.code
const flagsFor = state => (state.scenarioFlags ||= {})
const recordsFor = state => (state.campaign.records ||= {})
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)
const there = (state, id) => (state.locations || []).find(loc => loc.id === id) || null
const deckOf = (state, thread) => flagsFor(state).actDecks?.[thread] || null
const bystander = (state, code) => (state.storyAssets || []).find(a => original(a) === code) || null

function findAct(state, code) {
  const def = (state.scenario?.acts || []).find(act => original(act) === code)
  return def ? structuredClone(def) : null
}

export function rebuildFourActs(state) {
  const list = []
  for (const thread of THREAD_IDS) {
    const deck = deckOf(state, thread)
    if (!deck) continue
    const code = deck.cards[Math.min(deck.index, deck.cards.length - 1)]
    const act = findAct(state, code)
    if (!act) continue
    act.thread = thread
    if (deck.completed) {
      act.completed = true
      delete act.objective
    }
    list.push(act)
  }
  state.acts = list
  const focus = THREAD_IDS.indexOf(flagsFor(state).focusThread)
  state.actIndex = Math.min(Math.max(0, focus < 0 ? 0 : focus), Math.max(0, list.length - 1))
  return list
}

function spawnBystander(state, api, code, locationId, name) {
  state.storyAssets ||= []
  const existing = bystander(state, code)
  if (existing) {
    existing.location = locationId
    return existing
  }
  const asset = {
    id: `story-${code}`, code, originalCode: code, name,
    location: locationId, clues: 0, exhausted: false, controllerSeat: null,
  }
  state.storyAssets.push(asset)
  api?.info?.(`🕵️ 「${name}」出现在场上。`)
  return asset
}

function placeOrGetLocation(state, api, id) {
  const existing = there(state, id)
  if (existing) return existing
  if (typeof api?.place === 'function') {
    api.place(id)
    const placed = there(state, id)
    if (placed) return placed
  }
  const base = state.scenario?.locations?.[id]
  if (!base) return null
  const loc = {
    ...structuredClone(base),
    id,
    revealed: true,
    clues: base.cluesFixed ?? (base.cluesPerInvestigator || 0) * (state.numInvestigators || 1),
  }
  state.locations.push(loc)
  return loc
}

function spawnReturnHarbinger(state, api, locationId) {
  const damage = Number(recordsFor(state).theHarbingerIsStillAlive || 0)
  const fury = Number(recordsFor(state).yigsFury || 0)
  const enemy = api?.spawn?.(RETURN_HARBINGER, locationId)
  if (enemy) {
    enemy.damageTaken = damage
    if (fury <= 5) enemy.exhausted = true
    flagsFor(state).harbingerEnteredPlay = true
  }
  api?.info?.('🐍 新版瓦卢西亚的预示者（沉睡者归来）现身！')
  return enemy
}

function grantVeda(state, api) {
  const seat = active(state)[0]?.seat ?? 0
  const list = state.scenarioZones?.setAside || []
  const idx = list.indexOf(VEDA_WHITSLEY)
  if (idx >= 0) list.splice(idx, 1)
  api?.giveAsset?.(seat, VEDA_WHITSLEY)
  flagsFor(state).vedaControlled = true
  api?.info?.('🌿 调查员获得了剧情支援「薇达·惠茨利」（53037）的控制权！')
}

export function setupPlan(state, helper = {}) {
  const base = baseSetupPlan(state, helper)
  const flags = flagsFor(state)
  const findSource = flags.ghFindSource === true
  const ghFirst = findSource ? '53030' : '53029'
  const ghSecond = findSource
    ? sampleOne(state, helper, ['53033', '53034']).chosen
    : sampleOne(state, helper, ['53031', '53032']).chosen
  const gh = {
    cards: [ghFirst, ghSecond, ACTS_BY_CODE[ghSecond].next],
    index: 0,
    completed: false,
  }
  return { ...base, findSource, gh }
}

function advanceGhAct(state, act, api) {
  const code = original(act)
  const deck = deckOf(state, 'gh')
  if (!deck) return
  if (code === '53029') {
    const estate = placeOrGetLocation(state, api, 'theHastingsEstate')
    if (estate) api?.reveal?.(estate.id)
  } else if (code === '53030') {
    spawnBystander(state, api, '53030b', 'miskatonicUniversity', '默尔·加文')
  } else if (code === '53031') {
    spawnReturnHarbinger(state, api, 'theHastingsEstate')
  } else if (code === '53032') {
    spawnBystander(state, api, '53032b', 'velmasDiner', '克林顿·弗里曼')
  } else if (code === '53033') {
    const merle = bystander(state, '53030b')
    spawnReturnHarbinger(state, api, merle?.location || 'miskatonicUniversity')
  } else if (code === '53034') {
    const docks = placeOrGetLocation(state, api, 'loadingDocks')
    if (docks) {
      docks.resources = 4
      api?.reveal?.(docks.id)
    }
  } else if (code === '53035' || code === '53036') {
    grantVeda(state, api)
    deck.completed = true
    state.scenarioZones ||= {}
    state.scenarioZones.removed ||= []
    for (const c of deck.cards) {
      if (!state.scenarioZones.removed.includes(c)) state.scenarioZones.removed.push(c)
    }
    rebuildFourActs(state)
    if (THREAD_IDS.every(id => deckOf(state, id)?.completed)) api?.finish?.('r1')
    return
  }
  deck.index = Math.min(deck.index + 1, deck.cards.length - 1)
  flagsFor(state).focusThread = 'gh'
  rebuildFourActs(state)
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToThreadsOfFate',
  introduction: returnToTfaIntroduction('threadsOfFate'),

  setupPlan,
  rebuildActs: rebuildFourActs,

  preScenarioSetup(state, events, api) {
    baseBehavior.preScenarioSetup(state, events, api)
    const flags = flagsFor(state)
    if (flags.ghFindSource === undefined) {
      const answer = api?.choose?.({
        kind: 'story', source: '53028', seat: state.campaign?.leadSeat ?? 0,
        prompt: '重返布置（G/H 线）：你们想寻找报道里的消息来源，还是追查问题根源？',
        options: [
          { id: 'root', label: '追查问题根源（寻找意义 → 黑斯廷斯庄园）' },
          { id: 'source', label: '寻找新闻来源（寻找来源 → 默尔·加文）' },
        ],
      })
      flags.ghFindSource = answer === 'source'
    }
  },

  setupLocations(state, events, helper = {}) {
    const plan = setupPlan(state, helper)
    const flags = flagsFor(state)
    flags.actDecks = { ab: plan.ab, cd: plan.cd, ef: plan.ef, gh: plan.gh }
    flags.focusThread = 'ab'
    flags.gaveHarlanCustody = plan.gaveHarlanCustody
    flags.listenedToIchtacasTale = plan.listenedToIchtaca
    flags.gotoPolice = plan.gotoPolice
    flags.ghFindSource = plan.findSource
    flags.ichtacasPrey = []
    flags.ichtacasDestinations = []
    flags.usedAbilities = {}
    flags.alejandro = null
    flags.harbingerEnteredPlay = false
    state.scenarioZones ||= {}
    state.scenarioZones.setAside = ['04143', '04051', '04061', '04147', '04148', VEDA_WHITSLEY, RETURN_HARBINGER]
    state.scenarioZones.removed = []
    state.relicOfAges = { code: '04061', location: null, seat: null, setAside: true }
    state.storyAssets ||= []
    rebuildFourActs(state)
    return [...START_LOCATIONS]
  },

  actReveal(state, act, api) {
    if (ACTS_BY_CODE[original(act)]?.thread === 'gh') {
      advanceGhAct(state, act, api)
      return
    }
    baseBehavior.actReveal(state, act, api)
    rebuildFourActs(state)
  },

  actIndexAfterAdvance(state) {
    rebuildFourActs(state)
    return state.actIndex
  },

  checkObjectives(state, api) {
    if (state.status !== 'playing') return
    const ghDeck = deckOf(state, 'gh')
    if (ghDeck && !ghDeck.completed) {
      const code = ghDeck.cards[Math.min(ghDeck.index, ghDeck.cards.length - 1)]
      const act = findAct(state, code)
      if (code === '53033' || code === '53034') {
        const merle = bystander(state, '53030b')
        if (merle && (merle.clues || 0) >= (state.numInvestigators || 1)) {
          merle.clues = 0
          advanceGhAct(state, act, api)
          return
        }
      } else if (code === '53035') {
        const clinton = bystander(state, '53032b')
        const docks = there(state, 'loadingDocks')
        if ((clinton && (clinton.clues || 0) >= (state.numInvestigators || 1))
          || (docks && (docks.clues || 0) === 0)) {
          if (clinton) clinton.clues = 0
          advanceGhAct(state, act, api)
          return
        }
      } else if (code === '53036') {
        if (flagsFor(state).harbingerEnteredPlay
          && !(state.enemies || []).some(e => original(e) === RETURN_HARBINGER)) {
          advanceGhAct(state, act, api)
          return
        }
      }
    }
    baseBehavior.checkObjectives(state, api)
    rebuildFourActs(state)
  },

  canDiscoverClues(state, inv, loc = here(state, inv)) {
    // 53034b 装货码头：没有资源时不能发现其上的线索。
    if (loc && original(loc) === '53034b' && (loc.resources || 0) <= 0) return false
    return baseBehavior.canDiscoverClues(state, inv, loc)
  },

  roundEnded(state, api) {
    baseBehavior.roundEnded(state, api)
    returnTfaEncounterHooks.roundEndedCommon(state, api)
    const docks = there(state, 'loadingDocks')
    if (docks && (docks.resources || 0) > 0) {
      docks.resources -= 1
      api?.info?.(`🚢 装货码头：轮末移除 1 个资源（剩余 ${docks.resources}）。`)
    }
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
    const supplies = state.campaign?.supplies?.[inv.seat] || inv.supplies || []
    // 53029b 黑斯廷斯庄园：划掉药品发现全部线索。
    if (original(loc) === '53029b' && (loc.clues || 0) > 0 && supplies.includes('medicine')) {
      moves.push({ action: 'scenarioAction', rule: 'hastingsMedicine', label: '💊 黑斯廷斯庄园：划掉药品发现此处全部线索' })
    }
    // 53030b 默尔·加文谈判
    const merle = bystander(state, '53030b')
    if (merle && merle.location === inv.location) {
      moves.push({ action: 'scenarioAction', rule: 'parleyMerle', label: '🗣️ 谈判：检定敏捷(2) 追上默尔·加文放置线索' })
    }
    // 53032b 克林顿·弗里曼谈判
    const clinton = bystander(state, '53032b')
    if (clinton && clinton.location === inv.location) {
      moves.push({ action: 'scenarioAction', rule: 'parleyClinton', label: '🗣️ 谈判：检定意志或智识(3) 向克林顿·弗里曼问询' })
    }
    const ghDeck = deckOf(state, 'gh')
    if (ghDeck && !ghDeck.completed && flagsFor(state).focusThread !== 'gh') {
      moves.push({ action: 'scenarioAction', rule: 'focusAct', actions: 0, thread: 'gh', label: '🎯 切换当前幕：GH 线' })
    }
    return moves
  },

  performAction(state, inv, move, api) {
    if (move.rule === 'focusAct' && move.thread === 'gh') {
      flagsFor(state).focusThread = 'gh'
      rebuildFourActs(state)
      return
    }
    if (move.rule === 'hastingsMedicine') {
      const loc = here(state, inv)
      if (api.crossOffSupply?.(inv.seat, 'medicine') !== false && loc && (loc.clues || 0) > 0) {
        const count = loc.clues
        loc.clues = 0
        inv.clues = (inv.clues || 0) + count
        api.info?.(`💊 黑斯廷斯庄园：划掉药品，发现全部 ${count} 个线索。`)
      }
      return
    }
    if (move.rule === 'parleyMerle') {
      const merle = bystander(state, '53030b')
      if (!merle) return
      api.test(inv.seat, 'agility', 2, result => {
        if (result.success) merle.clues = (merle.clues || 0) + 1
        const loc = there(state, merle.location)
        const next = loc?.connections?.[0]
        if (next) merle.location = next
      })
      return
    }
    if (move.rule === 'parleyClinton') {
      const clinton = bystander(state, '53032b')
      if (!clinton) return
      api.test(inv.seat, 'intellect', 3, result => {
        if (result.success) {
          clinton.clues = (clinton.clues || 0) + 1
          api.horror?.(inv.seat, 1)
        } else {
          const failedBy = Math.max(1, 3 - (result.value ?? 0))
          api.horror?.(inv.seat, failedBy)
        }
      })
      return
    }
    baseBehavior.performAction(state, inv, move, api)
    if (move.rule === 'focusAct') rebuildFourActs(state)
  },

  resolution(state, key, events, api = {}) {
    const result = baseBehavior.resolution(state, key, events, api)
    const ghDeck = deckOf(state, 'gh')
    const records = recordsFor(state)
    if (ghDeck?.completed) {
      records.theInvestigatorsRecruitedTheHelpOfAnotherExpedition = true
      const lead = state.campaign?.investigators?.[state.campaign?.leadSeat ?? 0]
      if (lead) {
        lead.deck ||= []
        if (!lead.deck.includes(VEDA_WHITSLEY)) lead.deck.push(VEDA_WHITSLEY)
      }
    }
    const harbinger = (state.enemies || []).find(e => original(e) === RETURN_HARBINGER)
    if (harbinger) {
      records.theHarbingerIsAlive = true
      records.theHarbingerIsStillAlive = harbinger.damageTaken || 0
    }
    const ghAdvanced = ghDeck && (ghDeck.completed || ghDeck.index > 0) ? 1 : 0
    return { ...result, bonus: (result.bonus || 0) + ghAdvanced }
  },
}
