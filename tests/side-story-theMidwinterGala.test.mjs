// 独立支线验收：《仲冬晚会》（The Midwinter Gala · 71001 · pack tmg）。
//
// 覆盖：
//   A. 战役/章节数据形状、三档混乱袋（Standard/Hard/Expert）、8 处庄园地点、2 幕 3 议程、23 张基础遭遇牌库；
//   B. 真实引擎多阵营开局对比（基金会 / 密斯卡托尼克大学 / 辛迪加 / 银暮秘社 / 金斯波特居民）：
//      起始领袖支援、一楼结盟宾客、对手阵营与专属遭遇卡差异、宾客牌库与无血者/苍白灯笼布置；
//   C. 真实引擎完整推进与核心机制互动：
//      - 基金会线：密谋 1b 洗入怪物与恶毒伏击 → 幕 1b 铺二楼与对手阵营 → 无血者翻面/击败掉宝石 → 苍白灯笼夺取与打碎 → 幕 2 推进 → 结局 2 + 关间奖励入牌组；
//      - 密斯卡托尼克大学线：德克兰位于最右二楼 → 谈判交线索夺宝 → 结局 3 + 手牌阵营加分；
//      - 银暮秘社线：宝石与德克兰洗入遭遇牌库底 9 张并按 1P 弃 12 张 → 感知宝石夺宝 → 结局 5（私藏宝石）；
//      - 密谋 3b 落败：无结局、精神创伤与灯笼会夺回宝石记录；
//   D. 混乱标记取值（三档难度：skull / cultist / tablet / elderthing）；
//   E. 存档 JSON 往返（阵营/宾客/咒缚/无血者/苍白灯笼/萨纳斯之宝）；
//   F. 7 张非玩家剧情资产条目（含 71052 scenarioPlayable）与双语冒险指南（buildAuthoredScenarioGuide）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ALL_CARDS } from '../src/cards/cards-data.js'
import { CONTENT_SCHEMA_VERSION } from '../content/schema.js'
import { currentContentBundle, registerContentBundle } from '../content/registered.js'
import { manifest as campaignManifest, CHAOS_BAGS } from '../content/campaigns/theMidwinterGala/manifest.js'
import { FACTIONS, FACTION_ORDER, PACK_ID, RESOLUTION_IDS } from '../content/campaigns/theMidwinterGala/shared.js'
import * as chapter from '../content/campaigns/theMidwinterGala/scenarios/theMidwinterGala/index.js'
import { createGameState, applyMove } from '../src/engine/engine.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import { move, settle, decisionSeat } from './core-fixture.mjs'
import { players } from './side-story-harness.mjs'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

// 若 tmgCampaign 包或 theMidwinterGala 战役尚未在共享组合根注册，则先临时注册。
function buildTmgPackManifest() {
  const encounterTypes = new Set(['enemy', 'treachery'])
  const catalog = Object.values(ALL_CARDS)
    .filter(card => card.pack === 'tmg')
    .sort((a, b) => a.code.localeCompare(b.code))
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: PACK_ID,
    name: '仲冬晚会 · 支线内容',
    contentVersion: '1.0.0',
    minRulesVersion: 'n6.0',
    status: 'playable',
    dependencies: ['core'],
    cardRanges: catalog.map(card => ({ from: card.code, to: card.code })),
    cards: catalog.map(card => ({
      code: card.code,
      name: card.nameZh || card.name,
      type: card.type === 'asset' ? 'player' : encounterTypes.has(card.type) ? 'encounter' : 'other',
      cataloged: true,
      imageAvailable: Boolean(card.imagesrc),
      rulesImplemented: false,
      deckbuilding: false,
    })),
    encounterGroupIds: ['theMidwinterGala'],
    behaviorIds: [],
  }
}

const current = currentContentBundle()
const additions = {}
if (!current.packs.some(pack => pack.id === PACK_ID)) additions.packs = [buildTmgPackManifest()]
if (!current.campaigns.some(item => item.id === campaignManifest.id)) additions.campaigns = [campaignManifest]
if (!current.scenarios.some(item => item.manifest?.id === chapter.manifest.id)) additions.scenarios = [chapter]
if (Object.keys(additions).length) registerContentBundle(additions)

// 临时加载本关 7 张剧情资产单卡条目，确保能力注册表与 scenarioPlayable 校验真实生效。
const ENTRY_CODES = ['71016', '71022', '71028', '71034', '71040', '71046', '71052']
const loadedEntries = await Promise.all(ENTRY_CODES.map(async code =>
  (await import(`../src/cards/encounter-entries/theMidwinterGala/theMidwinterGala/${code}.js`)).default))
for (const entry of loadedEntries) {
  if (!registeredEntry(entry.code)) registerCardAbilities(entry)
}

const CHOICE_DEFAULTS = ['done', 'skip', 'keep', 'self', 'finish', 'continue']
function answerAll(state, pick = () => null) {
  for (let guard = 0; state.pendingChoice && guard < 120; guard += 1) {
    const choice = state.pendingChoice
    const optionId = pick(choice, state)
      ?? CHOICE_DEFAULTS.find(id => choice.options.some(option => option.id === id))
      ?? choice.options[0].id
    const seat = choice.seat ?? decisionSeat(state) ?? 0
    applyMove(state, seat, { action: 'choose', choiceId: choice.id, optionId })
  }
}

function startWithFaction(factionId, { difficulty = 'standard', seed = `gala-${factionId}`, investigator = '01001' } = {}) {
  const state = createGameState(
    { campaignId: 'theMidwinterGala', campaignHub: true, difficulty, seed },
    players,
  )
  move(state, { action: 'hubGoSetup' })
  move(state, { action: 'hubSelectInvestigator', code: investigator })
  settle(state)
  for (const action of ['hubAutoDeck', 'hubConfirmDeck', 'hubDoneSeat']) {
    move(state, { action })
    settle(state)
  }
  move(state, { action: 'hubBeginScenario' })
  // preScenarioSetup 询问五选一结盟阵营（midwinterChooseFaction），随后处理起手换牌。
  answerAll(state, choice => (choice.source === 'midwinterChooseFaction' ? factionId : null))
  return state
}

test('仲冬晚会：战役与章节数据形状及三档混乱袋', () => {
  const bundle = currentContentBundle()
  const packs = new Map(bundle.packs.map(pack => [pack.id, pack]))
  assert.ok(packs.has(PACK_ID), 'tmgCampaign 包已注册')
  assert.deepEqual(packs.get(PACK_ID).encounterGroupIds, ['theMidwinterGala'])
  assert.equal(campaignManifest.sideStory, true)
  assert.deepEqual([...campaignManifest.requiredPackIds], ['core', 'tmgCampaign'])
  assert.deepEqual([...campaignManifest.scenarioIds], ['theMidwinterGala'])
  assert.equal(campaignManifest.opening.experience, 2, '独立开局经验 = side-stories.json xp 2')
  assert.deepEqual(Object.keys(campaignManifest.chaosBags), ['standard', 'hard', 'expert'])
  assert.equal(CHAOS_BAGS.standard.length, 17, 'Standard 袋 17 枚')
  assert.equal(CHAOS_BAGS.hard.length, 17, 'Hard 袋 17 枚')
  assert.equal(CHAOS_BAGS.expert.length, 17, 'Expert 袋 17 枚')
  assert.equal(CHAOS_BAGS.standard.filter(t => t === 'elderthing').length, 1)
  assert.equal(CHAOS_BAGS.hard.filter(t => t === 'elderthing').length, 2)
  assert.equal(CHAOS_BAGS.expert.includes('-8'), true)
  assert.deepEqual([...campaignManifest.resolutionIds], [...RESOLUTION_IDS])

  // 8 处庄园地点、2 幕、3 议程、23 张基础遭遇牌库、5 大阵营。
  assert.equal(Object.keys(chapter.scenario.locations).length, 8)
  assert.equal(chapter.GROUND_FLOOR_IDS.length, 3)
  assert.equal(chapter.SECOND_FLOOR_IDS.length, 3)
  assert.equal(chapter.ACT_CODES.length, 2)
  assert.equal(chapter.AGENDA_CODES.length, 3)
  assert.equal(chapter.ENCOUNTER_DECK.length, 23)
  assert.equal(FACTION_ORDER.length, 5)
  assert.equal(Object.keys(chapter.CARD_DATA).length, 74, 'tmg 共 74 张卡牌')

  // 7 张单卡条目校验（含 71052 scenarioPlayable: true，且零直写运行时状态）。
  const jewelEntry = loadedEntries.find(e => e.code === '71052')
  assert.equal(jewelEntry.scenarioPlayable, true, '萨纳斯之宝 71052 必须声明 scenarioPlayable: true')
  assert.equal(loadedEntries.find(e => e.code === '71046').implemented, true)
  for (const code of ENTRY_CODES) {
    const fileText = readFileSync(
      new URL(`../src/cards/encounter-entries/theMidwinterGala/theMidwinterGala/${code}.js`, import.meta.url),
      'utf8',
    )
    assert.doesNotMatch(fileText, /\b(state|inv|enemy|source)\.[a-zA-Z0-9_]+\s*(?:\+=|-=|\*=|=(?!=))/, `${code}.js 不得直写运行时状态`)
  }
})

test('仲冬晚会：五阵营开局差异（领袖/宾客/对手/遭遇设置）', () => {
  const sampled = ['theFoundation', 'miskatonicUniversity', 'theSyndicate', 'theSilverTwilightLodge', 'localsOfKingsport']
  const leaders = new Set()
  const alliedGuestSets = new Set()
  for (const factionId of sampled) {
    const faction = FACTIONS[factionId]
    const state = startWithFaction(factionId, { seed: `setup-${factionId}` })
    assert.equal(state.uiState, 'inScenario')
    assert.equal(state.scenario.id, 'theMidwinterGala')
    assert.equal(state.investigators[0].location, 'lobby')
    assert.equal(state.locations.length, 5, '开局入场 5 处地点（门厅+灯笼密室+3 一楼房间）')
    assert.equal(state.scenarioZones.setAsideLocations.length, 3, '3 处二楼房间放一边')
    assert.equal(state.encounterDeck.length, 23, '基础遭遇牌库 23 张')
    assert.deepEqual([...state.chaosBag].sort(), [...CHAOS_BAGS.standard].sort())

    const gala = state.scenarioFlags.gala
    assert.equal(gala.alliedFaction, factionId)
    assert.notEqual(gala.rivalFaction, factionId, '对手阵营必须不同于结盟阵营')
    assert.equal(gala.leaderCode, faction.leaderAsset)
    assert.ok(state.investigators[0].assets.some(a => a.code === faction.leaderAsset),
      `调查员队长应初始控制 ${faction.name} 领袖 ${faction.leaderAsset}`)
    assert.equal(gala.guestDeck.length, 6, '9 张中立宾客放 3 张在一楼后，宾客牌库余 6 张')
    for (const guestCode of faction.guests) {
      assert.ok(gala.guests.some(g => g.code === guestCode && chapter.GROUND_FLOOR_IDS.includes(g.location)),
        `${faction.name} 宾客 ${guestCode} 应位于一楼房间`)
    }
    const bloodless = state.enemies.find(e => e.code === '71045')
    assert.ok(bloodless && bloodless.location === 'lanternChamber' && bloodless.exhausted,
      '无血者（无声潜伏者）应横置位于灯笼密室')
    assert.equal(gala.paleLantern.attachedTo, 'bloodless', '苍白灯笼初始附属在无血者上')
    assert.equal(gala.rivalCardCode, FACTIONS[gala.rivalFaction].rivalCard, '对手专属遭遇卡随对手阵营变化')

    leaders.add(gala.leaderCode)
    alliedGuestSets.add(faction.guests.join(','))
  }
  assert.equal(leaders.size, 5, '5 个阵营应有 5 位不同起始领袖')
  assert.equal(alliedGuestSets.size, 5, '5 个阵营应有 5 套不同起始宾客')
})

test('仲冬晚会：基金会路线（密谋 1b/幕 1b/无血者翻面与击败/苍白灯笼打碎/结局 2 与奖励）', () => {
  const state = startWithFaction('theFoundation', { difficulty: 'hard', seed: 'gala-foundation-full' })
  assert.deepEqual([...state.chaosBag].sort(), [...CHAOS_BAGS.hard].sort(), 'Hard 难度使用 Hard 混乱袋')

  // 通过真实回合结束进入神话阶段放置 1 点毁灭（3 + 1 = 4），推进密谋 1a → 2a：
  // 5 名怪物与 2 张恶毒伏击洗入遭遇牌库（23 + 7 = 30，神话阶段抽 1 张遭遇牌后牌库+弃牌合计含 7 张新卡）。
  state.doom = 3
  move(state, { action: 'endTurn' })
  answerAll(state)
  assert.equal(state.agendaIndex, 1, '密谋推进到 2a')
  const totalMonsterPack = [...state.encounterDeck, ...state.encounterDiscard, ...state.enemies.map(e => e.code)]
    .filter(code => ['71047', '71048', '71049', '71050'].includes(code))
  assert.equal(totalMonsterPack.length, 7, '密谋 1b 洗入 5 怪物 + 2 恶毒伏击')

  // 达成幕 1 目标（已有领袖宾客 + 密谋 2a + 3 线索）→ 推进幕 1b。
  state.investigators[0].clues = 3
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.actIndex, 1, '幕推进到 2a（寻找宝石）')
  assert.equal(state.locations.length, 8, '幕 1b 将 3 处二楼房间置入战场')
  const gala = state.scenarioFlags.gala
  assert.equal(gala.interludeResolved, true)
  const rival = FACTIONS[gala.rivalFaction]
  assert.ok(state.enemies.some(e => e.code === rival.leaderEnemy), '幕 1b 生成对手领袖敌人')
  assert.ok(state.encounterDeck.includes(rival.rivalCard), `幕 1b 将对手专属遭遇卡 ${rival.rivalCard} 洗入遭遇牌库`)
  assert.ok(state.enemies.some(e => e.code === '71051' && e.location === 'lanternChamber'), '基金会幕间：德克兰横置在灯笼密室')
  assert.equal(gala.jewel.state, 'attachedEnemy')
  assert.equal(gala.jewel.hostCode, '71045', '基金会幕间：萨纳斯之宝附属在无血者上')

  // 击败无血者（无声潜伏者）→ 翻至释放面 71045b（保留 3[per_investigator] 伤害并横置）。
  const silent = state.enemies.find(e => e.code === '71045')
  chapter.behavior.enemyDefeated(state, silent, { info: () => {} })
  const unleashed = state.enemies.find(e => e.code === '71045b')
  assert.ok(unleashed, '无血者翻至释放面 71045b')
  assert.equal(unleashed.damageTaken, 3, '1P 时保留 3 点伤害')
  assert.equal(unleashed.exhausted, true)

  // 击败无血者（释放）→ 入胜利区，萨纳斯之宝与苍白灯笼均掉落到灯笼密室。
  state.enemies = state.enemies.filter(e => e !== unleashed)
  chapter.behavior.enemyDefeated(state, unleashed, { info: () => {} })
  assert.ok(state.victoryDisplay.some(c => c.code === '71045b'), '无血者（释放）进入胜利区')
  assert.equal(state.scenarioFlags.gala.jewel.state, 'attachedLocation')
  assert.equal(state.scenarioFlags.gala.jewel.location, 'lanternChamber')
  assert.equal(state.scenarioFlags.gala.paleLantern.attachedTo, 'location')

  // 移动到灯笼密室：夺取苍白灯笼并打碎（4 次伤害入胜利区），拾取萨纳斯之宝。
  state.investigators[0].location = 'lanternChamber'
  assert.equal(chapter.behavior.performAction(state, state.investigators[0], { rule: 'galaClaimLantern' }), true)
  assert.equal(state.scenarioFlags.gala.paleLantern.face, 'beguiling')
  for (let hit = 0; hit < 4; hit += 1) {
    chapter.behavior.performAction(state, state.investigators[0], { rule: 'galaLanternBreak' })
  }
  assert.equal(state.scenarioFlags.gala.paleLantern.face, 'broken')
  assert.ok(state.victoryDisplay.some(c => c.code === '71046b'), '苍白灯笼打碎后进入胜利区')

  // 谈判收服一位单面宾客以校验宾客奖励记录。
  const foundationGuest = state.scenarioFlags.gala.guests.find(g => !g.isLeader)
  foundationGuest.controllerSeat = 0
  chapter.behavior.performAction(state, state.investigators[0], { rule: 'galaFoundationClaimJewel' })
  assert.equal(state.scenarioFlags.gala.jewel.state, 'controlled')
  assert.equal(state.scenarioFlags.gala.jewel.damage, 1)

  // 支付基金会要求 2[per_investigator] 线索 → 推进幕 2 → 结局 2。
  state.investigators[0].clues = 2
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution2', '基金会结盟完成幕 2 进入结局 2')
  assert.equal(state.campaign.records.alliedFaction, 'theFoundation')
  assert.equal(state.campaign.records.factionEnding, 'resolution2')
  assert.equal(state.campaign.records.theInvestigatorsSurvivedTheMidwinterGala, true)
  assert.equal(state.campaign.records.jewelOfSarnathEarned, true)
  assert.equal(state.campaign.records.jewelOfSarnathOwner, 'investigatorsVia_theFoundation')
  assert.ok(state.campaign.records.midwinterScore >= 10, '计分正常结算')
  assert.ok(state.campaign.records.midwinterBonusXp >= 1, '得分达到 10+ 奖励额外经验')
  assert.ok(state.campaign.records.guestRewardsEarned.includes(foundationGuest.code), '记录受控单面宾客奖励')

  // 关间奖励：选择基金会奖励 → 萨纳斯之宝 71052 与基金会宾客加入牌组 → 支线结束。
  move(state, { action: 'hubContinue' })
  assert.ok(state.pendingChoice, '关间奖励节点暂停等待选择')
  assert.ok(state.pendingChoice.options.some(o => o.id === 'reward_theFoundation'))
  answerAll(state, choice => (choice.options.some(o => o.id === 'reward_theFoundation') ? 'reward_theFoundation' : null))
  assert.equal(state.uiState, 'campaignResult')
  assert.ok(state.campaign.investigators[0].deck.includes('71052'), '萨纳斯之宝加入战役牌组')
  assert.ok(state.campaign.investigators[0].deck.includes('71017'), '基金会宾客加入战役牌组')
})

test('仲冬晚会：密斯卡托尼克大学与银暮秘社的幕间/结局/奖励差异', () => {
  // 1) 密斯卡托尼克大学：德克兰在最右二楼，谈判交 3 线索直接夺宝并进入结局 3。
  const misk = startWithFaction('miskatonicUniversity', { seed: 'gala-misk-end' })
  misk.agendaIndex = 1
  misk.investigators[0].clues = 3
  move(misk, { action: 'draw' })
  answerAll(misk)
  assert.equal(misk.actIndex, 1)
  const rightmost = misk.scenarioFlags.gala.secondFloorOrder[2]
  const declan = misk.enemies.find(e => e.code === '71051')
  assert.ok(declan && declan.location === rightmost, '密斯卡托尼克大学幕间：德克兰在最右侧二楼地点')

  misk.investigators[0].location = rightmost
  misk.investigators[0].clues = 3
  chapter.behavior.performAction(misk, misk.investigators[0], { rule: 'galaMiskatonicParleyDeclan' })
  chapter.behavior.performAction(misk, misk.investigators[0], { rule: 'galaMiskatonicParleyDeclan' })
  assert.equal(misk.scenarioFlags.gala.jewel.state, 'controlled', '放置 3 线索后直接控制萨纳斯之宝')
  assert.ok(misk.victoryDisplay.some(c => c.code === '71051'), '德克兰加入胜利区')
  move(misk, { action: 'draw' })
  answerAll(misk)
  assert.equal(misk.uiState, 'scenarioResult')
  assert.equal(misk.resolution, 'resolution3', '密斯卡托尼克大学完成幕 2 进入结局 3')
  assert.equal(misk.campaign.records.jewelOfSarnathOwner, 'investigatorsVia_miskatonicUniversity')

  // 2) 银暮秘社：宝石与德克兰洗入遭遇牌库底 9 张且 1P 弃顶 12 张；感知宝石夺宝 + 5 线索 → 结局 5（私藏宝石）。
  const lodge = startWithFaction('theSilverTwilightLodge', { seed: 'gala-lodge-end' })
  lodge.agendaIndex = 1
  lodge.investigators[0].clues = 3
  move(lodge, { action: 'draw' })
  answerAll(lodge)
  assert.equal(lodge.actIndex, 1)
  assert.equal(lodge.scenarioFlags.gala.jewel.state, 'encounterDeck')
  assert.ok(lodge.encounterDeck.includes('71052'), '银暮秘社幕间：萨纳斯之宝洗入遭遇牌库')
  assert.equal(lodge.encounterDiscard.length, 12, '银暮秘社 1P 幕间弃掉遭遇牌库顶 12 张')

  // 将宝石移至遭遇牌库顶并用银暮秘社专属能力感知夺取。
  lodge.encounterDeck = lodge.encounterDeck.filter(c => c !== '71052')
  lodge.encounterDeck.push('71052')
  chapter.behavior.performAction(lodge, lodge.investigators[0], { rule: 'galaLodgeSenseJewel' })
  assert.equal(lodge.scenarioFlags.gala.jewel.state, 'controlled', '感知宝石后取得控制权')
  assert.equal(lodge.scenarioFlags.gala.jewel.damage, 3)
  assert.equal(lodge.scenarioFlags.gala.jewel.doom, 1)
  lodge.investigators[0].clues = 5
  move(lodge, { action: 'draw' })
  answerAll(lodge)
  assert.equal(lodge.uiState, 'scenarioResult')
  assert.equal(lodge.resolution, 'resolution5', '银暮秘社完成幕 2 进入结局 5')
  assert.equal(lodge.campaign.records.jewelOfSarnathOwner, 'investigatorsKeptSecretly', '银暮秘社结局私下带走宝石')
})

test('仲冬晚会：辛迪加与金斯波特居民路线 + 对手谈判与咒缚解除', () => {
  // 1) 辛迪加：幕 1b 在二楼放置 3 个谜团 → 探查并抽取宝石谜团 → 携宝石回门厅并付 4 线索 → 结局 4。
  const syn = startWithFaction('theSyndicate', { seed: 'gala-syn-end' })
  syn.agendaIndex = 1
  syn.investigators[0].clues = 3
  move(syn, { action: 'draw' })
  answerAll(syn)
  assert.equal(syn.actIndex, 1)
  const mysteries = syn.scenarioFlags.gala.mysteries
  assert.equal(Object.keys(mysteries).length, 3, '辛迪加幕间：二楼 3 地点各藏 1 个谜团')
  const jewelLoc = Object.keys(mysteries).find(id => mysteries[id].code === '71052')
  assert.ok(jewelLoc, '其中 1 个谜团是萨纳斯之宝')
  syn.investigators[0].location = jewelLoc
  syn.investigators[0].clues = 1
  chapter.behavior.performAction(syn, syn.investigators[0], { rule: 'galaSyndicatePeekMystery' })
  assert.equal(syn.scenarioFlags.gala.mysteries[jewelLoc].peeked, true)
  chapter.behavior.performAction(syn, syn.investigators[0], { rule: 'galaSyndicateDrawMystery' })
  assert.equal(syn.scenarioFlags.gala.jewel.state, 'controlled', '抽取宝石谜团后控制萨纳斯之宝')
  // 对手阵营谈判（放置 1 + 1[per_investigator] = 2 个线索 → 对手剧情卡与领袖入胜利区并移除对手专属卡）。
  const synRival = FACTIONS[syn.scenarioFlags.gala.rivalFaction]
  const rivalEnemy = syn.enemies.find(e => e.code === synRival.leaderEnemy)
  assert.ok(rivalEnemy)
  syn.investigators[0].location = rivalEnemy.location
  syn.investigators[0].clues = 2
  chapter.behavior.performAction(syn, syn.investigators[0], { rule: 'galaParleyRival' })
  chapter.behavior.performAction(syn, syn.investigators[0], { rule: 'galaParleyRival' })
  assert.equal(syn.scenarioFlags.gala.rivalResolved, true)
  assert.ok(syn.victoryDisplay.some(c => c.code === synRival.storyRival), '对手剧情卡加入胜利区')
  assert.equal(syn.encounterDeck.includes(synRival.rivalCard), false, '对手专属遭遇卡已移出遭遇牌库')
  // 未回门厅不推进；回到门厅并凑齐 4 线索 → 结局 4。
  syn.investigators[0].location = 'lobby'
  syn.investigators[0].clues = 4
  move(syn, { action: 'draw' })
  answerAll(syn)
  assert.equal(syn.uiState, 'scenarioResult')
  assert.equal(syn.resolution, 'resolution4', '辛迪加完成幕 2 进入结局 4')
  assert.equal(syn.campaign.records.jewelOfSarnathOwner, 'investigatorsVia_theSyndicate')

  // 2) 金斯波特居民：德克兰携腐化宝石（1 伤害、1 毁灭）在灯笼密室 + 门厅新宾客入场；击败德克兰并净化后付 3 线索 → 结局 6。
  const king = startWithFaction('localsOfKingsport', { seed: 'gala-king-end' })
  king.agendaIndex = 1
  king.investigators[0].clues = 3
  move(king, { action: 'draw' })
  answerAll(king)
  assert.equal(king.actIndex, 1)
  assert.equal(king.scenarioFlags.gala.guestDeck.length, 5, '金斯波特居民幕间：从宾客牌库翻 1 张置入门厅')
  assert.equal(king.scenarioFlags.gala.jewel.damage, 1)
  assert.equal(king.scenarioFlags.gala.jewel.doom, 1)
  // 咒缚单面宾客并用苍白灯笼翻回正面。
  const singleGuest = king.scenarioFlags.gala.guests.find(g => !g.isLeader)
  chapter.behavior.events.galaSpellbindGuest(king, { code: singleGuest.code }, { info: () => {} })
  assert.equal(singleGuest.spellbound, true, '单面宾客被咒缚')
  king.investigators[0].location = singleGuest.location
  chapter.behavior.events.galaLanternFlip(king, { seat: 0 }, { info: () => {} })
  assert.equal(singleGuest.spellbound, false, '苍白灯笼解除咒缚')
  // 击败德克兰 → 宝石附到灯笼密室 → 净化移除毁灭与伤害 → 付 3 线索 → 结局 6。
  const kingDeclan = king.enemies.find(e => e.code === '71051')
  king.enemies = king.enemies.filter(e => e !== kingDeclan)
  chapter.behavior.enemyDefeated(king, kingDeclan, { info: () => {} })
  assert.equal(king.scenarioFlags.gala.jewel.state, 'attachedLocation')
  king.investigators[0].location = 'lanternChamber'
  chapter.behavior.performAction(king, king.investigators[0], { rule: 'galaKingsportPurgeJewel' })
  assert.equal(king.scenarioFlags.gala.jewel.doom, 0)
  // 宝石仍剩 1 点伤害，未净化完毕前不会推进幕 2。
  king.investigators[0].clues = 3
  assert.equal(chapter.behavior.checkObjectives(king, { info: () => {} }), false, '宝石仍有标记时金斯波特居民不能推进')
  // 移走最后 1 点伤害给灯笼密室的敌人（无血者）后推进幕 2 → 结局 6。
  chapter.behavior.performAction(king, king.investigators[0], { rule: 'galaJewelMoveToken' })
  assert.equal(king.scenarioFlags.gala.jewel.damage, 0)
  move(king, { action: 'draw' })
  answerAll(king)
  assert.equal(king.uiState, 'scenarioResult')
  assert.equal(king.resolution, 'resolution6', '金斯波特居民净化宝石后完成幕 2 进入结局 6')
  assert.equal(king.campaign.records.jewelOfSarnathOwner, 'investigatorsVia_localsOfKingsport')
})

test('仲冬晚会：密谋 3b 落败（无结局、精神创伤与宝石归灯笼会）', () => {
  const state = startWithFaction('localsOfKingsport', { seed: 'gala-defeat' })
  state.agendaIndex = 2
  state.doom = 5
  move(state, { action: 'endTurn' })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'noResolution')
  assert.equal(state.campaign.records.theInvestigatorsWereDefeatedAtTheMidwinterGala, true)
  assert.equal(state.campaign.records.theInvestigatorsSurvivedTheMidwinterGala, false)
  assert.equal(state.campaign.records.jewelOfSarnathOwner, 'lanternClub')
  assert.equal(state.campaign.records.jewelOfSarnathEarned, false)
  assert.ok(state.campaign.trauma[0].mental >= 1, '密谋 3b 落败带来精神创伤')
})

test('仲冬晚会：混乱标记取值（三档难度）与 tokenMeanings', () => {
  const state = startWithFaction('theSyndicate', { difficulty: 'standard', seed: 'gala-tokens' })
  const inv = state.investigators[0]
  // 门厅（非私人地点），密谋 1a，门厅仅有 1 名领袖宾客，无血者在灯笼密室。
  assert.equal(chapter.behavior.resolveChaosToken(state, inv, 'skull').delta, -1, 'Standard 密谋 1a 骷髅 -1')
  assert.equal(chapter.behavior.resolveChaosToken(state, inv, 'cultist').delta, -1, 'Standard 门厅 1 名宾客异教徒 -1')
  assert.equal(chapter.behavior.resolveChaosToken(state, inv, 'tablet').delta, -2, 'Standard 非私人地点石板 -2')
  const etAway = chapter.behavior.resolveChaosToken(state, inv, 'elderthing')
  assert.equal(etAway.delta, -3)
  assert.ok(etAway.onFail?.length === 1 && !etAway.onReveal, '无血者不在同地点时仅失败受恐惧')

  // 移动到私人地点灯笼密室（无血者与苍白灯笼所在），切至密谋 2a 与 Expert 难度。
  inv.location = 'lanternChamber'
  state.agendaIndex = 1
  assert.equal(chapter.behavior.resolveChaosToken(state, inv, 'skull').delta, -2)
  assert.equal(chapter.behavior.resolveChaosToken(state, inv, 'tablet').delta, -4, 'Standard 私人地点石板 -4')
  const etHere = chapter.behavior.resolveChaosToken(state, inv, 'elderthing')
  assert.ok(etHere.onReveal?.length === 1, '无血者在同地点时揭示古神即受恐惧')

  const expert = { ...state, difficulty: 'expert' }
  assert.equal(chapter.behavior.resolveChaosToken(expert, inv, 'skull').delta, -3, 'Expert 密谋 2a 骷髅 -(2+1)')
  assert.equal(chapter.behavior.resolveChaosToken(expert, inv, 'cultist').delta, -2, 'Expert 统计剧情支援数（领袖+苍白灯笼=2）')
  assert.equal(chapter.behavior.resolveChaosToken(expert, inv, 'tablet').delta, -5, 'Expert 私人地点石板 -5')
  assert.equal(chapter.behavior.resolveChaosToken(expert, inv, 'elderthing').delta, -4)

  const meanings = chapter.behavior.tokenMeanings()
  for (const tier of ['standard', 'hard', 'expert']) {
    for (const face of ['skull', 'cultist', 'tablet', 'elderthing']) {
      assert.ok(meanings[tier][face]?.text, `tokenMeanings 含 ${tier}/${face}`)
    }
  }
})

test('仲冬晚会：JSON 存读档往返', () => {
  const state = startWithFaction('theSyndicate', { seed: 'gala-save-roundtrip' })
  state.agendaIndex = 1
  state.investigators[0].clues = 3
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.actIndex, 1)

  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(restored.scenario.id, 'theMidwinterGala')
  assert.equal(restored.scenarioFlags.gala.alliedFaction, 'theSyndicate')
  assert.equal(restored.scenarioFlags.gala.interludeResolved, true)
  assert.equal(Object.keys(restored.scenarioFlags.gala.mysteries).length, 3, '辛迪加 3 个二楼谜团完整保留')
  assert.equal(restored.locations.length, 8)

  const summary = chapter.behavior.scenarioSummary(restored)
  assert.equal(summary.act, '71006')
  assert.equal(summary.alliedFaction, 'theSyndicate')
  assert.equal(summary.interludeResolved, true)
  // 恢复后的纯 JSON 状态可继续安全驱动行为检查与计分。
  assert.equal(chapter.behavior.checkObjectives(restored, { info: () => {} }), false)
  assert.ok(chapter.behavior.calculateScore(restored).total >= 0)
})

test('仲冬晚会：双语冒险指南源结构与纯中文校验', () => {
  const source = JSON.parse(readFileSync(
    new URL('../content/scenario-guide-sources/theMidwinterGala.json', import.meta.url),
    'utf8',
  ))
  assert.equal(source.id, 'theMidwinterGala')
  assert.equal(source.campaignId, 'theMidwinterGala')
  const guide = buildAuthoredScenarioGuide(chapter.manifest, source)
  assert.deepEqual(Object.keys(guide.locales).sort(), ['en', 'zh'])
  for (const language of ['en', 'zh']) {
    const sections = guide.locales[language]
    assert.ok(sections.intro.length >= 3, `${language} intro 段落`)
    assert.ok(sections.setup.length >= 6, `${language} setup 段落`)
    assert.ok(sections.specialRules.length >= 4, `${language} specialRules 段落`)
    assert.ok(sections.story.length >= 1, `${language} story 段落`)
    assert.deepEqual(
      sections.resolutions.map(b => b.id).sort(),
      [...chapter.manifest.resolutionIds].sort(),
      `${language} resolutions 覆盖全部 resolutionIds`,
    )
    const texts = Object.values(sections).flatMap(blocks => blocks.flatMap(block => [
      block.title, block.text, ...(block.children || []).flatMap(child => [child.title, child.text]),
    ])).filter(Boolean)
    for (const text of texts) {
      assert.doesNotMatch(text, /<\/?[a-z][^>]*>/i, `${language} 不得残留 HTML`)
      assert.doesNotMatch(text, /@:[\w.]+/, `${language} 不得残留未展开标记`)
      if (language === 'zh') {
        assert.doesNotMatch(text, /[A-Za-z]+(?:\s+[A-Za-z]+){2,}/, `中文指南不得残留 3 个及以上连续英文单词：${text}`)
      }
    }
  }
})
