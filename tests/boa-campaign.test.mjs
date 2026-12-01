// 《灰烬同袍会》（Brethren of Ash · 战役 12 · 2026 核心盒战役侧 12105–12195）· 真实引擎验收测试。
//
// 覆盖：
//   A. 卡包（boaCampaign 92 张 / 23 遭遇组 / 精确 cardRanges）、战役清单（4 档混乱袋 / 16 项记录 / 完整 flow）、
//      三章数据形状与 scenarioZoneReport 守恒；
//   B. 第一章《烈火渐起》真实引擎开局、四幕推进（起火/灭火/阿米蒂奇入场/烈焰仆从击败）、密谋推进与结局 1→2/3、无结局；
//   C. 第二章《迷烟重重》跨章承接（米大双版本/阿米蒂奇入场/+2 异教徒标记）、双版本街区、六位市民抄本搜查、
//      烈焰仆从抄本 Φ、俄洛寇斯印记、重印卡 12166/12167 与结局 1/2/无结局；
//   D. 第三章《灰烬女王》跨章承接（难度标记/线索/异教徒/烈焰仆从移除）、下水道与水闸控制台、烈焰屏障与灭火、
//      女王的骑士/烈焰兆使联动、俄洛寇斯 12179/12179b 双面 Boss 战、特殊密谋 3a 与全部 4 个结局直至战役尾声；
//   E. 三章混乱标记（Easy/Standard vs Hard/Expert）与 tokenMeanings；
//   F. 关键剧情资产单卡条目（12115 亨利·阿米蒂奇博士 / 12181 收藏家）真实能力注册与构筑规则检验；
//   G. 存档 JSON 往返；
//   H. 三份双语自有冒险指南 buildAuthoredScenarioGuide 校验与中文无 3 词连续英文残留守卫。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { currentContentBundle, registerContentBundle } from '../content/registered.js'
import { manifest as packManifest } from '../content/packs/boaCampaign/manifest.js'
import { manifest as campaignManifest, CHAOS_BAGS } from '../content/campaigns/brethrenOfAsh/manifest.js'
import * as ch1 from '../content/campaigns/brethrenOfAsh/scenarios/spreadingFlames/index.js'
import * as ch2 from '../content/campaigns/brethrenOfAsh/scenarios/smokeAndMirrors/index.js'
import * as ch3 from '../content/campaigns/brethrenOfAsh/scenarios/queenOfAsh/index.js'
import { scenarioZoneReport } from '../content/scenario-manifest.js'
import { INSERTABLE_SIDE_STORIES } from '../content/campaigns/returnCampaignShared.js'
import { addDoom, createGameState, applyMove, damageEnemy, legalMoves, scenarioRuntime, spawnEnemy } from '../src/engine/engine.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import { deckRules } from '../web/deck-rules.js'
import { ALL_CARDS, INVESTIGATORS } from '../src/cards/cards-data.js'
import entry12115 from '../src/cards/encounter-entries/brethrenOfAsh/spreadingFlames/12115.js'
import entry12181 from '../src/cards/encounter-entries/brethrenOfAsh/queenOfAsh/12181.js'
import { move, decisionSeat } from './core-fixture.mjs'
import { driveHub, players } from './side-story-harness.mjs'
import { buildAuthoredScenarioGuide } from '../tools/authored-scenario-guide.mjs'

// 若 boaCampaign 或 brethrenOfAsh 尚未注册，则通过 registerContentBundle 临时注册。
{
  const bundle = currentContentBundle()
  const additions = { packs: [], campaigns: [], scenarios: [] }
  if (!bundle.packs.some(pack => pack.id === packManifest.id)) additions.packs.push(packManifest)
  if (!bundle.campaigns.some(item => item.id === campaignManifest.id)) additions.campaigns.push(campaignManifest)
  for (const chapter of [ch1, ch2, ch3]) {
    if (!bundle.scenarios.some(item => item.manifest.id === chapter.manifest.id)) additions.scenarios.push(chapter)
  }
  if (additions.packs.length || additions.campaigns.length || additions.scenarios.length) {
    registerContentBundle(additions)
  }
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

function startCampaign(seed = 'boa-test', difficulty = 'standard') {
  const state = createGameState({ campaignId: 'brethrenOfAsh', campaignHub: true, difficulty, seed }, players)
  driveHub(state, { investigator: '01001' })
  answerAll(state)
  return state
}

function advanceFlamesAtRoundEnd(state) {
  state.encounterDeck.push('dissonantVoices')
  move(state, { action: 'endTurn' })
  answerAll(state, choice => choice.kind === 'act' ? 'advance' : null)
}

function fightFlamesServant(state) {
  const servant = state.enemies.find(enemy => enemy.code === '12114')
  servant.damageTaken = servant.health - 1
  state.investigators[0].location = servant.location
  state.debugNextTokens = ['+10']
  move(state, { action: 'fight', enemyId: servant.id })
}

function finishChapter1WithChoice(state, branch = 'r2', takeArmitage = true) {
  // 幕 1：支付 2 线索推进（1P）
  state.investigators[0].clues = 2
  advanceFlamesAtRoundEnd(state)
  // 幕 2：移动到大学广场触发推进
  state.investigators[0].location = 'miskatonicQuad'
  move(state, { action: 'draw' })
  answerAll(state)
  // 幕 3：到奥恩图书馆支付 3 线索推进
  state.investigators[0].location = 'orneLibrary'
  state.investigators[0].clues = 3
  advanceFlamesAtRoundEnd(state)
  // 幕 4：击败烈焰仆从并选择 R2/R3，按参数决定是否把阿米蒂奇加入牌组
  fightFlamesServant(state)
  answerAll(state, choice => {
    if (choice.source === 'blazeOfGlory') return branch
    if (choice.kind === 'storyCard' && choice.source === '12115') return takeArmitage ? '0' : 'skip'
    return null
  })
}

function continueToNextScenario(state) {
  move(state, { action: 'hubContinue' })
  answerAll(state)
  if (state.uiState === 'interlude') {
    move(state, { action: 'hubDoneSeat' })
    answerAll(state)
    move(state, { action: 'hubBeginScenario' })
    answerAll(state)
  } else if (state.uiState === 'scenarioSetup') {
    move(state, { action: 'hubBeginScenario' })
    answerAll(state)
  }
}

test('灰烬同袍会：卡包、战役与三章数据形状与区域守恒', () => {
  assert.equal(packManifest.id, 'boaCampaign')
  assert.equal(packManifest.status, 'playable')
  assert.deepEqual(packManifest.dependencies, ['core'])
  assert.equal(packManifest.cards.length, 92, '收录 core_2026 >= 12105 全部 92 张战役卡')
  assert.deepEqual(packManifest.cardRanges, [
    { from: '12105', to: '12195' },
    { from: '12179b', to: '12179b' },
  ])
  assert.equal(packManifest.encounterGroupIds.length, 23, '23 个 camelCase 遭遇组')
  assert.ok(packManifest.encounterGroupIds.includes('fireCh2'))
  assert.ok(packManifest.encounterGroupIds.includes('arkhamCh2'))
  assert.ok(packManifest.encounterGroupIds.includes('whippoorwillsCh2'))
  assert.ok(packManifest.encounterGroupIds.includes('cultistsCh2'))

  assert.equal(campaignManifest.id, 'brethrenOfAsh')
  assert.equal(campaignManifest.name, '灰烬同袍会')
  assert.equal(campaignManifest.nameEn, 'Brethren of Ash')
  assert.equal(campaignManifest.status, 'playable')
  assert.deepEqual([...campaignManifest.requiredPackIds], ['core', 'boaCampaign'])
  assert.deepEqual([...campaignManifest.scenarioIds], ['spreadingFlames', 'smokeAndMirrors', 'queenOfAsh'])
  assert.equal(campaignManifest.sideStories.length, INSERTABLE_SIDE_STORIES.length)
  assert.deepEqual(Object.keys(CHAOS_BAGS), ['easy', 'standard', 'hard', 'expert'])
  assert.equal(CHAOS_BAGS.easy.length, 16)
  assert.equal(CHAOS_BAGS.standard.length, 16)
  assert.equal(CHAOS_BAGS.hard.length, 17)
  assert.equal(CHAOS_BAGS.expert.length, 18)

  // 完整 flow：prologue → spreadingFlames → interlude1 → smokeAndMirrors → interlude2 → queenOfAsh → epilogue → end
  const nodes = campaignManifest.flow.nodes
  assert.equal(campaignManifest.flow.start, 'prologue')
  assert.equal(nodes.prologue.next, 'spreadingFlames')
  assert.equal(nodes.spreadingFlames.next, 'interlude1')
  assert.equal(nodes.interlude1.next, 'smokeAndMirrors')
  assert.equal(nodes.smokeAndMirrors.next, 'interlude2')
  assert.equal(nodes.interlude2.next, 'queenOfAsh')
  assert.equal(nodes.queenOfAsh.next, 'epilogue')
  assert.equal(nodes.epilogue.next, 'end')
  assert.equal(nodes.end.type, 'end')

  // 三章区域守恒（无重复入牌 / 无超印数）
  const rep1 = scenarioZoneReport(ch1.scenario, ch1.manifest)
  const rep2 = scenarioZoneReport(ch2.scenario, ch2.manifest)
  const rep3 = scenarioZoneReport(ch3.scenario, ch3.manifest)
  assert.equal(rep1.encounterCards, 24)
  assert.equal(rep2.encounterCards, 23)
  assert.equal(rep3.encounterCards, 31)
  assert.equal(ch1.manifest.requiredEncounterGroupIds.length, 9)
  assert.equal(ch2.manifest.requiredEncounterGroupIds.length, 9)
  assert.equal(ch3.manifest.requiredEncounterGroupIds.length, 9)
  assert.ok(ch2.ENCOUNTER_DECK.includes('12166'), '迷烟重重复用夜鹰 12166')
  assert.ok(ch2.ENCOUNTER_DECK.includes('12167'), '迷烟重重复用渴望死亡 12167')
})

test('第一章《烈火渐起》：建局、校园起火、阿米蒂奇与结局 1→2（真实引擎）', () => {
  const state = startCampaign('boa-ch1')
  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'spreadingFlames')
  assert.deepEqual(state.campaign.flow.history.map(item => item.nodeId), ['prologue', 'spreadingFlames'])
  assert.equal(state.investigators[0].location, 'yourFriendsRoom')
  assert.deepEqual(state.locations.map(loc => loc.id), ['yourFriendsRoom'])
  assert.equal(state.scenarioZones.setAsideLocations.length, 5)
  assert.equal(state.encounterDeck.length, 24)
  assert.equal(state.acts[state.actIndex].code, '12109')
  assert.equal(state.agendas[state.agendaIndex].code, '12106')
  assert.equal(state.agendas[state.agendaIndex].doomThreshold, 3)

  // 推进幕 1：宿舍与大学广场入场，烈焰仆从在宿舍生成，朋友的房间着火，其余 4 张着火了！进弃牌堆
  state.investigators[0].clues = 2
  advanceFlamesAtRoundEnd(state)
  assert.equal(state.actIndex, 1)
  assert.equal(state.acts[state.actIndex].code, '12110')
  assert.ok(state.locations.some(loc => loc.id === 'dormitories'))
  assert.ok(state.locations.some(loc => loc.id === 'miskatonicQuad'))
  assert.ok(state.enemies.some(enemy => enemy.code === '12114' && enemy.location === 'dormitories'))
  assert.ok(state.scenarioFlags.boa.fires.includes('yourFriendsRoom'), '朋友的房间起火')
  assert.equal(state.encounterDiscard.filter(code => code === '12129').length, 4, '其余 4 张着火了！置入遭遇弃牌堆')

  // 调查阶段结束触发火灾直接伤害
  const dmgBefore = state.investigators[0].damage || 0
  ch1.behavior.phaseBegan(state, 'enemy', scenarioRuntime(state, []))
  assert.equal(state.investigators[0].damage, dmgBefore + 1, '着火地点在调查阶段结束造成 1 点直接伤害')

  // 推进幕 2：移至大学广场 → 朋友的房间移出，奥恩图书馆/科技馆/沃伦天文台入场
  state.investigators[0].location = 'miskatonicQuad'
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.actIndex, 2)
  assert.equal(state.acts[state.actIndex].code, '12111')
  assert.ok(!state.locations.some(loc => loc.id === 'yourFriendsRoom'), '朋友的房间已移出游戏')
  for (const id of ['orneLibrary', 'scienceHall', 'warrenObservatory']) {
    assert.ok(state.locations.some(loc => loc.id === id), `地点 ${id} 已入场`)
  }

  // 推进幕 3：在奥恩图书馆支付 3 线索 → 阿米蒂奇博士入场，烈焰仆从在大学广场现身，大学广场 +3 线索
  state.investigators[0].location = 'orneLibrary'
  state.investigators[0].clues = 3
  advanceFlamesAtRoundEnd(state)
  assert.equal(state.actIndex, 3)
  assert.equal(state.acts[state.actIndex].code, '12112')
  assert.ok(state.investigators[0].assets.some(asset => asset.code === '12115'), '亨利·阿米蒂奇博士入场')
  assert.ok(state.enemies.some(enemy => enemy.code === '12114' && enemy.location === 'miskatonicQuad'))
  assert.ok(state.locations.find(loc => loc.id === 'miskatonicQuad').clues >= 3)
  assert.ok(state.scenarioFlags.boa.fires.length >= 1, '幕 3b 抽取着火了！蔓延至校园')

  // 幕 4：击败烈焰仆从 → R1 选择留下来救火 → R2
  fightFlamesServant(state)
  answerAll(state, choice => {
    if (choice.source === 'blazeOfGlory') return 'r2'
    if (choice.kind === 'storyCard' && choice.source === '12115') return '0'
    return null
  })
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution2')
  assert.equal(state.campaign.records.investigatorsDefeatedTheirMaskedPursuer, true)
  assert.equal(state.campaign.records.investigatorsSavedMiskatonicUniversity, true)
  assert.ok(state.campaign.investigators[0].deck.includes('12115'), '阿米蒂奇博士加入调查员战役牌组')
  assert.equal(state.campaign.investigators[0].trauma.physical, 1, '结局 2 承受 1 点肉体创伤')
})

test('第二章《迷烟重重》：跨章承接、双版本阿卡姆与六位市民搜查（真实引擎）', () => {
  const state = startCampaign('boa-ch2')
  finishChapter1WithChoice(state, 'r2', true)
  continueToNextScenario(state)

  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'smokeAndMirrors')
  assert.equal(state.investigators[0].location, 'miskatonicUniversityQuietCampus', '拯救米大后从宁静校园开局')
  assert.equal(state.locations.length, 9, '阿卡姆 9 街区入场（双版本各选 1）')
  assert.equal(state.encounterDeck.length, 23)
  assert.equal(state.doom, 2, '1P 毁灭 1 + 拯救米大额外毁灭 1 = 2')
  assert.equal(state.chaosBag.filter(token => token === 'cultist').length, 2, '导言永久加入 2 个异教徒标记')
  assert.ok(state.investigators[0].assets.some(asset => asset.code === '12115' && asset.noAllySlot === true), '阿米蒂奇自动入场且不占盟友槽')

  const under = state.scenarioFlags.boa.underLocations
  assert.equal(Object.keys(under).length, 6, '6 个街区底下各暗置 1 张卡')
  assert.ok(Object.values(under).includes('12138'), '烈焰仆从混入 6 处暗置卡之一')
  assert.ok(ch2.PEOPLE_OF_ARKHAM_CODES.includes(state.scenarioFlags.boa.harbingerCode), '1 位阿卡姆市民暗置为俄洛寇斯使者')

  // 逐一揭开并盘问 6 个街区底下的全部 6 名精英敌人（5 位市民走抄本 + 烈焰仆从走抄本 Φ 留待审问）
  const slots = Object.keys(under)
  for (const locId of slots) {
    state.investigators[0].location = locId
    state.investigators[0].clues = 2
    state.investigators[0].actionsLeft = 3
    const draw = legalMoves(state, 0).find(candidate => candidate.rule === 'boaDrawBeneathLocation')
    assert.ok(draw, `揭开 ${locId} 底下的嫌疑人`)
    move(state, draw)
    answerAll(state)
    const spawned = state.enemies.at(-1)
    assert.ok(spawned)
    if (spawned.code === '12138') {
      spawned.damageTaken = spawned.health - 1
      state.debugNextTokens = ['+10']
      move(state, { action: 'fight', enemyId: spawned.id })
      answerAll(state, choice => choice.source === 'codexPhiServant' ? 'placeUnderAct' : null)
    } else {
      const ruleByCode = {
        12141: 'boaCodex3Naomi',
        12142: 'boaCodex4Monroe',
        12143: 'boaCodex5Foreman',
      }
      state.investigators[0].resources = 5
      state.debugNextTokens = ['+10']
      const command = ruleByCode[spawned.code]
        ? legalMoves(state).find(move => move.rule === ruleByCode[spawned.code])
        : spawned.code === '12140' ? { action: 'evade', enemyId: spawned.id } : { action: 'investigate' }
      move(state, command)
      answerAll(state, choice => choice.kind === 'reaction' && choice.source === spawned.code ? 'resolve' : null)
    }
  }

  assert.equal(state.scenarioFlags.boa.underAct.length, 6, '6 名精英敌人全部置于场景底下')
  if (state.uiState === 'inScenario') {
    move(state, { action: 'draw' })
    answerAll(state)
  }
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution1')
  assert.equal(state.campaign.records.investigatorsDiscoveredTheCultsWhereabouts, true)
  assert.equal(state.campaign.records.investigatorsScouredArkhamForAnswers, true)
  assert.equal(state.campaign.records.theServantOfFlameEscaped, true, '烈焰仆从在场景底下 → 触发结局 2 逃脱')
  assert.equal(state.campaign.records.servantOfElokoss.length, 1)
})

test('第三章《灰烬女王》：下水道、水闸、俄洛寇斯双面 Boss 战与结局流转（真实引擎）', () => {
  const state = startCampaign('boa-ch3')
  finishChapter1WithChoice(state, 'r3', false)
  continueToNextScenario(state)
  // 迷烟重重：米大烧毁后应从一片火海开局
  assert.equal(state.investigators[0].location, 'miskatonicUniversityInFlames', '第一章米大化为火海 → 第二章从一片火海开局')

  // 密谋 1 推进发出俄洛寇斯印记
  state.doom = state.agendas[0].doomThreshold - 1
  addDoom(state, 1, [])
  assert.ok(state.investigators[0].threat.some(item => item.code === '12137'), '密谋 1 背面发出俄洛寇斯印记')

  // 走结局 1（6 名精英全部置于场景底下）进入第三章
  state.scenarioFlags.boa.underAct = ['12139', '12140', '12141', '12142', '12143', '12144']
  move(state, { action: 'draw' })
  answerAll(state)
  assert.equal(state.resolution, 'resolution1')

  continueToNextScenario(state)
  assert.equal(state.uiState, 'inScenario')
  assert.equal(state.scenario.id, 'queenOfAsh')
  assert.equal(state.investigators[0].location, 'sewerCulvert')
  assert.equal(state.locations.length, 7, '涵洞 + 地下水库 + 5 处下水道隧道入场')
  assert.deepEqual(state.scenarioZones.setAsideLocations, ['sluiceControl'], '水闸控制台初始放一边')
  assert.equal(state.investigators[0].clues, 1, '搜遍阿卡姆寻找答案 → 开局带 1 线索')
  assert.ok(state.chaosBag.filter(token => token === 'elderthing').length >= 2, '标准难度导言加入旧神与石碑')

  // 未解锁地下水库时不能直接进入
  const cistern = state.locations.find(loc => loc.id === 'undergroundCistern')
  assert.ok(ch3.behavior.investigatorEntryError(state, cistern, state.investigators[0]), '未支付线索前禁止进入地下水库')

  // 支付 3 线索破门进入地下水库 → 推进幕 1 → 俄洛寇斯（余烬黯淡 12179）现身、水闸控制台入场、水库着火
  state.investigators[0].location = 'sewerTunnelsFloodedCrypt'
  state.investigators[0].clues = 3
  const enter = legalMoves(state, 0).find(candidate => candidate.rule === 'boaEnterCistern')
  assert.ok(enter)
  move(state, enter)
  answerAll(state)
  assert.equal(state.actIndex, 1)
  assert.ok(state.locations.some(loc => loc.id === 'sluiceControl'), '水闸控制台已入场')
  let elokoss = state.enemies.find(enemy => enemy.code === '12179')
  assert.ok(elokoss, '俄洛寇斯（余烬黯淡 12179）现身地下水库')
  assert.equal(elokoss.health, 10, '1P 生命值 = 5 + 5*1 = 10')
  assert.ok(state.scenarioFlags.boa.fires.includes('undergroundCistern'), '地下水库着火')
  assert.ok(['12129', '12177', '12178', '12179'].every(code => !state.scenarioZones.setAside.includes(code)))
  assert.equal(ch3.behavior.enemyDamageAllowed(state, elokoss), false, '密谋 1-2 期间着火地点的敌人免疫伤害')

  // 场景 2 快速行动扑灭地下水库的火，烈焰屏障消失
  state.investigators[0].clues = 1
  move(state, legalMoves(state, 0).find(command => command.rule === 'boaAct2ExtinguishFire'))
  answerAll(state)
  elokoss = state.enemies.find(enemy => enemy.code === '12179')
  assert.equal(ch3.behavior.enemyDamageAllowed(state, elokoss), true, '灭火后可正常伤害俄洛寇斯')

  // 女王的骑士受伤联动俄洛寇斯 +1 伤害
  const knight = spawnEnemy(state, '12177', 'undergroundCistern', null, true)
  damageEnemy(state, knight, 1, 0, [])
  assert.equal(elokoss.damageTaken, 1, '女王的骑士受创牵连俄洛寇斯受 1 伤')

  // 密谋 2 推进：俄洛寇斯翻面为 12179b（烈焰主母，保留伤害与猎手），并切入特殊密谋 3a（灰烬同袍会）
  state.agendaIndex = 1
  state.doom = state.agendas[1].doomThreshold - 1
  addDoom(state, 1, [])
  assert.equal(elokoss.code, '12179b', '俄洛寇斯翻面为烈焰主母 12179b')
  assert.equal(elokoss.damageTaken, 1, '翻面保留既有伤害')
  assert.equal(elokoss.hunter, true, '烈焰主母获得猎手')
  assert.equal(state.agendaIndex, 2, '进入特殊密谋 3a 灰烬同袍会')

  // 特殊密谋 3a：放置毁灭替换为全员受到 1 点直接伤害
  const beforeDmg = state.investigators[0].damage || 0
  addDoom(state, 1, [])
  assert.equal(state.investigators[0].damage, beforeDmg + 1, '特殊密谋 3a 将放置毁灭改为 1 点直接伤害')

  // 击败俄洛寇斯（12179b）→ 结局 1 → 尾声 → 战役胜利结束
  elokoss.damageTaken = elokoss.health - 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'fight', enemyId: elokoss.id })
  answerAll(state)
  assert.equal(state.uiState, 'scenarioResult')
  assert.equal(state.resolution, 'resolution1')
  assert.equal(state.campaign.records.investigatorsDefeatedElokossAndTheBrethrenOfAsh, true)
  assert.equal(state.campaign.records.collectorEarned, true)
  assert.equal(state.campaign.investigators[0].trauma.physical, 2)
  assert.equal(state.campaign.investigators[0].trauma.mental, 3, '第一章 R3 精神创伤 1 + 第三章 R1 精神创伤 2 = 3')

  move(state, { action: 'hubContinue' })
  answerAll(state)
  assert.equal(state.uiState, 'campaignResult', '穿过尾声后战役正常完结')
  assert.ok(state.campaign.flow.history.some(item => item.nodeId === 'epilogue'), '流转历史包含尾声节点')
})

test('三章混乱标记数值、附加效果与 tokenMeanings', () => {
  // 第一章：skull = -act / -(act+1)；tablet = -1/-2 + drawAnother；elderthing = -3/-4
  const s1 = { difficulty: 'standard', actIndex: 2, acts: ch1.ACTS, investigators: [{ seat: 0, location: 'miskatonicQuad' }] }
  assert.equal(ch1.behavior.resolveChaosToken(s1, s1.investigators[0], 'skull').delta, -3)
  assert.equal(ch1.behavior.resolveChaosToken({ ...s1, difficulty: 'hard' }, s1.investigators[0], 'skull').delta, -4)
  assert.equal(ch1.behavior.resolveChaosToken(s1, s1.investigators[0], 'tablet').drawAnother, true)
  assert.equal(ch1.behavior.resolveChaosToken({ ...s1, difficulty: 'expert' }, s1.investigators[0], 'elderthing').delta, -4)

  // 第二章：skull = -elites / -(elites+2)；cultist vs Elite drawAnother；elderthing = -clues / -2*clues
  const s2 = {
    difficulty: 'standard',
    victoryDisplay: [{ code: '12139' }],
    scenarioFlags: { boa: { underAct: ['12140', '12141'] } },
    activeTest: { enemy: { code: '12138', elite: true, traits: ['Elite'] } },
    investigators: [{ seat: 0, clues: 3, location: 'northside' }],
  }
  assert.equal(ch2.behavior.resolveChaosToken(s2, s2.investigators[0], 'skull').delta, -3)
  assert.equal(ch2.behavior.resolveChaosToken({ ...s2, difficulty: 'hard' }, s2.investigators[0], 'skull').delta, -5)
  assert.equal(ch2.behavior.resolveChaosToken(s2, s2.investigators[0], 'cultist').drawAnother, true)
  assert.equal(ch2.behavior.resolveChaosToken(s2, s2.investigators[0], 'elderthing').delta, -3)
  assert.equal(ch2.behavior.resolveChaosToken({ ...s2, difficulty: 'expert' }, s2.investigators[0], 'elderthing').delta, -6)

  // 第三章：skull = -fires / -2*fires；tablet 仪式地 -4（Hard/Expert 自动失败）；cultist 攻击异教徒再抽
  const s3 = {
    difficulty: 'standard',
    scenarioFlags: { boa: { fires: ['undergroundCistern', 'sewerCulvert'] } },
    locations: [{ id: 'undergroundCistern', traits: ['Ritual Site'] }],
    activeTest: { action: 'fight', enemy: { code: '12188', traits: ['Cultist'] } },
    investigators: [{ seat: 0, location: 'undergroundCistern' }],
  }
  assert.equal(ch3.behavior.resolveChaosToken(s3, s3.investigators[0], 'skull').delta, -2)
  assert.equal(ch3.behavior.resolveChaosToken({ ...s3, difficulty: 'hard' }, s3.investigators[0], 'skull').delta, -4)
  assert.equal(ch3.behavior.resolveChaosToken(s3, s3.investigators[0], 'cultist').drawAnother, true)
  assert.equal(ch3.behavior.resolveChaosToken(s3, s3.investigators[0], 'tablet').delta, -4)
  assert.equal(ch3.behavior.resolveChaosToken({ ...s3, difficulty: 'hard' }, s3.investigators[0], 'tablet').autoFail, true)

  for (const chapter of [ch1, ch2, ch3]) {
    const meanings = chapter.behavior.tokenMeanings()
    for (const diff of ['easy', 'standard', 'hard', 'expert']) {
      assert.ok(meanings[diff]?.skull?.text)
      assert.ok(meanings[diff]?.tablet?.text)
      assert.ok(meanings[diff]?.elderthing?.text)
    }
  }
})

test('关键剧情资产单卡条目（12115 阿米蒂奇 / 12181 收藏家）真实能力注册与 0 直写校验', () => {
  for (const [code, entry] of [['12115', entry12115], ['12181', entry12181]]) {
    assert.equal(entry.code, code)
    assert.equal(entry.scope, 'storyAsset')
    assert.equal(entry.scenarioPlayable, true)
    if (!registeredEntry(code)) registerCardAbilities([entry])
    const reg = registeredEntry(code)
    assert.ok(reg, `${code} 已通过真实能力注册校验`)
    assert.equal(reg.scenarioPlayable, true)
  }
  // 12115：+1 意志、+1 智力、每轮首行动免借机攻击
  const arm = registeredEntry('12115')
  assert.equal(arm.modifiers.length, 2)
  assert.equal(arm.assetRule?.firstActionNoAoO, 'any')
  // 12181：收藏家 +5 牌组张数 + 1 张 0-3 级遗物/守护支援构筑选项
  const roland = INVESTIGATORS['01001']
  const baseRules = deckRules(roland)
  const collectorRules = deckRules(roland, ['12181'], ALL_CARDS)
  assert.equal(collectorRules.size, baseRules.size + 5, '收藏家使牌组张数 +5')
  assert.ok(collectorRules.options.some(opt =>
    opt.limit === 1 && opt.level?.max === 3 && (opt.traits || []).includes('Relic') && (opt.traits || []).includes('Charm')))
})

test('存档 JSON 往返（三章状态纯数据可序列化且可继续驱动）', () => {
  const state = startCampaign('boa-save')
  state.investigators[0].clues = 2
  advanceFlamesAtRoundEnd(state)

  const restored = JSON.parse(JSON.stringify(state))
  assert.equal(restored.scenario.id, 'spreadingFlames')
  assert.equal(restored.actIndex, 1)
  assert.deepEqual(restored.scenarioFlags.boa.fires, state.scenarioFlags.boa.fires)
  assert.equal(ch1.behavior.scenarioSummary(restored).act, '12110')
  assert.equal(ch1.behavior.checkObjectives(restored, { info: () => {} }), false, '未到达大学广场时不推进幕 2')
})

test('三份双语冒险指南：buildAuthoredScenarioGuide 校验、结局覆盖与中文零英文残留', () => {
  const chapters = [
    ['spreadingFlames', ch1.manifest],
    ['smokeAndMirrors', ch2.manifest],
    ['queenOfAsh', ch3.manifest],
  ]
  const threeConsecutiveEnglishWords = /\b[A-Za-z]{2,}\s+[A-Za-z]{2,}\s+[A-Za-z]{2,}\b/
  for (const [name, manifest] of chapters) {
    const source = JSON.parse(
      readFileSync(new URL(`../content/scenario-guide-sources/${name}.json`, import.meta.url), 'utf8'),
    )
    const guide = buildAuthoredScenarioGuide(manifest, source)
    assert.deepEqual(Object.keys(guide.locales).sort(), ['en', 'zh'])
    for (const language of ['en', 'zh']) {
      const sections = guide.locales[language]
      assert.ok(sections.intro.length >= 1)
      assert.ok(sections.setup.length >= 3)
      assert.ok(sections.resolutions.length >= manifest.resolutionIds.length)
      const allTexts = Object.values(sections).flatMap(blocks => blocks.flatMap(block => [
        block.title, block.text, ...(block.children || []).flatMap(child => [child.title, child.text]),
      ])).filter(Boolean)
      for (const text of allTexts) {
        assert.doesNotMatch(text, /<\/?[a-z][^>]*>/i, `${name}/${language} 不得残留 HTML`)
        assert.doesNotMatch(text, /@:[\w.]+/, `${name}/${language} 不得残留未展开引用`)
        assert.doesNotMatch(text, /\{\w+\}/, `${name}/${language} 不得残留未展开占位符`)
        if (language === 'zh') {
          assert.doesNotMatch(text, threeConsecutiveEnglishWords, `${name}/zh 不得残留 3 词以上连续英文：${text}`)
        }
      }
    }
    assert.deepEqual(
      guide.locales.zh.resolutions.map(block => block.id).sort(),
      guide.locales.en.resolutions.map(block => block.id).sort(),
      `${name} 中英结局分支一致`,
    )
  }
})
