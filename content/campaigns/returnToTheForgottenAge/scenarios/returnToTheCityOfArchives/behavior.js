// 重返天机之城 · 章节行为。
//
// 复用基础 `theCityOfArchives` 规则（换身伊斯人、会谈间洗牌、任务计数、结局），落实 53053 差异：
//   1. 开局额外放置纳克特廊道（南翼通道，53055）入场；
//   2. 场景 1b 揭示时除原版 5 处地点外，一并放置巨石密库（53056）与异星培育所（53057）；
//   3. 场景 2a「自由通行」（53054）：统计全部 8 项任务（基础 6 项 + readAboutEarth + sawAFamiliarSpecimen）；
//   4. 53055 纳克特廊道南翼（弃 1 手牌免费移动到其他纳克特廊道）、53056 巨石密库（弃非弱点手牌 / 空手记住阅读地球 / 补抽至 5 张）、
//      53057 异星培育所（手牌上限 -2 / 连续检定记住看到熟悉样本）、53058 被奴役的实验体（任一新任务完成后失去冷漠并获得猎手）。
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  behavior as baseBehavior, controlledCustodian, remember as baseRemember,
} from '../../../theForgottenAge/scenarios/theCityOfArchives/behavior.js'
import {
  CAPTIVE_SUBJECTS, HALLS_SLOTS, REMEMBERED_TASKS, TASK_LABELS,
} from './definition.js'
import { returnToTfaIntroduction } from '../../scenario-utils.js'

const original = card => card?.originalCode || card?.code
const here = (state, inv) => (state.locations || []).find(loc => loc.id === inv?.location)
const rememberedFor = state => ((state.scenarioFlags ||= {}).remembered ||= {})
const isRemembered = (state, key) => Boolean(rememberedFor(state)[key])
const isWeakness = code => ['weakness', 'basicweakness'].includes(ALL_CARDS[code]?.subtype)

export function returnCompletedTasks(state) {
  const remembered = REMEMBERED_TASKS.filter(key => isRemembered(state, key)).length
  return remembered + (controlledCustodian(state) ? 1 : 0)
}

function refreshCaptiveSubjects(state) {
  const angry = isRemembered(state, 'readAboutEarth') || isRemembered(state, 'sawAFamiliarSpecimen')
  if (!angry) return
  for (const enemy of state.enemies || []) {
    if (original(enemy) !== CAPTIVE_SUBJECTS) continue
    enemy.printedAloof = false
    enemy.aloof = false
    enemy.hunter = true
  }
}

export const behavior = {
  ...baseBehavior,
  id: 'returnToTheCityOfArchives',
  introduction: returnToTfaIntroduction('theCityOfArchives'),

  setupLocations(state, events, helper = {}) {
    const placed = baseBehavior.setupLocations(state, events, helper)
    if (!placed.includes('hallsSouthern')) placed.push('hallsSouthern')
    state.scenarioZones ||= {}
    state.scenarioZones.setAsideLocations = [
      ...(state.scenarioZones.setAsideLocations || []),
      'cyclopeanVaults',
      'alienConservatory',
    ]
    return placed
  },

  actReveal(state, act, api) {
    const code = original(act)
    if (code === '04241') {
      baseBehavior.actReveal(state, act, api)
      for (const id of ['cyclopeanVaults', 'alienConservatory']) {
        if (!(state.locations || []).some(loc => loc.id === id)) api.place?.(id)
      }
      api.info?.('🏛️ 重返场景 1b：巨石密库（53056）与异星培育所（53057）已放置入场。')
      return
    }
    if (code === '53054') {
      state.scenarioFlags ||= {}
      state.scenarioFlags.unrestrictedAccessReminder = true
      api.info?.('📜 场景 2b「自由通行」：已达成至少 3 项任务，可继续收集其余任务以改善归位结果。')
      return
    }
    return baseBehavior.actReveal(state, act, api)
  },

  checkObjectives(state, api) {
    const act = state.acts?.[state.actIndex]
    if (original(act) === '53054') {
      if (returnCompletedTasks(state) >= 3) api.advanceAct?.()
      return
    }
    return baseBehavior.checkObjectives(state, api)
  },

  handSizeModifier(state, inv) {
    let mod = baseBehavior.handSizeModifier(state, inv)
    if (original(here(state, inv)) === '53057' && !inv.ignoreHandSizeReduction) mod -= 2
    return mod
  },

  enemySpawned(state, enemy, api) {
    baseBehavior.enemySpawned?.(state, enemy, api)
    refreshCaptiveSubjects(state)
  },

  actions(state, inv) {
    refreshCaptiveSubjects(state)
    const moves = baseBehavior.actions(state, inv)
    const loc = here(state, inv)
    const code = original(loc)
    if (code === '53055' && (inv.hand || []).length > 0 && inv.returnSouthernHallTurn !== state.round) {
      for (const targetId of HALLS_SLOTS.filter(id => id !== 'hallsSouthern')) {
        if ((state.locations || []).some(l => l.id === targetId)) {
          moves.push({
            action: 'scenarioAction', rule: 'southernCorridorMove', targetId, actions: 0,
            label: `🌀 南翼通道（免费）：弃 1 张手牌移动到「${state.scenario.locations?.[targetId]?.name || targetId}」`,
          })
        }
      }
    }
    if (code === '53056') {
      if ((inv.hand || []).some(c => !isWeakness(c))) {
        moves.push({ action: 'scenarioAction', rule: 'vaultsDiscardNonWeakness', label: '📚 巨石密库：弃掉所有非弱点手牌' })
      }
      if ((inv.hand || []).length === 0 && !isRemembered(state, 'readAboutEarth')) {
        moves.push({ action: 'scenarioAction', rule: 'vaultsReadAboutEarth', label: '🌍 巨石密库：记住“阅读了关于地球的知识”' })
      }
      if ((inv.hand || []).length < 5) {
        moves.push({ action: 'scenarioAction', rule: 'vaultsDrawToFive', actions: 2, label: '🃏 巨石密库（2 行动）：抽牌直至正好 5 张手牌' })
      }
    }
    if (code === '53057' && !isRemembered(state, 'sawAFamiliarSpecimen')) {
      moves.push({ action: 'scenarioAction', rule: 'conservatorySpecimen', label: '🧪 异星培育所：依次检定意志(1)/敏捷(2)/智识(3) 记住“看到了熟悉的样本”' })
    }
    return moves
  },

  performAction(state, inv, move, api) {
    if (move.rule === 'southernCorridorMove') {
      inv.returnSouthernHallTurn = state.round
      api.discardChosen?.(inv.seat, 1, '53055')
      api.moveInvestigator?.(inv.seat, move.targetId)
      return
    }
    if (move.rule === 'vaultsDiscardNonWeakness') {
      const kept = []
      for (const c of inv.hand || []) {
        if (isWeakness(c)) kept.push(c)
        else (inv.discard ||= []).push(c)
      }
      inv.hand = kept
      api.info?.('📚 巨石密库：已弃掉所有非弱点手牌。')
      return
    }
    if (move.rule === 'vaultsReadAboutEarth') {
      baseRemember(state, 'readAboutEarth', api)
      refreshCaptiveSubjects(state)
      return
    }
    if (move.rule === 'vaultsDrawToFive') {
      const need = Math.max(0, 5 - (inv.hand || []).length)
      if (need > 0) api.drawCards?.(inv.seat, need)
      return
    }
    if (move.rule === 'conservatorySpecimen') {
      api.test(inv.seat, 'willpower', 1, r1 => {
        if (!r1.success) return
        api.test(inv.seat, 'agility', 2, r2 => {
          if (!r2.success) return
          api.test(inv.seat, 'intellect', 3, r3 => {
            if (!r3.success) return
            baseRemember(state, 'sawAFamiliarSpecimen', api)
            refreshCaptiveSubjects(state)
          })
        })
      })
      return
    }
    return baseBehavior.performAction(state, inv, move, api)
  },

  resolution(state, key, events, api) {
    if (key === 'r1') {
      const tasks = returnCompletedTasks(state)
      const records = (state.campaign.records ||= {})
      if (tasks >= 6) {
        records.theProcessWasPerfected = true
        return { award: true, bonus: 4 }
      }
      if (tasks === 5) {
        records.theProcessWasSuccessful = true
        return { award: true, bonus: 2 }
      }
      if (tasks === 4) {
        records.theProcessBackfired = true
        return { award: true, bonus: 1 }
      }
      records.theProcessBackfiredSpectacularly = true
      return { award: true, bonus: 0 }
    }
    return baseBehavior.resolution(state, key, events, api)
  },
}
export { TASK_LABELS }
