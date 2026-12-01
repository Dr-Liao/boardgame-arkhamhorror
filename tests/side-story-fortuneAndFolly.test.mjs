// 独立支线《时运与愚行》（Fortune and Folly · 88001 · pack fof）真实引擎验收测试。
//
// 覆盖：
//   A. 数据形状、混乱袋（Standard/Hard 各 17 枚）、区域不重入校验（scenarioZoneReport）与奖励卡条目（88043/88044/88045）；
//   B. 第一部分独立开局（真实引擎）：7 公共区入场、7 禁区放一边、初始警戒等级 1、角色卡分配、赌桌游戏图标检定、
//      6 项筹备任务、藏匿支援、撤退写回 campaign.records（不提前发放 XP）；
//   C. Part I → Checkpoint（checkpointThePlan + checkpointChoice）→ Part II 跨章切换与完整状态继承
//      （警戒等级与降级、角色老练面升级、已完成任务、藏匿支援入手牌、休整毁灭、伊萨玛拉与现金推车入场）；
//   D. Part II 推进：进入员工通道洗入 fortunes_chosen 与生成失控阿巴兰、议程 2 推进洗入 plan_in_shambles 与生成异空间漫步者、
//      金库大门解锁 → 遗物室揭示 → 夺取时运泉源 → 幕 2→幕 3 撤离 → R1/R2/R3 结局与结局奖励（88043/88044/88045）；
//   E. 混乱标记取值（Standard/Hard 下 skull/cultist/tablet/elderthing）与 tokenMeanings；
//   F. 存档 JSON 往返（警戒等级、角色卡、筹备任务、藏匿支援、时运泉源线索）；
//   G. 中英文自有指南结构校验（buildAuthoredScenarioGuide、结局覆盖、中文无 3+ 连续英文单词）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ALL_CARDS } from '../src/cards/cards-data.js'
import { getAvailability } from '../src/deck/availability.js'
import { CONTENT_SCHEMA_VERSION } from '../content/schema.js'
import { scenarioZoneReport } from '../content/scenario-manifest.js'
import { currentContentBundle, registerContentBundle } from '../content/registered.js'
import { manifest as campaignManifest, CHAOS_BAGS } from '../content/campaigns/fortuneAndFolly/manifest.js'
import * as part1 from '../content/campaigns/fortuneAndFolly/scenarios/fortuneAndFollyPartI/index.js'
import * as part2 from '../content/campaigns/fortuneAndFolly/scenarios/fortuneAndFollyPartII/index.js'
import {
  ABARRAN_RUBY_RING_CODE, ABARRAN_UNLEASHED_CODE, CASH_CART_CODE,
  DECK_OF_POSSIBILITIES_CODE, DIMENSIONAL_SHAMBLER_CODE, ENCOUNTER_GROUPS,
  FORTUNES_CHOSEN_CODES, ISAMARA_TORCH_SINGER_CODE, PLAN_IN_SHAMBLES_DECK_CODES,
  WELLSPRING_STABLE_CODE, adjustAlarmLevel, getAlarmLevel, rememberTask,
} from '../content/campaigns/fortuneAndFolly/shared.js'
import entry88043 from '../src/cards/encounter-entries/fortuneAndFolly/_shared/fortune_and_folly/88043.js'
import entry88044 from '../src/cards/encounter-entries/fortuneAndFolly/_shared/fortune_and_folly/88044.js'
import entry88045 from '../src/cards/encounter-entries/fortuneAndFolly/_shared/fortune_and_folly/88045.js'
import { createGameState, applyMove } from '../src/engine/engine.js'
import { move, decisionSeat } from './core-fixture.mjs'
import { driveHub, players } from './side-story-harness.mjs'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

// ---------------------------------------------------------------------------
// 临时注册 fofCampaign 卡包与 fortuneAndFolly 战役（不修改共享注册表文件）
// ---------------------------------------------------------------------------
function buildFofPackManifest() {
  const encounterTypes = new Set(['enemy', 'treachery'])
  const catalog = Object.values(ALL_CARDS)
    .filter(card => card.pack === 'fof')
    .sort((a, b) => a.code.localeCompare(b.code))
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: 'fofCampaign',
    name: '时运与愚行 · 支线内容',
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
    encounterGroupIds: [...ENCOUNTER_GROUPS],
    behaviorIds: [],
  }
}

const existingBundle = currentContentBundle()
const needsPack = !existingBundle.packs.some(pack => pack.id === 'fofCampaign')
const needsCampaign = !existingBundle.campaigns.some(item => item.id === campaignManifest.id)
if (needsPack || needsCampaign) {
  registerContentBundle({
    ...(needsPack ? { packs: [buildFofPackManifest()] } : {}),
    ...(needsCampaign ? { campaigns: [campaignManifest], scenarios: [part1, part2] } : {}),
  })
}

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

function startCampaign(seed = 'fof-test', difficulty = 'standard') {
  const state = createGameState({ campaignId: 'fortuneAndFolly', campaignHub: true, difficulty, seed }, players)
  driveHub(state, { investigator: '01002' })
  return state
}

// ---------------------------------------------------------------------------
// A. 数据形状、混乱袋与卡条目校验
// ---------------------------------------------------------------------------
test('时运与愚行：战役、双章数据形状、混乱袋与区域校验', () => {
  const bundle = currentContentBundle()
  const packs = new Map(bundle.packs.map(pack => [pack.id, pack]))
  assert.ok(packs.has('fofCampaign'), 'fofCampaign 包已注册')
  assert.equal(packs.get('fofCampaign').cards.length, 89, 'fof 卡包共 89 张卡')
  assert.deepEqual(packs.get('fofCampaign').encounterGroupIds, ['fortuneAndFolly', 'fortunesChosen', 'planInShambles'])

  assert.equal(campaignManifest.id, 'fortuneAndFolly')
  assert.equal(campaignManifest.sideStory, true)
  assert.deepEqual([...campaignManifest.requiredPackIds], ['core', 'fofCampaign'])
  assert.deepEqual([...campaignManifest.scenarioIds], ['fortuneAndFollyPartI', 'fortuneAndFollyPartII'])
  assert.equal(campaignManifest.opening.experience, 3, '独立开局经验 = side-stories.json xp 3')

  // 混乱袋按 side-stories.json 88001 Standard / Hard 精确匹配
  assert.deepEqual(Object.keys(campaignManifest.chaosBags), ['standard', 'hard'])
  assert.equal(CHAOS_BAGS.standard.length, 17, 'Standard 袋 17 枚')
  assert.equal(CHAOS_BAGS.hard.length, 17, 'Hard 袋 17 枚')
  assert.equal(CHAOS_BAGS.standard.filter(t => t === '+1').length, 1)
  assert.equal(CHAOS_BAGS.standard.filter(t => t === '-5').length, 1)
  assert.equal(CHAOS_BAGS.hard.filter(t => t === '-7').length, 1)
  assert.equal(CHAOS_BAGS.hard.filter(t => t === 'skull').length, 2)

  // 流程节点校验：Part I → checkpointThePlan → checkpointChoice → Part II → heistReward → end
  assert.equal(campaignManifest.flow.start, 'fortuneAndFollyPartI')
  assert.equal(campaignManifest.flow.nodes.fortuneAndFollyPartI.next, 'checkpointThePlan')
  assert.equal(campaignManifest.flow.nodes.checkpointThePlan.type, 'checkpoint')
  assert.equal(campaignManifest.flow.nodes.checkpointChoice.type, 'choice')
  assert.equal(campaignManifest.flow.nodes.fortuneAndFollyPartII.next, 'heistReward')
  assert.equal(campaignManifest.flow.nodes.heistReward.type, 'choice')

  // 区域无重入/无超量校验
  const report1 = scenarioZoneReport(part1.scenario, part1.manifest)
  const report2 = scenarioZoneReport(part2.scenario, part2.manifest)
  assert.equal(report1.encounterCards, 24)
  assert.equal(report1.locationCount, 14)
  assert.deepEqual(report1.duplicateActiveZoneCodes, [])
  assert.equal(report2.encounterCards, 24)
  assert.equal(report2.locationCount, 14)
  assert.deepEqual(report2.duplicateActiveZoneCodes, [])

  // 符号连接图校验
  assert.ok(part1.scenario.locations.casinoFloor.connections.includes('pokerTable'))
  assert.ok(part1.scenario.locations.casinoFloor.connections.includes('slotMachines'))
  assert.ok(part2.scenario.locations.vaultDoor.connections.includes('relicRoom'))
  assert.ok(part2.scenario.locations.staffAccessHallway.connections.includes('securityOffice'))

  // 3 张关键奖励/剧情卡条目校验
  assert.equal(entry88043.code, DECK_OF_POSSIBILITIES_CODE)
  assert.equal(entry88043.scenarioPlayable, true)
  assert.equal(entry88043.flags.permanent, true)
  assert.equal(entry88044.code, ISAMARA_TORCH_SINGER_CODE)
  assert.equal(entry88044.scenarioPlayable, true)
  assert.deepEqual(entry88044.modifiers, [{ target: 'skill:willpower', amount: 1 }])
  assert.equal(entry88045.code, WELLSPRING_STABLE_CODE)
  assert.equal(entry88045.flags.scarletKey, true)
})

// ---------------------------------------------------------------------------
// B. 第一部分独立开局、警戒等级、角色卡、赌博、筹备任务与结算写入记录
// ---------------------------------------------------------------------------
test('时运与愚行：第一部分开局、警戒等级、筹备任务与结局 2 写回记录（真实引擎）', () => {
  const state = startCampaign('fof-part1')
  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'fortuneAndFollyPartI')
  assert.equal(state.investigators[0].location, 'casinoFloor')
  assert.equal(state.locations.length, 7, '第一部分 7 张公共区地点入场')
  assert.equal(state.scenarioZones.setAsideLocations.length, 7, '7 张禁区地点放一边')
  assert.equal(state.acts[state.actIndex].code, '88006')
  assert.equal(state.agendas[state.agendaIndex].code, '88002')
  assert.equal(state.agendas[state.agendaIndex].doomThreshold, 8, '议程 1 毁灭阈值固定 8')
  assert.equal(state.encounterDeck.length, 23, '24 张主遭遇牌库抽出 1 名警卫到轮盘赌桌，余 23 张')
  assert.ok(state.enemies.some(e => e.code === ABARRAN_RUBY_RING_CODE && e.location === 'highRollersTable'), '阿巴兰位于高注赌桌')
  assert.equal(getAlarmLevel(state, 0), 1, '初始警戒等级为 1')
  assert.equal(state.scenarioFlags.fof.wellspringClues, 7, '时运泉源初始 7 线索（1P）')
  assert.equal(state.scenarioFlags.fof.rolesBySeat[0].length, 2, '单人游玩自动分配 2 张角色卡')

  // 警戒等级 ≥6 令同地点赌场敌人失去冷漠，上限钳制 10、下限钳制 1
  const abarran = state.enemies.find(e => e.code === ABARRAN_RUBY_RING_CODE)
  state.investigators[0].location = 'highRollersTable'
  assert.equal(abarran.aloof, true, '警戒 1 时阿巴兰保持冷漠')
  adjustAlarmLevel(state, 0, 5)
  assert.equal(getAlarmLevel(state, 0), 6)
  assert.equal(abarran.aloof, false, '警戒达到 6 时同地点赌场敌人失去冷漠')
  adjustAlarmLevel(state, 0, 20)
  assert.equal(getAlarmLevel(state, 0), 10, '警戒上限钳制为 10')
  adjustAlarmLevel(state, 0, -7)
  assert.equal(getAlarmLevel(state, 0), 3)

  // 高注赌桌（平静之夜）无剩余线索时花费 4 资源冒充豪客并减少时运泉源线索
  const highRollers = state.locations.find(loc => loc.id === 'highRollersTable')
  highRollers.clues = 0
  state.investigators[0].resources = 12
  const beforeWellspring = state.scenarioFlags.fof.wellspringClues
  const okHighRollers = part1.behavior.performAction(state, state.investigators[0], { rule: 'fofPlayHighRollers' })
  assert.equal(okHighRollers, true)
  assert.ok(state.scenarioFlags.fof.completedTasks.includes('impersonatedAHighRoller'), '记住冒充豪客')
  assert.ok(state.scenarioFlags.fof.wellspringClues < beforeWellspring, '触发赌桌后时运泉源线索减少')

  // 完成额外筹备任务并藏匿支援于赌场大厅
  rememberTask(state, 'foundAVent')
  rememberTask(state, 'convincedIsamaraToParticipateInTheHeist')
  rememberTask(state, 'obtainedAnEmployeeUniform')
  state.investigators[0].location = 'casinoFloor'
  state.investigators[0].clues = 2
  state.investigators[0].resources = 10 // 达到 10×1P 触发 cleanedOutTheHouse
  const handAsset = state.investigators[0].hand.find(code => ALL_CARDS[code]?.type === 'asset')
  if (handAsset) {
    part1.behavior.performAction(state, state.investigators[0], { rule: 'fofStashAsset', cardCode: handAsset })
  }

  // 在赌场大厅撤退 → 幕 1 推进 → 结局 2，写回战役记录
  move(state, { action: 'resign' })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution2')
  assert.equal(state.campaign.records.partICompleted, true)
  assert.equal(state.campaign.records.alarmLevel, 3)
  assert.equal(state.campaign.records.foundAVent, true)
  assert.equal(state.campaign.records.impersonatedAHighRoller, true)
  assert.equal(state.campaign.records.convincedIsamaraToParticipateInTheHeist, true)
  assert.equal(state.campaign.records.obtainedAnEmployeeUniform, true)
  assert.equal(state.campaign.records.cleanedOutTheHouse, true)
  assert.equal(state.campaign.records.stakeoutClues, 2, '撤退线索转移至事前准备故事卡')
  assert.equal(state.campaign.records.wellspringClues, state.scenarioFlags.fof.wellspringClues)
  assert.equal(state.campaign.investigators[0].earnedXp, 3, '第一部分结束不额外发放经验（仍为开局 3 XP）')
})

// ---------------------------------------------------------------------------
// C. Part I → Checkpoint → Part II 跨章切换与状态继承（真实引擎）
// ---------------------------------------------------------------------------
test('时运与愚行：Part I → Checkpoint → Part II 状态完整继承（真实引擎）', () => {
  const state = startCampaign('fof-checkpoint')
  // 模拟第一部分结束状态：警戒 4、高伤害恐惧（触发休整毁灭）、完成多项筹备、藏匿 1 张支援
  adjustAlarmLevel(state, 0, 3) // alarm = 4
  rememberTask(state, 'foundAVent')
  rememberTask(state, 'impersonatedAHighRoller')
  rememberTask(state, 'convincedIsamaraToParticipateInTheHeist')
  rememberTask(state, 'obtainedAnEmployeeUniform')
  state.investigators[0].damage = 4
  state.investigators[0].horror = 2 // 4 + 2 = 6 → investigatorsNeedTimeToRest
  state.investigators[0].resources = 10 // cleanedOutTheHouse
  state.investigators[0].clues = 2
  const stashCode = '01016'
  state.scenarioFlags.fof.stash = [`0:${stashCode}`]
  state.scenarioFlags.fof.wellspringClues = 4

  // 撤退完成第一部分
  move(state, { action: 'resign' })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.campaign.records.investigatorsNeedTimeToRest, true)

  // 进入 Checkpoint 关间节点（不能升级牌组）
  move(state, { action: 'hubContinue' })
  assert.equal(state.uiState, 'interlude')
  assert.equal(state.campaign.flowStage, 'checkpoint')
  assert.equal(state.campaign.upgradesAllowed, false, '检查点之间不允许花费经验升级牌组')
  assert.equal(state.campaign.records.checkpointResolved, true)

  // 完成检查点确认 → 进入 checkpointChoice → 选择将「万人迷」升级为老练面（88028b）
  move(state, { action: 'hubDoneSeat' })
  answerUntilCampaignBranch(state)
  assert.ok(state.pendingChoice, '检查点分支选择出现')
  const choiceOptions = state.pendingChoice.options.map(option => option.id)
  assert.ok(choiceOptions.includes('reduceAlarm'), '有线索时可选降低警戒')
  assert.ok(choiceOptions.includes('practiceFace'), '控制万人迷时可选升级老练面')
  answerAll(state, choice => (choice.options.some(o => o.id === 'practiceFace') ? 'practiceFace' : null))

  // 落到第二部分准备界面并启动 Part II
  assert.equal(state.uiState, 'scenarioSetup')
  assert.equal(state.hubSelectedScenarioId, 'fortuneAndFollyPartII')
  move(state, { action: 'hubBeginScenario' })
  answerAll(state)

  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'fortuneAndFollyPartII')
  assert.equal(state.locations.length, 14, '第二部分 14 张地点全部入场')
  assert.equal(state.locations.find(l => l.id === 'casinoFloor').code, '88009b', '公共区使用繁忙之夜面')
  assert.equal(state.locations.find(l => l.id === 'vaultDoor').revealed, false, '禁区地点初始未揭示')
  assert.equal(state.acts[state.actIndex].code, '88007', '从幕 2（好戏上场）开始')
  assert.equal(state.agendas[state.agendaIndex].code, '88003', '从议程 2（掀开底牌）开始')
  assert.equal(state.doom, 1, 'investigatorsNeedTimeToRest 令议程 2a 初始带 1 毁灭')

  const fof = state.scenarioFlags.fof
  assert.equal(fof.playedPartI, true)
  assert.equal(getAlarmLevel(state, 0), 4, '继承第一部分警戒等级 4')
  assert.ok(fof.rolesBySeat[0].includes('88028b'), '继承检查点升级的老练面万人迷（88028b）')
  assert.equal(fof.wellspringClues, 4, '继承时运泉源剩余 4 线索')
  assert.equal(fof.isamaraInPlay, true, '说服伊萨玛拉 → 88032b 入场于赌场交谊厅')
  assert.equal(fof.cashCartInPlay, true, '赢空庄家 → 现金推车 88033 入场于高注赌桌')
  assert.ok(state.investigators[0].hand.includes(stashCode), '藏匿支援加入第二部分起始手牌')
})

// ---------------------------------------------------------------------------
// D. Part II 幕推进、遭遇组洗入、金库/遗物室、R1 结局与结局奖励（88043/88044/88045）
// ---------------------------------------------------------------------------
test('时运与愚行：Part II 遭遇组洗入、金库遗物室、结局 1 与奖励领取（真实引擎）', () => {
  const state = startCampaign('fof-part2-full')
  rememberTask(state, 'foundAVent')
  rememberTask(state, 'impersonatedAHighRoller')
  rememberTask(state, 'convincedIsamaraToParticipateInTheHeist')
  rememberTask(state, 'obtainedAnEmployeeUniform')
  state.investigators[0].clues = 1
  move(state, { action: 'resign' })
  answerAll(state)
  move(state, { action: 'hubContinue' })
  move(state, { action: 'hubDoneSeat' })
  answerAll(state, choice => (choice.options.some(o => o.id === 'reduceAlarm') ? 'reduceAlarm' : null))
  move(state, { action: 'hubBeginScenario' })
  answerAll(state)

  // 1. 开启通风口进入员工禁区 → 揭示员工通道 → 生成失控阿巴兰并洗入 fortunes_chosen（4 张）
  state.investigators[0].location = 'casinoLounge'
  state.investigators[0].clues = 2
  assert.equal(part2.behavior.performAction(state, state.investigators[0], { rule: 'fofOpenVent' }), true)
  assert.equal(state.investigators[0].location, 'guardRoom')
  assert.ok(state.enemies.some(e => e.code === ABARRAN_UNLEASHED_CODE && e.location === 'ownersOffice'), '失控的阿巴兰生成于老板办公室')
  for (const code of FORTUNES_CHOSEN_CODES) {
    assert.ok(state.encounterDeck.includes(code), `时运选民遭遇卡 ${code} 已洗入遭遇牌库`)
  }

  // 2. 议程 2 推进 → 轮盘赌桌生成异空间漫步者并洗入 plan_in_shambles（12 张）
  const agendaStub = { info: () => {}, shuffle: list => [...list] }
  part2.behavior.agendaReveal(state, { code: '88003' }, agendaStub)
  assert.ok(state.enemies.some(e => e.code === DIMENSIONAL_SHAMBLER_CODE && e.location === 'rouletteWheel'), '异空间漫步者生成于轮盘赌桌')
  for (const code of PLAN_IN_SHAMBLES_DECK_CODES) {
    assert.ok(state.encounterDeck.includes(code), `计划泡汤遭遇卡 ${code} 已洗入遭遇牌库`)
  }

  // 3. 议程 3 推进 → 激活随机「时运不济」故事卡（88025–88027）
  part2.behavior.agendaReveal(state, { code: '88004' }, agendaStub)
  assert.ok(['88025', '88026', '88027'].includes(state.scenarioFlags.fof.activeDisfavor), '已触发时运不济故事卡')

  // 4. 完成 6 项劫案任务（满足金库 ≥4、伊萨玛拉 ≥5、命运牌库 ≥6）
  rememberTask(state, 'wonACultistMedallion')
  rememberTask(state, 'observedTheStaff')
  rememberTask(state, 'foundAbarransSigil')
  rememberTask(state, 'obtainedASchematic')
  rememberTask(state, 'impersonatedAGuard')
  rememberTask(state, 'deliveredADecoyPackage')

  // 5. 解锁金库大门 → 揭示遗物室（将时运泉源线索移至遗物室）→ 清空线索夺取时运泉源 → 幕 2 推进至幕 3
  state.investigators[0].location = 'ownersOffice'
  assert.equal(part2.behavior.performAction(state, state.investigators[0], { rule: 'fofEnterVaultDoor' }), true)
  assert.equal(state.investigators[0].location, 'vaultDoor')

  state.investigators[0].clues = 4
  const cluesBeforeReveal = state.scenarioFlags.fof.wellspringClues
  assert.equal(part2.behavior.performAction(state, state.investigators[0], { rule: 'fofUnlockRelicRoom' }), true)
  const relicRoom = state.locations.find(loc => loc.id === 'relicRoom')
  assert.equal(relicRoom.revealed, true, '遗物室已揭示')
  assert.equal(state.scenarioFlags.fof.wellspringClues, 0, '时运泉源上的线索已全部移至遗物室')
  assert.ok(relicRoom.clues >= cluesBeforeReveal)

  // 清空遗物室线索并夺取时运泉源，推进幕 2 → 幕 3
  state.investigators[0].location = 'relicRoom'
  relicRoom.clues = 0
  assert.equal(part2.behavior.performAction(state, state.investigators[0], { rule: 'fofTakeWellspring' }), true)
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.actIndex, 1, '夺取时运泉源后推进至幕 3（出口）')
  assert.equal(state.acts[state.actIndex].code, '88008')
  assert.equal(state.enemies.find(e => e.code === ABARRAN_UNLEASHED_CODE).location, 'relicRoom', '幕 2 背面失控阿巴兰冲入遗物室')
  assert.equal(state.scenarioFlags.fof.exitPhase, true)

  // 携带时运泉源返回赌场大厅撤退 → 幕 3 推进 → 结局 1
  state.investigators[0].location = 'casinoFloor'
  move(state, { action: 'resign' })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution1')
  assert.equal(state.campaign.records.stoleTheWellspringOfFortune, true)
  assert.equal(state.campaign.records.heistTasksCompleted, 6)
  assert.equal(state.campaign.records.isamaraInPlayAtEnd, true)

  // 结局奖励选择节点：同时领取 88043（命运牌库）、88044（伊萨玛拉）与 88045（时运泉源）
  move(state, { action: 'hubContinue' })
  answerUntilCampaignBranch(state)
  assert.ok(state.pendingChoice, '进入结局奖励选择节点')
  const rewardIds = state.pendingChoice.options.map(option => option.id)
  assert.ok(rewardIds.includes('claimAllRewards'))
  assert.ok(rewardIds.includes('addDeckOfPossibilities'))
  assert.ok(rewardIds.includes('addIsamaraTorchSinger'))
  assert.ok(rewardIds.includes('claimWellspringOfFortune'))
  answerAll(state, choice => (choice.options.some(o => o.id === 'claimAllRewards') ? 'claimAllRewards' : null))
  assert.equal(state.uiState, 'campaignResult', '支线正常结束')
  const deck = state.campaign.investigators[0].deck
  assert.ok(deck.includes(DECK_OF_POSSIBILITIES_CODE), '命运牌库 88043 加入牌组')
  assert.ok(deck.includes(ISAMARA_TORCH_SINGER_CODE), '伊萨玛拉 88044 加入牌组')
  assert.ok(deck.includes(WELLSPRING_STABLE_CODE), '时运泉源 88045 加入牌组')
  assert.equal(state.campaign.records.wellspringBearer, 'seat:0')
})

test('时运与愚行：Part II 结局 2（未携泉源撤退）与结局 3（议程 4 耗尽）', () => {
  // 结局 2：未取得时运泉源直接撤退
  const s2 = startCampaign('fof-r2')
  move(s2, { action: 'resign' })
  answerAll(s2)
  move(s2, { action: 'hubContinue' })
  move(s2, { action: 'hubDoneSeat' })
  answerAll(s2)
  move(s2, { action: 'hubBeginScenario' })
  answerAll(s2)
  move(s2, { action: 'resign' })
  answerAll(s2)
  assert.equal(s2.uiState, 'scenarioResult')
  assert.equal(s2.resolution, 'resolution2')
  assert.equal(s2.campaign.records.escapedWithoutWellspring, true)
  assert.equal(s2.campaign.records.fortunesChosenBoundWithBadLuck, true)

  // 结局 3：议程 4 背面触发
  const stub3 = { finishKey: null, info: () => {}, addTrauma: () => {}, finish: key => { stub3.finishKey = key } }
  part2.behavior.agendaReveal({ investigators: [{ seat: 0, resigned: false, defeated: false }], scenarioFlags: { fof: {} } }, { code: '88005' }, stub3)
  assert.equal(stub3.finishKey, 'resolution3')
})

// ---------------------------------------------------------------------------
// E. 混乱标记取值与 tokenMeanings
// ---------------------------------------------------------------------------
test('时运与愚行：混乱标记取值（Standard/Hard）与 tokenMeanings', () => {
  const base = {
    difficulty: 'standard',
    numInvestigators: 1,
    investigators: [{ seat: 0, name: '测试调查员', location: 'casinoFloor' }],
    scenarioFlags: { fof: { alarmLevel: 5, alarmLevels: { 0: 5 } } },
  }
  const hard = { ...base, difficulty: 'hard' }

  // skull: Standard -ceil(5/2) = -3, Hard -5
  assert.equal(part1.behavior.resolveChaosToken(base, base.investigators[0], 'skull').delta, -3)
  assert.equal(part1.behavior.resolveChaosToken(hard, hard.investigators[0], 'skull').delta, -5)
  assert.equal(part2.behavior.resolveChaosToken(base, base.investigators[0], 'skull').delta, -3)
  assert.equal(part2.behavior.resolveChaosToken(hard, hard.investigators[0], 'skull').delta, -5)

  // cultist: delta 0 + drawAnother + onFail raiseAlarm
  const cultist = part1.behavior.resolveChaosToken(base, base.investigators[0], 'cultist')
  assert.equal(cultist.delta, 0)
  assert.equal(cultist.drawAnother, true)
  assert.equal(cultist.onFail[0].mode, 'raiseAlarm')

  // tablet: Standard -3 onFail, Hard -4 onDraw
  const tabStd = part1.behavior.resolveChaosToken(base, base.investigators[0], 'tablet')
  const tabHard = part1.behavior.resolveChaosToken(hard, hard.investigators[0], 'tablet')
  assert.equal(tabStd.delta, -3)
  assert.equal(tabStd.onFail[0].mode, 'nearestEnemyMoves')
  assert.equal(tabHard.delta, -4)
  assert.equal(tabHard.onDraw[0].mode, 'nearestEnemyMoves')

  // elderthing: Standard -5, Hard -6 + 可选警戒 +1 自动成功
  assert.equal(part1.behavior.resolveChaosToken(base, base.investigators[0], 'elderthing').delta, -5)
  assert.equal(part1.behavior.resolveChaosToken(hard, hard.investigators[0], 'elderthing').delta, -6)
  let passed = false
  part1.behavior.applyTokenEffect(base, base.investigators[0], { mode: 'alarmAutoSuccess' }, {
    choose: () => 'raiseAlarm',
    passSkillTest: () => { passed = true },
    info: () => {},
  })
  assert.equal(passed, true, '选择提高警戒等级时自动成功')
  assert.equal(getAlarmLevel(base, 0), 6, '警戒等级由 5 升至 6')

  // tokenMeanings 双章双难度完整覆盖
  for (const tokens of [part1.behavior.tokenMeanings(), part2.behavior.tokenMeanings()]) {
    for (const bag of ['standard', 'hard']) {
      for (const face of ['skull', 'cultist', 'tablet', 'elderthing']) {
        assert.ok(tokens[bag][face]?.text, `缺少 ${bag}/${face} 文案`)
      }
    }
  }
})

// ---------------------------------------------------------------------------
// F. 存档 JSON 往返
// ---------------------------------------------------------------------------
test('时运与愚行：存档 JSON 往返（警戒等级/筹备任务/角色/藏匿支援/时运泉源）', () => {
  const state = startCampaign('fof-save')
  adjustAlarmLevel(state, 0, 2)
  rememberTask(state, 'foundAVent')
  state.scenarioFlags.fof.stash = ['0:01016']
  state.scenarioFlags.fof.wellspringClues = 5

  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(restored.scenario.id, 'fortuneAndFollyPartI')
  assert.equal(getAlarmLevel(restored, 0), 3)
  assert.deepEqual(restored.scenarioFlags.fof.completedTasks, ['foundAVent'])
  assert.deepEqual(restored.scenarioFlags.fof.stash, ['0:01016'])
  assert.equal(restored.scenarioFlags.fof.wellspringClues, 5)
  const summary = part1.behavior.scenarioSummary(restored)
  assert.equal(summary.act, '88006')
  assert.equal(summary.alarmLevel, 3)
  assert.deepEqual(summary.completedTasks, ['foundAVent'])
})

// ---------------------------------------------------------------------------
// G. 双语指南源校验（buildAuthoredScenarioGuide + 中文无 3+ 连续英文词）
// ---------------------------------------------------------------------------
test('时运与愚行：双语冒险指南源校验（结构、结局覆盖、中文洁净度）', () => {
  const read = name => JSON.parse(readFileSync(new URL(`../content/scenario-guide-sources/${name}.json`, import.meta.url), 'utf8'))
  const threeEnglishWords = /[A-Za-z]+(?:\s+[A-Za-z]+){2,}/

  for (const [name, manifest] of [
    ['fortuneAndFollyPartI', part1.manifest],
    ['fortuneAndFollyPartII', part2.manifest],
  ]) {
    const source = read(name)
    assert.equal(source.id, name)
    assert.equal(source.campaignId, 'fortuneAndFolly')
    const guide = buildAuthoredScenarioGuide(manifest, source)
    assert.deepEqual(Object.keys(guide.locales).sort(), ['en', 'zh'])

    for (const language of ['en', 'zh']) {
      const sections = guide.locales[language]
      assert.ok(sections.setup.length >= 5, `${name}/${language} 设置步骤齐全`)
      assert.ok(sections.resolutions.length >= manifest.resolutionIds.length, `${name}/${language} 结局覆盖完整`)
      const allTexts = Object.values(sections).flatMap(blocks => blocks.flatMap(block => [
        block.text, block.title, ...(block.children || []).flatMap(child => [child.text, child.title]),
      ])).filter(Boolean)
      for (const text of allTexts) {
        assert.doesNotMatch(text, /<\/?[a-z][^>]*>/i, `${name}/${language} 不得残留 HTML`)
        assert.doesNotMatch(text, /@:[\w.]+/, `${name}/${language} 不得残留未展开标记`)
        if (language === 'zh') {
          assert.doesNotMatch(text, threeEnglishWords, `${name}/zh 不得残留 3 个以上连续英文单词: ${text}`)
        }
      }
    }
    assert.deepEqual(
      guide.locales.zh.resolutions.map(block => block.id).sort(),
      guide.locales.en.resolutions.map(block => block.id).sort(),
      `${name} 中英结局分支一致`,
    )
    for (const resId of manifest.resolutionIds) {
      assert.ok(guide.locales.zh.resolutions.some(block => block.id === resId), `${name} 覆盖结局 ${resId}`)
    }
  }
})
