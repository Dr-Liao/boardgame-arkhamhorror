// 第三章：血钱（Blood Money · 13068）· 剧本行为钩子。
//
// 核心机制：
//   · 庄园晚宴门厅（13076 沉闷晚宴）→ 幕 2 推进后翻面为血夜门厅（13076b 血夜），开放营救平民行动；
//   · 跨章读取：已击败兹布拉莫尔特 → 密谋 2 切换版本 II（13071）且霍华德·威尔克斯入场横置；
//     已杀死朱莉娅 → 移出朱莉娅三形态；否则密谋 1 推进时在宴会厅生成对应形态的朱莉娅（13087–13089）；
//   · 幕 1 法典 A/B 谈判（可疑宾客 + 普里西拉·托马斯累积 4 点恐惧劝离）、幕 2 闯入主卧室、幕 3 终战霍华德·威尔克斯；
//   · 结局 R1/R2/无结局 + 营救平民奖励经验 + 血疫感染结算 + 兹布拉莫尔特之选（13093a/13093b）战役奖励！

import { changeChaosBag } from '../../../../../src/engine/chaos-bag.js'
import { COB_BLOOD_TOKEN_STORY_CODE, COB_WEAKNESS_CODE } from '../../card-data.js'
import {
  addBloodTokenToBag, applyBloodTokenEffect, cobStandardTreacheryResolve,
  difficultyOf, ensureFlags, ensureRecords, grantCampaignCard, investigatorHasBloodBlight,
  isHardExpert, releaseAllSealedBlood, resolveBloodChaosToken, runPredatorPhase,
  sealedBloodOnInvestigator, spawnAt, switchLocationFace, syncBloodRecord,
} from '../../shared.js'
import {
  ALT_AGENDA2, CHAPTER_ID, FOYER_FACES, HOWARD_WILKES_FORMS,
  JULIA_BLOOD_MONEY_FORMS, START_LOCATION, TOKEN_MEANINGS,
} from './definition.js'

const PRISCILLA_CODE = '13083'
const GUEST_CODE = '13090'
const CHOSEN_CODE = '13093a'
const CHILD_OF_BLOOD_CODE = '13091'
const SPAWN_CODE = '13097'

const priscillaInPlay = state => (state?.enemies || []).find(enemy => !enemy.defeated && enemy.code === PRISCILLA_CODE)
const wilkesInPlay = state => (state?.enemies || []).find(enemy =>
  !enemy.defeated && ['13084', '13085', '13086'].includes(enemy.code))
const wilkesInVictory = state => (state?.victoryDisplay || []).some(card =>
  ['13084', '13085', '13086'].includes(card?.originalCode || card?.code))

export function flipFoyerFace(state, face = 'bloodyNight', api = {}) {
  const code = FOYER_FACES[face] || FOYER_FACES.bloodyNight
  const updated = switchLocationFace(state, 'foyer', code, api)
  ensureFlags(state).foyerFace = face
  return updated
}

function setupScenario(state, api = {}) {
  const flags = ensureFlags(state)
  const records = ensureRecords(state)
  const diff = difficultyOf(state)

  // 开局永久往混乱袋加入 1 枚 cultist（参考 BloodMoney.hs Setup）
  if (!flags.cultistAddedInBloodMoney) {
    if (Array.isArray(state.chaosBag)) {
      changeChaosBag(state, 'cultist', 1, { permanent: true })
    }
    flags.cultistAddedInBloodMoney = true
  }

  // 若击败了兹布拉莫尔特，密谋 2 换为 Feeding Frenzy v.II (13071)
  if (records.investigatorsDefeatedZburamoarte && Array.isArray(state.agendas) && state.agendas[1]) {
    state.agendas[1] = structuredClone(ALT_AGENDA2)
  }

  flags.foyerFace = 'boringParty'
  flags.howardWilkesCode = HOWARD_WILKES_FORMS[diff] || HOWARD_WILKES_FORMS.standard
  flags.juliaCode = records.investigatorsKilledJuliaStern
    ? null
    : (JULIA_BLOOD_MONEY_FORMS[diff] || JULIA_BLOOD_MONEY_FORMS.standard)
  flags.priscillaHorror = 0
  flags.rescuedCivilians = []
  flags.masterBedroomUnlocked = false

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

  // 初始敌人：普里西拉在宴会厅，可疑宾客按人数生成
  spawnAt(api, PRISCILLA_CODE, 'diningHall')
  const n = (state.investigators || []).length
  spawnAt(api, GUEST_CODE, 'study')
  if (n >= 2) spawnAt(api, GUEST_CODE, 'office')
  if (n >= 3) spawnAt(api, GUEST_CODE, 'diningHall')

  syncBloodRecord(state)
}

function parleyPriscilla(state, inv, api = {}) {
  const flags = ensureFlags(state)
  const priscilla = priscillaInPlay(state)
  if (!priscilla || priscilla.location !== inv.location) return false
  flags.priscillaHorror = (flags.priscillaHorror || 0) + 2
  api.info?.(`💬 与普里西拉·托马斯谈判（法典 B）：她的疑虑加深（当前 ${flags.priscillaHorror}/4）。`)
  if (flags.priscillaHorror >= 4) {
    priscilla.defeated = true
    priscilla.removedFromGame = true
    for (const member of state.investigators || []) {
      member.resources = (member.resources || 0) + 3
    }
    api.info?.('💬 普里西拉·托马斯决定取消与威尔克斯的合作并离开晚宴！每位调查员获得 3 资源。')
  }
  return true
}

function parleyGuest(state, inv, api = {}) {
  const guest = (state.enemies || []).find(enemy =>
    !enemy.defeated && enemy.code === GUEST_CODE && enemy.location === inv.location && !enemy.exhausted)
  if (!guest || ((inv.clues || 0) < 1 && (inv.resources || 0) < 2)) return false
  if ((inv.resources || 0) >= 2) inv.resources -= 2
  else inv.clues -= 1
  guest.exhausted = true
  const flags = ensureFlags(state)
  flags.priscillaHorror = (flags.priscillaHorror || 0) + 1
  api.info?.(`💬 盘问可疑宾客（法典 A）：宾客被安抚横置，普里西拉的疑虑增至 ${flags.priscillaHorror}/4。`)
  return true
}

function rescueCivilianAtFoyer(state, inv, api = {}) {
  const flags = ensureFlags(state)
  if (flags.foyerFace !== 'bloodyNight' || inv.location !== 'foyer') return false
  const civilian = (state.enemies || []).find(enemy =>
    !enemy.defeated && enemy.location === 'foyer' && (enemy.traits || []).includes('Civilian'))
  if (!civilian) return false
  civilian.defeated = true
  flags.rescuedCivilians ||= []
  flags.rescuedCivilians.push(civilian.code)
  api.info?.(`🛟 在血夜门厅成功护送「${civilian.name}」脱险（已营救 ${flags.rescuedCivilians.length} 名平民）！`)
  return true
}

function actions(state, inv) {
  const flags = ensureFlags(state)
  const list = []
  const priscilla = priscillaInPlay(state)
  if (priscilla && priscilla.location === inv.location) {
    list.push({ id: 'cobParleyPriscilla', label: '谈判（法典 B）：说服普里西拉·托马斯退出交易' })
  }
  const hasGuest = (state.enemies || []).some(enemy =>
    !enemy.defeated && enemy.code === GUEST_CODE && enemy.location === inv.location && !enemy.exhausted)
  if ((state.actIndex || 0) === 0 && hasGuest && ((inv.clues || 0) >= 1 || (inv.resources || 0) >= 2)) {
    list.push({ id: 'cobParleyGuest', label: '花 1 线索或 2 资源：盘问同地点可疑宾客（法典 A）' })
  }
  const hasFoyerCivilian = flags.foyerFace === 'bloodyNight' && inv.location === 'foyer'
    && (state.enemies || []).some(enemy => !enemy.defeated && enemy.location === 'foyer' && (enemy.traits || []).includes('Civilian'))
  if (hasFoyerCivilian) {
    list.push({ id: 'cobRescueCivilian', label: '血夜门厅：护送同地点平民脱险（+1 经验）' })
  }
  return list
}

function performAction(state, inv, actionId, api = {}) {
  switch (actionId) {
    case 'cobParleyPriscilla': return parleyPriscilla(state, inv, api)
    case 'cobParleyGuest': return parleyGuest(state, inv, api)
    case 'cobRescueCivilian': return rescueCivilianAtFoyer(state, inv, api)
    default: return false
  }
}

function checkObjectives(state, api = {}) {
  const actIndex = Number(state.actIndex) || 0
  const allResigned = (state.investigators || []).length > 0
    && (state.investigators || []).every(inv => inv.resigned || inv.defeated)
    && (state.investigators || []).some(inv => inv.resigned)
  if (allResigned) {
    api.endScenario?.(actIndex >= 2 ? 'resolution2' : 'noResolution')
    return true
  }
  if (actIndex === 0 && !priscillaInPlay(state)) {
    api.advanceAct?.()
    return true
  }
  if (actIndex === 1 && (state.investigators || []).some(inv => inv.location === 'masterBedroom')) {
    api.advanceAct?.()
    return true
  }
  if (actIndex === 2 && wilkesInVictory(state) && !wilkesInPlay(state)) {
    api.advanceAct?.()
    return true
  }
  return false
}

function actReveal(state, act, api = {}) {
  const code = String(act?.originalCode || act?.code || '')
  const flags = ensureFlags(state)
  const records = ensureRecords(state)
  if (code === '13073') {
    flags.masterBedroomUnlocked = true
    state.encounterDeck ||= []
    state.encounterDeck.push('13092', '13092', '13112', '13113')
    api.info?.('📜 幕 1「交易与否」推进：主卧室与阳台已解锁，教徒与猩红重生洗入遭遇牌库！')
    return
  }
  if (code === '13074') {
    const wilkesCode = flags.howardWilkesCode || HOWARD_WILKES_FORMS.standard
    const wilkes = spawnAt(api, wilkesCode, 'masterBedroom')
    if (wilkes && records.investigatorsDefeatedZburamoarte) {
      wilkes.exhausted = true
      wilkes.engagedWith = null
    }
    flipFoyerFace(state, 'bloodyNight', api)
    if ((state.agendaIndex || 0) === 0) {
      api.advanceAgenda?.()
    }
    api.info?.(`📜 幕 2「威尔克斯何在？」推进：霍华德·威尔克斯（${wilkesCode}）现身主卧室，门厅翻面为血夜（13076b）！`)
    return
  }
  if (code === '13075') {
    api.endScenario?.(wilkesInVictory(state) ? 'resolution1' : 'resolution2')
  }
}

function agendaReveal(state, agenda, api = {}) {
  const code = String(agenda?.originalCode || agenda?.code || '')
  const flags = ensureFlags(state)
  if (code === '13069') {
    const boss = flags.juliaCode || SPAWN_CODE
    spawnAt(api, boss, 'diningHall')
    api.info?.(`🚨 密谋 1「缺席主人的晚宴」推进：「${boss === SPAWN_CODE ? '兹布拉莫尔特之裔' : '朱莉娅·斯特恩'}」闯入宴会厅！`)
    return
  }
  if (code === '13070' || code === '13071') {
    const spawned = spawnAt(api, CHILD_OF_BLOOD_CODE, 'diningHall')
    if (spawned) spawned.exhausted = true
    if (code === '13070') addBloodTokenToBag(state, 1, api)
    api.info?.('🚨 密谋 2「嗜血狂宴」推进：血之子涌入晚宴大厅！')
    return
  }
  if (code === '13072') {
    api.endScenario?.('noResolution')
  }
}

function phaseBegan(state, phase, api = {}) {
  if (phase === 'enemy') runPredatorPhase(state, api)
}

function resolveChaosToken(state, inv, token) {
  if (token === 'blood') return resolveBloodChaosToken(state, inv)
  const hard = isHardExpert(state)
  const sealed = sealedBloodOnInvestigator(state, inv?.seat)
  if (token === 'skull') return { delta: -(sealed + (hard ? 2 : 1)), onDraw: [], onFail: [] }
  if (token === 'cultist') {
    const fx = [{ kind: 'cobBloodMoneyCultist' }]
    return { delta: hard ? -3 : -2, onDraw: hard ? fx : [], onFail: hard ? [] : fx }
  }
  if (token === 'tablet') {
    const fx = sealed > 0 ? [{ kind: 'cobBloodMoneyDropClue', seat: inv.seat }] : []
    return { delta: hard ? -4 : -3, onDraw: [], onFail: fx }
  }
  if (token === 'elderthing') {
    return { delta: hard ? -5 : -4, onDraw: [], onFail: [{ kind: 'cobReadyMonster' }] }
  }
  return { delta: 0, onDraw: [], onFail: [] }
}

function applyTokenEffect(state, inv, effect = {}, api = {}) {
  if (applyBloodTokenEffect(state, inv, effect, api)) return true
  if (effect?.kind === 'cobBloodMoneyCultist') {
    const target = state?.skillTest?.enemy || state?.skillTest?.target
    const isMonster = (target?.traits || []).includes('Monster')
    if (isMonster) addBloodTokenToBag(state, 1, api)
    return true
  }
  if (effect?.kind === 'cobBloodMoneyDropClue') {
    const seat = Number.isInteger(effect.seat) ? effect.seat : inv.seat
    const owner = state.investigators?.[seat]
    if (owner && (owner.clues || 0) > 0) api.placeClueOnLocation?.(seat, owner.location, 1)
    return true
  }
  if (effect?.kind === 'cobReadyMonster') {
    const monster = (state.enemies || []).find(enemy => !enemy.defeated && enemy.exhausted && (enemy.traits || []).includes('Monster'))
    if (monster) monster.exhausted = false
    return true
  }
  return false
}

function applyBloodMoneyTail(state, awardChosen, api = {}) {
  const records = ensureRecords(state)
  for (const inv of state.investigators || []) {
    if (sealedBloodOnInvestigator(state, inv.seat) >= 2 && !investigatorHasBloodBlight(state, inv.seat)) {
      grantCampaignCard(state, inv.seat, COB_WEAKNESS_CODE, '血钱结局：封印 2 枚血印记感染血疫', api)
    }
  }
  const hasAnyBlight = (state.investigators || []).some(inv => investigatorHasBloodBlight(state, inv.seat))
  if (awardChosen && hasAnyBlight) {
    records.earnedChosenOfZburamoarte = true
    const leadSeat = state.investigators?.[0]?.seat ?? 0
    grantCampaignCard(state, leadSeat, CHOSEN_CODE, '血钱战役奖励：兹布拉莫尔特之选', api)
  }
  releaseAllSealedBlood(state, api)
  syncBloodRecord(state)
}

function resolution(state, outcome, api = {}) {
  const records = ensureRecords(state)
  const flags = ensureFlags(state)
  const rescuedCount = Array.isArray(flags.rescuedCivilians) ? flags.rescuedCivilians.length : 0
  let bonusXp = 0
  let physicalTrauma = 0
  let mentalTrauma = 0
  let awardChosen = false
  switch (outcome) {
    case 'resolution1':
      records.investigatorsStoppedTheChildrenOfBlood = true
      bonusXp = rescuedCount
      awardChosen = true
      break
    case 'resolution2':
      records.investigatorsFailedToStopTheChildrenOfBlood = true
      bonusXp = rescuedCount
      physicalTrauma = 1
      mentalTrauma = 1
      awardChosen = true
      break
    case 'noResolution':
    default:
      records.investigatorsFailedToStopTheChildrenOfBlood = true
      physicalTrauma = 1
      mentalTrauma = 1
      break
  }
  if (physicalTrauma || mentalTrauma) {
    state.campaign ||= {}
    state.campaign.trauma ||= {}
    for (const inv of state.investigators || []) {
      state.campaign.trauma[inv.seat] ||= { physical: 0, mental: 0 }
      state.campaign.trauma[inv.seat].physical += physicalTrauma
      state.campaign.trauma[inv.seat].mental += mentalTrauma
      const record = state.campaign.investigators?.[inv.seat]
      if (record) {
        record.trauma ||= { physical: 0, mental: 0 }
        record.trauma.physical = (Number(record.trauma.physical) || 0) + physicalTrauma
        record.trauma.mental = (Number(record.trauma.mental) || 0) + mentalTrauma
      }
    }
  }
  applyBloodMoneyTail(state, awardChosen, api)
  return { bonusXp, nextScenario: null }
}

export const behavior = {
  id: CHAPTER_ID,
  startLocation: () => START_LOCATION,
  setupLocations: () => ['foyer', 'diningHall', 'study', 'kitchen', 'office', 'masterBedroom', 'balcony'],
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
  flipFoyerFace,
  parleyPriscilla,
  parleyGuest,
  rescueCivilianAtFoyer,
}

export default behavior
