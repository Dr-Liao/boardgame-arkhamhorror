// 第一章：血河（River of Blood · 13001）· 剧本行为钩子。
//
// 核心机制：
//   · 黎明（简单/标准）与黄昏（困难/专家）双面地点自动初始化与运行时昼夜切换（switchDawnDusk）；
//   · 血印记故事卡（13119）入场与血印记混乱标记（-1 + 额外揭示 + 失败封印，上限 3/人、12/全局）；
//   · 朱莉娅·斯特恩三形态（13024/13025/13026）随机埋藏于 3 座巢穴下方，调查巢穴掘出嫌犯并推进幕 1→2；
//   · 密谋 1–4 昼夜交替（第一昼/第一夜/第二昼/终末之夜）与捕食者关键字（Predator）；
//   · 结局 R1（饶命）/ R2（处决，-1 血印记）/ R3（逃脱，+2 XP）/ 无结局（+1 血印记 + 血疫 + 3 XP）
//     + 统一 R4 收尾（雷诺兹侦探 13029、祭祀匕首 → 兹布拉莫尔特之牙 13030、≥3 封印血印记 → 血疫 13118、释放全部血印记）。

import { COB_BLOOD_TOKEN_STORY_CODE, COB_WEAKNESS_CODE } from '../../card-data.js'
import {
  addBloodTokenToBag, applyBloodTokenEffect, cobStandardTreacheryResolve,
  difficultyOf, ensureFlags, ensureRecords, grantCampaignCard, investigatorHasBloodBlight,
  isHardExpert, releaseAllSealedBlood, releaseBloodFromInvestigator, removeBloodTokenFromBag,
  resolveBloodChaosToken, runPredatorPhase, sealedBloodOnInvestigator, spawnAt,
  switchTimeOfDayLocations, syncBloodRecord,
} from '../../shared.js'
import {
  CHAPTER_ID, DAWN_DUSK_PAIRS, JULIA_STERN_FORMS, LAIR_LOCATION_IDS,
  START_LOCATION, TOKEN_MEANINGS,
} from './definition.js'

const REYNOLDS_CODE = '13029'
const FANG_CODE = '13030'
const CIVILIAN_CODE = '13027'

const currentAgendaNumber = state => (Number(state?.agendaIndex) || 0) + 1
const juliaInPlay = state => (state?.enemies || []).find(enemy =>
  !enemy.defeated && ['13024', '13025', '13026'].includes(enemy.code))
const juliaInVictory = state => (state?.victoryDisplay || []).some(card =>
  ['13024', '13025', '13026'].includes(card?.originalCode || card?.code))

export function switchDawnDusk(state, targetSide, api = {}) {
  const side = targetSide === 'dusk' ? 'dusk' : 'dawn'
  return switchTimeOfDayLocations(state, DAWN_DUSK_PAIRS, side, api)
}

function setupScenario(state, api = {}) {
  const flags = ensureFlags(state)
  const diff = difficultyOf(state)
  const side = isHardExpert(state) ? 'dusk' : 'dawn'
  switchDawnDusk(state, side, api)

  const juliaCode = JULIA_STERN_FORMS[diff] || JULIA_STERN_FORMS.standard
  flags.juliaCode = juliaCode
  flags.snareTokens = 0
  flags.foundSacrificialDagger = false
  flags.ferryUnlocked = false
  flags.savedJuliaDamage = 0
  flags.bloodTokenStoryInPlay = true

  // 放置血印记参考故事卡 13119
  state.storyAssets ||= []
  if (!state.storyAssets.some(card => card?.code === COB_BLOOD_TOKEN_STORY_CODE)) {
    state.storyAssets.push({
      id: `story_${COB_BLOOD_TOKEN_STORY_CODE}`,
      code: COB_BLOOD_TOKEN_STORY_CODE,
      originalCode: COB_BLOOD_TOKEN_STORY_CODE,
      name: '血印记',
      global: true,
    })
  }

  // 主街生成 1 名滨水区平民（3–4人另在驻军街生成 1 名）
  spawnAt(api, CIVILIAN_CODE, 'mainStreet')
  if ((state.investigators || []).length >= 3) {
    spawnAt(api, CIVILIAN_CODE, 'garrisonStreet')
  }

  // 随机将朱莉娅·斯特恩与 2 张遭遇牌库顶牌面朝下藏匿在 3 个巢穴下方
  const topTwo = (state.encounterDeck || []).splice(0, 2)
  const hiddenCards = [juliaCode, ...topTwo]
  const pickIndex = Math.floor((api?.random ? api.random() : 0.5) * LAIR_LOCATION_IDS.length)
  const rotated = hiddenCards.map((_, i) => hiddenCards[(i + pickIndex) % hiddenCards.length])
  flags.lairUnderneath = Object.fromEntries(LAIR_LOCATION_IDS.map((locId, index) => [
    locId,
    rotated[index] ? [rotated[index]] : [],
  ]))

  syncBloodRecord(state)
  api?.info?.(`🩸 「血河」布置完成：当前为${side === 'dawn' ? '黎明' : '黄昏'}面，朱莉娅·斯特恩（${juliaCode}）已藏匿于三座巢穴之一。`)
}

function searchLairUnderneath(state, inv, api = {}) {
  const flags = ensureFlags(state)
  const locId = inv.location
  const cards = flags.lairUnderneath?.[locId] || []
  if (!cards.length || (inv.clues || 0) < 2) return false
  inv.clues -= 2
  const revealed = cards.splice(0, cards.length)
  for (const code of revealed) {
    if (['13024', '13025', '13026'].includes(code)) {
      spawnAt(api, code, locId)
      flags.snareTokens = (flags.snareTokens || 0) + 1
      api.info?.(`🔎 在巢穴下方发现了朱莉娅·斯特恩！已在她身上放置 1 枚陷阱标记（共 ${flags.snareTokens} 枚）。`)
    } else {
      api.info?.(`🔎 巢穴下方翻出一张遭遇卡（${code}），已弃入遭遇弃牌堆。`)
      state.encounterDiscard ||= []
      state.encounterDiscard.push(code)
    }
  }
  return true
}

function placeSnareOnJulia(state, inv, api = {}) {
  const flags = ensureFlags(state)
  const julia = juliaInPlay(state)
  const cost = Math.max(1, (state.investigators || []).length)
  if (!julia || julia.location !== inv.location || (inv.clues || 0) < cost) return false
  inv.clues -= cost
  flags.snareTokens = (flags.snareTokens || 0) + 1
  api.info?.(`🪤 在朱莉娅·斯特恩上放置了 1 枚陷阱标记（当前 ${flags.snareTokens} 枚，其战斗与躲避值下降）。`)
  return true
}

function charterFerry(state, inv, api = {}) {
  const flags = ensureFlags(state)
  const cost = isHardExpert(state) ? 5 : 3
  if (inv.location !== 'riverDocks' || flags.ferryUnlocked || (inv.resources || 0) < cost) return false
  inv.resources -= cost
  flags.ferryUnlocked = true
  const docks = (state.locations || []).find(l => l.id === 'riverDocks')
  const isle = (state.locations || []).find(l => l.id === 'unvisitedIsle')
  if (docks && !docks.connections.includes('unvisitedIsle')) docks.connections.push('unvisitedIsle')
  if (isle && !isle.connections.includes('riverDocks')) isle.connections.push('riverDocks')
  api.info?.(`⛵ 花费 ${cost} 资源雇船，打通了河岸码头与无人岛的航线！`)
  return true
}

function findSacrificialDagger(state, inv, api = {}) {
  const flags = ensureFlags(state)
  if (flags.foundSacrificialDagger) return false
  const loc = (state.locations || []).find(item => item.id === inv.location)
  if (!loc || !LAIR_LOCATION_IDS.includes(loc.id) || (loc.clues || 0) > 0) return false
  addBloodTokenToBag(state, isHardExpert(state) ? 2 : 1, api)
  flags.foundSacrificialDagger = true
  api.info?.('🗡️ 在巢穴祭坛下发现了一把祭祀匕首（结局 4 将获得兹布拉莫尔特之牙 13030）！')
  return true
}

function actions(state, inv) {
  const flags = ensureFlags(state)
  const list = []
  if ((state.actIndex || 0) === 0
    && LAIR_LOCATION_IDS.includes(inv.location)
    && (flags.lairUnderneath?.[inv.location]?.length || 0) > 0
    && (inv.clues || 0) >= 2) {
    list.push({ id: 'cobSearchLair', label: '花 2 线索：搜查巢穴下方藏匿卡牌' })
  }
  const julia = juliaInPlay(state)
  if ((state.actIndex || 0) === 1
    && julia && julia.location === inv.location
    && (inv.clues || 0) >= Math.max(1, (state.investigators || []).length)) {
    list.push({ id: 'cobPlaceSnare', label: '花 1[per_investigator] 线索：在朱莉娅身上放置陷阱标记' })
  }
  const ferryCost = isHardExpert(state) ? 5 : 3
  if (inv.location === 'riverDocks' && !flags.ferryUnlocked && (inv.resources || 0) >= ferryCost) {
    list.push({ id: 'cobCharterFerry', label: `花 ${ferryCost} 资源：雇船前往无人岛` })
  }
  const loc = (state.locations || []).find(item => item.id === inv.location)
  if (!flags.foundSacrificialDagger && loc && LAIR_LOCATION_IDS.includes(loc.id) && (loc.clues || 0) === 0) {
    list.push({ id: 'cobFindDagger', label: '加入血印记：搜索祭祀匕首（获得兹布拉莫尔特之牙线索）' })
  }
  return list
}

function performAction(state, inv, actionId, api = {}) {
  switch (actionId) {
    case 'cobSearchLair': return searchLairUnderneath(state, inv, api)
    case 'cobPlaceSnare': return placeSnareOnJulia(state, inv, api)
    case 'cobCharterFerry': return charterFerry(state, inv, api)
    case 'cobFindDagger': return findSacrificialDagger(state, inv, api)
    default: return false
  }
}

function checkObjectives(state, api = {}) {
  const actIndex = Number(state.actIndex) || 0
  if (actIndex === 0 && juliaInPlay(state)) {
    api.advanceAct?.()
    return true
  }
  if (actIndex === 1 && !juliaInPlay(state) && juliaInVictory(state)) {
    api.advanceAct?.()
    return true
  }
  return false
}

function actReveal(state, act, api = {}) {
  const code = String(act?.originalCode || act?.code || '')
  if (code === '13006') {
    // 幕 1 背面：为非胜利区已揭示地点补满线索，推进到幕 2
    for (const loc of state.locations || []) {
      if (loc.revealed && !(loc.victory > 0)) {
        const cap = Number(loc.cluesPerInvestigator || 0) * Math.max(1, (state.investigators || []).length)
        if ((loc.clues || 0) < cap) loc.clues = cap
      }
    }
    api.info?.('📜 幕 1「追查巢穴」推进：已锁定朱莉娅行踪，进入幕 2「围堵嫌犯」！')
    return
  }
  if (code === '13007') {
    if (juliaInVictory(state)) {
      const choice = api.choice?.({
        kind: 'scenarioBranch',
        source: '13007',
        seat: 0,
        prompt: '围堵嫌犯：朱莉娅·斯特恩已被制服，如何处置她？',
        options: [
          { id: 'resolution1', label: '“她或许还有救。”（饶她一命 → 结局 1）' },
          { id: 'resolution2', label: '“必须彻底终结这头怪物。”（杀死她 → 结局 2）' },
        ],
      }) || 'resolution1'
      api.endScenario?.(choice)
    } else {
      state.actIndex = 0
      api.info?.('📜 朱莉娅逃脱了围捕，幕牌库重置回幕 1！')
    }
  }
}

function agendaReveal(state, agenda, api = {}) {
  const code = String(agenda?.originalCode || agenda?.code || '')
  const flags = ensureFlags(state)
  if (code === '13002' || code === '13004') {
    // 第一昼 / 第二昼推进 → 进入夜晚，翻开巢穴下方全部卡牌
    const hiddenTotal = Object.values(flags.lairUnderneath || {}).reduce((sum, list) => sum + list.length, 0)
    if (hiddenTotal >= 2) addBloodTokenToBag(state, 1, api)
    for (const locId of LAIR_LOCATION_IDS) {
      const cards = flags.lairUnderneath?.[locId] || []
      while (cards.length) {
        const c = cards.shift()
        if (['13024', '13025', '13026'].includes(c)) {
          const spawned = spawnAt(api, c, locId)
          if (code === '13004' && spawned && flags.savedJuliaDamage > 0) {
            spawned.damage = (spawned.damage || 0) + flags.savedJuliaDamage
            flags.savedJuliaDamage = 0
          }
        } else {
          state.encounterDiscard ||= []
          state.encounterDiscard.push(c)
        }
      }
    }
    switchDawnDusk(state, 'dusk', api)
    api.info?.('🌙 夜幕降临滨水区，潜伏在巢穴中的猎手现身！')
    return
  }
  if (code === '13003') {
    // 第一夜推进 → 进入第二昼，朱莉娅撤回巢穴并保留一半伤害
    const julia = juliaInPlay(state)
    if (julia) {
      flags.savedJuliaDamage = Math.floor((julia.damage || 0) / 2)
      julia.defeated = true
      flags.lairUnderneath ||= {}
      flags.lairUnderneath.waterfrontWarehouse = [flags.juliaCode || julia.code]
    }
    switchDawnDusk(state, 'dawn', api)
    api.info?.('🌅 第二昼破晓：朱莉娅退回巢穴疗伤，滨水区重回黎明。')
    return
  }
  if (code === '13005') {
    api.endScenario?.('resolution3')
  }
}

function phaseBegan(state, phase, api = {}) {
  if (phase === 'enemy') runPredatorPhase(state, api)
}

function enemyStatModifier(state, enemy) {
  const flags = ensureFlags(state)
  if (['13024', '13025', '13026'].includes(enemy?.code) && flags.snareTokens > 0) {
    return { fight: -flags.snareTokens, evade: -flags.snareTokens }
  }
  return null
}

function resolveChaosToken(state, inv, token) {
  if (token === 'blood') return resolveBloodChaosToken(state, inv)
  const hard = isHardExpert(state)
  const agendaNo = currentAgendaNumber(state)
  const atLair = LAIR_LOCATION_IDS.includes(inv?.location)
  const hasSealed = sealedBloodOnInvestigator(state, inv?.seat) > 0
  if (token === 'skull') return { delta: -(hard ? agendaNo + 1 : agendaNo), onDraw: [], onFail: [] }
  if (token === 'tablet') {
    const fx = atLair ? [{ kind: 'horror', amount: 1 }] : []
    return { delta: hard ? -3 : -2, onDraw: hard ? fx : [], onFail: hard ? [] : fx }
  }
  if (token === 'elderthing') {
    const fx = hasSealed ? [{ kind: 'cobRiverElderThing', seat: inv.seat, direct: hard }] : []
    return { delta: hard ? -4 : -3, onDraw: hard ? fx : [], onFail: hard ? [] : fx }
  }
  return { delta: 0, onDraw: [], onFail: [] }
}

function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (applyBloodTokenEffect(state, inv, effect, api)) return true
  if (effect?.kind === 'cobRiverElderThing') {
    const seat = Number.isInteger(effect.seat) ? effect.seat : inv.seat
    if (releaseBloodFromInvestigator(state, seat, 1, api) > 0) {
      api.damage?.(seat, 1)
    }
    return true
  }
  return false
}

function applyResolution4Tail(state, api = {}) {
  const flags = ensureFlags(state)
  const leadSeat = state.investigators?.[0]?.seat ?? 0
  grantCampaignCard(state, leadSeat, REYNOLDS_CODE, '血河结局 4：雷诺兹侦探加入调查', api)
  if (flags.foundSacrificialDagger) {
    grantCampaignCard(state, leadSeat, FANG_CODE, '血河结局 4：发现祭祀匕首', api)
  }
  for (const inv of state.investigators || []) {
    if (sealedBloodOnInvestigator(state, inv.seat) >= 3 && !investigatorHasBloodBlight(state, inv.seat)) {
      grantCampaignCard(state, inv.seat, COB_WEAKNESS_CODE, '血河结局 4：封印 3 枚血印记感染血疫', api)
    }
  }
  releaseAllSealedBlood(state, api)
  syncBloodRecord(state)
}

function resolution(state, outcome, api = {}) {
  const records = ensureRecords(state)
  let bonusXp = 0
  switch (outcome) {
    case 'resolution1':
      records.investigatorsSparedJuliaStern = true
      break
    case 'resolution2':
      records.investigatorsKilledJuliaStern = true
      removeBloodTokenFromBag(state, 1, api)
      break
    case 'resolution3':
      records.investigatorsFailedToStopJuliaStern = true
      bonusXp = 2
      break
    case 'resolution4':
      break
    case 'noResolution':
    default:
      records.investigatorsFailedToStopJuliaStern = true
      addBloodTokenToBag(state, 1, api)
      for (const inv of state.investigators || []) {
        grantCampaignCard(state, inv.seat, COB_WEAKNESS_CODE, '血河无结局：感染血疫', api)
      }
      bonusXp = 3
      break
  }
  applyResolution4Tail(state, api)
  return { bonusXp, nextScenario: 'newHorizons' }
}

export const behavior = {
  id: CHAPTER_ID,
  startLocation: () => START_LOCATION,
  setupLocations: () => Object.keys(DAWN_DUSK_PAIRS),
  afterDeckSetup: (state, _events, ctx = {}) => setupScenario(state, ctx.api || {}),
  setupScenario,
  actions,
  performAction,
  checkObjectives,
  actReveal,
  agendaReveal,
  phaseBegan,
  enemyStatModifier,
  resolveEncounter: cobStandardTreacheryResolve,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings: state => (isHardExpert(state) ? TOKEN_MEANINGS.hardExpert : TOKEN_MEANINGS.easyStandard),
  resolution,
  // 具名辅助（便于场景事件与测试）
  switchDawnDusk,
  findSacrificialDagger,
  searchLairUnderneath,
  placeSnareOnJulia,
}

export default behavior
