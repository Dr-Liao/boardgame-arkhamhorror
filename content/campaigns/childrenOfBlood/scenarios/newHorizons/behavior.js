// 第二章：新地平线（New Horizons · 13031）· 剧本行为钩子。
//
// 核心机制：
//   · 开局永久往混乱袋加入 1 枚 [cultist]，并根据白昼（版本 I）/ 黑夜（版本 II）切换工厂双面地点与密谋牌库；
//   · 按难度（简单/标准 vs 困难/专家）切换地下洞窟浅层隧道/幽暗深窟双面地点与兹布拉莫尔特三形态（13058/13059/13060）；
//   · 幕 1 储藏室解锁洞窟、幕 2 隐秘实验室/上锁密室放置线索并记录奥术符号手稿/伪造许可证、幕 3 下行隧道决战兹布拉莫尔特；
//   · 结局 R1–R4 + R5 收尾（猩红之歌 13066、伪造许可证 13067、≥2 封印血印记 → 血疫 13118、释放全部血印记）。

import { changeChaosBag } from '../../../../../src/engine/chaos-bag.js'
import { COB_BLOOD_TOKEN_STORY_CODE, COB_WEAKNESS_CODE } from '../../card-data.js'
import {
  addBloodTokenToBag, applyBloodTokenEffect, cobStandardTreacheryResolve,
  difficultyOf, ensureFlags, ensureRecords, grantCampaignCard, investigatorHasBloodBlight,
  isHardExpert, releaseAllSealedBlood, releaseBloodFromInvestigator, removeBloodTokenFromBag,
  resolveBloodChaosToken, runPredatorPhase, sealedBloodOnInvestigator, spawnAt,
  switchTimeOfDayLocations, syncBloodRecord,
} from '../../shared.js'
import {
  ALT_AGENDAS, AGENDAS, CAVE_DEPTH_PAIRS, CHAPTER_ID, FACTORY_DAY_NIGHT_PAIRS,
  START_LOCATION, TOKEN_MEANINGS, ZBURAMOARTE_FORMS,
} from './definition.js'

const SANGUINE_SONG_CODE = '13066'
const FORGED_PERMIT_CODE = '13067'
const JAVIER_CODE = '13061'
const NIGHT_WATCHMAN_CODE = '13062'
const FACTORY_WORKER_CODE = '13063'

const currentActNumber = state => (Number(state?.actIndex) || 0) + 1
const zburamoarteInPlay = state => (state?.enemies || []).find(enemy =>
  !enemy.defeated && ['13058', '13059', '13060'].includes(enemy.code))
const zburamoarteInVictory = state => (state?.victoryDisplay || []).some(card =>
  ['13058', '13059', '13060'].includes(card?.originalCode || card?.code))

export function applyNewHorizonsMode(state, mode = 'day', api = {}) {
  const flags = ensureFlags(state)
  const records = ensureRecords(state)
  const afterDark = mode === 'night' || mode === true
  flags.searchAfterDark = afterDark
  records.searchAfterDark = afterDark
  switchTimeOfDayLocations(state, FACTORY_DAY_NIGHT_PAIRS, afterDark ? 'night' : 'day', api)
  const depth = isHardExpert(state) ? 'darkest' : 'shallow'
  switchTimeOfDayLocations(state, CAVE_DEPTH_PAIRS, depth, api)
  state.agendas = (afterDark ? ALT_AGENDAS : AGENDAS).map(agenda => structuredClone(agenda))
  api?.info?.(`🏭 新地平线切换为「${afterDark ? '黑夜潜入（版本 II）' : '白昼明察（版本 I）'}」与「${depth === 'darkest' ? '幽暗深窟' : '浅层隧道'}」。`)
  return { afterDark, depth }
}

function setupScenario(state, api = {}) {
  const flags = ensureFlags(state)
  const records = ensureRecords(state)
  const diff = difficultyOf(state)

  // 开局永久往混乱袋加入 1 枚 cultist（参考 NewHorizons.hs PreScenarioSetup）
  if (!flags.cultistAddedInNewHorizons) {
    if (Array.isArray(state.chaosBag)) {
      changeChaosBag(state, 'cultist', 1, { permanent: true })
    }
    flags.cultistAddedInNewHorizons = true
  }

  const afterDark = Boolean(records.searchAfterDark || flags.searchAfterDark)
  applyNewHorizonsMode(state, afterDark ? 'night' : 'day', api)

  flags.zburamoarteCode = ZBURAMOARTE_FORMS[diff] || ZBURAMOARTE_FORMS.standard
  flags.act2Clues = 0
  flags.foundArcaneSymbols = false
  flags.foundForgedPermits = false
  flags.cavesOpened = false
  flags.lairOpened = false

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

  // 白昼模式：在东西两间工厂车间各生成 1 名工厂工人
  if (!afterDark) {
    spawnAt(api, FACTORY_WORKER_CODE, 'factoryFloorWest')
    spawnAt(api, FACTORY_WORKER_CODE, 'factoryFloorEast')
  }

  syncBloodRecord(state)
}

function openCavernsFromStorage(state, inv, api = {}) {
  const flags = ensureFlags(state)
  const cost = 3 * Math.max(1, (state.investigators || []).length)
  if ((state.actIndex || 0) !== 0 || inv.location !== 'storage' || (inv.clues || 0) < cost) return false
  inv.clues -= cost
  flags.cavesOpened = true
  api.advanceAct?.()
  return true
}

function searchHiddenLaboratory(state, inv, api = {}) {
  const flags = ensureFlags(state)
  if (inv.location !== 'hiddenLaboratory' || flags.foundArcaneSymbols) return false
  if (isHardExpert(state)) addBloodTokenToBag(state, 1, api)
  flags.foundArcaneSymbols = true
  flags.act2Clues = (flags.act2Clues || 0) + 1
  api.info?.('📜 在隐秘实验室发现了一张奥术符号手稿（猩红之歌 13066），在当前幕上放置 1 个线索！')
  return true
}

function searchLockedChamber(state, inv, api = {}) {
  const flags = ensureFlags(state)
  if (inv.location !== 'lockedChamber' || flags.foundForgedPermits) return false
  if (isHardExpert(state)) addBloodTokenToBag(state, 1, api)
  flags.foundForgedPermits = true
  flags.act2Clues = (flags.act2Clues || 0) + 1
  api.info?.('📄 在上锁密室发现了伪造许可证（13067），在当前幕上放置 1 个线索！')
  return true
}

function awakenZburamoarte(state, inv, api = {}) {
  const flags = ensureFlags(state)
  if (inv.location !== 'descendingTunnel' || flags.zburamoarteSpawned) return false
  flags.zburamoarteSpawned = true
  const code = flags.zburamoarteCode || ZBURAMOARTE_FORMS.standard
  spawnAt(api, code, 'descendingTunnel')
  api.info?.(`👹 兹布拉莫尔特（${code}）从血池深处苏醒！`)
  return true
}

function actions(state, inv) {
  const flags = ensureFlags(state)
  const list = []
  const storageCost = 3 * Math.max(1, (state.investigators || []).length)
  if ((state.actIndex || 0) === 0 && inv.location === 'storage' && (inv.clues || 0) >= storageCost) {
    list.push({ id: 'cobOpenCaverns', label: `花 ${storageCost} 线索：撬开冷库活门进入地下洞窟` })
  }
  if (inv.location === 'hiddenLaboratory' && !flags.foundArcaneSymbols) {
    list.push({ id: 'cobSearchLab', label: '调查隐秘实验室：搜寻奥术符号手稿并在幕上放置 1 线索' })
  }
  if (inv.location === 'lockedChamber' && !flags.foundForgedPermits) {
    list.push({ id: 'cobSearchLocked', label: '撬开上锁密室：搜寻伪造许可证并在幕上放置 1 线索' })
  }
  if ((state.actIndex || 0) === 2 && inv.location === 'descendingTunnel' && !flags.zburamoarteSpawned) {
    list.push({ id: 'cobAwakenBeast', label: '踏入兹布拉莫尔特之巢：直面血疫之源' })
  }
  return list
}

function performAction(state, inv, actionId, api = {}) {
  switch (actionId) {
    case 'cobOpenCaverns': return openCavernsFromStorage(state, inv, api)
    case 'cobSearchLab': return searchHiddenLaboratory(state, inv, api)
    case 'cobSearchLocked': return searchLockedChamber(state, inv, api)
    case 'cobAwakenBeast': return awakenZburamoarte(state, inv, api)
    default: return false
  }
}

function checkObjectives(state, api = {}) {
  const flags = ensureFlags(state)
  const actIndex = Number(state.actIndex) || 0
  const allResigned = (state.investigators || []).length > 0
    && (state.investigators || []).every(inv => inv.resigned || inv.defeated)
    && (state.investigators || []).some(inv => inv.resigned)
  if (allResigned) {
    api.endScenario?.(actIndex >= 2 ? 'resolution2' : 'resolution1')
    return true
  }
  if (actIndex === 1 && (flags.act2Clues || 0) >= 2) {
    api.advanceAct?.()
    return true
  }
  if (actIndex === 2 && zburamoarteInVictory(state) && !zburamoarteInPlay(state)) {
    api.advanceAct?.()
    return true
  }
  return false
}

function actReveal(state, act, api = {}) {
  const code = String(act?.originalCode || act?.code || '')
  const flags = ensureFlags(state)
  if (code === '13036') {
    flags.cavesOpened = true
    for (const enemy of state.enemies || []) {
      if (enemy.code === FACTORY_WORKER_CODE) enemy.defeated = true
    }
    state.encounterDeck ||= []
    state.encounterDeck.push('13065', '13065')
    api.info?.('📜 幕 1 推进：洞窟入口已开放，工厂工人散去，黑暗回响洗入遭遇牌库！')
    return
  }
  if (code === '13037') {
    flags.lairOpened = true
    if (!flags.zburamoarteSpawned) {
      flags.zburamoarteSpawned = true
      spawnAt(api, flags.zburamoarteCode || ZBURAMOARTE_FORMS.standard, 'descendingTunnel')
    }
    api.info?.('📜 幕 2 推进：下行隧道（兹布拉莫尔特之巢）显露，进入幕 3「斩杀血兽」！')
    return
  }
  if (code === '13038') {
    api.endScenario?.('resolution3')
  }
}

function agendaReveal(state, agenda, api = {}) {
  const code = String(agenda?.originalCode || agenda?.code || '')
  if (code === '13032') {
    const target = [...(state.investigators || [])].sort((a, b) => (b.clues || 0) - (a.clues || 0))[0]
    spawnAt(api, JAVIER_CODE, target?.location || START_LOCATION)
    api.info?.('🚨 密谋 1「繁忙白昼」推进：厂长哈维尔·里维拉现身追捕调查员！')
    return
  }
  if (code === '13033') {
    spawnAt(api, NIGHT_WATCHMAN_CODE, 'factoryFloorWest')
    api.info?.('🚨 密谋 1「寂静长夜」推进：嗜血屠夫夜班守卫在工厂车间现身！')
    return
  }
  if (code === '13034' || code === '13035') {
    api.endScenario?.('resolution4')
  }
}

function phaseBegan(state, phase, api = {}) {
  if (phase === 'enemy') runPredatorPhase(state, api)
}

function resolveChaosToken(state, inv, token) {
  if (token === 'blood') return resolveBloodChaosToken(state, inv)
  const hard = isHardExpert(state)
  const actNo = currentActNumber(state)
  const hasSealed = sealedBloodOnInvestigator(state, inv?.seat) > 0
  if (token === 'skull') return { delta: -(hard ? actNo + 1 : actNo), onDraw: [], onFail: [] }
  if (token === 'cultist') {
    return {
      delta: hard ? -2 : -1,
      drawAnother: hasSealed,
      onDraw: !hard && hasSealed ? [{ kind: 'cobNewHorizonsReleaseBlood', seat: inv.seat }] : [],
      onFail: [],
    }
  }
  if (token === 'tablet') {
    if (hard && hasSealed) return { delta: -3, autoFail: true, onDraw: [], onFail: [] }
    return {
      delta: !hard && hasSealed ? -5 : -3,
      onDraw: !hard && hasSealed ? [{ kind: 'cobNewHorizonsReleaseBlood', seat: inv.seat }] : [],
      onFail: [],
    }
  }
  if (token === 'elderthing') {
    const fx = hasSealed ? [{ kind: 'cobNewHorizonsBleed', seat: inv.seat }] : []
    return { delta: -4, onDraw: hard ? fx : [], onFail: hard ? [] : fx }
  }
  return { delta: 0, onDraw: [], onFail: [] }
}

function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (applyBloodTokenEffect(state, inv, effect, api)) return true
  if (effect?.kind === 'cobNewHorizonsReleaseBlood') {
    releaseBloodFromInvestigator(state, Number.isInteger(effect.seat) ? effect.seat : inv.seat, 1, api)
    return true
  }
  if (effect?.kind === 'cobNewHorizonsBleed') {
    const seat = Number.isInteger(effect.seat) ? effect.seat : inv.seat
    if (releaseBloodFromInvestigator(state, seat, 1, api) > 0) api.damage?.(seat, 1)
    return true
  }
  return false
}

function applyResolution5Tail(state, api = {}) {
  const flags = ensureFlags(state)
  const leadSeat = state.investigators?.[0]?.seat ?? 0
  if (flags.foundArcaneSymbols) {
    grantCampaignCard(state, leadSeat, SANGUINE_SONG_CODE, '新地平线结局 5：发现奥术符号手稿', api)
  }
  if (flags.foundForgedPermits) {
    grantCampaignCard(state, leadSeat, FORGED_PERMIT_CODE, '新地平线结局 5：发现伪造许可证', api)
  }
  for (const inv of state.investigators || []) {
    if (sealedBloodOnInvestigator(state, inv.seat) >= 2 && !investigatorHasBloodBlight(state, inv.seat)) {
      grantCampaignCard(state, inv.seat, COB_WEAKNESS_CODE, '新地平线结局 5：封印 2 枚血印记感染血疫', api)
    }
  }
  releaseAllSealedBlood(state, api)
  syncBloodRecord(state)
}

function resolution(state, outcome, api = {}) {
  const records = ensureRecords(state)
  switch (outcome) {
    case 'resolution1':
      records.investigatorsDidNotCompleteTheirSearch = true
      records.investigatorsLeftZburamoarteAlive = true
      break
    case 'resolution2':
      records.investigatorsCompletedTheirSearch = true
      records.investigatorsLeftZburamoarteAlive = true
      break
    case 'resolution3':
      records.investigatorsCompletedTheirSearch = true
      records.investigatorsDefeatedZburamoarte = true
      removeBloodTokenFromBag(state, 1, api)
      break
    case 'resolution4':
      records.investigatorsWereLeftToTheCultsMercy = true
      addBloodTokenToBag(state, 2, api)
      for (const inv of state.investigators || []) {
        if (!investigatorHasBloodBlight(state, inv.seat)) {
          grantCampaignCard(state, inv.seat, COB_WEAKNESS_CODE, '新地平线结局 4：落入异教徒之手', api)
        }
      }
      break
    case 'resolution5':
      break
    case 'noResolution':
    default:
      addBloodTokenToBag(state, 1, api)
      break
  }
  applyResolution5Tail(state, api)
  return { bonusXp: 0, nextScenario: 'bloodMoney' }
}

export const behavior = {
  id: CHAPTER_ID,
  startLocation: () => START_LOCATION,
  setupLocations: () => [
    ...Object.keys(FACTORY_DAY_NIGHT_PAIRS),
    ...Object.keys(CAVE_DEPTH_PAIRS),
    'descendingTunnel',
  ],
  afterDeckSetup: (state, _events, ctx = {}) => setupScenario(state, ctx.api || {}),
  setupScenario,
  actions,
  performAction,
  checkObjectives,
  actReveal,
  agendaReveal,
  phaseBegan,
  resolveEncounter: cobStandardTreacheryResolve,
  resolveChaosToken,
  applyTokenEffect,
  tokenMeanings: state => (isHardExpert(state) ? TOKEN_MEANINGS.hardExpert : TOKEN_MEANINGS.easyStandard),
  resolution,
  applyNewHorizonsMode,
  openCavernsFromStorage,
  searchHiddenLaboratory,
  searchLockedChamber,
}

export default behavior
