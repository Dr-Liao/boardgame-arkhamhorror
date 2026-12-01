// 重返久远腹地（上）· 章节行为。
//
// 复用基础 `heartOfTheEldersPart1` 规则，落实 53045 差异：
//   1. 4 对雨林地点按连接符号各随机留 1 张，与错时林地、河流峡谷（+ 未摸清道路时的随机遗迹）组成纯地点探索牌库；
//   2. 新版探索规则：每次成功探索后将遭遇牌库顶 1 张洗入探索牌库；
//   3. 场景 1a 为 53046「熟悉的图案」，推进后生成 53046b 新版羽翼蛇族（受 >= 5 伤害或放石柱时治愈并横置、本轮不重整）；
//   4. 53047 鲜翎蛇族：攻击值 = 石柱数，石柱 >= 3 时获得警戒与猎手，可用神秘权杖自动躲避并反击另一敌人；
//   5. 昆扬之口的「检查补给品（指南针）」可在任意地点使用；无结局时提供重玩或转结局 2 的选择。
import { behavior as baseBehavior, pillarCount, poisonSetAsideCount } from '../../../theForgottenAge/scenarios/heartOfTheEldersPart1/behavior.js'
import {
  FEATHERED_SERPENT, PILLARS_TO_OPEN, POISONED_WEAKNESS, RETURN_HARBINGER,
  RETURN_WINGED_SERPENT, RUINS_CANDIDATES,
} from './definition.js'
import {
  RAINFOREST_PAIRS, mixWithHelper, sampleOne, returnTfaEncounterHooks, returnToTfaIntroduction,
} from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const recordsFor = state => (state.campaign.records ||= {})
const MOUTH = 'mouthOfKnyan'

export function setupPlan(state, helper = {}) {
  const records = recordsFor(state)
  const pathsKnown = Math.max(0, Math.min(PILLARS_TO_OPEN, Number(records.pathsAreKnownToYou || 0)))
  const mappedOut = Boolean(records.theInvestigatorsMappedOutTheWayForward)
  const ruins = mixWithHelper(state, helper, [...RUINS_CANDIDATES])
  const ruinLocation = ruins[0]
  const removedRuins = ruins.slice(1)

  const chosenJungle = []
  const removedJungle = []
  for (const pair of RAINFOREST_PAIRS) {
    const picked = sampleOne(state, helper, pair)
    chosenJungle.push(picked.chosen)
    removedJungle.push(...picked.removed)
  }

  const pool = [
    ...(mappedOut ? [] : [ruinLocation]),
    'timeWrackedWoods',
    'riverCanyon',
    ...chosenJungle,
  ]
  const meta = state.campaign?.flow?.tfaScenarioMeta?.heartOfTheEldersPart1 || null
  return {
    pathsKnown,
    mappedOut,
    ruinLocation,
    removedRuins,
    removedJungle,
    autoResolve: pathsKnown >= PILLARS_TO_OPEN,
    reachedAct2: Boolean(meta?.reachedAct2),
    explorationDeck: mixWithHelper(state, helper, pool),
  }
}

function checkReturnWingedSerpent(state, api) {
  const serpent = (state.enemies || []).find(e => original(e) === RETURN_WINGED_SERPENT)
  if (!serpent) return
  if ((serpent.damageTaken || 0) >= 5) {
    serpent.damageTaken = 0
    serpent.exhausted = true
    serpent.preventReady = { from: state.round, rounds: 1 }
    api?.info?.('🐍 新版羽翼蛇族累积 5 点伤害：治愈全部伤害并横置，本轮补给阶段不重整。')
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToHeartOfTheEldersPart1',
  introduction: returnToTfaIntroduction('heartOfTheEldersPart1'),

  setupPlan,

  setupLocations(state, events, helper = {}) {
    const plan = setupPlan(state, helper)
    const poison = poisonSetAsideCount(state)
    state.scenarioZones ||= {}
    state.scenarioZones.setAside = [...Array(poison).fill(POISONED_WEAKNESS), RETURN_HARBINGER]
    state.scenarioZones.removed = [...plan.removedRuins, ...plan.removedJungle]
    state.scenarioZones.ruinsLocation = plan.ruinLocation
    state.scenarioZones.explorationTreacheries = []
    state.explorationDeck = [...plan.explorationDeck]
    state.explorationDiscard = []
    state.scenarioFlags ||= {}
    state.scenarioFlags.pillars = plan.pathsKnown
    state.scenarioFlags.ruinsLocation = plan.ruinLocation
    state.scenarioFlags.mappedOutTheWayForward = plan.mappedOut
    state.scenarioFlags.autoResolveR1 = plan.autoResolve
    state.scenarioFlags.reachedAct2 = plan.reachedAct2
    state.scenarioFlags.basiliskRound = 0
    state.scenarioFlags.returnExplorationRule = true
    state.scenarioFlags.returnExplorationShuffles = 0
    state.acts = state.scenario.acts
      .filter(card => !(plan.reachedAct2 && original(card) === '53046'))
      .map(card => structuredClone(card))
    const placed = [MOUTH]
    if (plan.mappedOut) placed.push(plan.ruinLocation)
    return placed
  },

  setupEnemies(state, events, helper = {}) {
    if (!state.scenarioFlags?.reachedAct2) return
    helper.spawnEnemy?.(state, RETURN_WINGED_SERPENT, MOUTH, null)
    helper.info?.(state, events, '🐍 重玩：新版羽翼蛇族（53046b）已在昆扬之口盘旋。')
  },

  actReveal(state, act, api) {
    if (original(act) === '53046') {
      api.spawn?.(RETURN_WINGED_SERPENT, MOUTH)
      api.info?.('🐍 场景 1b「熟悉的图案」：新版羽翼蛇族（53046b）生成在昆扬之口。')
      return
    }
    return baseBehavior.actReveal(state, act, api)
  },

  afterExplore(state, inv, context) {
    baseBehavior.afterExplore(state, inv, context)
    returnTfaEncounterHooks.afterExploreCommon(state, inv, context, { useReturnExplorationRule: true })
  },

  cluesRemoved(state, loc, amount, api) {
    baseBehavior.cluesRemoved?.(state, loc, amount, api)
    returnTfaEncounterHooks.cluesRemovedCommon(state, loc, amount, api)
  },

  afterTest(state, inv, result, api) {
    baseBehavior.afterTest(state, inv, result, api)
    returnTfaEncounterHooks.afterTestCommon(state, inv, result, api)
  },

  enemyStatModifier(state, enemy, stat) {
    let delta = (baseBehavior.enemyStatModifier?.(state, enemy, stat) || 0)
      + returnTfaEncounterHooks.enemyStatModifier(state, enemy, stat)
    // 53047 鲜翎蛇族：攻击值 X = 昆扬之口上的石柱标记数（卡面基础为 -2 占位，这里补足至 X）。
    if (original(enemy) === FEATHERED_SERPENT && stat === 'fight') {
      const pillars = pillarCount(state)
      delta += pillars - (enemy.fight ?? 0)
    }
    return delta
  },

  enemySpawned(state, enemy, api) {
    baseBehavior.enemySpawned?.(state, enemy, api)
    returnTfaEncounterHooks.enemySpawned(state, enemy, api)
    if (original(enemy) === FEATHERED_SERPENT && pillarCount(state) >= 3) {
      enemy.alert = true
      enemy.hunter = true
    }
  },

  enemyAttackedSuccessfully(state, inv, enemy, api) {
    baseBehavior.enemyAttackedSuccessfully?.(state, inv, enemy, api)
    returnTfaEncounterHooks.enemyAttackedSuccessfully(state, inv, enemy, api)
    checkReturnWingedSerpent(state, api)
  },

  locationShroudModifier(state, loc, inv) {
    return (baseBehavior.locationShroudModifier?.(state, loc, inv) || 0)
      + returnTfaEncounterHooks.locationShroudModifier(state, loc, inv)
  },

  enemyDamageAllowed(state, enemy, source, seat) {
    if (!returnTfaEncounterHooks.enemyDamageAllowed(state, enemy)) return false
    return baseBehavior.enemyDamageAllowed?.(state, enemy, source, seat) !== false
  },

  resolveEncounter(state, inv, t, api, context) {
    if (returnTfaEncounterHooks.resolveReturnEncounter(state, inv, t, api)) return true
    return baseBehavior.resolveEncounter(state, inv, t, api, context)
  },

  actions(state, inv) {
    const moves = baseBehavior.actions(state, inv)
    const supplies = state.campaign?.supplies?.[inv.seat] || inv.supplies || []
    // 53045b：昆扬之口的「检查补给品（指南针）」能力可在任意地点使用。
    if (inv.location !== MOUTH && supplies.includes('compass') && !moves.some(m => m.rule === 'mouthCompass')) {
      moves.push({ action: 'scenarioAction', rule: 'mouthCompass', label: '🧭 检查补给（任意地点）：用指南针查看探索牌库顶 3 张' })
    }
    // 53047 鲜翎蛇族：带神秘权杖时自动躲避并命令它对同地点另一敌人造成其伤害。
    if (supplies.includes('mysteriousScepter')) {
      for (const enemy of (state.enemies || []).filter(e => original(e) === FEATHERED_SERPENT && e.location === inv.location)) {
        moves.push({
          action: 'scenarioAction', rule: 'scepterCommandFeatheredSerpent', enemyId: enemy.id,
          label: '👑 神秘权杖：自动躲避鲜翎蛇族并命其攻击本地点另一敌人',
        })
      }
    }
    return moves
  },

  performAction(state, inv, move, api) {
    if (move.rule === 'solvePillar') {
      baseBehavior.performAction(state, inv, move, api)
      const serpent = (state.enemies || []).find(e => original(e) === RETURN_WINGED_SERPENT)
      if (serpent) {
        serpent.damageTaken = 0
        serpent.exhausted = true
        serpent.preventReady = { from: state.round, rounds: 1 }
      }
      if (pillarCount(state) >= 3) {
        for (const fs of (state.enemies || []).filter(e => original(e) === FEATHERED_SERPENT)) {
          fs.alert = true
          fs.hunter = true
        }
      }
      return
    }
    if (move.rule === 'scepterCommandFeatheredSerpent') {
      const serpent = (state.enemies || []).find(e => e.id === move.enemyId)
      if (!serpent) return
      serpent.exhausted = true
      serpent.engagedSeat = null
      if (inv.engaged) inv.engaged = inv.engaged.filter(id => id !== serpent.id)
      const other = (state.enemies || []).find(e => e.id !== serpent.id && e.location === serpent.location && !e.defeated)
      if (other) api.damageEnemy?.(other, serpent.damage || 1, inv.seat, FEATHERED_SERPENT)
      api.info?.('👑 神秘权杖：自动躲避鲜翎蛇族，并令它攻击本地点另一名敌人。')
      return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },

  resolution(state, key, events, api = {}) {
    if (key === 'noResolution' && typeof api.choose === 'function') {
      const choice = api.choose({
        kind: 'story', source: '53045', seat: state.campaign?.leadSeat ?? 0,
        prompt: '重返久远腹地（上）未达成结局：选择重新挑战本关，或跳过重玩直接进入结局 2？',
        options: [
          { id: 'replay', label: '记录已知通路并重玩本关' },
          { id: 'r2', label: '不重玩，直接结算结局 2' },
        ],
      })
      if (choice === 'r2') return baseBehavior.resolution(state, 'r2', events, api)
    }
    return baseBehavior.resolution(state, key, events, api)
  },
}
