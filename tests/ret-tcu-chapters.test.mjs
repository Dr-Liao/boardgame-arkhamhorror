// 重返万象无终（Return to The Circle Undone · 战役 54，pack `rttcu`）9 章与通用塔罗占卜真实引擎测试。
//
// 覆盖：
//   A. 战役清单、9 章清单、遭遇组 ID 与 rttcuCampaign camelCase 严格一致、scenarioZoneReport 零冲突；
//   B. 9 章全部通过真实引擎 createGameState / startScenario 建局与开局布置；
//   C. 全部 7 个重返替换遭遇组与各章专属组生效，原被替换遭遇组不再残留；
//   D. 通用塔罗占卜（22 张大阿卡纳正/逆位、4 种牌阵模式、真实引擎数值与混乱袋落地）
//      及与序章/巫异时刻剧情塔罗的无冲突衔接；
//   E. 各章重返新地点、新幕、新敌人/异端者与 54041 伊琳·麦考伊 / 54061 夜魇坐骑（scenarioPlayable + 0 直写）；
//   F. JSON 存读档往返（塔罗牌堆、通用占卜、战役命运、场景标记与区域完整保留）；
//   G. 9 份中英文自有冒险指南 buildAuthoredScenarioGuide 校验 + 中文无 3 词以上连续英文。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { ALL_CARDS } from '../src/cards/cards-data.js'
import { CONTENT_SCHEMA_VERSION } from '../content/schema.js'
import { scenarioZoneReport } from '../content/scenario-manifest.js'
import { encounterGroupId } from '../content/packs/returnCampaign/manifests.js'
import { contentRegistry, currentContentBundle, registerContentBundle } from '../content/registered.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import { scenarioPlayableFor } from '../src/cards/card-rules.js'
import { createGameState, applyMove } from '../src/engine/engine.js'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

import { manifest as campaignManifest, SCENARIO_ID_MAP, REFERENCE_CODES } from '../content/campaigns/returnToTheCircleUndone/manifest.js'
import {
  MAJOR_ARCANA,
  TAROT_READING_MODES,
  UNIVERSAL_TAROT_EFFECTS,
  universalTarotEffect,
  buildCampaignDestinyReading,
  performUniversalTarotReading,
  applyUniversalTarotSetupEffects,
  tarotSkillModifier,
  tarotResolutionBonus,
  validateUniversalTarotTable,
} from '../content/campaigns/returnToTheCircleUndone/tarot-reading.js'

import * as ch1 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToDisappearanceAtTheTwilightEstate/index.js'
import * as ch2 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToTheWitchingHour/index.js'
import * as ch3 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToAtDeathsDoorstep/index.js'
import * as ch4 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToTheSecretName/index.js'
import * as ch5 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToTheWagesOfSin/index.js'
import * as ch6 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToForTheGreaterGood/index.js'
import * as ch7 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToUnionAndDisillusion/index.js'
import * as ch8 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToInTheClutchesOfChaos/index.js'
import * as ch9 from '../content/campaigns/returnToTheCircleUndone/scenarios/returnToBeforeTheBlackThrone/index.js'

import entry54041 from '../src/cards/encounter-entries/returnToTheCircleUndone/returnToTheWagesOfSin/54041.js'
import entry54061 from '../src/cards/encounter-entries/returnToTheCircleUndone/returnToBeforeTheBlackThrone/54061.js'

const ALL_CHAPTERS = [ch1, ch2, ch3, ch4, ch5, ch6, ch7, ch8, ch9]
const RTTCU_PLAYER_CODES = new Set(Array.from({ length: 15 }, (_, i) => String(54001 + i)))

// 与 content/packs/returnCampaign/manifests.js 完全一致的临时卡包构造，仅在未注册时注册。
function buildRttcuCampaignPack() {
  const encounterTypes = new Set(['enemy', 'treachery'])
  const catalog = Object.values(ALL_CARDS)
    .filter(card => card.pack === 'rttcu' && !RTTCU_PLAYER_CODES.has(card.code))
    .sort((a, b) => a.code.localeCompare(b.code))
  const encounterGroupIds = [...new Set(catalog
    .filter(card => card.encounterCode)
    .map(card => encounterGroupId(card.encounterCode)))].sort()
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: 'rttcuCampaign',
    name: '重返万象无终 · 战役内容',
    contentVersion: '1.0.0',
    minRulesVersion: 'n6.0',
    status: 'playable',
    dependencies: ['core', 'tcuCampaign'],
    cardRanges: [
      { from: '54016', to: '54075' },
      { from: '54037b', to: '54039b' },
    ],
    cards: catalog.map(card => ({
      code: card.code,
      name: card.nameZh || card.name,
      type: encounterTypes.has(card.type) ? 'encounter' : 'other',
      cataloged: true,
      imageAvailable: Boolean(card.imagesrc),
      rulesImplemented: false,
      deckbuilding: false,
    })),
    encounterGroupIds,
    behaviorIds: [],
  }
}

function buildRttcuPlayerPack() {
  const catalog = Object.values(ALL_CARDS)
    .filter(card => card.pack === 'rttcu' && RTTCU_PLAYER_CODES.has(card.code))
    .sort((a, b) => a.code.localeCompare(b.code))
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: 'rttcuPlayer',
    name: '重返万象无终 · 玩家卡',
    contentVersion: '1.0.0',
    minRulesVersion: 'n6.0',
    status: 'playable',
    dependencies: ['core'],
    cardRanges: [{ from: '54001', to: '54015' }],
    cards: catalog.map(card => ({
      code: card.code,
      name: card.nameZh || card.name,
      type: card.type === 'treachery' ? 'encounter' : 'player',
      cataloged: true,
      imageAvailable: Boolean(card.imagesrc),
      rulesImplemented: false,
      deckbuilding: false,
    })),
    encounterGroupIds: [],
    behaviorIds: [],
  }
}

{
  const bundle = currentContentBundle()
  const additions = { packs: [], campaigns: [], scenarios: [] }
  if (!bundle.packs.some(p => p.id === 'rttcuCampaign')) additions.packs.push(buildRttcuCampaignPack())
  if (!bundle.packs.some(p => p.id === 'rttcuPlayer')) additions.packs.push(buildRttcuPlayerPack())
  if (!bundle.campaigns.some(c => c.id === campaignManifest.id)) additions.campaigns.push(campaignManifest)
  for (const chapter of ALL_CHAPTERS) {
    if (!bundle.scenarios.some(s => s.manifest?.id === chapter.manifest.id)) {
      additions.scenarios.push(chapter)
    }
  }
  if (additions.packs.length || additions.campaigns.length || additions.scenarios.length) {
    registerContentBundle(additions)
  }
}

{
  const missingEntries = [entry54041, entry54061].filter(entry => !registeredEntry(entry.code))
  if (missingEntries.length) registerCardAbilities(missingEntries)
}

const DEFAULT_PREFERENCES = ['keep', 'done', 'skip', 'continue', 'avoidFate', 'performTarotReading', 'takeSteeds', 'coven']

function settleChoices(state, picker = null) {
  for (let guard = 0; state.pendingChoice && guard < 120; guard += 1) {
    const choice = state.pendingChoice
    const picked = picker ? picker(choice, state) : null
    const optionId = picked
      ?? DEFAULT_PREFERENCES.find(id => choice.options.some(opt => opt.id === id))
      ?? choice.options[0].id
    const seat = choice.seat ?? 0
    applyMove(state, seat, { action: 'choose', choiceId: choice.id, optionId })
  }
  assert.equal(state.pendingChoice, null, '开局待决选择必须全部结算完毕')
}

function startReturnScenario(state, scenarioIndex, picker = null) {
  const scenarioId = campaignManifest.scenarioIds[scenarioIndex]
  state.campaign.scenarioIndex = scenarioIndex
  state.campaign.flow.nodeId = scenarioId
  state.campaign.flowStage = 'scenarioSetup'
  state.campaign.phase = 'scenarioSetup'
  state.campaign.leadConfirmed = true
  state.campaign.leadSeat = 0
  state.uiState = 'scenarioSetup'
  state.phase = 'scenarioSetup'
  state.hubFlow = true
  state.hubReady = true
  state.hubSelectedScenarioId = scenarioId
  state.continuation = null
  applyMove(state, 0, { action: 'hubBeginScenario' })
  settleChoices(state, picker)
}

function createReturnTcuState({
  scenarioIndex = 0,
  seed = 'rttcu-test',
  investigators = ['01001', '01002'],
  records = {},
  tarotReadingMode = null,
  tarotDestiny = null,
  picker = null,
} = {}) {
  const players = investigators.map((_, seat) => ({ seat }))
  const state = createGameState({
    campaignId: 'returnToTheCircleUndone',
    difficulty: 'standard',
    seed,
    playerInvestigator: investigators[0],
    seatInvestigators: investigators,
  }, players)
  settleChoices(state, scenarioIndex === 0 ? picker : null)
  if (tarotReadingMode) state.campaign.tarotReadingMode = tarotReadingMode
  if (tarotDestiny) state.campaign.tarotDestiny = structuredClone(tarotDestiny)
  Object.assign(state.campaign.records, records)
  if (scenarioIndex > 0) {
    startReturnScenario(state, scenarioIndex, picker)
  }
  return state
}

// =========================================================================
// A. 战役注册、遭遇组对齐与区域校验
// =========================================================================

test('重返万象无终战役与 9 章全部通过注册校验、遭遇组对齐与 scenarioZoneReport', () => {
  contentRegistry.assertLaunchable('returnToTheCircleUndone')
  const campaign = contentRegistry.getCampaign('returnToTheCircleUndone')
  assert.equal(campaign.name, '重返万象无终')
  assert.equal(campaign.nameEn, 'Return to The Circle Undone')
  assert.equal(campaign.scenarioIds.length, 9)
  assert.deepEqual(campaign.requiredPackIds, ['core', 'tcuCampaign', 'rttcuCampaign', 'rttcuPlayer'])

  const rttcuGroups = new Set(contentRegistry.getPack('rttcuCampaign').encounterGroupIds)
  const knownGroups = new Set([
    ...contentRegistry.getPack('core').encounterGroupIds,
    ...contentRegistry.getPack('tcuCampaign').encounterGroupIds,
    ...rttcuGroups,
  ])

  for (const chapter of ALL_CHAPTERS) {
    const manifest = chapter.manifest
    assert.equal(manifest.campaignId, 'returnToTheCircleUndone')
    assert.equal(manifest.referenceCode, REFERENCE_CODES[manifest.id])
    assert.ok(manifest.requiredPackIds.includes('core'))
    assert.ok(manifest.requiredPackIds.includes('tcuCampaign'))
    assert.ok(manifest.requiredPackIds.includes('rttcuCampaign'))
    assert.ok(manifest.requiredEncounterGroupIds.includes(manifest.id),
      `${manifest.id} 必须声明同名重返遭遇组`)
    assert.ok(rttcuGroups.has(manifest.id), `rttcuCampaign 必须包含遭遇组 ${manifest.id}`)
    for (const groupId of manifest.requiredEncounterGroupIds) {
      assert.ok(knownGroups.has(groupId), `${manifest.id} 声明了未在依赖卡包中的遭遇组 ${groupId}`)
    }
    const report = scenarioZoneReport(chapter.scenario, manifest)
    assert.deepEqual(report.duplicateActiveZoneCodes, [])
    assert.deepEqual(report.optionalZoneCollisions, [])
    assert.deepEqual(report.unresolvedAliases, [])
  }
})

// =========================================================================
// B. 9 章全部可真实引擎建局 / 开局布置 + 遭遇组替换校验
// =========================================================================

test('全部 9 章均可通过真实引擎完成建局布置，并正确替换重返遭遇组', () => {
  const expectedByIndex = [
    {
      id: 'returnToDisappearanceAtTheTwilightEstate',
      mustContain: ['54066', '54067', '54068', '54072', '54074'],
      mustNotContain: ['05105', '05107', '05103', '05104', '01168'],
    },
    {
      id: 'returnToTheWitchingHour',
      mustContain: ['54062', '54065', '54070'],
      mustNotContain: ['05092', '01166', '05098'],
    },
    {
      id: 'returnToAtDeathsDoorstep',
      mustContain: ['54026', '54066', '54072', '54074'],
      mustNotContain: ['05103', '05104', '05107', '01168'],
    },
    {
      id: 'returnToTheSecretName',
      mustContain: ['54062', '54066', '54068', '54070'],
      mustNotContain: ['05092', '05098', '05105', '05107'],
    },
    {
      id: 'returnToTheWagesOfSin',
      mustContain: ['54040', '54062', '54070'],
      mustNotContain: ['05092', '05098', '05103', '05104', '05105', '05107'],
    },
    {
      id: 'returnToForTheGreaterGood',
      mustContain: ['54065', '54070'],
      mustNotContain: ['01166', '05092'],
    },
    {
      id: 'returnToUnionAndDisillusion',
      mustContain: ['54048', '54065', '54066', '54068', '54072'],
      mustNotContain: ['01166', '01168', '05105', '05107'],
    },
    {
      id: 'returnToInTheClutchesOfChaos',
      records: { anetteMasonIsPossessedByEvil: true },
      mustContain: ['54062', '54070'],
      mustNotContain: ['05092', '05098'],
    },
    {
      id: 'returnToBeforeTheBlackThrone',
      records: { thePathWindsBeforeYou: 3 },
      mustContain: ['54065', '54066'],
      mustNotContain: ['01166', '05107'],
    },
  ]

  for (const [index, spec] of expectedByIndex.entries()) {
    const state = createReturnTcuState({
      scenarioIndex: index,
      seed: `rttcu-ch-${index + 1}`,
      records: spec.records || {},
    })
    assert.equal(state.scenario.id, spec.id)
    assert.equal(state.scenarioFlags.isReturnTo, true)
    assert.ok(state.locations.length > 0, `${spec.id} 必须放置地点`)
    assert.ok(state.scenarioFlags.universalTarotReading?.performed, `${spec.id} 必须记录通用塔罗占卜`)

    const deckAndSetAside = new Set([
      ...(state.encounterDeck || []),
      ...(state.scenarioZones?.setAside || []),
      ...(state.extraEncounterDecks?.spectral?.deck || []),
      ...(state.investigators || []).flatMap(inv => (inv.threat || []).map(c => c.originalCode || c.code)),
    ])
    for (const code of spec.mustContain) {
      assert.ok(deckAndSetAside.has(code), `${spec.id} 应包含重返遭遇卡 ${code}`)
    }
    for (const oldCode of spec.mustNotContain) {
      assert.ok(!state.encounterDeck.includes(oldCode), `${spec.id} 遭遇牌库不应残留被替换卡 ${oldCode}`)
    }
  }
})

// =========================================================================
// C. 通用塔罗占卜系统 + 与序章/巫异时刻剧情塔罗无冲突协作
// =========================================================================

test('通用塔罗占卜表覆盖 22 张大阿卡纳正/逆位与 4 种牌阵，并真实改变引擎状态', () => {
  const checked = validateUniversalTarotTable()
  assert.equal(checked.count, 22)
  assert.equal(checked.modes, 4)
  assert.equal(MAJOR_ARCANA.length, 22)
  assert.equal(Object.keys(UNIVERSAL_TAROT_EFFECTS).length, 22)
  assert.deepEqual(Object.keys(TAROT_READING_MODES).sort(), ['balance', 'chaos', 'destiny', 'single'])

  // 1) 平衡牌阵：恰好 1 正 1 逆，且两张大阿卡纳不重复。
  const balanceState = createReturnTcuState({
    scenarioIndex: 2,
    seed: 'rttcu-tarot-balance',
    tarotReadingMode: 'balance',
  })
  const balanceReading = balanceState.scenarioFlags.universalTarotReading
  assert.equal(balanceReading.mode, 'balance')
  assert.equal(balanceReading.cards.length, 2)
  assert.notEqual(balanceReading.cards[0].arcana, balanceReading.cards[1].arcana)
  assert.deepEqual(balanceReading.cards.map(c => c.orientation).sort(), ['reverse', 'upright'])

  // 2) 混沌牌阵：恰好 3 张不重复大阿卡纳。
  const chaosState = createReturnTcuState({
    scenarioIndex: 3,
    seed: 'rttcu-tarot-chaos',
    tarotReadingMode: 'chaos',
  })
  const chaosReading = chaosState.scenarioFlags.universalTarotReading
  assert.equal(chaosReading.mode, 'chaos')
  assert.equal(chaosReading.cards.length, 3)
  assert.equal(new Set(chaosReading.cards.map(c => c.arcana)).size, 3)

  // 3) 明确测试正/逆位真实数值生效（魔术师资源、死神生命、审判混乱袋、女祭司首检定、愚者经验）。
  const baseState = createReturnTcuState({ scenarioIndex: 2, seed: 'rttcu-tarot-direct' })
  // 清理自动占卜，单独注入确定性正位组合：魔术师(1) + 女祭司(2) + 死神(13) + 审判(20) + 愚者(0)
  delete baseState.scenarioFlags.universalTarotReading
  delete baseState.scenarioDecks?.tarot
  const resBefore = baseState.investigators[0].resources
  const hpBefore = baseState.investigators[0].health
  const skullsBefore = baseState.chaosBag.filter(t => t === 'skull').length

  performUniversalTarotReading(baseState, null, {
    scenarioId: 'returnToAtDeathsDoorstep',
    mode: 'chaos',
    presetCards: [
      { arcana: 0, orientation: 'upright' },
      { arcana: 1, orientation: 'upright' },
      { arcana: 2, orientation: 'upright' },
      { arcana: 13, orientation: 'upright' },
      { arcana: 20, orientation: 'upright' },
    ],
  })
  applyUniversalTarotSetupEffects(baseState, null)

  assert.equal(baseState.investigators[0].resources, resBefore + 3, '正位魔术师应 +3 起始资源')
  assert.equal(baseState.investigators[0].health, hpBefore + 1, '正位死神应 +1 最大生命')
  assert.equal(baseState.chaosBag.filter(t => t === 'skull').length, skullsBefore - 1, '正位审判应将 1 枚骷髅换为 0')
  assert.equal(tarotSkillModifier(baseState, baseState.investigators[0], 'intellect'), 1, '正位女祭司首智力检定 +1')
  assert.equal(tarotResolutionBonus(baseState, { award: true, bonus: 1 }).bonus, 3, '正位愚者未击败 +2 经验')

  // 逆位对照：魔术师(-3 资源)、女祭司(-1 智力)、死神(-1 生命)、审判(最高非负标记换骷髅)
  const revState = createReturnTcuState({ scenarioIndex: 2, seed: 'rttcu-tarot-reverse' })
  delete revState.scenarioFlags.universalTarotReading
  delete revState.scenarioDecks?.tarot
  revState.investigators[0].resources = 5
  const revHpBefore = revState.investigators[0].health
  const revSkullsBefore = revState.chaosBag.filter(t => t === 'skull').length

  performUniversalTarotReading(revState, null, {
    scenarioId: 'returnToAtDeathsDoorstep',
    mode: 'chaos',
    presetCards: [
      { arcana: 1, orientation: 'reverse' },
      { arcana: 2, orientation: 'reverse' },
      { arcana: 13, orientation: 'reverse' },
      { arcana: 20, orientation: 'reverse' },
    ],
  })
  applyUniversalTarotSetupEffects(revState, null)

  assert.equal(revState.investigators[0].resources, 2, '逆位魔术师应 -3 起始资源')
  assert.equal(revState.scenarioFlags.tarotNoResourceTurn1, true)
  assert.equal(revState.investigators[0].health, revHpBefore - 1, '逆位死神应 -1 最大生命')
  assert.equal(revState.chaosBag.filter(t => t === 'skull').length, revSkullsBefore + 1, '逆位审判应增加 1 枚骷髅')
  assert.equal(tarotSkillModifier(revState, revState.investigators[0], 'intellect'), -1, '逆位女祭司首智力检定 -1')
  assert.equal(universalTarotEffect(19, 'upright').effect.amount, 2)
  assert.equal(universalTarotEffect(19, 'reverse').effect.amount, -2)
})

test('序章与巫异时刻保留原版剧情塔罗且与通用塔罗占卜无冲突协作', () => {
  // 1) 序章：2 位故事调查员各抽 1 张正位剧情塔罗 + 通用塔罗从剩余牌抽取（0 重复！）
  const prologueState = createReturnTcuState({
    scenarioIndex: 0,
    seed: 'rttcu-prologue-tarot',
    investigators: ['01001', '01002'],
  })
  const tarotPile = prologueState.scenarioDecks?.tarot
  assert.ok(tarotPile, '序章必须构建 22 张塔罗牌堆')
  const prologueDrawn = tarotPile.drawn.filter(card => card.source === 'prologue')
  const universalDrawn = tarotPile.drawn.filter(card => card.source === 'universalReading')
  assert.equal(prologueDrawn.length, 2, '2 位故事调查员应保留各自剧情塔罗抽牌')
  assert.equal(universalDrawn.length, 1, '通用塔罗占卜应从剩余牌堆额外抽取 1 张')
  assert.equal(prologueDrawn.length + universalDrawn.length + tarotPile.deck.length, 22, '22 张大阿卡纳总量守恒')
  const allDrawnIds = tarotPile.drawn.map(c => c.arcana)
  assert.equal(new Set(allDrawnIds).size, allDrawnIds.length, '剧情塔罗与通用塔罗不得抽出同一张大阿卡纳')
  assert.equal(prologueState.scenarioFlags.universalTarotReading.storyTarotCoexistence, 'prologuePreserved')
  assert.equal(prologueState.campaign.records.missingPersons.length, 2)

  // 2) 巫异时刻：选择接受命运并执行 8 张战役占卜 → 桥接到 campaign.tarotDestiny 并顺延到下一章！
  const witchState = createReturnTcuState({
    scenarioIndex: 1,
    seed: 'rttcu-witch-tarot',
    picker: choice => {
      if (choice.source === '05050-intro') return 'avoidFate'
      if (choice.source === '05050-tarot') return 'performTarotReading'
      return null
    },
  })
  assert.equal(witchState.campaign.records.youHaveAcceptedYourFate, true)
  assert.equal(witchState.scenarioFlags.campaignReading?.length, 8, '保留原版 8 张战役占卜')
  assert.equal(witchState.scenarioFlags.universalTarotReading.storyTarotCoexistence, 'witchingHourBridged')
  assert.ok(witchState.campaign.tarotDestiny?.returnToAtDeathsDoorstep, '战役命运已映射到重返章节 ID')
  assert.equal(witchState.campaign.tarotDestiny.returnToAtDeathsDoorstep.arcana, 11, '死亡门前对应正义·XI')

  // 进入第 3 章（死亡门前）时自动按 campaign.tarotDestiny 取出正义·XI（11）！
  startReturnScenario(witchState, 2)
  assert.equal(witchState.scenario.id, 'returnToAtDeathsDoorstep')
  assert.equal(witchState.scenarioFlags.universalTarotReading.mode, 'destiny')
  assert.equal(witchState.scenarioFlags.universalTarotReading.cards[0].arcana, 11)
  assert.equal(witchState.scenarioFlags.universalTarotReading.cards[0].orientation, 'upright')

  // 也测试随机版 buildCampaignDestinyReading
  const randomDestiny = buildCampaignDestinyReading(witchState, null, { fixed: false, orientation: 'random' })
  assert.equal(randomDestiny.length, 8)
  assert.equal(new Set(randomDestiny.map(e => e.arcana)).size, 8)
})

// =========================================================================
// D. 重返新地点、新幕、新敌人/异端者与剧情资产 54041 / 54061
// =========================================================================

test('各章重返专属内容落地：幽灵酒窖、双版幕 4、纳撒尼尔参议员、新未知地点、伊琳剧情线、新宇宙地点与夜魇坐骑', () => {
  // Ch 1: 幽灵版酒窖 54028 与看守人的攫噬不横置标记
  const s1 = createReturnTcuState({ scenarioIndex: 0, seed: 'rttcu-feat-1' })
  const cellar1 = s1.locations.find(loc => loc.id === 'wineCellar')
  assert.ok(cellar1, '重返序章必须将幽灵版酒窖 54028 放置入场')
  assert.equal(cellar1.originalCode, '54028')
  assert.equal(s1.scenarioFlags.watchersGraspNoExhaust, true)

  // Ch 2: 9 选 5 女巫作祟之林、移除静谧空地 01155、双版本幕 4（05056 + 54018）
  const s2 = createReturnTcuState({ scenarioIndex: 1, seed: 'rttcu-feat-2' })
  assert.equal(s2.locations.length, 5)
  assert.ok(s2.scenarioZones.removed.includes('01155'), '必须移除静谧空地 01155')
  assert.deepEqual(s2.scenarioFlags.dualActFourCodes, ['05056', '54018'])
  assert.ok(s2.scenarioZones.setAside.includes('54021'))
  assert.ok(s2.scenarioZones.setAside.includes('54022'))
  assert.ok(s2.scenarioZones.setAside.includes('54023'))

  // Ch 3: 纳撒尼尔参议员 54025 开局生成于入口大厅、酒窖 54027 入场、惘界组放一边
  const s3 = createReturnTcuState({ scenarioIndex: 2, seed: 'rttcu-feat-3' })
  assert.ok(s3.locations.some(loc => loc.id === 'wineCellar' && loc.originalCode === '54027'))
  const senator = s3.enemies.find(e => (e.originalCode || e.code) === '54025')
  assert.ok(senator, '纳撒尼尔·罗兹参议员必须开局生成')
  assert.equal(senator.location, 'entryHall')
  assert.equal(senator.clues, 2)
  assert.ok(s3.scenarioZones.setAside.includes('54068'))
  assert.ok(s3.scenarioZones.setAside.includes('54069'))

  // Ch 4: 10 张未知地点随机移出 4 张，牌库共 7 张（含巫宅遗址）
  const s4 = createReturnTcuState({ scenarioIndex: 3, seed: 'rttcu-feat-4' })
  assert.equal(s4.extraLocationDecks.unknownPlaces.deck.length, 7)
  assert.equal(s4.scenarioFlags.removedUnknownPlaces.length, 4)

  // Ch 5: 伊琳想要会面 → 替换幕 1 为 54035，8 名异端者选 4，伊琳 54041 放一边
  const s5 = createReturnTcuState({
    scenarioIndex: 4,
    seed: 'rttcu-feat-5',
    records: { erynnWantsToMeet: true },
  })
  assert.equal(s5.acts[0].originalCode, '54035', '伊琳想要会面应使用场景 1a 54035')
  assert.deepEqual(s5.scenarioFlags.dualActTwoCodes, ['05165', '54036'])
  assert.equal(s5.scenarioFlags.hereticPool.length, 4)
  assert.equal(s5.scenarioFlags.hereticsRemoved.length, 4)
  assert.ok(s5.scenarioZones.setAside.includes('54041'))

  // Ch 6: 遗物储藏室 54044 与隐秘档案室 54045 放一边 + 溢出钥匙规则
  const s6 = createReturnTcuState({ scenarioIndex: 5, seed: 'rttcu-feat-6' })
  assert.ok(s6.scenarioZones.setAside.includes('54044'))
  assert.ok(s6.scenarioZones.setAside.includes('54045'))
  assert.equal(s6.scenarioFlags.overflowKeyRule, true)

  // Ch 7: 支持秘社且伊琳加入 → 场景 3a 版本五（54047）+ 咒缚仪式（05247）
  const s7 = createReturnTcuState({
    scenarioIndex: 6,
    seed: 'rttcu-feat-7',
    records: { theInvestigatorsSidedWithTheLodge: true, erynnJoinedTheInvestigators: true },
  })
  assert.equal(s7.scenarioFlags.actVersion, 'v5')
  assert.equal(s7.acts[2].originalCode, '54047')
  assert.equal(s7.acts[3].originalCode, '05247')

  // Ch 8: 6 大街区三选一，共 8 地点入场、14 张移出
  const s8 = createReturnTcuState({ scenarioIndex: 7, seed: 'rttcu-feat-8' })
  assert.equal(s8.locations.length, 8)
  assert.equal(s8.scenarioFlags.removedLocations.length, 14)

  // Ch 9: 新版场景 3（54057）、15 张宇宙牌池（场景 1 抽出 1 张后牌库余 14 张）、移除 2 资源全员获夜魇坐骑 54061
  const s9 = createReturnTcuState({
    scenarioIndex: 8,
    seed: 'rttcu-feat-9',
    records: { thePathWindsBeforeYou: 3 },
    picker: choice => (choice.source === '54056' ? 'takeSteeds' : null),
  })
  assert.equal(s9.acts[2].originalCode, '54057')
  assert.equal(s9.extraLocationDecks.cosmos.deck.length, 14, '15 张宇宙地点开局抽出 1 张后应余 14 张')
  assert.equal(s9.scenarioFlags.referenceResources, 1, '移除 2 个资源后应剩 1 个资源')
  assert.equal(s9.scenarioFlags.nightgauntSteedsTaken, true)
  for (const inv of s9.investigators) {
    assert.ok(inv.assets.some(a => (a.originalCode || a.code) === '54061'), `${inv.name} 开局应持有夜魇坐骑 54061`)
  }
})

test('54041 伊琳·麦考伊与 54061 夜魇坐骑条目合法注册、声明 scenarioPlayable 且零直写状态', () => {
  for (const [entry, relPath] of [
    [entry54041, '../src/cards/encounter-entries/returnToTheCircleUndone/returnToTheWagesOfSin/54041.js'],
    [entry54061, '../src/cards/encounter-entries/returnToTheCircleUndone/returnToBeforeTheBlackThrone/54061.js'],
  ]) {
    assert.equal(entry.scope, 'storyAsset')
    assert.equal(entry.implemented, true)
    assert.equal(entry.scenarioPlayable, true)
    assert.equal(scenarioPlayableFor(entry.code), true)
    assert.ok(registeredEntry(entry.code))

    const source = readFileSync(new URL(relPath, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /\bstate\.[a-zA-Z0-9_.]+\s*=[^=]/, `${entry.code} 不得直接改写 state`)
    assert.doesNotMatch(source, /\binv\.[a-zA-Z0-9_.]+\s*=[^=]/, `${entry.code} 不得直接改写 inv`)
  }
  assert.equal(entry54041.uses, 3)
  assert.equal(entry54041.usesType, 'secrets')
  assert.ok(entry54041.modifiers.some(m => m.target === 'skill:willpower' && m.amount === 1))
  assert.equal(entry54061.flags.allowsEmptySpaceEntry, true)
})

// =========================================================================
// E. JSON 存读档往返
// =========================================================================

test('JSON 存读档往返完整保留塔罗牌堆、通用占卜、战役命运与章节重返状态', () => {
  const original = createReturnTcuState({
    scenarioIndex: 8,
    seed: 'rttcu-roundtrip',
    records: { thePathWindsBeforeYou: 4, erynnWantsToMeet: true },
    tarotReadingMode: 'balance',
  })
  buildCampaignDestinyReading(original, null, { fixed: true, orientation: 'upright' })

  const serialized = JSON.stringify(original)
  const restored = JSON.parse(serialized)

  assert.equal(restored.scenario.id, 'returnToBeforeTheBlackThrone')
  assert.deepEqual(restored.scenarioFlags.universalTarotReading, original.scenarioFlags.universalTarotReading)
  assert.deepEqual(restored.scenarioDecks.tarot, original.scenarioDecks.tarot)
  assert.deepEqual(restored.campaign.tarotDestiny, original.campaign.tarotDestiny)
  assert.deepEqual(restored.extraLocationDecks.cosmos, original.extraLocationDecks.cosmos)
  assert.equal(restored.investigators[0].assets.some(a => a.code === '54061'), true)
})

// =========================================================================
// F. 9 份完整中英文自有冒险指南校验
// =========================================================================

test('9 份中英文自有冒险指南全部通过 buildAuthoredScenarioGuide，覆盖全部结局且中文无 3 词以上连续英文', () => {
  const threeEnglishWords = /[A-Za-z]+(?:\s+[A-Za-z]+){2,}/
  const collectTexts = blocks => blocks.flatMap(block => [
    block.title || '',
    block.text || '',
    ...(block.children ? collectTexts(block.children) : []),
  ])

  for (const chapter of ALL_CHAPTERS) {
    const manifest = chapter.manifest
    const fileUrl = new URL(`../content/scenario-guide-sources/${manifest.id}.json`, import.meta.url)
    const source = JSON.parse(readFileSync(fileUrl, 'utf8'))
    const guide = buildAuthoredScenarioGuide(manifest, source)

    assert.equal(guide.id, manifest.id)
    assert.equal(guide.campaignId, 'returnToTheCircleUndone')
    assert.equal(guide.sourceKind, 'authored')

    const resolutionIds = guide.locales.zh.resolutions.map(r => r.id)
    for (const expectedId of manifest.resolutionIds) {
      assert.ok(resolutionIds.includes(expectedId), `${manifest.id} 指南缺少结局 ${expectedId}`)
    }

    const zhStrings = [
      guide.note || '',
      ...collectTexts(guide.locales.zh.intro),
      ...collectTexts(guide.locales.zh.setup),
      ...collectTexts(guide.locales.zh.specialRules),
      ...collectTexts(guide.locales.zh.story),
      ...collectTexts(guide.locales.zh.resolutions),
    ]
    for (const line of zhStrings) {
      assert.doesNotMatch(line, threeEnglishWords, `${manifest.id} 中文指南出现 3 词以上连续英文：${line}`)
    }
  }
})
