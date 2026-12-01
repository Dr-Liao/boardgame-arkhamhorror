// 独立支线验收：致命电影（Film Fatale · 72001，pack `film_fatale`）。
//
// 覆盖：
//   A. 数据形状、区域校验、两档混乱袋与 4 张剧情/奖励条目（72005/72006/72007/72024）；
//   B. 开局布置（真实引擎）：中央片场 + 三布景、3 件道具压在中央片场下方、安德烈放一边、21 张遭遇牌库；
//   C. 分支 1（太空片场《宇宙之旅》72025–72036b）：动态切入 Act 2/3、地点、遭遇组、胶片牌库、Boss、R2 & R1 与奖励；
//   D. 分支 2（丛林片场《被遗忘的岛屿》72037–72047）：三道具全进胜利区加 0 标记选分支、4 封印翻面异特龙、夺杖与 R3；
//   E. 分支 3（哥特片场《可憎的伯爵夫人》72048–72059）：鲜血王座解锁、斗篷吸收伤害入胜利区、愤怒伯爵夫人与 R4；
//   F. 混乱标记取值（标准/困难四符号 + 恐龙反击）、密谋 1 报到奖励与密谋 2 无结局；
//   G. JSON 存读档往返（片场分支、幕牌库、胶片牌库与进度标记）；
//   H. 双语冒险指南结构校验（buildAuthoredScenarioGuide + 中文无 3 词以上连续英文）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ALL_CARDS } from '../src/cards/cards-data.js'
import { getAvailability } from '../src/deck/availability.js'
import { CONTENT_SCHEMA_VERSION } from '../content/schema.js'
import { scenarioZoneReport } from '../content/scenario-manifest.js'
import { currentContentBundle, registerContentBundle } from '../content/registered.js'
import { manifest as campaignManifest, CHAOS_BAGS } from '../content/campaigns/filmFatale/manifest.js'
import * as chapter from '../content/campaigns/filmFatale/scenarios/filmFatale/index.js'
import {
  ACCURSED_CAPE_CODE, ANDRE_PATEL_CODE, BRANCH_KEYS, FEATURE_FILMS,
  HELIOS_TELESCOPE_CODE, PACK_ID, PROP_CODES, STAFF_OF_THE_SERPENT_CODE,
} from '../content/campaigns/filmFatale/shared.js'
import entry72005 from '../src/cards/encounter-entries/filmFatale/filmFatale/72005.js'
import entry72006 from '../src/cards/encounter-entries/filmFatale/filmFatale/72006.js'
import entry72007 from '../src/cards/encounter-entries/filmFatale/filmFatale/72007.js'
import entry72024 from '../src/cards/encounter-entries/filmFatale/filmFatale/72024.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import { scenarioPlayableFor } from '../src/cards/card-rules.js'
import { createGameState, applyMove } from '../src/engine/engine.js'
import { move, decisionSeat } from './core-fixture.mjs'
import { driveHub, players } from './side-story-harness.mjs'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

// 若 filmFataleCampaign 卡包或 filmFatale 战役尚未在生产组合根注册，则在测试内临时注册。
function buildFilmFatalePackManifest() {
  const encounterTypes = new Set(['enemy', 'treachery'])
  const catalog = Object.values(ALL_CARDS)
    .filter(card => card.pack === 'film_fatale')
    .sort((a, b) => a.code.localeCompare(b.code))
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: PACK_ID,
    name: '致命电影 · 支线内容',
    contentVersion: '1.0.0',
    minRulesVersion: 'n6.0',
    status: 'playable',
    dependencies: ['core'],
    cardRanges: catalog.map(card => ({ from: card.code, to: card.code })),
    cards: catalog.map(card => {
      const availability = getAvailability(card.code)
      const type = ['investigator', 'asset', 'event', 'skill'].includes(card.type)
        ? 'player'
        : encounterTypes.has(card.type) ? 'encounter' : 'other'
      return {
        code: card.code,
        name: card.nameZh || card.name,
        type,
        cataloged: true,
        imageAvailable: Boolean(card.imagesrc),
        rulesImplemented: availability.strictAccepted,
        deckbuilding: type === 'player' && availability.deckbuilding,
      }
    }),
    encounterGroupIds: [...chapter.ENCOUNTER_GROUPS],
    behaviorIds: [],
  }
}

{
  const bundle = currentContentBundle()
  const additions = {}
  if (!bundle.packs.some(pack => pack.id === PACK_ID)) {
    additions.packs = [buildFilmFatalePackManifest()]
  }
  if (!bundle.campaigns.some(item => item.id === campaignManifest.id)) {
    additions.campaigns = [campaignManifest]
  }
  if (!bundle.scenarios.some(item => item.manifest?.id === chapter.manifest.id)) {
    additions.scenarios = [chapter]
  }
  if (Object.keys(additions).length) registerContentBundle(additions)
}

// 4 张核心剧情/奖励卡条目在测试内登记，运行完整能力注册表校验与 scenarioPlayable 读点。
const missingEntries = [entry72005, entry72006, entry72007, entry72024]
  .filter(entry => !registeredEntry(entry.code))
if (missingEntries.length) registerCardAbilities(missingEntries)

const CHOICE_DEFAULTS = ['done', 'skip', 'keep', 'self', 'continue']
function answerAll(state, pick = () => null) {
  for (let guard = 0; state.pendingChoice && guard < 120; guard += 1) {
    const choice = state.pendingChoice
    const optionId = pick(choice)
      ?? CHOICE_DEFAULTS.find(id => choice.options.some(option => option.id === id))
      ?? choice.options[0].id
    const seat = choice.seat ?? decisionSeat(state) ?? 0
    applyMove(state, seat, { action: 'choose', choiceId: choice.id, optionId })
  }
}

function answerUntilCampaignBranch(state) {
  for (let guard = 0; state.pendingChoice && state.pendingChoice.kind !== 'campaignBranch' && guard < 80; guard += 1) {
    const choice = state.pendingChoice
    const optionId = CHOICE_DEFAULTS.find(id => choice.options.some(option => option.id === id)) ?? choice.options[0].id
    applyMove(state, choice.seat ?? decisionSeat(state) ?? 0, { action: 'choose', choiceId: choice.id, optionId })
  }
}

function tickObjectives(state, pick = () => null) {
  if ((state.investigators?.[0]?.actionsLeft ?? 0) < 1) state.investigators[0].actionsLeft = 3
  move(state, { action: 'draw' })
  answerAll(state, pick)
}

function startFilmFatale(seed = 'film-fatale-test', difficulty = 'standard') {
  const state = createGameState({
    campaignId: 'filmFatale',
    campaignHub: true,
    difficulty,
    seed,
  }, players)
  driveHub(state, { investigator: '01001' })
  return state
}

test('致命电影：数据形状、区域校验、两档混乱袋与 4 张剧情条目', () => {
  const bundle = currentContentBundle()
  const packs = new Map(bundle.packs.map(pack => [pack.id, pack]))
  assert.ok(packs.has('filmFataleCampaign'), 'filmFataleCampaign 包已注册')
  assert.deepEqual(
    packs.get('filmFataleCampaign').encounterGroupIds,
    ['filmFatale', 'cosmicJourney', 'forgottenIsland', 'abominableContessa'],
  )
  assert.equal(campaignManifest.sideStory, true)
  assert.deepEqual([...campaignManifest.requiredPackIds], ['core', 'filmFataleCampaign'])
  assert.deepEqual([...campaignManifest.scenarioIds], ['filmFatale'])
  assert.equal(campaignManifest.opening.experience, 3, '独立开局经验 = side-stories.json xp 3')
  assert.deepEqual(Object.keys(campaignManifest.chaosBags), ['standard', 'hard'])
  assert.equal(CHAOS_BAGS.standard.length, 14, 'Standard 袋 14 枚')
  assert.equal(CHAOS_BAGS.hard.length, 13, 'Hard 袋 13 枚')
  assert.equal(CHAOS_BAGS.standard.filter(token => token === 'skull').length, 2)
  assert.equal(CHAOS_BAGS.hard.filter(token => token === '-6').length, 1)
  assert.equal(campaignManifest.recordSchema.featureFilm, 'string')
  assert.equal(campaignManifest.recordSchema.earnedRelicProps, 'string[]')
  assert.equal(campaignManifest.flow.nodes.wrapReward.type, 'choice')
  assert.equal(campaignManifest.flow.nodes.filmFatale.next, 'wrapReward')

  // 场景与区域统计校验（零重复、零缺卡、数量不超目录上限）
  const report = scenarioZoneReport(chapter.scenario, chapter.manifest)
  assert.equal(report.encounterCards, 21, '基础遭遇牌库 21 张')
  assert.equal(report.duplicateActiveZoneCodes.length, 0)
  assert.equal(report.locationCount, 20, '4 基础地点 + 6 太空 + 5 丛林 + 5 哥特 = 20 地点')
  assert.deepEqual([...BRANCH_KEYS], ['cosmicJourney', 'forgottenIsland', 'abominableContessa'])
  assert.equal(chapter.ALL_ACT_CODES.length, 7, '1 张幕 1 + 3 支线各 2 张幕 2/3')
  assert.equal(chapter.AGENDA_CODES.length, 2)
  assert.equal(chapter.AGENDAS[0].doomThreshold, 5)
  assert.equal(chapter.AGENDAS[1].doomThreshold, 13)

  // 连接图：各片场内部相连且不跨片场串连
  assert.deepEqual([...chapter.LOCATIONS.centralLot.connections].sort(), ['gothicSet', 'jungleSet', 'spaceSet'])
  assert.ok(chapter.LOCATIONS.teetawnPassage.connections.includes('ritualSiteTeetawn'))
  assert.ok(!chapter.LOCATIONS.teetawnPassage.connections.includes('ruinsOfTheSerpentKing'), '太空与丛林符号不串连')
  assert.ok(chapter.LOCATIONS.westernRidge.connections.includes('jungleSet'))
  assert.ok(chapter.LOCATIONS.gothicSet.connections.includes('throneOfBlood'))

  // 4 张非玩家剧情/奖励卡条目（scenarioPlayable: true）
  for (const code of ['72005', '72006', '72007', '72024']) {
    const entry = registeredEntry(code)
    assert.ok(entry, `条目 ${code} 已注册`)
    assert.equal(entry.scope, 'storyAsset')
    assert.equal(entry.implemented, true)
    assert.equal(entry.scenarioPlayable, true, `${code} 必须声明 scenarioPlayable`)
    assert.equal(scenarioPlayableFor(code), true, `${code} scenarioPlayableFor 一致`)
  }
})

test('致命电影：开局布置（真实引擎）', () => {
  const state = startFilmFatale('film-setup')
  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'filmFatale')
  assert.equal(state.investigators[0].location, 'centralLot')
  assert.deepEqual(
    state.locations.map(loc => loc.id).sort(),
    ['centralLot', 'gothicSet', 'jungleSet', 'spaceSet'],
  )
  const central = state.locations.find(loc => loc.id === 'centralLot')
  const spaceSet = state.locations.find(loc => loc.id === 'spaceSet')
  assert.equal(central.clues, 0, '中央片场（片场静场）0 线索')
  assert.equal(spaceSet.clues, 1, '太空布景 1[per_investigator] 线索')
  assert.equal(state.encounterDeck.length, 21)
  assert.deepEqual([...state.chaosBag].sort(), [...CHAOS_BAGS.standard].sort())
  assert.equal(state.acts[state.actIndex].code, '72004')
  assert.equal(state.agendas[state.agendaIndex].code, '72002')
  assert.equal(state.agendas[state.agendaIndex].doomThreshold, 5)

  const flags = state.scenarioFlags.filmFatale
  assert.equal(flags.setup, true)
  assert.equal(flags.featureFilm, null)
  assert.deepEqual([...flags.propsBeneathCentralLot].sort(), [...PROP_CODES].sort(), '3 件道具洗混在中央片场下方')
  assert.equal(flags.andreControlled, false, '安德烈开局在场外')
  assert.equal(state.scenarioZones.setAsideLocations.length, 15, '三大片场 15 张地图地点放一边')
})

test('致命电影：分支 1 太空片场《宇宙之旅》完整流程（Act 1 → 72025 → 72026 → R2 与 R1）', () => {
  // 路线 A：击败土星人君主 → 结局 2 + 领取赫利俄斯望远镜
  const state = startFilmFatale('film-cosmic-r2')
  // 布置道具顺序：把 72006、72007 查进胜利区，留 72005 赫利俄斯望远镜在场外以进入太空片场。
  state.scenarioFlags.filmFatale.propsBeneathCentralLot = [
    STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE, HELIOS_TELESCOPE_CODE,
  ]
  state.investigators[0].clues = 2
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  assert.equal(state.scenarioFlags.filmFatale.propsInVictory.length, 2)
  // 推进幕 1 → 自动进入太空片场
  move(state, { action: 'scenarioAction', rule: 'filmAdvanceAct1', locationId: 'centralLot' })
  answerAll(state)

  assert.equal(state.scenarioFlags.filmFatale.featureFilm, 'cosmicJourney')
  assert.equal(state.acts[state.actIndex].code, '72025', '动态切换至幕 2a 宇宙之旅')
  assert.equal(state.acts[2].code, '72026', '幕 3a 它们从何而来已装入幕牌库')
  assert.equal(state.investigators[0].location, 'spaceSet')
  assert.ok(state.investigators[0].assets.some(asset => asset.code === ANDRE_PATEL_CODE), '安德烈入场受控制')
  assert.deepEqual(
    state.locations.map(loc => loc.id).sort(),
    ['highRulersBastion', 'ritualSiteTeetawn', 'ritualSiteTothis', 'spaceSet', 'teetawnPassage', 'tothisBarrens'],
  )
  assert.ok(state.enemies.some(enemy => enemy.code === '72032' && enemy.location === 'highRulersBastion'), '土星人君主在至尊统治者堡垒')
  assert.equal(state.scenarioFlags.filmFatale.reelDeck.length, 14, '胶片牌库 = 丛林 7 + 哥特 7 = 14 张')
  assert.equal(state.chaosBag.filter(token => token === 'tablet').length, 2, '混乱袋加入 2 枚石板')

  // 收集 3 个望远镜碎片 → 推进幕 2b 返回中央片场（模糊 72008b）
  state.scenarioFlags.filmFatale.heliosShards = 3
  tickObjectives(state)
  assert.equal(state.acts[state.actIndex].code, '72026', '进入幕 3a 它们从何而来')
  assert.equal(state.scenarioFlags.filmFatale.centralLotBlurred, true)
  const blurred = state.locations.find(loc => loc.id === 'centralLot')
  assert.equal(blurred?.code, '72008b', '中央片场翻面为模糊 72008b')
  assert.ok(state.enemies.some(enemy => enemy.code === '72032b' && enemy.location === 'centralLot'), '土星人君主（身处异乡）现身中央片场')
  assert.ok(state.investigators[0].assets.some(asset => asset.code === HELIOS_TELESCOPE_CODE), '调查员控制赫利俄斯望远镜')
  assert.equal(state.scenarioFlags.filmFatale.reelDeck.length, 12, '幕 2b 从胶片牌库抽走 2 张')

  // 击败土星人君主（72032b）→ 结局 2
  state.enemies = state.enemies.filter(enemy => enemy.code !== '72032b')
  tickObjectives(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution2')
  assert.equal(state.campaign.records.featureFilm, 'cosmicJourney')
  assert.equal(state.campaign.records.cosmicJourneyCompleted, true)
  assert.equal(state.campaign.records.andrePatelJoinedTheInvestigators, true)
  assert.deepEqual(state.campaign.records.earnedRelicProps, [HELIOS_TELESCOPE_CODE])

  // 杀青奖励节点：同时可选安德烈·帕特尔或赫利俄斯望远镜
  move(state, { action: 'hubContinue' })
  answerUntilCampaignBranch(state)
  assert.ok(state.pendingChoice)
  const optionIds = state.pendingChoice.options.map(opt => opt.id).sort()
  assert.deepEqual(optionIds, ['addAndrePatel', 'addHeliosTelescope', 'continue'])
  answerAll(state, choice => (choice.options.some(opt => opt.id === 'addHeliosTelescope') ? 'addHeliosTelescope' : null))
  assert.equal(state.uiState, 'campaignResult')
  assert.ok(state.campaign.investigators[0].deck.includes(HELIOS_TELESCOPE_CODE), '赫利俄斯望远镜加入战役牌组')

  // 路线 B：幕 3 望远镜碎片归零 → 强制推进 → 结局 1（安德烈失踪移出游戏）
  const stateR1 = startFilmFatale('film-cosmic-r1')
  stateR1.scenarioFlags.filmFatale.propsBeneathCentralLot = [
    STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE, HELIOS_TELESCOPE_CODE,
  ]
  stateR1.investigators[0].clues = 2
  move(stateR1, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(stateR1, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(stateR1, { action: 'scenarioAction', rule: 'filmAdvanceAct1', locationId: 'centralLot' })
  answerAll(stateR1)
  stateR1.scenarioFlags.filmFatale.heliosShards = 3
  tickObjectives(stateR1)
  const telescope = stateR1.investigators[0].assets.find(asset => asset.code === HELIOS_TELESCOPE_CODE)
  telescope.uses = 0
  stateR1.scenarioFlags.filmFatale.heliosShards = 0
  tickObjectives(stateR1)
  assert.equal(stateR1.uiState, 'scenarioResult')
  assert.equal(stateR1.resolution, 'resolution1')
  assert.equal(stateR1.campaign.records.andrePatelDisappearedOnLotC, true)
  assert.notEqual(stateR1.campaign.records.andrePatelJoinedTheInvestigators, true)
})

test('致命电影：分支 2 丛林片场《被遗忘的岛屿》完整流程（3 道具选分支 → 72037 → 72038 → R3）', () => {
  const state = startFilmFatale('film-jungle')
  state.investigators[0].clues = 3
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  // 第 3 件道具入胜利区后，在 checkObjectives / 推进时加入 "0" 标记并选择将巨蛇之杖放一边 → 进入丛林片场
  answerAll(state, choice => (choice.source === 'filmFataleSelectBranch' ? STAFF_OF_THE_SERPENT_CODE : null))
  if (state.acts[state.actIndex].code === '72004') {
    tickObjectives(state, choice => (choice.source === 'filmFataleSelectBranch' ? STAFF_OF_THE_SERPENT_CODE : null))
  }

  assert.equal(state.scenarioFlags.filmFatale.featureFilm, 'forgottenIsland')
  assert.equal(state.chaosBag.filter(token => token === '0').length, 3, '3 件道具全入胜利区：混乱袋额外加 1 枚 0（2→3）')
  assert.equal(state.chaosBag.filter(token => token === 'elderthing').length, 2, '丛林片场加入 2 枚古神标记')
  assert.equal(state.acts[state.actIndex].code, '72037', '进入幕 2a 被遗忘的岛屿')
  assert.equal(state.acts[2].code, '72038', '幕 3a 摧毁源头已装入')
  assert.equal(state.investigators[0].location, 'jungleSet')
  assert.deepEqual(
    state.locations.map(loc => loc.id).sort(),
    ['easternRidge', 'jungleRiver', 'jungleSet', 'ruinsOfTheSerpentKing', 'tarPit', 'westernRidge'],
  )
  assert.equal(state.scenarioFlags.filmFatale.ruinsSeals, 4, '巨蛇王遗迹初始 4 枚封印')
  assert.ok(state.enemies.some(enemy => enemy.code === '72044' && enemy.location === 'jungleRiver'), '异特龙生成于丛林河')
  assert.equal(state.scenarioFlags.filmFatale.reelDeck.length, 13, '胶片牌库 = 太空 6 + 哥特 7 = 13 张')
  assert.ok(chapter.behavior.investigatorEntryError(state, { id: 'ruinsOfTheSerpentKing' }, state.investigators[0]), '有封印时不能进入巨蛇王遗迹')

  // 在丛林地点转移 4 枚封印 → 异特龙翻面为 72044b 且解除遗迹封印
  state.investigators[0].location = 'westernRidge'
  state.investigators[0].clues = 4
  for (let i = 0; i < 4; i += 1) {
    move(state, { action: 'scenarioAction', rule: 'filmMoveSeal', locationId: 'westernRidge' })
  }
  assert.equal(state.scenarioFlags.filmFatale.ruinsSeals, 0)
  assert.equal(chapter.behavior.investigatorEntryError(state, { id: 'ruinsOfTheSerpentKing' }, state.investigators[0]), null)
  assert.ok(state.enemies.some(enemy => enemy.code === '72044b'), '4 枚封印令异特龙翻面为横冲直撞的掠食者')

  // 夺得巨蛇之杖并返回丛林布景 → 推进幕 2b 返回模糊中央片场
  state.scenarioFlags.filmFatale.staffControlled = true
  state.investigators[0].assets.push({ id: '72006-story', code: STAFF_OF_THE_SERPENT_CODE, originalCode: STAFF_OF_THE_SERPENT_CODE, name: '巨蛇之杖', health: 6, damage: 0 })
  state.investigators[0].location = 'jungleSet'
  tickObjectives(state)
  assert.equal(state.acts[state.actIndex].code, '72038', '进入幕 3a 摧毁源头')
  assert.equal(state.locations.find(loc => loc.id === 'centralLot')?.code, '72008b')
  assert.ok(state.enemies.some(enemy => enemy.code === '72044b' && enemy.location === 'centralLot'), '异特龙（横冲直撞）在中央片场')

  // 巨蛇之杖累积 6 点伤害被击败 → 结局 3
  const staff = state.investigators[0].assets.find(asset => asset.code === STAFF_OF_THE_SERPENT_CODE)
  staff.damage = 6
  tickObjectives(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution3')
  assert.equal(state.campaign.records.featureFilm, 'forgottenIsland')
  assert.equal(state.campaign.records.forgottenIslandCompleted, true)
  assert.deepEqual(state.campaign.records.earnedRelicProps, [STAFF_OF_THE_SERPENT_CODE])

  // 杀青奖励节点：选择安德烈·帕特尔加入牌组
  move(state, { action: 'hubContinue' })
  answerUntilCampaignBranch(state)
  const optionIds = state.pendingChoice.options.map(opt => opt.id).sort()
  assert.deepEqual(optionIds, ['addAndrePatel', 'addStaffOfTheSerpent', 'continue'])
  answerAll(state, choice => (choice.options.some(opt => opt.id === 'addAndrePatel') ? 'addAndrePatel' : null))
  assert.equal(state.uiState, 'campaignResult')
  assert.ok(state.campaign.investigators[0].deck.includes(ANDRE_PATEL_CODE), '安德烈·帕特尔加入战役牌组')
})

test('致命电影：分支 3 哥特片场《可憎的伯爵夫人》完整流程（72048 → 72049 → R4）', () => {
  const state = startFilmFatale('film-gothic')
  state.scenarioFlags.filmFatale.propsBeneathCentralLot = [
    HELIOS_TELESCOPE_CODE, STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE,
  ]
  state.investigators[0].clues = 2
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmAdvanceAct1', locationId: 'centralLot' })
  answerAll(state)

  assert.equal(state.scenarioFlags.filmFatale.featureFilm, 'abominableContessa')
  assert.equal(state.acts[state.actIndex].code, '72048', '进入幕 2a 可憎的伯爵夫人')
  assert.equal(state.acts[2].code, '72049', '幕 3a 血浴已装入')
  assert.equal(state.investigators[0].location, 'gothicSet')
  assert.deepEqual(
    state.locations.map(loc => loc.id).sort(),
    ['castleHallways', 'catacombs', 'clockTower', 'gothicSet', 'moonlitGarden', 'throneOfBlood'],
  )
  assert.ok(state.enemies.some(enemy => enemy.code === '72055' && enemy.location === 'throneOfBlood'), '伯爵夫人在鲜血王座')
  assert.equal(state.chaosBag.filter(token => token === 'cultist').length, 2, '哥特片场加入 2 枚异教徒标记')
  assert.equal(state.scenarioFlags.filmFatale.reelDeck.length, 13, '胶片牌库 = 太空 6 + 丛林 7 = 13 张')

  // 幕 2 规则：已横置敌人不能受伤；未解锁前不能进鲜血王座
  assert.equal(chapter.behavior.enemyDamageAllowed(state, { code: '72056', exhausted: true }), false)
  assert.ok(chapter.behavior.investigatorEntryError(state, { id: 'throneOfBlood' }, state.investigators[0]))

  // 哥特布景花费 4 线索解锁鲜血王座 → 受诅咒的斗篷附属到伯爵夫人
  state.investigators[0].clues = 4
  move(state, { action: 'scenarioAction', rule: 'filmUnlockThrone', locationId: 'gothicSet' })
  assert.equal(state.scenarioFlags.filmFatale.throneUnlocked, true)
  assert.equal(state.scenarioFlags.filmFatale.capeAttachedToContessa, true)

  // 对伯爵夫人造成 6 次伤害 → 斗篷（4 + 2*1 = 6 生命）每次吸收 1 点直至被击败进入胜利区
  const contessa = state.enemies.find(enemy => enemy.code === '72055')
  for (let hit = 0; hit < 6; hit += 1) {
    const remaining = chapter.behavior.enemyDamageAmount(state, contessa, 2, { info: () => {} })
    assert.equal(remaining, 1, '斗篷吸收其中 1 点伤害')
  }
  assert.equal(state.scenarioFlags.filmFatale.capeInVictory, true)
  assert.ok(state.victoryDisplay.some(item => item.code === ACCURSED_CAPE_CODE))

  // 推进幕 2b → 返回中央片场（模糊），愤怒的伯爵夫人（72055b）现身
  tickObjectives(state)
  assert.equal(state.acts[state.actIndex].code, '72049', '进入幕 3a 血浴')
  assert.equal(state.locations.find(loc => loc.id === 'centralLot')?.code, '72008b')
  assert.ok(state.enemies.some(enemy => enemy.code === '72055b' && enemy.location === 'centralLot'), '伯爵夫人（愤怒）现身中央片场')

  // 击败愤怒的伯爵夫人 → 结局 4 + 领取受诅咒的斗篷
  state.enemies = state.enemies.filter(enemy => enemy.code !== '72055b')
  tickObjectives(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution4')
  assert.equal(state.campaign.records.featureFilm, 'abominableContessa')
  assert.equal(state.campaign.records.abominableContessaCompleted, true)
  assert.deepEqual(state.campaign.records.earnedRelicProps, [ACCURSED_CAPE_CODE])

  move(state, { action: 'hubContinue' })
  answerUntilCampaignBranch(state)
  assert.deepEqual(
    state.pendingChoice.options.map(opt => opt.id).sort(),
    ['addAccursedCape', 'addAndrePatel', 'continue'],
  )
  answerAll(state, choice => (choice.options.some(opt => opt.id === 'addAccursedCape') ? 'addAccursedCape' : null))
  assert.equal(state.uiState, 'campaignResult')
  assert.ok(state.campaign.investigators[0].deck.includes(ACCURSED_CAPE_CODE))
})

test('致命电影：混乱标记取值、恐龙反击与密谋 1/2 结算', () => {
  const inv = { seat: 0, name: '测试员', location: 'centralLot', damage: 0, horror: 0, clues: 0 }
  const base = {
    difficulty: 'standard',
    numInvestigators: 1,
    agendaIndex: 0,
    agendas: [{ code: '72002' }, { code: '72003' }],
    investigators: [inv],
    enemies: [],
    scenarioFlags: { filmFatale: { setup: true } },
  }
  const hard = { ...base, difficulty: 'hard' }

  // Skull: -(agenda + 1) 标准 / -(agenda + 2) 困难
  assert.equal(chapter.behavior.resolveChaosToken(base, inv, 'skull').delta, -2)
  assert.equal(chapter.behavior.resolveChaosToken({ ...base, agendaIndex: 1 }, inv, 'skull').delta, -3)
  assert.equal(chapter.behavior.resolveChaosToken(hard, inv, 'skull').delta, -3)
  assert.equal(chapter.behavior.resolveChaosToken({ ...hard, agendaIndex: 1 }, inv, 'skull').delta, -4)

  // Cultist: -3/-4，有 Monster 改为 -5/-6
  assert.equal(chapter.behavior.resolveChaosToken(base, inv, 'cultist').delta, -3)
  assert.equal(chapter.behavior.resolveChaosToken(hard, inv, 'cultist').delta, -4)
  const withMonster = { ...base, enemies: [{ id: 'm1', code: '72023', location: 'centralLot', traits: ['Monster', 'Geist'] }] }
  assert.equal(chapter.behavior.resolveChaosToken(withMonster, inv, 'cultist').delta, -5)
  assert.equal(chapter.behavior.resolveChaosToken({ ...withMonster, difficulty: 'hard' }, inv, 'cultist').delta, -6)

  // Tablet: -3/-4，有 Saturnite 再揭示 1 枚
  assert.deepEqual(chapter.behavior.resolveChaosToken(base, inv, 'tablet'), { delta: -3, drawAnother: false })
  const withSaturnite = { ...base, enemies: [{ id: 's1', code: '72033', location: 'centralLot', traits: ['Monster', 'Saturnite'] }] }
  assert.deepEqual(chapter.behavior.resolveChaosToken(withSaturnite, inv, 'tablet'), { delta: -3, drawAnother: true })
  assert.deepEqual(chapter.behavior.resolveChaosToken({ ...withSaturnite, difficulty: 'hard' }, inv, 'tablet'), { delta: -4, drawAnother: true })

  // Elder Thing: -3/-4，失败且同地点有 Dinosaur → 重整并攻击
  const dino = { id: 'd1', code: '72045', name: '伤齿龙', location: 'centralLot', traits: ['Creature', 'Dinosaur'], exhausted: true, damage: 1, horror: 0 }
  const withDino = { ...base, enemies: [dino] }
  const etRes = chapter.behavior.resolveChaosToken(withDino, inv, 'elderthing')
  assert.equal(etRes.delta, -3)
  assert.equal(etRes.onFail[0].mode, 'dinosaurAttack')
  let attacked = false
  chapter.behavior.applyTokenEffect(withDino, inv, etRes.onFail[0], {
    enemyAttack: () => { attacked = true },
    info: () => {},
  })
  assert.equal(dino.exhausted, false, '恐龙敌人被重整')
  assert.equal(attacked, true, '恐龙敌人发起攻击')

  // tokenMeanings 覆盖两档四符号
  const meanings = chapter.behavior.tokenMeanings()
  for (const level of ['standard', 'hard']) {
    for (const face of ['skull', 'cultist', 'tablet', 'elderthing']) {
      assert.ok(meanings[level][face]?.text, `tokenMeanings ${level}/${face}`)
    }
  }

  // 密谋 1 背面（已过幕 1 → 记住「调查员完成了报到」→ 杀青 +1 额外经验）
  const callTimeState = startFilmFatale('film-calltime')
  callTimeState.acts = [chapter.ACT_STAGES['72004'], chapter.ACT_STAGES['72025']]
  callTimeState.actIndex = 1
  chapter.behavior.agendaReveal(callTimeState, { code: '72002' }, { info: () => {} })
  assert.equal(callTimeState.scenarioFlags.filmFatale.madeCallTime, true)
  const resOutcome = chapter.behavior.resolution(callTimeState, 'resolution2', null, { info: () => {} })
  assert.equal(resOutcome.bonus, 1, '完成报到时间获得 +1 额外经验')

  // 密谋 2 背面 → 全员受 1 点精神创伤并被击败 → noResolution
  let finishedKey = null
  chapter.behavior.agendaReveal(callTimeState, { code: '72003' }, {
    info: () => {},
    finish: key => { finishedKey = key },
  })
  assert.equal(finishedKey, 'noResolution')
  assert.equal(callTimeState.investigators[0].defeated, true)
  assert.equal(callTimeState.investigators[0].mentalTrauma, 1)
})

test('致命电影：JSON 存读档往返（片场分支/幕牌库/胶片牌库/进度）', () => {
  const state = startFilmFatale('film-save')
  state.scenarioFlags.filmFatale.propsBeneathCentralLot = [
    STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE, HELIOS_TELESCOPE_CODE,
  ]
  state.investigators[0].clues = 2
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmInvestigateProp', locationId: 'centralLot' })
  move(state, { action: 'scenarioAction', rule: 'filmAdvanceAct1', locationId: 'centralLot' })
  answerAll(state)

  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(restored.scenario.id, 'filmFatale')
  assert.equal(restored.scenarioFlags.filmFatale.featureFilm, 'cosmicJourney')
  assert.equal(restored.scenarioFlags.filmFatale.reelDeck.length, 14)
  assert.equal(restored.acts[restored.actIndex].code, '72025')
  assert.deepEqual(
    restored.locations.map(loc => loc.id).sort(),
    state.locations.map(loc => loc.id).sort(),
  )
  const summary = chapter.behavior.scenarioSummary(restored)
  assert.equal(summary.featureFilm, 'cosmicJourney')
  assert.equal(summary.act, '72025')
  assert.equal(summary.reelDeckCount, 14)
  assert.equal(summary.andreControlled, true)
  // 恢复后的纯 JSON 状态可继续运行行为钩子
  assert.equal(chapter.behavior.checkObjectives(restored, { info: () => {} }), false, '碎片未满 3 不推进幕 2')
})

test('致命电影：双语冒险指南结构校验（buildAuthoredScenarioGuide）', () => {
  const source = JSON.parse(readFileSync(new URL('../content/scenario-guide-sources/filmFatale.json', import.meta.url), 'utf8'))
  assert.equal(source.id, 'filmFatale')
  assert.equal(source.campaignId, 'filmFatale')
  const guide = buildAuthoredScenarioGuide(chapter.manifest, source)
  assert.deepEqual(Object.keys(guide.locales).sort(), ['en', 'zh'])
  for (const lang of ['en', 'zh']) {
    const sections = guide.locales[lang]
    assert.ok(sections.intro.length >= 1)
    assert.ok(sections.setup.length >= 5)
    assert.ok(sections.specialRules.length >= 3)
    assert.ok(sections.story.length >= 1)
    assert.ok(sections.resolutions.length >= chapter.manifest.resolutionIds.length)
    assert.equal(sections.resolutions[0].id, chapter.manifest.resolutionIds[0])
    const allTexts = Object.values(sections).flatMap(blocks => blocks.flatMap(block => [
      block.text, block.title,
      ...(block.children || []).flatMap(child => [child.text, child.title]),
    ])).filter(Boolean)
    for (const line of allTexts) {
      assert.doesNotMatch(line, /<\/?[a-z][^>]*>/i, `${lang} 不得残留 HTML`)
      assert.doesNotMatch(line, /@:[\w.]+/, `${lang} 不得残留未展开标记`)
      if (lang === 'zh') {
        assert.doesNotMatch(line, /[A-Za-z]+(?:\s+[A-Za-z]+){2,}/, `中文指南不得残留 3 个以上连续英文单词：${line}`)
      }
    }
  }
  assert.deepEqual(
    guide.locales.zh.resolutions.map(block => block.id).sort(),
    guide.locales.en.resolutions.map(block => block.id).sort(),
  )
})
