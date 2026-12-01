import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import arkham from '../index.js'
import { createPersonalCollection } from '../src/integration/personal-collection.js'
import { ALL_CARDS, INVESTIGATORS } from '../src/cards/cards-data.js'
import { buildDeck, expandedPlayablePool, matchesDeckOptions } from '../src/deck/deckbuilding.js'
import { replacementAnalysis } from '../src/campaign/campaign.js'
import { createServer } from '../../../lib/server.js'
import { createRelay } from '../../../relay/server.js'
import { createOnlineClient, listen, stop, waitFor } from '../../../tests/hall/helpers/online.mjs'
import { asset, enemy, fixture, legalMoves, move, settle } from './core-fixture.mjs'
import { addDoom, damageEnemy, drawEncounter, enemyAttack, performTest, placeDoomOnCard, relocateEnemy, spawnEnemy, startScenario } from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'

function startQueen(seats = 2, difficulty = 'standard', servantKilled = false) {
  const state = fixture('01001', seats, { campaignId: 'brethrenOfAsh', seed: 'queen-acceptance', difficulty })
  if (servantKilled) state.campaign.records.investigatorsKilledTheServantOfFlame = true
  startScenario(state, 2, [])
  settle(state)
  assert.equal(state.scenario.id, 'queenOfAsh')
  for (const inv of state.investigators) {
    inv.assets = []
    inv.hand = []
    inv.horror = 0
    inv.damage = 0
  }
  return state
}

function enterCistern(state) {
  const inv = state.investigators[state.currentSeat]
  inv.location = 'sewerTunnelsFloodedCrypt'
  inv.clues = state.investigators.length * 3
  const entry = legalMoves(state).find(command => command.rule === 'boaEnterCistern')
  assert.ok(entry)
  move(state, entry)
  settle(state)
}

test('12180 击败后六个抄本分支逐席结算并进入胜利区', () => {
  for (const harbinger of ['12139', '12140', '12141', '12142', '12143', '12144']) {
    const state = startQueen()
    state.campaign.records.servantOfElokoss = [harbinger]
    for (const inv of state.investigators) {
      inv.deck = ['01031', '01016', '01087']
      inv.resources = 0
      inv.damage = 3
      inv.horror = 3
    }
    const servant = spawnEnemy(state, '12180', state.investigators[0].location, 0, false)
    assert.equal(servant.hunter, true)
    assert.equal(servant.retaliate, true)
    servant.damageTaken = servant.health - 1
    state.debugNextTokens = ['+10']
    move(state, { action: 'fight', enemyId: servant.id })
    const choices = []
    settle(state, choice => {
      if (choice.source !== '12180') return null
      choices.push([choice.kind, choice.seat])
      if (choice.kind === 'draw') return choice.seat === 0 ? '2' : '0'
      if (choice.kind === 'search') {
        const wanted = harbinger === '12139' ? '01031' : '01016'
        assert.deepEqual(choice.options.filter(option => option.cardCode).map(option => option.cardCode), [wanted])
        return choice.seat === 0 ? choice.options.find(option => option.cardCode === wanted).id : 'skip'
      }
      return null
    })
    assert.ok(!state.enemies.some(enemy => enemy.id === servant.id))
    assert.ok(state.victoryDisplay.some(card => card.code === '12180'))
    assert.equal(state.scenarioFlags.boa.codexPhiResolvedFor, harbinger)
    const [first, second] = state.investigators
    if (harbinger === '12139' || harbinger === '12142') {
      assert.deepEqual(choices, [['search', 0], ['search', 1]])
      assert.deepEqual(first.assets.map(asset => asset.code), [harbinger === '12139' ? '01031' : '01016'])
      assert.equal(second.assets.length, 0)
      assert.deepEqual(state.investigators.map(inv => inv.resources), [0, 0])
    }
    if (harbinger === '12140') assert.deepEqual(state.investigators.map(inv => inv.damage), [0, 0])
    if (harbinger === '12141') assert.deepEqual(state.investigators.map(inv => inv.resources), [5, 5])
    if (harbinger === '12143') {
      assert.deepEqual(choices, [['draw', 0], ['draw', 1]])
      assert.deepEqual(first.hand, ['01087', '01016'])
      assert.equal(second.hand.length, 0)
    }
    if (harbinger === '12144') assert.deepEqual(state.investigators.map(inv => inv.horror), [0, 0])
  }
})

test('12181 灰烬女王胜利授予个人收藏，访客换房后可在建档买入，未获奖席位与关间购买被拒', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'arkham-collector-'))
  const relay = createRelay({ secret: 'test-arkham-collection' })
  const relayUrl = await listen(relay)
  const halls = []
  t.after(async () => {
    await Promise.all(halls.map(hall => stop(hall.server)))
    await stop(relay)
    fs.rmSync(home, { recursive: true, force: true })
  })
  let bossId
  for (const player of ['host', 'guest', 'new-host']) {
    const collectionFile = () => path.join(home, player, 'collection.json')
    const collection = createPersonalCollection(collectionFile)
    const mod = {
      ...arkham, personalCollection: collection,
      createState(settings, players, context) {
        if (settings.campaignId !== 'brethrenOfAsh') return arkham.createState(settings, players, context)
        const state = startQueen(players.length)
        state.humanSeats = players.map(player => player.seat)
        enterCistern(state)
        const boss = state.enemies.find(enemy => enemy.code === '12179')
        assert.ok(boss)
        bossId = boss.id
        state.investigators[0].location = boss.location
        state.investigators[0].clues = players.length
        const extinguish = legalMoves(state).find(command => command.rule === 'boaAct2ExtinguishFire')
        assert.ok(extinguish)
        move(state, extinguish)
        settle(state)
        assert.ok(!state.scenarioFlags.boa.fires.includes(boss.location))
        state.debugNextTokens = ['+10']
        state.enemies.find(enemy => enemy.id === bossId).damageTaken = boss.health - 1
        return state
      },
    }
    const server = createServer({ mods: [mod], persist: false })
    await server.ready
    halls.push({ server, collection, collectionFile, ...createOnlineClient(await listen(server)) })
  }
  const [host, guest, newHost] = halls
  async function startRoom(owner, visitor, campaignId) {
    const created = await owner.call('create', { relayUrl, modId: arkham.id, capacity: 2,
      fillAi: false, settings: { campaignId, playerInvestigator: '01002' } })
    assert.equal(created.ok, true, created.error)
    const joined = await visitor.call('join', { relayUrl, code: created.room.code })
    assert.equal(joined.ok, true, joined.error)
    assert.equal((await visitor.call('ready', { ready: true })).ok, true)
    const started = await owner.command('start')
    assert.equal(started.ok, true, started.error)
    return created.room.code
  }
  async function submit(hall, command, expected = true) {
    const status = await hall.call('status')
    const result = await hall.command('move', {
      sessionId: status.session.sessionId, revision: status.session.state.revision, move: command,
    })
    assert.equal(result.ok, expected, `${command.action}: ${result.error || ''}`)
    return result
  }
  const firstRoom = await startRoom(host, guest, 'brethrenOfAsh')
  assert.notEqual(host.collection.local().id, guest.collection.local().id)
  const originalOffer = guest.collection.offer(firstRoom, 'test-member')
  assert.equal(host.collection.validate(originalOffer, firstRoom, 'another-member'), null)
  await submit(host, { action: 'fight', enemyId: bossId })
  for (let count = 0; count < 12; count++) {
    const choice = (await host.call('status')).session?.state?.pendingChoice
    if (!choice) break
    const hall = choice.seat === 0 ? host : guest
    const pending = (await hall.call('status')).session.state.pendingChoice
    const option = pending.options.find(item => ['done', 'skip', 'self'].includes(item.id)) || pending.options[0]
    await submit(hall, { action: 'choose', choiceId: choice.id, optionId: option.id })
  }
  const won = (await host.call('status')).session.state.campaign
  assert.equal(won.scenarioResults.at(-1)?.resolution, 'resolution1')
  assert.equal(won.records.collectorEarned, true)
  assert.deepEqual(host.collection.local().codes, ['12181'])
  await waitFor(() => guest.collection.local().codes.includes('12181'), 8000, '访客收藏到账')
  assert.deepEqual(newHost.collection.local().codes, [])
  assert.deepEqual(createPersonalCollection(guest.collectionFile).local().codes, ['12181'])
  assert.equal((await guest.call('leave', {})).ok, true)
  assert.equal((await host.call('leave', {})).ok, true)
  const secondRoom = await startRoom(newHost, guest, 'nightOfTheZealot')
  assert.notEqual(secondRoom, firstRoom)
  await waitFor(async () => (await guest.call('status')).session?.state?.creationRewardCodes?.includes('12181'))
  assert.equal((await newHost.call('status')).session.state.creationRewardCodes, undefined)
  await submit(newHost, { action: 'hubGoSetup' })
  await waitFor(async () => (await guest.call('status')).session?.state?.uiState === 'scenarioSetup')
  await submit(newHost, { action: 'hubSelectInvestigator', code: '01002' })
  await waitFor(async () => (await guest.call('status')).session?.state?.investigators?.[0]?.code === '01002')
  await submit(guest, { action: 'hubSelectInvestigator', code: '01001' })

  const investigator = INVESTIGATORS['01001']
  const cards = buildDeck(investigator, { seed: 'collector-12181' }).playerCards
  const usedNames = new Set(cards.map(code => ALL_CARDS[code].name))
  for (const card of expandedPlayablePool()) {
    if (cards.length === 34) break
    if (card.permanent || card.xp || usedNames.has(card.name) || !matchesDeckOptions(investigator, card)) continue
    usedNames.add(card.name)
    cards.push(card.code)
  }
  assert.equal(cards.length, 34)
  const deck = [...cards, '01059', '12181']
  const rejected = await submit(newHost, { action: 'hubSetDeck', codes: deck }, false)
  assert.match(rejected.error, /收藏.*解锁/)
  await submit(guest, { action: 'hubSetDeck', codes: [...deck, '12181'] }, false)
  await submit(guest, { action: 'hubSetDeck', codes: [...deck.slice(1), '01075'] }, false)
  await submit(guest, { action: 'hubSetDeck', codes: deck })
  const final = (await guest.call('status')).session.state.campaign.investigators[1]
  assert.equal(final.deck.filter(code => code === '12181').length, 1)
  assert.ok(final.deck.includes('01059'))
  assert.equal(replacementAnalysis({ ...final, xp: 10 }, '12181').allowed, false)
  await submit(guest, { action: 'hubConfirmDeck' })
  await submit(newHost, { action: 'hubAutoDeck' })
  await submit(newHost, { action: 'hubConfirmDeck' })
  await submit(guest, { action: 'hubDoneSeat' })
  await submit(newHost, { action: 'hubDoneSeat' })
  const leader = (await newHost.call('status')).session.state.legalMoves.find(command =>
    command.action === 'hubSetLeader' && command.leadSeat === 0)
  if (leader) await submit(newHost, leader)
  const begin = (await newHost.call('status')).session.state.legalMoves.find(command => command.action === 'hubBeginScenario')
  assert.ok(begin)
  await submit(newHost, begin)
  await waitFor(async () => (await guest.call('status')).session?.state?.investigators?.[1]?.assets
    ?.some(card => card.code === '12181'), 8000, '永久奖励随新战役入场')
})

test('12170 重生在两种幕进度下均以同一卡替换幕与密谋，并消耗或翻转唯一首领副本', () => {
  for (const entered of [false, true]) {
    const state = startQueen()
    if (entered) enterCistern(state)
    const original = state.enemies.find(enemy => enemy.code === '12179')
    if (original) {
      original.damageTaken = 3
      original.attachments = [{ code: '01038', id: 'kept-attachment' }]
    }
    state.agendaIndex = 1
    state.doom = state.agendas[1].doomThreshold - 1
    transact(state, 'queenAdvanceRebirth', (draft, events) => addDoom(draft, 1, events))
    assert.equal(state.acts[state.actIndex].originalCode, '12171')
    assert.equal(state.agendas[state.agendaIndex].originalCode, '12171')
    assert.equal(state.locations.find(location => location.id === 'undergroundCistern').revealed, true)
    assert.ok(!state.scenarioZones.setAside.includes('12179'))
    assert.equal(state.enemies.filter(enemy => ['12179', '12179b'].includes(enemy.code)).length, 1)
    const mother = state.enemies.find(enemy => enemy.code === '12179b')
    assert.equal(mother.health, 15)
    assert.equal(mother.hunter, true)
    assert.equal(mother.massive, true)
    assert.equal(mother.retaliate, true)
    assert.equal(Boolean(mother.immobile), false)
    if (original) {
      assert.equal(mother.id, original.id)
      assert.equal(mother.damageTaken, 3)
      assert.equal(mother.attachments[0].id, 'kept-attachment')
    }
    assert.ok(!legalMoves(state).some(command => command.rule === 'boaAct2ExtinguishFire'))
  }
})

test('12171 最后在场的调查员被毁灭替换的直接伤害击败，真实翻面并记录战役失败', () => {
  const state = startQueen(1)
  state.agendaIndex = 2
  state.investigators[0].damage = state.investigators[0].health - 1
  state.encounterDeck = []
  state.encounterDiscard = []
  const events = move(state, { action: 'endTurn' })
  settle(state)
  assert.ok(events.some(event => event.presentation?.code === '12171' && event.presentation.face === 'back'))
  assert.equal(state.campaign.scenarioResults.at(-1)?.resolution, 'noResolution')
  assert.equal(state.campaign.records.elokossWasReborn, true)
  assert.equal(state.campaign.investigators[0].status, 'killed')
})

test('12173 12174 水库进入和轮末异教徒移动，耗尽线索立即补满，调查阶段末只弃重整非精英异教徒', () => {
  const state = startQueen(1)
  enterCistern(state)
  const boss = state.enemies.find(enemy => enemy.code === '12179')
  const cistern = () => state.locations.find(location => location.id === 'undergroundCistern')
  const inv = () => state.investigators[0]
  inv().clues = 1
  const extinguish = legalMoves(state).find(command => command.rule === 'boaAct2ExtinguishFire')
  assert.equal(extinguish?.scriptCard, 'act')
  move(state, extinguish)
  settle(state)
  assert.equal(inv().clues, 0)
  assert.ok(!cistern().attachments.some(card => card.code === '12129'))
  cistern().clues = 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state)
  assert.equal(cistern().clues, 2)
  assert.equal(inv().clues, 1)
  inv().location = 'sewerCulvert'
  const ready = spawnEnemy(state, '12188', cistern().id, null, true)
  const exhausted = spawnEnemy(state, '12188', cistern().id, null, true)
  exhausted.exhausted = true
  const remote = spawnEnemy(state, '12188', 'sewerTunnelsFloodedCrypt', null, true)
  const elite = enemy(state, { location: cistern().id, engagedSeat: null, traits: ['Cultist', 'Elite'], elite: true })
  state.encounterDeck = ['dissonantVoices']
  const doom = state.doom
  move(state, { action: 'endTurn' })
  settle(state)
  assert.ok(!state.enemies.some(enemy => enemy.id === ready.id))
  assert.ok([elite.id, exhausted.id].every(id => state.enemies.some(enemy => enemy.id === id)))
  assert.equal(state.enemies.find(enemy => enemy.id === remote.id)?.location, cistern().id)
  assert.equal(state.doom, doom + 2, '祭品毁灭加上神话阶段的毁灭')
  assert.equal(state.encounterDiscard.filter(code => code === '12188').length, 1)

  inv().location = cistern().id
  const target = state.enemies.find(enemy => enemy.id === boss.id)
  target.damageTaken = target.health - 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'fight', enemyId: target.id })
  settle(state)
  assert.equal(state.campaign.scenarioResults.at(-1)?.resolution, 'resolution1')
})

test('12175 水闸跨席付费，亲自选择检定，失败保留敌人，成功正常击败首领并结算撤退者', () => {
  const state = startQueen()
  enterCistern(state)
  state.investigators.forEach(inv => { inv.clues = 1 })
  const entry = legalMoves(state).find(command => command.rule === 'boaEnterSluice')
  assert.ok(entry)
  move(state, entry)
  settle(state)
  assert.deepEqual(state.investigators.map(inv => inv.clues), [0, 0])
  assert.equal(state.investigators[0].location, 'sluiceControl')
  const valve = () => legalMoves(state).find(command => command.rule === 'boaOpenSluiceValve')
  state.investigators[0].actionsLeft = 3
  state.debugNextTokens = ['autofail']
  move(state, valve())
  settle(state, choice => choice.kind === 'skill' ? 'agility' : null)
  assert.equal(state.lastTestResult.skill, 'agility')
  assert.ok(state.enemies.some(enemy => enemy.code === '12179'))
  move(state, { action: 'endTurn' })
  settle(state)
  move(state, legalMoves(state).find(command => command.rule === 'boaCulvertResign'))
  settle(state)
  assert.equal(state.investigators[1].resigned, true)
  state.debugNextTokens = ['+10']
  move(state, valve())
  settle(state, choice => choice.kind === 'skill' ? 'combat' : null)
  assert.equal(state.campaign.scenarioResults.at(-1)?.resolution, 'resolution3')
  assert.ok(!state.enemies.some(enemy => enemy.code === '12179'))
  assert.equal(state.campaign.investigators[0].status, 'killed')
  assert.equal(state.campaign.investigators[1].status, 'active')
})

test('12177 伤害骑士经正常伤害入口连带俄洛寇斯，火势保护仍生效且致命时走结局 1', () => {
  const state = startQueen(1)
  enterCistern(state)
  const boss = state.enemies.find(enemy => enemy.code === '12179')
  const knight = spawnEnemy(state, '12177', 'sewerTunnelsFloodedCrypt', null, true)
  const hurtKnight = () => transact(state, 'queenHurtKnight', (draft, events) =>
    damageEnemy(draft, draft.enemies.find(enemy => enemy.id === knight.id), 1, 0, events))
  hurtKnight()
  assert.equal(state.enemies.find(enemy => enemy.id === boss.id).damageTaken, 0)
  state.investigators[0].clues = 1
  move(state, legalMoves(state).find(command => command.rule === 'boaAct2ExtinguishFire'))
  settle(state)
  hurtKnight()
  assert.equal(state.enemies.find(enemy => enemy.id === boss.id).damageTaken, 1)
  state.enemies.find(enemy => enemy.id === boss.id).damageTaken = boss.health - 1
  state.investigators[0].location = knight.location
  state.debugNextTokens = ['+10']
  move(state, { action: 'fight', enemyId: knight.id })
  settle(state)
  assert.equal(state.campaign.scenarioResults.at(-1)?.resolution, 'resolution1')
})

test('12179 正面俄洛寇斯固定在水库且不借机攻击，用本人线索五次破坏仪式', () => {
  const state = startQueen()
  enterCistern(state)
  const boss = state.enemies.find(enemy => enemy.code === '12179')
  const inv = () => state.investigators[0]
  assert.equal(boss.health, 15)
  assert.equal(boss.massive, true)
  assert.equal(boss.retaliate, true)
  relocateEnemy(state, boss, 'sewerTunnelsFloodedCrypt', [])
  assert.equal(boss.location, 'undergroundCistern')
  inv().actionsLeft = 3
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(inv().damage, 0)
  assert.equal(inv().horror, 0)
  state.investigators[1].clues = 10
  const disrupt = () => legalMoves(state).find(command => command.rule === 'boaDisruptElokossRite')
  assert.equal(disrupt(), undefined)
  inv().clues = 10
  for (let i = 1; i <= 5; i++) {
    move(state, disrupt())
    settle(state)
    if (i === 5) break
    assert.equal(state.enemies.find(enemy => enemy.id === boss.id).clues, i)
    assert.equal(inv().clues, 10 - 2 * i)
    assert.equal(state.investigators[1].clues, 10)
  }
  assert.equal(state.campaign.scenarioResults.at(-1)?.resolution, 'resolution2')
})

test('12179b 躲避烈焰主母后立即重整，本轮只保护躲避者且次轮可再次攻击', () => {
  const state = startQueen()
  state.agendaIndex = 1
  state.doom = state.agendas[1].doomThreshold - 1
  transact(state, 'queenAdvanceMother', (draft, events) => addDoom(draft, 1, events))
  const id = state.enemies.find(enemy => enemy.code === '12179b').id
  for (const inv of state.investigators) inv.location = 'undergroundCistern'
  state.debugNextTokens = ['+10']
  move(state, { action: 'evade', enemyId: id })
  settle(state)
  const findMother = draft => draft.enemies.find(enemy => enemy.id === id)
  assert.equal(findMother(state).exhausted, false)
  const attack = seat => transact(state, 'queenMotherAttack', (draft, events) =>
    enemyAttack(draft, findMother(draft), draft.investigators[seat], events, '敌人阶段攻击'))
  attack(0)
  assert.deepEqual([state.investigators[0].damage, state.investigators[0].horror], [0, 0])
  attack(1)
  assert.deepEqual([state.investigators[1].damage, state.investigators[1].horror], [3, 3])
  state.round++
  findMother(state).exhausted = false
  attack(0)
  assert.deepEqual([state.investigators[0].damage, state.investigators[0].horror], [3, 3])
})

test('12169 聚集于此防止着火地点的敌人受伤，翻面生成搁置的仆从并令检定失败者受直接恐惧', () => {
  for (const servantKilled of [false, true]) {
    const state = startQueen(2, 'standard', servantKilled)
    const local = spawnEnemy(state, '12188', 'sewerCulvert', null, true)
    const remote = spawnEnemy(state, '12189', 'sewerTunnelsFloodedCrypt', null, true)
    transact(state, 'queenDrawFire', (draft, events) =>
      drawEncounter(draft, draft.investigators[0], events, { code: '12129' }))
    for (const id of [local.id, remote.id]) {
      transact(state, 'queenDamageEnemy', (draft, events) =>
        damageEnemy(draft, draft.enemies.find(enemy => enemy.id === id), 1, 0, events))
    }
    assert.equal(state.enemies.find(enemy => enemy.id === local.id)?.damageTaken, 0)
    assert.equal(state.enemies.find(enemy => enemy.id === remote.id)?.damageTaken, 1)
    assert.equal(state.scenarioZones.setAside.includes('12180'), !servantKilled)

    const soak = asset(state, '01018')
    state.doom = state.agendas[0].doomThreshold - 1
    state.debugNextTokens = ['autofail', '+10']
    transact(state, 'queenAdvanceGathering', (draft, events) => addDoom(draft, 1, events))
    assert.equal(state.agendas[state.agendaIndex].code, '12170')
    assert.equal(state.enemies.find(enemy => enemy.code === '12180')?.location, servantKilled ? undefined : 'undergroundCistern')
    assert.ok(!state.scenarioZones.setAside.includes('12180'))
    assert.deepEqual(state.investigators.map(inv => inv.horror), [1, 0])
    assert.equal(state.investigators[0].assets.find(card => card.id === soak.id).horror ?? 0, 0)
  }
})

test('12168 灰烬女王：两档真实标记结果、攻击及躲避异教徒额外揭示、失败后抽取弃牌堆的火', () => {
  for (const difficulty of ['standard', 'hard']) {
    const state = startQueen(1, difficulty)
    const hard = difficulty === 'hard'
    const perform = (token, baseValue) => {
      state.chaosBag = [token]
      transact(state, 'queenChaosToken', (draft, events) =>
        performTest(draft, 0, 'willpower', 3, { baseValue }, events))
      return state.lastTestResult
    }
    const here = state.locations.find(location => location.id === state.investigators[0].location)
    state.encounterDiscard = ['12129', '12166']
    assert.equal(perform('elderthing', 0).success, false)
    assert.deepEqual(state.encounterDiscard, ['12166'])
    assert.ok(state.locations.find(location => location.id === here.id).attachments.some(card => card.code === '12129'))
    assert.equal(perform('skull', 6).value, hard ? 4 : 5)
    assert.equal(perform('tablet', 6).value, hard ? 2 : 4)
    state.locations.find(location => location.id === here.id).traits.push('Ritual Site')
    const siteResult = perform('tablet', 9)
    if (hard) assert.equal(siteResult.success, false)
    else assert.equal(siteResult.value, 5)

    for (const action of ['fight', 'evade']) {
      for (const cultist of [false, true]) {
        const combat = startQueen(1, difficulty)
        const target = enemy(combat, { traits: cultist ? ['Cultist'] : ['Monster'] })
        combat.chaosBag = ['cultist', '0']
        combat.debugNextTokens = ['cultist', '0']
        move(combat, { action, enemyId: target.id })
        settle(combat)
        assert.deepEqual(combat.lastTestResult.drawn, cultist ? ['cultist', '0'] : ['cultist'])
      }
    }
  }
})

test('12172 进入水库后由进入者抽取一张搁置的火，其余火与两名敌人洗入遭遇牌库', () => {
  const state = startQueen()
  move(state, { action: 'endTurn' })
  settle(state)
  const entering = state.investigators[1]
  assert.equal(state.currentSeat, entering.seat)
  entering.location = 'sewerTunnelsFloodedCrypt'
  entering.clues = 6
  state.clues = 6
  assert.equal(state.scenarioZones.setAside.filter(code => code === '12129').length, 5)
  const enter = legalMoves(state, entering.seat).find(command => command.rule === 'boaEnterCistern')
  assert.ok(enter)
  const events = move(state, enter)
  while (state.pendingChoice) {
    const choice = state.pendingChoice
    events.push(...move(state, { action: 'choose', choiceId: choice.id, optionId: choice.options[0].id }))
  }

  assert.equal(state.acts[state.actIndex].code, '12173')
  assert.equal(state.investigators[1].location, 'undergroundCistern')
  assert.equal(state.investigators[0].location, 'sewerCulvert')
  const cistern = state.locations.find(location => location.id === 'undergroundCistern')
  assert.equal(cistern.attachments.filter(card => card.code === '12129').length, 1)
  const draw = events.find(event => event.presentation?.effect === 'encounter' && event.presentation.code === '12129')
  assert.equal(draw?.presentation.seat, entering.seat)
  assert.equal(state.encounterDeck.filter(code => code === '12129').length, 4)
  for (const code of ['12177', '12178']) {
    assert.equal(state.encounterDeck.filter(card => card === code).length, 1)
  }
  assert.ok(['12129', '12177', '12178', '12179'].every(code => !state.scenarioZones.setAside.includes(code)))
  const boss = state.enemies.find(enemy => enemy.code === '12179')
  assert.equal(boss?.location, 'undergroundCistern')
  assert.ok(state.locations.some(location => location.id === 'sluiceControl'))
  assert.ok(!state.scenarioZones.setAsideLocations.includes('sluiceControl'))
})

function transact(state, action, execute, select = () => null) {
  const choices = []
  const events = [...resolveTransaction(state, 0, { action }, execute)]
  for (let count = 0; state.pendingChoice; count++) {
    assert.ok(count < 30, '选择必须完成')
    const choice = state.pendingChoice
    choices.push(choice)
    const optionId = select(choice)
      ?? choice.options.find(option => ['done', 'skip', 'self', 'continue'].includes(option.id))?.id
      ?? choice.options[0].id
    events.push(...resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId }, execute))
  }
  return { choices, events }
}

function queenDraw(state, code, select) {
  state.encounterDeck.push(code)
  return transact(state, 'queenAcceptanceDraw', (draft, seat, action, events) =>
    drawEncounter(draft, draft.investigators[draft.currentSeat], events), select)
}

test('12183 12185 12186 12187 入隧道从遭遇堆弃至敌人并抽出，三个回合末地点各自结算', () => {
  const state = startQueen()
  const inv = () => state.investigators[0]
  const pipes = 'sewerTunnelsInfestedPipes'
  state.encounterDeck = ['12190', '12188', '12191', '12192']
  move(state, { action: 'move', locationId: pipes })
  settle(state)
  assert.equal(inv().location, pipes)
  assert.deepEqual(state.encounterDeck, ['12190'])
  assert.deepEqual(state.encounterDiscard.slice(-2), ['12192', '12191'])
  assert.equal(state.enemies.find(enemy => enemy.code === '12188').location, pipes)
  const cases = [
    ['sewerTunnelsFloodedCrypt', null],
    ['sewerTunnelsSmugglersCache', 'skip'],
    ['sewerTunnelsSmugglersCache', 'take'],
    ['sewerTunnelsToxicWastePit', null],
  ]
  for (const [id, option] of cases) {
    const draft = startQueen()
    const first = () => draft.investigators[0]
    move(draft, { action: 'move', locationId: id })
    settle(draft)
    first().resources = 0
    first().hand = ['01087', '01031']
    move(draft, { action: 'endTurn' })
    settle(draft, choice => {
      if (choice.kind === 'reaction' && option === 'take') return choice.options.find(item => item.id !== 'skip')?.id
      return choice.source === '12187' ? '1' : null
    })
    assert.equal(first().horror, id.endsWith('Crypt') ? 1 : 0)
    assert.equal(first().resources, option === 'take' ? 1 : 0)
    assert.deepEqual(first().hand, id.endsWith('Pit') ? ['01087'] : ['01087', '01031'])
  }
})

test('12188 12189 生成毁灭适用替换，轮末在同距离无毁灭敌人之间选择', () => {
  const state = startQueen(1)
  const here = state.investigators[0].location
  const zealot = spawnEnemy(state, '12188', here, null, true)
  assert.equal(zealot.doom, 1)
  assert.equal(zealot.aloof, true)
  const magician = spawnEnemy(state, '12189', here, null, true)
  assert.equal(magician.hunter, true)
  assert.equal(magician.retaliate, true)
  magician.doom = 1
  magician.exhausted = true
  const left = enemy(state, { location: here, exhausted: true, engagedSeat: null })
  const right = enemy(state, { location: here, exhausted: true, engagedSeat: null })
  state.encounterDeck = ['dissonantVoices']
  move(state, { action: 'endTurn' })
  settle(state, choice => {
    if (choice.source !== '12189') return null
    assert.deepEqual(new Set(choice.options.map(option => option.id)), new Set([left.id, right.id]))
    return right.id
  })
  assert.equal(state.enemies.find(enemy => enemy.id === left.id).doom ?? 0, 0)
  assert.equal(state.enemies.find(enemy => enemy.id === right.id).doom, 1)
  const replacement = startQueen(1)
  replacement.agendaIndex = replacement.agendas.findIndex(agenda => agenda.code === '12171')
  const replaced = spawnEnemy(replacement, '12188', here, null, true)
  assert.equal(replaced.doom ?? 0, 0)
  assert.equal(replacement.investigators[0].damage, 1)
})

test('12190 12191 12192 显现失败逐个放置毁灭、无目标时搜索抽取，并结算支援选择和伤害', () => {
  const state = startQueen(1)
  const inv = () => state.investigators[0]
  const location = inv().location
  const first = enemy(state, { location, traits: ['Cultist'] })
  const second = enemy(state, { location, traits: ['Cultist'] })
  const notCultist = enemy(state, { location, traits: ['Monster'] })
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12190', choice => choice.source === '12190' && choice.options.some(option => option.id === second.id)
    ? second.id : null)
  assert.equal(state.enemies.find(enemy => enemy.id === first.id).doom, 1)
  assert.equal(state.enemies.find(enemy => enemy.id === second.id).doom, 1)
  assert.equal(state.enemies.find(enemy => enemy.id === notCultist.id).doom ?? 0, 0)
  state.encounterDeck = ['12188', '12192']
  state.encounterDiscard = ['12189']
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12190', choice => choice.options.find(option => option.cardCode === '12188')?.id)
  assert.ok(state.enemies.some(enemy => enemy.code === '12188' && enemy.doom === 1))
  assert.ok(state.encounterDiscard.includes('12189'))
  const soak = asset(state, '01087')
  const story = asset(state, '12115', { isStoryAsset: true })
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12191', choice => choice.source === '12191' ? soak.id : null)
  assert.equal(inv().assets.find(card => card.id === soak.id).doom, 1)
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12191', choice => choice.source === '12191' ? 'damage' : null)
  assert.equal(inv().damage, 2)
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12192')
  assert.equal(inv().horror, 1)
  assert.deepEqual(inv().assets.map(card => card.id), [story.id])
  assert.ok(inv().discard.includes('01087'))
})

test('12193 威胁不重复，回合开始真实弃牌或揭示弱点，打出和投入限制持续到轮末', () => {
  const state = startQueen()
  const inv = () => state.investigators[0]
  queenDraw(state, '12193')
  queenDraw(state, '12193')
  assert.equal(inv().threat.filter(card => card.code === '12193').length, 1)
  const nextRound = () => {
    state.encounterDeck = ['dissonantVoices', 'dissonantVoices']
    for (let seat = 0; seat < 2; seat++) {
      move(state, { action: 'endTurn' })
      settle(state)
    }
  }
  inv().deck = ['01035', '01016', '01087', '01031', '01087']
  nextRound()
  assert.ok(inv().discard.includes('01031'))
  assert.equal(state.effects.filter(effect => effect.sourceCode === '12193').length, 1)
  inv().threat = inv().threat.filter(card => card.code === '12193')
  inv().resources = 5
  inv().hand = ['01087', '01039']
  assert.ok(!legalMoves(state).some(command => command.action === 'play' && command.cardId === '01087'))
  state.debugNextTokens = ['+10']
  let sawCommit = false
  transact(state, 'queenTypedCommit', (draft, seat, action, events) => performTest(draft, 0, 'intellect', 2, {}, events), choice => {
    if (choice.kind !== 'commit' || choice.seat !== 0) return null
    sawCommit = true
    assert.ok(!choice.options.some(option => option.id === '0'))
    return choice.options.some(option => option.id === '1') ? '1' : null
  })
  assert.ok(sawCommit)
  const threat = inv().threat.find(card => card.code === '12193')
  const discard = legalMoves(state).find(command => command.assetId === threat.id || command.entityId === threat.id)
  move(state, discard)
  settle(state)
  assert.ok(!inv().threat.some(card => card.id === threat.id))
  assert.ok(!legalMoves(state).some(command => command.action === 'play' && command.cardId === '01087'))
  nextRound()
  inv().threat = []
  assert.ok(legalMoves(state).some(command => command.action === 'play' && command.cardId === '01087'))
  queenDraw(state, '12193')
  inv().hand = ['01016', '01031', '01039']
  inv().deck = ['01035', '01096', '01087']
  nextRound()
  assert.ok(inv().discard.includes('01096'))
  assert.equal(inv().hand.length, 1)
  assert.ok(!state.effects.some(effect => effect.sourceCode === '12193'))
})

test('12194 12195 丢弃选定类型，险境仅抽牌者选类型且每席各自完成弃牌', () => {
  const state = startQueen()
  const first = () => state.investigators[0]
  const second = () => state.investigators[1]
  first().hand = ['01016', '01087', '01039']
  first().actionsLeft = 3
  state.debugNextTokens = ['autofail']
  queenDraw(state, '12194', choice => choice.source === '12194' ? 'asset' : null)
  assert.equal(first().actionsLeft, 2)
  assert.deepEqual(first().hand, ['01039'])
  assert.ok(first().discard.includes('01016') && first().discard.includes('01087'))
  second().hand = ['01092', '01039', '01087']
  second().location = first().location
  state.debugNextTokens = ['autofail']
  const result = queenDraw(state, '12195', choice => {
    if (choice.source === '12195' && choice.kind === 'effect') {
      assert.equal(choice.seat, 0)
      return 'skill'
    }
    if (choice.source === '12195' && choice.kind === 'discard') {
      assert.equal(choice.seat, 1)
      return choice.options.find(option => option.cardCode === '01092')?.id
    }
    if (choice.seat === 1 && choice.kind === 'commit') assert.fail('险境时其他席位不能投入')
    return null
  })
  assert.ok(result.choices.some(choice => choice.source === '12195' && choice.kind === 'discard'))
  assert.deepEqual(first().hand, [])
  assert.deepEqual(second().hand, ['01039', '01087'])
})

test('12182 下水道涵洞与五条隧道双向连接，撤退消耗行动且免借机攻击', () => {
  const state = startQueen()
  const culvert = state.locations.find(location => location.code === '12182')
  const tunnelIds = state.locations.filter(location => /^1218[3-7]$/.test(location.code)).map(location => location.id).sort()
  assert.equal(tunnelIds.length, 5)
  assert.deepEqual(culvert.connections.slice().sort(), tunnelIds)
  for (const tunnelId of tunnelIds) {
    assert.ok(state.locations.find(location => location.id === tunnelId).connections.includes(culvert.id))
  }
  enemy(state, { damage: 1, horror: 1 })
  const resign = legalMoves(state, 0).find(command => command.rule === 'boaCulvertResign')
  assert.equal(resign?.actions, 1)
  const events = move(state, resign)
  settle(state)
  assert.equal(state.investigators[0].resigned, true)
  assert.equal(state.investigators[0].damage, 0)
  assert.equal(state.investigators[0].horror, 0)
  assert.equal(state.currentSeat, 1)
  assert.ok(!events.some(event => event.attackKind === 'opportunity' || event.kind === 'enemyHarm'))
})

test('12184 第一次和再次进入杂草隧道时各失去 1 个额外行动，离开时不扣', () => {
  const state = startQueen()
  const inv = state.investigators[0]
  inv.actionsLeft = 7
  for (const [locationId, actionsLeft] of [
    ['sewerTunnelsOvergrownTunnels', 5],
    ['sewerCulvert', 4],
    ['sewerTunnelsOvergrownTunnels', 2],
  ]) {
    move(state, { action: 'move', locationId })
    settle(state)
    assert.equal(state.investigators[0].location, locationId)
    assert.equal(state.investigators[0].actionsLeft, actionsLeft)
  }
})

test('12178 烈焰兆使攻击后治疗自己和同地点敌人各 1 点，异处敌人不受影响', () => {
  const state = startQueen()
  const herald = spawnEnemy(state, '12178', 'sewerCulvert', 0, true)
  const local = spawnEnemy(state, '12188', 'sewerCulvert', null, true)
  const remote = spawnEnemy(state, '12189', 'sewerTunnelsFloodedCrypt', null, true)
  assert.equal(herald.hunter, true)
  for (const enemy of [herald, local, remote]) enemy.damageTaken = 1
  transact(state, 'queenHeraldAttack', (draft, events) =>
    enemyAttack(draft, draft.enemies.find(enemy => enemy.id === herald.id), draft.investigators[0], events, '敌人阶段攻击'))
  for (const [id, damage] of [[herald.id, 0], [local.id, 0], [remote.id, 1]]) {
    assert.equal(state.enemies.find(enemy => enemy.id === id).damageTaken, damage)
  }
})

test('12171 密谋与场上卡的毁灭均实际替换为全员直接伤害', () => {
  const state = startQueen()
  state.agendaIndex = state.agendas.findIndex(agenda => agenda.code === '12171')
  state.doom = 0
  const soaks = state.investigators.map(inv => asset(state, '01018', {}, inv.seat).id)
  const zealot = spawnEnemy(state, '12188', 'sewerCulvert', null, true)
  const initialDoom = zealot.doom
  const initialDamage = state.investigators.map(inv => inv.damage)
  const agenda = transact(state, 'queenAgendaDoom', (draft, events) => addDoom(draft, 1, events))
  const card = transact(state, 'queenEnemyDoom', (draft, events) =>
    placeDoomOnCard(draft, draft.enemies.find(enemy => enemy.id === zealot.id), 1, events))
  assert.equal(state.doom, 0)
  assert.equal(state.enemies.find(enemy => enemy.id === zealot.id).doom, initialDoom)
  assert.deepEqual(state.investigators.map(inv => inv.damage), initialDamage.map(damage => damage + 2))
  for (const inv of state.investigators) {
    assert.equal(inv.assets.find(asset => asset.id === soaks[inv.seat]).damage ?? 0, 0)
  }
  for (const step of [agenda, card]) {
    assert.ok(!step.choices.some(choice => choice.kind === 'assign-damage'))
    assert.deepEqual(step.events.filter(event => event.kind === 'harm' && event.direct).map(event => event.seat), [0, 1])
  }
})

test('12171 神话阶段自动放置毁灭同样实际替换为直接伤害', () => {
  const state = startQueen(1)
  state.agendaIndex = state.agendas.findIndex(agenda => agenda.code === '12171')
  state.doom = 0
  state.encounterDeck = []
  state.encounterDiscard = []
  const soak = asset(state, '01018')
  const round = state.round
  const events = move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(state.round, round + 1)
  assert.equal(state.doom, 0)
  assert.equal(state.investigators[0].damage, 1)
  assert.equal(state.investigators[0].assets.find(card => card.id === soak.id).damage ?? 0, 0)
  assert.ok(events.some(event => event.kind === 'harm' && event.direct && event.damage === 1))
})

test('12176 真实抽到灰烬重生发起意志 4，失败按较多的伤害或恐惧造成 2 点直接伤害或恐惧', () => {
  for (const [token, damage, horror, expectedDamage, expectedHorror, tiedChoice] of [
    ['autofail', 1, 0, 3, 0],
    ['autofail', 0, 1, 0, 3],
    ['autofail', 0, 0, 2, 0, 'damage'],
    ['autofail', 0, 0, 0, 2, 'horror'],
    ['+1', 1, 0, 1, 0],
  ]) {
    const state = startQueen(1)
    Object.assign(state.investigators[0], { damage, horror })
    const soakId = asset(state, '01018').id
    state.chaosBag = [token]
    state.encounterDeck.push('12176')
    const { events, choices } = transact(state, 'queenDrawAshenRebirth', (draft, log) =>
      drawEncounter(draft, draft.investigators[0], log), choice => {
      if (choice.source !== '12176' || choice.kind !== 'effect') return null
      assert.ok(tiedChoice)
      assert.deepEqual(choice.options.map(option => option.id), ['damage', 'horror'])
      return tiedChoice
    })
    assert.equal(state.lastTestResult.difficulty, 4)
    assert.equal(state.lastTestResult.skill, 'willpower')
    assert.equal(state.lastTestResult.success, token !== 'autofail')
    assert.equal(state.investigators[0].damage, expectedDamage)
    assert.equal(state.investigators[0].horror, expectedHorror)
    assert.equal(state.investigators[0].assets.find(asset => asset.id === soakId).damage ?? 0, 0)
    assert.equal(state.investigators[0].assets.find(asset => asset.id === soakId).horror ?? 0, 0)
    assert.equal(choices.some(choice => choice.source === '12176' && choice.kind === 'effect'), Boolean(tiedChoice))
    assert.ok(!choices.some(choice => choice.kind === 'assign-damage' || choice.kind === 'assign-horror'))
    assert.equal(events.filter(event => event.kind === 'harm' && event.direct).length, token === 'autofail' ? 1 : 0)
    assert.equal(state.encounterDiscard.filter(code => code === '12176').length, 1)
  }
})
