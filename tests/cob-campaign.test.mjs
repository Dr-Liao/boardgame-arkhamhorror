// 《血之子》（Children of Blood · 战役 13，参考 Alpha）· 真实引擎专项测试。
//
// 覆盖：
//   A. 完整 13001–13119（含 13076b / 13093a / 13093b 共 121 张）卡面目录、cobCampaign 包、
//      四档混乱袋、战役记录、INSERTABLE_SIDE_STORIES 与 encounter-entry-placement 0-unresolved 归属校验；
//   B. 8 张玩家侧剧情资产/弱点条目（13029/13030/13066/13067/13093a/13093b/13105/13118）的
//      cardDef 查询、scenarioPlayable 许可、修正管线与真实引擎能力执行；
//   C. 第一章《血河》（13001）：开局、黎明/黄昏翻面、血印记规则、捕食者、朱莉娅巢穴与结局 1–4 奖励；
//   D. 第二章《新地平线》（13031）：白昼/黑夜工厂切换、浅层/深层洞窟、兹布拉莫尔特三形态与结局 1–5；
//   E. 幕间《暗处之友》（friendsInLowPlaces）：12 血印记创伤、道谢 +2 XP、邀请查理·凯恩（13105）成功/婉拒四分支；
//   F. 第三章《血钱》（13068）：跨章记录联动、法典谈判、门厅翻面（13076→13076b）、营救平民、
//      霍华德·威尔克斯终战、兹布拉莫尔特之选奖励、尾声 1–4 分支与 JSON 存读档往返；
//   G. 3 份中英文自有冒险指南的 buildAuthoredScenarioGuide 与中文无 3 词以上连续英文校验。

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  COB_BLOOD_TOKEN_STORY_CODE, COB_CARDS, COB_CARD_CODES, COB_ENCOUNTER_GROUPS,
  COB_PLAYER_STORY_ASSET_CODES, COB_WEAKNESS_CODE,
} from '../content/campaigns/childrenOfBlood/card-data.js'
import { manifest as cobPackManifest } from '../content/packs/cobCampaign/manifest.js'
import { manifest as cobCampaignManifest } from '../content/campaigns/childrenOfBlood/manifest.js'
import {
  CHAOS_BAGS, RECORD_TYPES, addBloodTokenToBag, bloodTokensInBag,
  grantCampaignCard, releaseBloodFromInvestigator, runPredatorPhase,
  sealBloodOnInvestigator, sealedBloodOnInvestigator,
} from '../content/campaigns/childrenOfBlood/shared.js'
import * as riverOfBlood from '../content/campaigns/childrenOfBlood/scenarios/riverOfBlood/index.js'
import * as newHorizons from '../content/campaigns/childrenOfBlood/scenarios/newHorizons/index.js'
import * as bloodMoney from '../content/campaigns/childrenOfBlood/scenarios/bloodMoney/index.js'

import entry13029 from '../src/cards/encounter-entries/childrenOfBlood/riverOfBlood/13029.js'
import entry13030 from '../src/cards/encounter-entries/childrenOfBlood/riverOfBlood/13030.js'
import entry13066 from '../src/cards/encounter-entries/childrenOfBlood/newHorizons/13066.js'
import entry13067 from '../src/cards/encounter-entries/childrenOfBlood/newHorizons/13067.js'
import entry13093a from '../src/cards/encounter-entries/childrenOfBlood/bloodMoney/13093a.js'
import entry13093b from '../src/cards/encounter-entries/childrenOfBlood/bloodMoney/13093b.js'
import entry13105 from '../src/cards/encounter-entries/childrenOfBlood/bloodMoney/13105.js'
import entry13118 from '../src/cards/encounter-entries/childrenOfBlood/_shared/infected/13118.js'

import { contentRegistry, currentContentBundle, registerContentBundle } from '../content/registered.js'
import { registerScenarioCards } from '../src/engine/scenario-card-index.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import { scenarioPlayableFor } from '../src/cards/card-rules.js'
import {
  actingSeats, applyMove, cardDef, createGameState, legalMoves, runtimeCardAvailable, validateMove,
} from '../src/engine/engine.js'
import { slotBonus } from '../src/engine/modifiers.js'
import { walkCampaign } from '../src/campaign/campaign-flow.js'
import { runCampaignEffectHandler } from '../src/campaign/content-effects.js'
import { loadPlacementIndex, resolvePlacements } from '../tools/encounter-entry-placement.mjs'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

// 临时注册 cobCampaign、childrenOfBlood 与三章（若尚未在生产组合根注册）。
{
  const bundle = currentContentBundle()
  const additions = {}
  if (!bundle.packs.some(pack => pack.id === cobPackManifest.id)) {
    additions.packs = [cobPackManifest]
  }
  if (!bundle.campaigns.some(item => item.id === cobCampaignManifest.id)) {
    additions.campaigns = [cobCampaignManifest]
  }
  const missingScenarios = [riverOfBlood, newHorizons, bloodMoney]
    .filter(mod => !bundle.scenarios.some(item => item.manifest?.id === mod.manifest.id))
  if (missingScenarios.length) {
    additions.scenarios = missingScenarios
  }
  if (Object.keys(additions).length) {
    registerContentBundle(additions)
  }
  for (const mod of [riverOfBlood, newHorizons, bloodMoney]) {
    registerScenarioCards(mod.scenario)
  }
}

const ALL_COB_ENTRIES = [
  entry13029, entry13030, entry13066, entry13067,
  entry13093a, entry13093b, entry13105, entry13118,
]
{
  const missing = ALL_COB_ENTRIES.filter(entry => !registeredEntry(entry.code))
  if (missing.length) registerCardAbilities(missing)
}

const PLAYERS = [{ seat: 0, name: '测试调查员', investigator: '01001', role: 'human' }]

function submitMove(state, seat, move) {
  assert.ok(move, `No move at ${state.uiState}/${state.campaign?.flow?.nodeId}`)
  const command = Object.fromEntries(
    Object.entries(move).filter(([key]) => !['label', 'explanation', 'disabled'].includes(key)),
  )
  assert.equal(validateMove(state, seat, command), null, JSON.stringify(command))
  applyMove(state, seat, command)
}

function findMove(state, seat, ...actions) {
  return actions.map(action => legalMoves(state, seat)
    .find(move => move.action === action && !move.disabled)).find(Boolean)
}

function settleChoices(state, choices = {}) {
  for (let guard = 0; state.pendingChoice && guard < 100; guard += 1) {
    const { id, source, seat, options } = state.pendingChoice
    const preferred = choices[source]
    const option = preferred != null
      ? options.find(item => item.id === preferred)
      : ['done', 'keep', 'skip', 'confirm', 'none'].map(k => options.find(item => item.id === k)).find(Boolean)
        || options[0]
    assert.ok(option, `Choice ${source} missing option`)
    applyMove(state, seat ?? 0, { action: 'choose', choiceId: id, optionId: option.id })
  }
}

function startScenario(targetId, {
  difficulty = 'standard',
  seed = `cob-${targetId}`,
  resolutions = { riverOfBlood: 'resolution1', newHorizons: 'resolution3' },
  choices = { friendsInLowPlacesChoice: 'inviteCharlie' },
} = {}) {
  const state = createGameState({
    campaignId: 'childrenOfBlood',
    difficulty,
    campaignHub: true,
    playerInvestigator: '01001',
    seatInvestigators: ['01001'],
    seed,
  }, PLAYERS)
  for (let step = 0; step < 300 && state.status === 'playing'; step += 1) {
    if (state.pendingChoice) {
      settleChoices(state, choices)
    } else if (state.uiState === 'campaignHub') {
      submitMove(state, 0, state.campaign.leadConfirmed
        ? findMove(state, 0, 'hubGoSetup', 'hubSelectScenario')
        : findMove(state, 0, 'hubSetLeader'))
    } else if (state.uiState === 'scenarioSetup') {
      const seat = state.hubReady ? 0 : actingSeats(state)[0]
      submitMove(state, seat, findMove(state, seat, 'hubBeginScenario', 'hubAutoDeck', 'hubConfirmDeck', 'hubDoneSeat', 'hubSelectInvestigator'))
    } else if (state.uiState === 'inScenario') {
      if (state.scenario.id === targetId) return state
      const resolutionKey = resolutions[state.scenario.id] || 'resolution1'
      submitMove(state, state.currentSeat ?? 0, { action: 'debug', kind: 'endScenario', resolutionKey })
    } else if (state.uiState === 'scenarioResult') {
      submitMove(state, 0, findMove(state, 0, 'hubContinue'))
    } else if (state.uiState === 'interlude') {
      const seat = actingSeats(state)[0]
      submitMove(state, seat, findMove(state, seat, 'hubDoneSeat'))
    } else {
      break
    }
  }
  throw new Error(`未能抵达目标关卡 ${targetId}（当前：${state.uiState}/${state.scenario?.id}）`)
}

test('A. 卡面目录 13001–13119 完整覆盖、卡包/战役清单可启动且 8 张单卡归属 0 unresolved', () => {
  // 13001–13119 每个编号（除 13093 以 13093a/13093b 双面登记外）均存在，且含 13076b 共 121 面。
  assert.equal(COB_CARD_CODES.length, 121, '应包含 13001–13119 全量 121 个卡面')
  for (let n = 13001; n <= 13119; n += 1) {
    const code = String(n)
    if (code === '13093') {
      assert.ok(COB_CARDS['13093a'] && COB_CARDS['13093b'], '13093a/13093b 双面均存在')
    } else {
      assert.ok(COB_CARDS[code], `缺少卡号 ${code}`)
    }
  }
  assert.ok(COB_CARDS['13076b'], '包含门厅血夜背面 13076b')
  for (const card of Object.values(COB_CARDS)) {
    assert.ok(card.name && card.nameZh, `${card.code} 必须含中英文名`)
    assert.ok(card.text && card.textZh, `${card.code} 必须含中英文卡面文本`)
    assert.ok(card.encounterCode, `${card.code} 必须声明 encounterCode`)
  }

  // 注册表与可启动校验
  assert.doesNotThrow(() => contentRegistry.assertLaunchable('childrenOfBlood'))
  assert.equal(cobPackManifest.cards.length, 121)
  assert.deepEqual([...cobPackManifest.encounterGroupIds], [...COB_ENCOUNTER_GROUPS])
  assert.equal(CHAOS_BAGS.easy.length, 16)
  assert.equal(CHAOS_BAGS.standard.length, 16)
  assert.equal(CHAOS_BAGS.hard.length, 18)
  assert.equal(CHAOS_BAGS.expert.length, 20)
  assert.equal(CHAOS_BAGS.hard.filter(t => t === 'blood').length, 1)
  assert.equal(CHAOS_BAGS.expert.filter(t => t === 'blood').length, 2)
  assert.ok(cobCampaignManifest.sideStories.length >= 6, '复用 INSERTABLE_SIDE_STORIES')
  assert.equal(Object.keys(RECORD_TYPES).length, 15)

  // encounter-entry-placement 归属算法 0 unresolved 且路径精准匹配磁盘位置
  const index = loadPlacementIndex({ registry: contentRegistry })
  const placements = resolvePlacements(ALL_COB_ENTRIES, index)
  assert.deepEqual(placements.filter(p => p.unresolved), [], '8 张条目必须 0 unresolved')
  const byCode = Object.fromEntries(placements.map(p => [p.code, p.targetPath]))
  assert.deepEqual(byCode, {
    '13029': 'childrenOfBlood/riverOfBlood/13029.js',
    '13030': 'childrenOfBlood/riverOfBlood/13030.js',
    '13066': 'childrenOfBlood/newHorizons/13066.js',
    '13067': 'childrenOfBlood/newHorizons/13067.js',
    '13093a': 'childrenOfBlood/bloodMoney/13093a.js',
    '13093b': 'childrenOfBlood/bloodMoney/13093b.js',
    '13105': 'childrenOfBlood/bloodMoney/13105.js',
    '13118': 'childrenOfBlood/_shared/infected/13118.js',
  })
})

test('B. 8 张玩家侧剧情资产与血疫弱点：cardDef 查询、scenarioPlayable 许可与能力执行', () => {
  // cardDef 直接查询所有 7 张剧情资产 + 血疫 13118 + 血印记故事卡 13119
  for (const code of COB_PLAYER_STORY_ASSET_CODES) {
    const def = cardDef(code)
    assert.ok(def, `cardDef(${code}) 应可查到`)
    assert.equal(def.type, 'asset')
    assert.equal(scenarioPlayableFor(code), true, `${code} 必须声明 scenarioPlayable`)
    assert.equal(registeredEntry(code)?.scope, 'storyAsset')
  }
  const blightDef = cardDef(COB_WEAKNESS_CODE)
  assert.ok(blightDef, 'cardDef(13118) 应可查到')
  assert.equal(blightDef.type, 'treachery')
  assert.equal(blightDef.subtype, 'weakness')
  assert.equal(registeredEntry(COB_WEAKNESS_CODE)?.scope, 'treachery')
  assert.ok(cardDef(COB_BLOOD_TOKEN_STORY_CODE), 'cardDef(13119) 应可查到')

  // 运行时许可校验：未加入战役牌组拒绝，加入后可打出（13029/13030/13066/13067/13105）
  const state = startScenario('riverOfBlood')
  const inv = state.investigators[0]
  inv.resources = 20
  inv.actionsLeft = 3
  for (const code of ['13029', '13030', '13066', '13067', '13105']) {
    inv.hand = [code]
    assert.equal(runtimeCardAvailable(state, inv, code), false, `${code} 未获授予前不可用`)
    assert.equal(validateMove(state, 0, { action: 'play', cardId: code }), '该卡牌未获运行时许可')
    state.campaign.investigators[0].deck.push(code)
    assert.equal(runtimeCardAvailable(state, inv, code), true, `${code} 加入战役牌组后可用`)
    assert.equal(validateMove(state, 0, { action: 'play', cardId: code }), null, `${code} 可合法打出`)
  }

  // 查理·凯恩 13105 提供 +2 盟友槽位
  inv.assets.push({ id: 'charlie_1', code: '13105', damage: 0, horror: 0, exhausted: false })
  assert.equal(slotBonus(inv, 'ally'), 2, '查理·凯恩应提供 +2 盟友槽位')

  // 兹布拉莫尔特之选 13093a → 13093b 翻面与释放血印记回翻测试
  const chosenAsset = { id: 'chosen_1', code: '13093a', exhausted: false }
  inv.assets.push(chosenAsset)
  let addedBlood = 0
  let flippedTo = null
  const mockApiA = {
    addChaosToken: token => { if (token === 'blood') addedBlood += 1 },
    sealChaosTokenFromBag: (token, card) => { card._sealed = (card._sealed || 0) + 1; return token },
    flipAsset: (card, next) => { card.code = next; flippedTo = next },
    info: () => {},
  }
  entry13093a.abilities[0].resolve({ state, inv, source: chosenAsset, api: mockApiA })
  assert.equal(addedBlood, 5, '13093a 开局应加入 5 枚血印记')
  entry13093a.abilities[1].resolve({ state, inv, source: chosenAsset, api: mockApiA })
  assert.equal(flippedTo, '13093b', '揭示血印记后应翻面至 13093b')

  let enemyDamaged = 0
  let invHealed = 0
  const mockEnemy = { id: 'e_test', name: '测试敌人', location: inv.location, defeated: false }
  state.enemies.push(mockEnemy)
  const mockApiB = {
    sealedTokensFrom: card => card._sealed || 0,
    releaseSealedToken: card => { if (!card._sealed) return null; card._sealed -= 1; return 'blood' },
    damageEnemy: (_e, dmg) => { enemyDamaged += dmg },
    healDamage: (_seat, amt) => { invHealed += amt },
    flipAsset: (card, next) => { card.code = next; flippedTo = next },
    info: () => {},
  }
  entry13093b.abilities[0].resolve({ state, inv, source: chosenAsset, api: mockApiB })
  assert.equal(enemyDamaged, 1, '13093b 释放血印记应对本地敌人造成 1 点伤害')
  assert.equal(invHealed, 1, '13093b 释放血印记应治疗自身 1 点伤害')
  assert.equal(flippedTo, '13093a', '血印记耗尽后应翻回 13093a')

  // 血疫 13118 显现进威胁区 + 释放 3 枚血印记额外从混乱袋移除 1 枚血印记
  let threatPlaced = null
  entry13118.encounterResolve(state, inv, { code: '13118' }, { threat: (_s, c) => { threatPlaced = c } })
  assert.equal(threatPlaced, '13118')
  const blightThreat = { id: 't_blight', code: '13118', _sealed: 3 }
  state.chaosBag.push('blood')
  let dealtDmg = 0
  let removedFromBag = 0
  entry13118.abilities[1].resolve({
    state,
    inv,
    source: blightThreat,
    api: {
      sealedTokensFrom: card => card._sealed || 0,
      releaseSealedToken: card => { card._sealed -= 1; return 'blood' },
      choice: () => '3',
      damage: (_seat, n) => { dealtDmg += n },
      removeChaosToken: token => { if (token === 'blood') removedFromBag += 1 },
      info: () => {},
    },
  })
  assert.equal(dealtDmg, 3, '释放 3 枚血印记造成 3 点伤害')
  assert.equal(removedFromBag, 1, '释放 3 枚血印记额外从混乱袋移除 1 枚血印记')
})

test('C. 第一章《血河》：开局、黎明/黄昏翻面、血印记规则、捕食者与结局奖励', () => {
  const state = startScenario('riverOfBlood', { difficulty: 'standard' })
  assert.equal(state.investigators[0].location, 'waterStreet')
  const waterStreet = state.locations.find(l => l.id === 'waterStreet')
  assert.equal(waterStreet.code, '13008', '标准难度开局应为水街·黎明面 13008')
  assert.ok(state.storyAssets.some(c => c.code === '13119'), '血印记故事卡 13119 已入场')

  // 黎明 → 黄昏翻面
  riverOfBlood.switchDawnDusk(state, 'dusk')
  assert.equal(waterStreet.code, '13009', '切换黄昏后水街应变为 13009')
  assert.equal(waterStreet.shroud, 3, '黄昏水街帷幕应变为 3')

  // 血印记：往袋里加 4 枚并封印至多 3 枚到调查员
  addBloodTokenToBag(state, 4)
  assert.equal(bloodTokensInBag(state), 4)
  const bloodRes = riverOfBlood.behavior.resolveChaosToken(state, state.investigators[0], 'blood')
  assert.equal(bloodRes.delta, -1)
  assert.equal(bloodRes.drawAnother, true)
  assert.equal(bloodRes.onFail[0]?.kind, 'cobSealBlood')

  assert.equal(sealBloodOnInvestigator(state, 0), true)
  assert.equal(sealBloodOnInvestigator(state, 0), true)
  assert.equal(sealBloodOnInvestigator(state, 0), true)
  assert.equal(sealBloodOnInvestigator(state, 0), false, '每名调查员最多封印 3 枚血印记')
  assert.equal(sealedBloodOnInvestigator(state, 0), 3)

  // 捕食者关键字：开局已在主街真实生成滨水区平民 13027，ready 未交战捕食者对其造成 1 伤害
  const spawnedCivilian = state.enemies.find(e => e.code === '13027' && e.location === 'mainStreet' && !e.defeated)
  assert.ok(spawnedCivilian, '血河开局应在主街生成滨水区平民 13027')
  state.enemies.push(
    { id: 'pred1', code: '13097', name: '兹布拉莫尔特之裔', location: 'mainStreet', fight: 4, health: 5, damage: 0, predator: true, exhausted: false, engagedWith: null, defeated: false, elite: false },
  )
  const strikes = runPredatorPhase(state)
  assert.equal(strikes, 1, '捕食者应攻击同地点低战斗值非精英敌人')
  assert.equal(spawnedCivilian.defeated, true)

  // 发现祭祀匕首 + 结局 1（饶过朱莉娅）→ 结局 4 收尾授予 13029、13030，且因 3 枚血印记感染 13118 并归还血印记
  state.scenarioFlags.foundSacrificialDagger = true
  riverOfBlood.behavior.resolution(state, 'resolution1')
  assert.equal(state.campaign.records.investigatorsSparedJuliaStern, true)
  assert.ok(state.campaign.investigators[0].deck.includes('13029'), '结局 4 授予雷诺兹侦探 13029')
  assert.ok(state.campaign.investigators[0].deck.includes('13030'), '找到祭祀匕首授予兹布拉莫尔特之牙 13030')
  assert.ok(state.campaign.investigators[0].deck.includes('13118'), '封印 3 枚血印记结束感染血疫 13118')
  assert.equal(sealedBloodOnInvestigator(state, 0), 0, '结局 4 后全部封印血印记归还混乱袋')
})

test('D. 第二章《新地平线》：白昼/黑夜双线切换、浅层/深层洞窟与结局 3 奖励', () => {
  const state = startScenario('newHorizons', { difficulty: 'hard' })
  assert.ok(state.chaosBag.includes('cultist'), '新地平线开局应往混乱袋加入 cultist')
  const factoryWest = state.locations.find(l => l.id === 'factoryFloorWest')
  const cavern = state.locations.find(l => l.id === 'cavernEntrance')
  assert.equal(factoryWest.code, '13039', '默认白昼模式为 13039')
  assert.equal(cavern.code, '13050', '困难难度洞窟应为幽暗深窟 13050')

  // 切换黑夜潜入（版本 II）
  newHorizons.applyNewHorizonsMode(state, 'night')
  assert.equal(factoryWest.code, '13044', '黑夜模式工厂车间切换为 13044')
  assert.equal(state.agendas[0].code, '13033', '黑夜模式密谋 1 为寂静长夜 13033')
  assert.equal(state.agendas[1].code, '13035', '黑夜模式密谋 2 为深入险境 v.II 13035')

  // 搜查隐秘实验室与上锁密室 → 结算结局 3 击败兹布拉莫尔特
  state.investigators[0].location = 'hiddenLaboratory'
  assert.equal(newHorizons.behavior.searchHiddenLaboratory(state, state.investigators[0]), true)
  state.investigators[0].location = 'lockedChamber'
  assert.equal(newHorizons.behavior.searchLockedChamber(state, state.investigators[0]), true)
  assert.equal(state.scenarioFlags.act2Clues, 2)

  addBloodTokenToBag(state, 1)
  const bloodBefore = bloodTokensInBag(state)
  newHorizons.behavior.resolution(state, 'resolution3')
  assert.equal(state.campaign.records.investigatorsCompletedTheirSearch, true)
  assert.equal(state.campaign.records.investigatorsDefeatedZburamoarte, true)
  assert.equal(bloodTokensInBag(state), bloodBefore - 1, '结局 3 从混乱袋移除 1 枚血印记')
  assert.ok(state.campaign.investigators[0].deck.includes('13066'), '获得猩红之歌 13066')
  assert.ok(state.campaign.investigators[0].deck.includes('13067'), '获得伪造许可证 13067')
})

test('E. 幕间《暗处之友》（friendsInLowPlaces）四分支与查理·凯恩 13105 授予', () => {
  function runInterlude(records, choiceOptionId = 'inviteCharlie', extraDeck = []) {
    const campaign = {
      id: 'childrenOfBlood',
      difficulty: 'standard',
      records: { ...cobCampaignManifest.recordDefaults, ...records },
      recordSchema: cobCampaignManifest.recordSchema,
      chaosBag: [...CHAOS_BAGS.standard],
      scenarioResults: [],
      trauma: {},
      investigators: {
        0: { seat: 0, id: '01001', code: '01001', status: 'active', xp: 0, deck: [...extraDeck], trauma: { physical: 0, mental: 0 } },
      },
      flow: { nodeId: 'friendsInLowPlaces', history: [{ nodeId: 'friendsInLowPlaces', visit: 1 }], visits: { friendsInLowPlaces: 1 } },
    }
    const visited = []
    const applyEffect = effect => {
      if (effect.type === 'registered') {
        runCampaignEffectHandler({ campaign }, effect)
      }
    }
    // 越过初始 interlude 停点进入 gate
    campaign.flow.nodeId = 'friendsInLowPlacesGate'
    campaign.flow.history.push({ nodeId: 'friendsInLowPlacesGate', visit: 1 })
    const result = walkCampaign(campaign, cobCampaignManifest, () => choiceOptionId, applyEffect, { continuousInterlude: true })
    for (const h of campaign.flow.history) visited.push(h.nodeId)
    return { campaign, result, visited }
  }

  // 分支 1：混乱袋满 12 枚血印记 → 直转 friendsInLowPlaces4，每人承受 1 精神创伤
  const fullBlood = runInterlude({ bloodTokensInBag: 12 })
  assert.ok(fullBlood.visited.includes('friendsInLowPlaces4'))
  assert.equal(fullBlood.campaign.trauma[0].mental, 1)
  assert.equal(fullBlood.campaign.flow.nodeId, 'bloodMoney')

  // 分支 2：道谢 → friendsInLowPlaces2，每人 +2 经验
  const thanked = runInterlude({ bloodTokensInBag: 2 }, 'thankCharlie')
  assert.ok(thanked.visited.includes('friendsInLowPlaces2'))
  assert.equal(thanked.campaign.investigators[0].xp, 2)

  // 分支 3：邀请同行且满足全部条件（已处理朱莉娅 + 完成搜查 + 无血疫）→ friendsInLowPlaces5，授予查理·凯恩 13105
  const joined = runInterlude({
    bloodTokensInBag: 2,
    investigatorsSparedJuliaStern: true,
    investigatorsCompletedTheirSearch: true,
  }, 'inviteCharlie')
  assert.ok(joined.visited.includes('friendsInLowPlaces5'))
  assert.equal(joined.campaign.records.charlieJoinedTheParty, true)
  assert.ok(joined.campaign.investigators[0].deck.includes('13105'), '应将查理·凯恩 13105 加入牌组')

  // 分支 4：邀请同行但携带血疫 → friendsInLowPlaces6，查理婉拒
  const declined = runInterlude({
    bloodTokensInBag: 2,
    investigatorsSparedJuliaStern: true,
    investigatorsCompletedTheirSearch: true,
    bloodBlightBearers: ['01001'],
  }, 'inviteCharlie', ['13118'])
  assert.ok(declined.visited.includes('friendsInLowPlaces6'))
  assert.equal(declined.campaign.records.charlieJoinedTheParty, false)
  assert.equal(declined.campaign.investigators[0].deck.includes('13105'), false)
})

test('F. 第三章《血钱》：跨章联动、门厅翻面 13076→13076b、终战结局、尾声与 JSON 存读档往返', () => {
  const state = startScenario('bloodMoney', {
    difficulty: 'standard',
    resolutions: { riverOfBlood: 'resolution1', newHorizons: 'resolution3' },
    choices: { friendsInLowPlacesChoice: 'inviteCharlie' },
  })
  // 真实跨章联动：第一章 R1（饶过朱莉娅）+ 第二章 R3（击败兹布拉莫尔特）+ 幕间邀请查理·凯恩
  assert.equal(state.campaign.records.investigatorsSparedJuliaStern, true)
  assert.equal(state.campaign.records.investigatorsCompletedTheirSearch, true)
  assert.equal(state.campaign.records.investigatorsDefeatedZburamoarte, true)
  assert.ok(state.campaign.investigators[0].deck.includes('13105'), '真实战役推进中幕间应已授予查理·凯恩 13105')
  assert.equal(state.agendas[1].code, '13071', '击败兹布拉莫尔特后密谋 2 应为 13071')
  assert.equal(state.locations.find(l => l.id === 'foyer').code, '13076', '开局门厅为沉闷晚宴 13076')
  assert.ok(state.enemies.some(e => e.code === '13083'), '普里西拉·托马斯已生成')

  // 幕 1：谈判普里西拉两次使其离场
  state.investigators[0].location = 'diningHall'
  bloodMoney.behavior.parleyPriscilla(state, state.investigators[0])
  bloodMoney.behavior.parleyPriscilla(state, state.investigators[0])
  assert.equal(state.enemies.find(e => e.code === '13083').removedFromGame, true)

  // 幕 2 推进：生成霍华德·威尔克斯并翻面门厅为血夜 13076b
  let spawnedWilkes = null
  bloodMoney.behavior.actReveal(state, { code: '13074' }, {
    spawnEnemy: (code, loc) => {
      spawnedWilkes = { id: 'wilkes_1', code, location: loc, exhausted: false, engagedWith: 0, defeated: false }
      state.enemies.push(spawnedWilkes)
      return spawnedWilkes
    },
    advanceAgenda: () => { state.agendaIndex = 1 },
    info: () => {},
  })
  assert.ok(spawnedWilkes, '霍华德·威尔克斯已生成')
  assert.equal(spawnedWilkes.exhausted, true, '已击败兹布拉莫尔特时威尔克斯入场应横置')
  assert.equal(state.locations.find(l => l.id === 'foyer').code, '13076b', '门厅应翻面为血夜 13076b')

  // 血夜门厅营救平民
  state.investigators[0].location = 'foyer'
  state.enemies.push({ id: 'guest_foyer', code: '13090', name: '可疑宾客', location: 'foyer', traits: ['Humanoid', 'Civilian'], defeated: false })
  assert.equal(bloodMoney.behavior.rescueCivilianAtFoyer(state, state.investigators[0]), true)

  // JSON 存读档往返校验
  addBloodTokenToBag(state, 2)
  sealBloodOnInvestigator(state, 0)
  sealBloodOnInvestigator(state, 0)
  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(restored.locations.find(l => l.id === 'foyer').code, '13076b', '存档往返保留门厅血夜面')
  assert.equal(sealedBloodOnInvestigator(restored, 0), 2, '存档往返保留调查员封印血印记')

  // 结局 1：胜利 + 营救平民经验 + 2 枚血印记感染血疫 13118 → 解锁兹布拉莫尔特之选 13093a
  const res = bloodMoney.behavior.resolution(restored, 'resolution1')
  assert.equal(res.bonusXp, 1, '营救 1 名平民应获 1 点额外经验')
  assert.equal(restored.campaign.records.investigatorsStoppedTheChildrenOfBlood, true)
  assert.equal(restored.campaign.records.earnedChosenOfZburamoarte, true)
  assert.ok(restored.campaign.investigators[0].deck.includes('13118'))
  assert.ok(restored.campaign.investigators[0].deck.includes('13093a'), '应解锁并授予兹布拉莫尔特之选 13093a')

  // 尾声分支验证：阻止血之子 + 击败兹布拉莫尔特 + 饶过朱莉娅 → 尾声 4
  restored.campaign.flow = { nodeId: 'epilogue', history: [{ nodeId: 'epilogue', visit: 1 }], visits: { epilogue: 1 } }
  walkCampaign(restored.campaign, cobCampaignManifest, () => null, effect => {
    if (effect.type === 'registered') runCampaignEffectHandler({ campaign: restored.campaign }, effect)
  }, { continuousInterlude: true })
  assert.equal(restored.campaign.epilogueNumber, 4, '完美路线应进入尾声 4（水街晨光重逢）')
  assert.equal(restored.campaign.flow.nodeId, 'end')
})

test('G. 三份中英文自有冒险指南通过 buildAuthoredScenarioGuide 且中文无 3 词以上连续英文', () => {
  const threeWordsEn = /\b[A-Za-z]{2,}\s+[A-Za-z]{2,}\s+[A-Za-z]{2,}\b/
  const chapters = [
    ['riverOfBlood', riverOfBlood.manifest],
    ['newHorizons', newHorizons.manifest],
    ['bloodMoney', bloodMoney.manifest],
  ]
  for (const [id, manifest] of chapters) {
    const file = new URL(`../content/scenario-guide-sources/${id}.json`, import.meta.url)
    const source = JSON.parse(readFileSync(file, 'utf8'))
    const guide = buildAuthoredScenarioGuide(manifest, source)
    assert.equal(guide.id, id)
    assert.equal(guide.campaignId, 'childrenOfBlood')
    assert.equal(guide.sourceKind, 'authored')
    const walkZh = blocks => {
      for (const block of blocks || []) {
        if (block.title) assert.doesNotMatch(block.title, threeWordsEn, `${id}.zh.${block.id}.title 含连续英文`)
        if (block.text) assert.doesNotMatch(block.text, threeWordsEn, `${id}.zh.${block.id}.text 含连续英文`)
        if (block.children) walkZh(block.children)
      }
    }
    for (const section of Object.values(guide.locales.zh)) walkZh(section)
  }
})
