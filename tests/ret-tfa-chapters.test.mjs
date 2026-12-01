// 「重返失落的时代」（Return to The Forgotten Age · 战役 53 · 10 章）真实引擎专项验收。
//
// 验收覆盖：
//   A. 战役与 10 章清单注册校验（含 rttfaCampaign / rttfaPlayer 临时注册与 assertLaunchable）；
//   B. 10 章全部可建局、开局布置、合法行动校验与遭遇组替换确认；
//   C. 新版探索规则（探索牌库初始纯地点不含诡计；真实引擎探索成功后从遭遇牌库顶洗入 1 张到探索牌库）；
//   D. 10 章各自的重返新地点、新幕/双面卡、新敌人/诡计与 53037 薇达·惠茨利条目校验；
//   E. 10 章结局写入战役记录全部落在 recordSchema 内；
//   F. JSON 存读档往返（migrateState + 相同行动重放一致）；
//   G. 10 份双语自有冒险指南 buildAuthoredScenarioGuide 校验（结局覆盖 + 中文无 3 词以上连续英文）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ALL_CARDS } from '../src/cards/cards-data.js'
import { CONTENT_SCHEMA_VERSION } from '../content/schema.js'
import { contentRegistry, registerContentBundle } from '../content/registered.js'
import { encounterGroupId } from '../content/packs/returnCampaign/manifests.js'
import { manifest as campaign } from '../content/campaigns/returnToTheForgottenAge/manifest.js'
import * as untamedWilds from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTheUntamedWilds/index.js'
import * as doomOfEztli from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTheDoomOfEztli/index.js'
import * as threadsOfFate from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToThreadsOfFate/index.js'
import * as boundaryBeyond from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTheBoundaryBeyond/index.js'
import * as eldersPart1 from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToHeartOfTheEldersPart1/index.js'
import * as eldersPart2 from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToHeartOfTheEldersPart2/index.js'
import * as cityOfArchives from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTheCityOfArchives/index.js'
import * as depthsOfYoth from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTheDepthsOfYoth/index.js'
import * as shatteredAeons from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToShatteredAeons/index.js'
import * as turnBackTime from '../content/campaigns/returnToTheForgottenAge/scenarios/returnToTurnBackTime/index.js'
import vedaEntry from '../src/cards/encounter-entries/returnToTheForgottenAge/returnToThreadsOfFate/53037.js'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'
import { applyMove, createGameState, decisionSeat, legalMoves, startScenario, validateMove } from '../src/engine/engine.js'
import { migrateState } from '../src/engine/save-migration.js'
import { settle } from './core-fixture.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const entries = {
  returnToTheUntamedWilds: untamedWilds,
  returnToTheDoomOfEztli: doomOfEztli,
  returnToThreadsOfFate: threadsOfFate,
  returnToTheBoundaryBeyond: boundaryBeyond,
  returnToHeartOfTheEldersPart1: eldersPart1,
  returnToHeartOfTheEldersPart2: eldersPart2,
  returnToTheCityOfArchives: cityOfArchives,
  returnToTheDepthsOfYoth: depthsOfYoth,
  returnToShatteredAeons: shatteredAeons,
  returnToTurnBackTime: turnBackTime,
}

// 若 rttfaCampaign / rttfaPlayer / returnToTheForgottenAge 尚未在组合根静态注册，
// 按测试约束在开头通过 registerContentBundle 临时注册。
function ensureReturnTfaRegistered() {
  const packsToAdd = []
  const PLAYER_CODES = new Set(Array.from({ length: 15 }, (_, i) => String(53001 + i)))
  const encounterTypes = new Set(['enemy', 'treachery'])
  if (!contentRegistry.getPack('rttfaCampaign')) {
    const catalog = Object.values(ALL_CARDS)
      .filter(card => card.pack === 'rttfa' && !PLAYER_CODES.has(card.code))
      .sort((a, b) => a.code.localeCompare(b.code))
    packsToAdd.push({
      schemaVersion: CONTENT_SCHEMA_VERSION,
      id: 'rttfaCampaign',
      name: '重返失落的时代 · 战役内容',
      contentVersion: '1.0.0',
      minRulesVersion: 'n6.0',
      status: 'playable',
      dependencies: ['core', 'tfaCampaign'],
      cardRanges: [{ from: '53016', to: '53080' }, { from: '53029b', to: '53046b' }],
      cards: catalog.map(card => ({
        code: card.code,
        name: card.nameZh || card.name,
        type: encounterTypes.has(card.type) ? 'encounter' : 'other',
        cataloged: true,
        imageAvailable: Boolean(card.imagesrc),
        rulesImplemented: false,
        deckbuilding: false,
      })),
      encounterGroupIds: [...new Set(catalog.filter(card => card.encounterCode)
        .map(card => encounterGroupId(card.encounterCode)))].sort(),
      behaviorIds: [],
    })
  }
  if (!contentRegistry.getPack('rttfaPlayer')) {
    packsToAdd.push({
      schemaVersion: CONTENT_SCHEMA_VERSION,
      id: 'rttfaPlayer',
      name: '重返失落的时代 · 玩家卡',
      contentVersion: '1.0.0',
      minRulesVersion: 'n6.0',
      status: 'playable',
      dependencies: ['core'],
      cardRanges: [{ from: '53001', to: '53015' }],
      cards: Object.values(ALL_CARDS)
        .filter(card => PLAYER_CODES.has(card.code))
        .sort((a, b) => a.code.localeCompare(b.code))
        .map(card => ({
          code: card.code,
          name: card.nameZh || card.name,
          type: 'player',
          cataloged: true,
          imageAvailable: Boolean(card.imagesrc),
          rulesImplemented: true,
          deckbuilding: true,
        })),
      encounterGroupIds: [],
      behaviorIds: [],
    })
  }
  const campaignsToAdd = contentRegistry.getCampaign(campaign.id) ? [] : [campaign]
  const registeredScenarioIds = new Set(contentRegistry.listScenarios().map(s => s.id))
  const scenariosToAdd = Object.values(entries).filter(mod => !registeredScenarioIds.has(mod.manifest.id))
  if (packsToAdd.length || campaignsToAdd.length || scenariosToAdd.length) {
    registerContentBundle({
      packs: packsToAdd,
      campaigns: campaignsToAdd,
      scenarios: scenariosToAdd,
    })
  }
}

ensureReturnTfaRegistered()

function startChapter(scenarioId, { seedSuffix = '' } = {}) {
  const index = campaign.scenarioIds.indexOf(scenarioId)
  assert.ok(index >= 0, `未知章节 ${scenarioId}`)
  const state = createGameState({
    campaignId: campaign.id,
    playerInvestigator: '01001',
    seed: `ret-tfa-${scenarioId}${seedSuffix}`,
    seatInvestigators: ['01001'],
  }, [{ seat: 0, role: 'human' }])
  settle(state)
  if (state.scenario?.id !== scenarioId) {
    applyMove(state, 0, { action: 'debug', kind: 'scenario', scenarioId })
    settle(state)
  }
  return state
}

const stubApi = {
  addTrauma: () => {},
  trauma: () => {},
  choose: request => request.options?.[0]?.id,
  horror: () => {},
  damage: () => {},
  info: () => {},
  clearDoom: () => {},
  spawn: () => null,
  place: () => {},
  advanceAct: () => {},
  advanceAgenda: () => {},
  storyAsset: () => null,
  giveAsset: () => {},
  grantSupplies: () => {},
  crossOffSupply: () => true,
  campaignCardChange: () => {},
  random: () => 0,
  shuffle: list => [...list],
}

const EXPECTED_REFERENCES = {
  returnToTheUntamedWilds: '53016',
  returnToTheDoomOfEztli: '53017',
  returnToThreadsOfFate: '53028',
  returnToTheBoundaryBeyond: '53038',
  returnToHeartOfTheEldersPart1: '53045',
  returnToHeartOfTheEldersPart2: '53048',
  returnToTheCityOfArchives: '53053',
  returnToTheDepthsOfYoth: '53059',
  returnToShatteredAeons: '53061',
  returnToTurnBackTime: '53066',
}

test('A. 战役与全部 10 章成功注册、可启动，参考卡与卡包/遭遇组口径一致', () => {
  assert.doesNotThrow(() => contentRegistry.assertLaunchable(campaign.id))
  assert.equal(campaign.id, 'returnToTheForgottenAge')
  assert.equal(campaign.scenarioIds.length, 10)
  assert.deepEqual(campaign.requiredPackIds, ['core', 'tfaCampaign', 'rttfaCampaign', 'rttfaPlayer'])

  const rttfaGroups = new Set(contentRegistry.getPack('rttfaCampaign').encounterGroupIds)
  for (const [id, expectedCode] of Object.entries(EXPECTED_REFERENCES)) {
    const manifest = contentRegistry.getScenario(id)
    assert.equal(manifest.referenceCode, expectedCode, `${id} 参考卡号应为 ${expectedCode}`)
    assert.ok(manifest.requiredPackIds.includes('core'))
    assert.ok(manifest.requiredPackIds.includes('tfaCampaign'))
    assert.ok(manifest.requiredPackIds.includes('rttfaCampaign'))
    const ownRttfaGroups = manifest.requiredEncounterGroupIds.filter(g => rttfaGroups.has(g))
    assert.ok(ownRttfaGroups.length >= 1, `${id} 必须声明至少 1 个 rttfaCampaign 遭遇组`)
  }
})

test('B. 全部 10 章均可真实引擎建局、布置并产出合法行动', () => {
  for (const id of campaign.scenarioIds) {
    const state = startChapter(id)
    assert.equal(state.scenario.id, id)
    assert.equal(state.status, 'playing', `${id} 开局后应处于 playing 状态`)
    assert.ok(state.locations.length >= 1, `${id} 开局应有在场地点`)
    const moves = legalMoves(state)
    assert.ok(moves.length > 0, `${id} 开局应有合法行动`)
    const seat = decisionSeat(state)
    for (const move of moves) {
      assert.equal(validateMove(state, seat, move), null, `${id} 存在非法行动：${JSON.stringify(move)}`)
    }
  }
})

test('C. 遭遇组替换校验：厄运远征 / 剧毒仇恨 / 时间猎手 / 纳克特教团进入对应章遭遇牌库', () => {
  const wilds = startChapter('returnToTheUntamedWilds')
  assert.ok(wilds.encounterDeck.includes('53074') || wilds.encounterDeck.includes('53075'), '重返荒莽密林应包含厄运远征')
  assert.ok(!wilds.encounterDeck.includes('04081'), '重返荒莽密林不应再包含原版远征（04081）')

  const eztli = startChapter('returnToTheDoomOfEztli')
  assert.ok(eztli.encounterDeck.includes('53078'), '重返埃兹特里应包含剧毒仇恨（53078）')
  assert.ok(eztli.encounterDeck.includes('53076'), '重返埃兹特里应包含时间猎手（53076）')
  assert.ok(!eztli.encounterDeck.includes('04098'), '重返埃兹特里不应包含原版伊格毒液（04098）')
  assert.ok(!eztli.encounterDeck.includes('04090'), '重返埃兹特里不应包含原版时间洪流（04090）')

  const threads = startChapter('returnToThreadsOfFate')
  assert.ok(threads.encounterDeck.includes('53071'), '重返命运之线应包含纳克特教团（53071）')
  assert.ok(!threads.encounterDeck.includes('01169'), '重返命运之线不应包含原版黑暗教团（01169）')

  const aeons = startChapter('returnToShatteredAeons')
  assert.ok(aeons.encounterDeck.includes('53076'), '重返破碎永世应包含时间猎手（53076）')
  assert.ok(aeons.encounterDeck.includes('53071'), '重返破碎永世应包含纳克特教团（53071）')
  assert.ok(aeons.encounterDeck.includes('53065'), '重返破碎永世应包含不可知的过去（53065）')
})

test('D. 新版探索规则：6 个章节探索牌库初始纯地点不含诡计，成功探索后将遭遇牌库顶 1 张洗入探索牌库', () => {
  const returnExploreChapters = [
    ['returnToTheUntamedWilds', 5],
    ['returnToTheDoomOfEztli', 7],
    ['returnToHeartOfTheEldersPart1', 7],
    ['returnToHeartOfTheEldersPart2', 5],
    ['returnToShatteredAeons', 4],
    ['returnToTurnBackTime', 7],
  ]

  for (const [id, expectedSize] of returnExploreChapters) {
    const state = startChapter(id)
    assert.equal(state.explorationDeck.length, expectedSize, `${id} 探索牌库初始应为 ${expectedSize} 张地点`)
    for (const cardId of state.explorationDeck) {
      assert.ok(state.scenario.locations[cardId], `${id} 初始探索牌库不应含非地点卡：${cardId}`)
    }
    assert.equal(state.scenarioFlags.returnExplorationRule, true, `${id} 应启用重返探索规则`)
  }

  // 在真实引擎里于《重返荒莽密林》执行一次真实 explore 行动，验证遭遇牌库顶 1 张被洗入探索牌库。
  const wilds = startChapter('returnToTheUntamedWilds')
  const beforeLocations = wilds.locations.length
  const beforeEncounterLen = wilds.encounterDeck.length
  const beforeExploreLen = wilds.explorationDeck.length
  const seat = decisionSeat(wilds)
  const exploreMove = legalMoves(wilds).find(m => m.action === 'explore')
  assert.ok(exploreMove, '重返荒莽密林开局应存在 explore 行动')
  applyMove(wilds, seat, exploreMove)
  settle(wilds)

  assert.equal(wilds.locations.length, beforeLocations + 1, '成功探索应放置 1 个新连接地点')
  assert.equal(wilds.encounterDeck.length, beforeEncounterLen - 1, '成功探索后应从遭遇牌库顶取走 1 张')
  assert.equal(wilds.explorationDeck.length, beforeExploreLen, '探索牌库应为 -1 地点 + 1 遭遇牌，总张数不变')
  assert.equal(wilds.scenarioFlags.returnExplorationShuffles, 1, '应记录 1 次重返探索洗入遭遇牌')
  const addedEncounterCards = wilds.explorationDeck.filter(code => !wilds.scenario.locations[code])
  assert.equal(addedEncounterCards.length, 1, '探索牌库中现在应恰好有 1 张从遭遇牌库洗入的非地点牌')
})

test('E. 各章核心重返内容验证（新地点、新幕、新敌人、幽嘶险境、53037 薇达·惠茨利）', () => {
  // 1. 重返埃兹特里：9 处新版地点 53019–53027、新版预示者 53018、3 张蝮蛇放一边
  const eztli = startChapter('returnToTheDoomOfEztli')
  assert.equal(eztli.locations[0].originalCode, '53019')
  assert.ok(eztli.scenarioZones.setAside.includes('53018'))
  assert.equal(eztli.scenarioZones.setAside.filter(c => c === '04078').length, 3)
  const harbMod = doomOfEztli.behavior.enemyStatModifier(eztli, { code: '53018', damageTaken: 5 }, 'fight')
  assert.equal(harbMod, 2, '53018 受伤满 5/人 时应获得 +2 攻击值')

  // 2. 重返命运之线：4 条平行幕牌库（含 g/h 线）+ 薇达·惠茨利 53037 放一边 + 条目合法
  const threads = startChapter('returnToThreadsOfFate')
  assert.equal(threads.acts.length, 4, '重返命运之线应同时存在 4 本幕牌库')
  assert.ok(threads.scenarioFlags.actDecks.gh, '应存在第四条 g/h 幕牌库')
  assert.ok(threads.scenarioZones.setAside.includes('53037'), '薇达·惠茨利（53037）应放在一边')
  assert.equal(vedaEntry.code, '53037')
  assert.equal(vedaEntry.scope, 'storyAsset')
  assert.equal(vedaEntry.scenarioPlayable, true)
  assert.deepEqual(vedaEntry.abilities[0].cost, { exhaust: true })
  threads.scenarioFlags.actDecks.gh.completed = true
  threadsOfFate.behavior.resolution(threads, 'r1', [], stubApi)
  assert.equal(threads.campaign.records.theInvestigatorsRecruitedTheHelpOfAnotherExpedition, true)
  assert.ok(threads.campaign.investigators[0].deck.includes('53037'))

  // 3. 重返界限彼端：12 张纯古代地点探索牌库，6 处现代格位从原版/53039-53044 随机选出
  const boundary = startChapter('returnToTheBoundaryBeyond')
  assert.equal(boundary.locations.length, 6)
  assert.equal(boundary.explorationDeck.length, 12)
  assert.equal(boundary.scenarioZones.removed.length, 6)
  assert.ok(boundary.scenarioZones.setAside.includes('53018'))

  // 4. 重返久远腹地（上）：场景 1a 为 53046「熟悉的图案」，鲜翎蛇族 53047 在遭遇牌库
  const p1 = startChapter('returnToHeartOfTheEldersPart1')
  assert.equal(p1.acts[0].originalCode, '53046')
  assert.ok(p1.encounterDeck.includes('53047'))

  // 5. 重返天机之城：南翼通道 53055 开局入场，53056/53057 放一边，场景 2a 为 53054「自由通行」
  const archives = startChapter('returnToTheCityOfArchives')
  assert.ok(archives.locations.some(loc => loc.originalCode === '53055'), '53055 南翼通道应开局入场')
  assert.equal(archives.acts[1].originalCode, '53054', '场景 2a 应为 53054 自由通行')
  assert.ok(archives.encounterDeck.includes('53058'), '被奴役的实验体 53058 应在遭遇牌库')

  // 6. 重返幽嘶深渊：53060 幽嘶险境洗入探索牌库且不在遭遇牌库
  const yoth = startChapter('returnToTheDepthsOfYoth')
  assert.ok(yoth.explorationDeck.includes('53060'), '53060 幽嘶险境应洗入探索牌库')
  assert.ok(!yoth.encounterDeck.includes('53060'), '53060 幽嘶险境不应留在遭遇牌库')
  assert.equal(yoth.explorationDeck.length, 6, '5 处地点 + 1 张幽嘶险境 = 6 张')

  // 7. 重返破碎永世：塞拉伊诺大图书馆在探索牌库，布宜诺斯艾利斯与极北之地放一边
  const aeons = startChapter('returnToShatteredAeons')
  assert.ok(aeons.explorationDeck.includes('greatHallOfCeleano'))
  assert.ok(aeons.scenarioZones.setAsideLocations.includes('buenosAires'))
  assert.ok(aeons.scenarioZones.setAsideLocations.includes('ultimaThule'))

  // 8. 重返时间倒流：9 处新版遗迹地点 + 53018 预示者 + 额外古神标记
  const tbt = startChapter('returnToTurnBackTime')
  assert.equal(tbt.locations[0].originalCode, '53019')
  assert.ok(tbt.scenarioZones.setAside.includes('53018'))
  assert.ok(tbt.chaosBag.filter(tok => tok === 'elderthing').length >= 2)
})

test('F. 十章结局写入的战役记录全部落在 recordSchema 内', () => {
  const RECORD_KEYS = new Set(Object.keys(campaign.recordSchema))
  // resolution4Count 是基础埃兹特里覆灭重演计数的跨关内部键。
  const ALLOWED_INTERNAL = new Set(['resolution4Count', 'lastCompletedAct'])

  for (const [id, mod] of Object.entries(entries)) {
    const resolutionKeys = Object.keys(mod.scenario.resolutions)
    assert.deepEqual(mod.manifest.resolutionIds, resolutionKeys, `${id} manifest.resolutionIds 应与 scenario.resolutions 一致`)
    for (const key of resolutionKeys) {
      const state = startChapter(id)
      const before = JSON.parse(JSON.stringify(state.campaign.records || {}))
      mod.behavior.resolution(state, key, [], stubApi)
      const after = state.campaign.records || {}
      for (const record of Object.keys(after)) {
        if (JSON.stringify(after[record]) === JSON.stringify(before[record])) continue
        assert.ok(RECORD_KEYS.has(record) || ALLOWED_INTERNAL.has(record),
          `${id}/${key} 写入了未声明的记录 ${record}`)
      }
    }
  }
})

test('G. JSON 存读档往返（migrateState）后可继续合法行动且重放状态完全一致', () => {
  for (const id of ['returnToTheUntamedWilds', 'returnToTheDoomOfEztli', 'returnToThreadsOfFate', 'returnToTheCityOfArchives', 'returnToTheDepthsOfYoth']) {
    const state = startChapter(id)
    const moves = legalMoves(state)
    assert.ok(moves.length > 0)
    const seat = decisionSeat(state)
    const restored = migrateState(JSON.parse(JSON.stringify(state)))
    if (id === 'returnToTheCityOfArchives') {
      // 伊斯人换身（04244）在局中替换了调查员卡面，migrateState 会刷新内嵌卡牌定义。
      assert.ok(restored.changes.every(c => c === '刷新内嵌卡牌定义'), `${id} 意外迁移：${restored.changes}`)
    } else {
      assert.deepEqual(restored.changes, [], `${id} 不应产生迁移差异`)
    }
    assert.deepEqual(
      legalMoves(restored.state).map(m => JSON.stringify(m)).sort(),
      moves.map(m => JSON.stringify(m)).sort(),
      `${id} 存读档后合法行动集应完全一致`,
    )
    const move = moves.find(m => m.action === 'explore')
      || moves.find(m => m.action === 'move')
      || moves.find(m => m.action === 'resource')
      || moves[0]
    applyMove(state, seat, move)
    applyMove(restored.state, seat, move)
    settle(state)
    settle(restored.state)
    assert.equal(restored.state.revision, state.revision)
    assert.deepEqual(restored.state.locations.map(l => l.id).sort(), state.locations.map(l => l.id).sort())
    assert.deepEqual(restored.state.explorationDeck, state.explorationDeck)
    assert.deepEqual(restored.state.scenarioFlags, state.scenarioFlags)
  }
})

test('H. 全部 10 份双语自有冒险指南通过 buildAuthoredScenarioGuide 校验且中文无 3 词以上连续英文', () => {
  const threeEnglishWords = /[A-Za-z]+(?:\s+[A-Za-z]+){2,}/
  for (const [id, mod] of Object.entries(entries)) {
    const file = path.join(ROOT, 'content', 'scenario-guide-sources', `${id}.json`)
    const source = JSON.parse(readFileSync(file, 'utf8'))
    const guide = buildAuthoredScenarioGuide(mod.manifest, source)
    assert.equal(guide.id, id)
    assert.equal(guide.campaignId, campaign.id)
    const zhResIds = new Set(guide.locales.zh.resolutions.map(r => r.id))
    for (const outcome of mod.manifest.resolutionIds) {
      assert.ok(zhResIds.has(outcome), `${id} 中文指南缺少结局 ${outcome}`)
    }
    const zhPayload = JSON.stringify(guide.locales.zh)
    const hit = zhPayload.match(threeEnglishWords)
    assert.equal(hit, null, `${id} 中文指南出现 3 词以上连续英文：${hit?.[0]}`)
  }
})
