import assert from 'node:assert/strict'
import test from 'node:test'
import { addDoom, drawEncounter, enemyAttack, getStat, performTest, placeDoomOnCard, resolveHunterMove, spawnEnemy, validateMove } from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'
import { asset, enemy, fixture, legalMoves, move, settle } from './core-fixture.mjs'

function startFlames() {
  return fixture('01001', 1, { campaignId: 'brethrenOfAsh' })
}

function endTurn(state, select) {
  move(state, { action: 'endTurn' })
  settle(state, select)
}

function flamesDraw(state, code, select = () => null) {
  state.encounterDeck.push(code)
  const execute = (draft, seat, command, events) => drawEncounter(draft, draft.investigators[seat], events)
  resolveTransaction(state, state.currentSeat, { action: 'flamesAcceptanceDraw' }, execute)
  for (let count = 0; state.pendingChoice; count++) {
    assert.ok(count < 30)
    const choice = state.pendingChoice
    const optionId = select(choice) ?? choice.options.find(option => ['done', 'skip', 'self'].includes(option.id))?.id
      ?? choice.options[0].id
    resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId }, execute)
  }
}

function flamesLocation(state, code, id, values = {}) {
  const existing = state.locations.find(location => location.id === id)
  if (existing) return Object.assign(existing, { revealed: true, ...values })
  const location = { id, code, originalCode: code, revealed: true, shroud: 1, clues: 0, connections: [], ...values }
  state.locations.push(location)
  return location
}

test('12113 从连接地点引入指定敌人并实际交战，保留其他敌人且免借机攻击', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  const here = flamesLocation(state, '12113', 'yourFriendsRoom', { connections: ['dormitories'] })
  state.investigators[0].location = here.id
  state.investigators[1].location = 'dormitories'
  const enemies = [enemy(state, { location: 'dormitories', engagedSeat: 1 }),
    enemy(state, { location: 'dormitories', engagedSeat: null })]
  enemy(state, { location: here.id, engagedSeat: 0, damage: 2, horror: 2 })
  const command = legalMoves(state).find(command => command.action === 'entityAbility' && command.entityId === here.id)
  assert.ok(command)
  const before = state.investigators[0].actionsLeft
  move(state, command)
  settle(state, choice => choice.source === '12113' ? enemies[0].id : null)
  assert.equal(state.investigators[0].actionsLeft, before - 1)
  assert.deepEqual([state.investigators[0].damage, state.investigators[0].horror], [0, 0])
  const target = state.enemies.find(enemy => enemy.id === enemies[0].id)
  assert.deepEqual([target.location, target.engagedSeat], [here.id, 0])
  assert.equal(state.enemies.find(enemy => enemy.id === enemies[1].id).location, 'dormitories')
})

test('12118 12119 12120 发现线索触发实际弃牌和每轮抽牌，图书馆双行动且各席每局限一次', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  const inv = () => state.investigators[state.currentSeat]
  const science = flamesLocation(state, '12118', 'scienceHall', { clues: 1 })
  inv().location = science.id
  inv().hand = ['01016', '01087']
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state, choice => choice.options.find(option => option.cardCode === '01016')?.id)
  assert.deepEqual(inv().hand, ['01087'])
  const observatory = flamesLocation(state, '12119', 'warrenObservatory', { clues: 2 })
  inv().location = observatory.id
  for (const expectedHand of [2, 2]) {
    state.debugNextTokens = ['+10']
    move(state, { action: 'investigate' })
    settle(state, choice => choice.kind === 'reaction' ? choice.options.find(option => option.id !== 'skip')?.id : null)
    assert.equal(inv().hand.length, expectedHand)
  }
  const library = flamesLocation(state, '12120', 'orneLibrary')
  for (const investigator of state.investigators) investigator.location = library.id
  for (const seat of [0, 1]) {
    const action = () => legalMoves(state).find(command => command.action === 'entityAbility' && command.entityId === library.id)
    const [hand, actions] = [inv().hand.length, inv().actionsLeft]
    move(state, action())
    settle(state)
    assert.deepEqual([inv().hand.length, inv().actionsLeft], [hand + 3, actions - 2])
    assert.equal(action(), undefined)
    if (seat === 0) endTurn(state)
  }
})

test('12122 敌人阶段地狱犬攻击后选择弃置自己的支援，其他时机攻击不弃牌', () => {
  const state = startFlames()
  const inv = () => state.investigators[0]
  const hellhound = spawnEnemy(state, '12122', inv().location, 0, false)
  assert.equal(hellhound.hunter, true)
  const first = asset(state, '01087')
  const second = asset(state, '01031')
  enemyAttack(state, hellhound, inv(), [], '', { kind: 'opportunity' })
  assert.deepEqual(inv().assets.map(card => card.id), [first.id, second.id])
  state.encounterDeck = ['dissonantVoices']
  endTurn(state, choice => choice.source === '12122' ? second.id : null)
  assert.deepEqual(inv().assets.map(card => card.id), [first.id])
  assert.ok(inv().discard.includes('01031'))
})

test('12124 12125 险境选择直接伤害并涌动或推进密谋，真相只附一份并可由同地点队友弃置', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  const inv = () => state.investigators[0]
  const oldAgenda = state.agendaIndex
  state.doom = state.agendas[oldAgenda].doomThreshold - 1
  flamesDraw(state, '12124', choice => choice.source === '12124' ? 'doom' : null)
  assert.equal(state.agendaIndex, oldAgenda + 1)
  state.encounterDeck = ['12128']
  state.debugNextTokens = ['+10']
  asset(state, '01018')
  flamesDraw(state, '12124', choice => choice.source === '12124' ? 'harm' : null)
  assert.deepEqual([inv().damage, inv().horror], [1, 1])
  assert.deepEqual(state.encounterDiscard.slice(-2), ['12124', '12128'])
  flamesDraw(state, '12125')
  flamesDraw(state, '12125')
  assert.equal(inv().threat.filter(card => card.code === '12125').length, 1)
  const here = state.locations.find(location => location.id === inv().location)
  here.clues = 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state)
  assert.equal(inv().horror, 2)
  state.investigators[1].location = inv().location
  endTurn(state)
  const id = inv().threat.find(card => card.code === '12125').id
  const remove = legalMoves(state).find(command => command.entityId === id || command.threatId === id)
  assert.ok(remove)
  const before = state.investigators[1].actionsLeft
  move(state, remove)
  settle(state)
  assert.equal(state.investigators[1].actionsLeft, before - 2)
  assert.ok(!inv().threat.some(card => card.code === '12125'))
})

test('12126 12127 12128 显现使用实际手牌数与失败差值，逐项兑现弃牌、退回线索、恐惧及资源损失', () => {
  const state = startFlames()
  const inv = () => state.investigators[0]
  state.encounterDeck = ['12128']
  state.debugNextTokens = ['+10']
  flamesDraw(state, '12126')
  assert.deepEqual(state.encounterDiscard.slice(-2), ['12126', '12128'])
  const here = () => state.locations.find(location => location.id === inv().location)
  const clues = here().clues
  inv().clues = 1
  state.debugNextTokens = ['autofail']
  flamesDraw(state, '12126', choice => choice.source === '12126' && choice.options.some(option => option.id === 'clue') ? 'clue' : null)
  assert.deepEqual([inv().clues, here().clues, inv().horror], [0, clues + 1, 2])
  inv().hand = ['01016', '01087']
  state.debugNextTokens = ['autofail']
  flamesDraw(state, '12127', choice => choice.kind === 'skill' ? 'intellect' : null)
  assert.deepEqual([state.lastTestResult.skill, state.lastTestResult.difficulty, inv().damage, inv().hand.length], ['intellect', 2, 1, 1])
  inv().resources = 3
  state.debugNextTokens = ['autofail']
  flamesDraw(state, '12128', choice => choice.source === '12128' ? 'discard' : null)
  assert.deepEqual([inv().hand.length, inv().resources], [0, 1])
})

test('12131 12132 敌人在场提高突变检定难度，显现失败与实际击败分别结算同地点全员恐惧', () => {
  const state = fixture('01001', 3, { campaignId: 'brethrenOfAsh' })
  const here = state.investigators[0].location
  state.investigators[1].location = here
  state.investigators[2].location = 'dormitories'
  const target = spawnEnemy(state, '12132', here, 0, false)
  state.debugNextTokens = ['autofail']
  flamesDraw(state, '12131', choice => choice.source === '12131' ? 'horror' : null)
  assert.equal(state.lastTestResult.difficulty, 4)
  assert.deepEqual(state.investigators.map(inv => inv.horror), [1, 1, 0])
  state.enemies.find(enemy => enemy.id === target.id).damageTaken = target.health - 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'fight', enemyId: target.id })
  settle(state)
  assert.ok(!state.enemies.some(enemy => enemy.id === target.id))
  assert.deepEqual(state.investigators.map(inv => inv.horror), [2, 2, 0])
})

test('12109 12110 12111 12112 烈火渐起按真实回合与行动推进四幕，守恒移动火势、仆从和剧情支援', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  const act = () => state.acts[state.actIndex]?.code
  const payAtRoundEnd = () => {
    for (const _ of state.investigators) endTurn(state, choice => {
      if (choice.kind === 'act') return 'advance'
      if (choice.kind === 'investigator' && choice.source === '12111') return '1'
      return null
    })
  }
  state.investigators.forEach(inv => { inv.clues = 2 })
  const bystander = spawnEnemy(state, '12123', 'yourFriendsRoom', null, true)
  bystander.exhausted = true
  assert.equal(act(), '12109')
  assert.ok(!legalMoves(state).some(command => command.action === 'advanceAct'))
  endTurn(state)
  assert.equal(act(), '12109')
  endTurn(state)
  assert.equal(act(), '12109', '领队可拒绝支付')
  payAtRoundEnd()
  assert.equal(act(), '12110')
  assert.ok(!state.enemies.some(enemy => enemy.id === bystander.id))
  assert.ok(state.encounterDiscard.includes('12123'))
  assert.ok(!state.scenarioZones.setAside.includes('12114'))
  const servant = state.enemies.find(enemy => enemy.code === '12114')
  assert.equal(servant.location, 'dormitories')
  servant.damageTaken = 2
  assert.ok(state.locations.find(loc => loc.id === 'yourFriendsRoom').attachments.some(card => card.code === '12129'))

  const current = state.currentSeat
  state.investigators[1 - current].location = 'miskatonicQuad'
  state.investigators[current].location = 'dormitories'
  move(state, { action: 'move', locationId: 'miskatonicQuad' })
  settle(state)
  assert.equal(act(), '12111')
  assert.ok(!state.locations.some(location => location.id === 'yourFriendsRoom'))
  assert.ok(!state.scenarioFlags.boa.fires.includes('yourFriendsRoom'))
  assert.equal(state.encounterDiscard.filter(code => code === '12129').length, 5)
  assert.equal(state.setAsideEnemies.find(enemy => enemy.id === servant.id)?.damageTaken, 0)
  assert.ok(['orneLibrary', 'scienceHall', 'warrenObservatory'].every(id => state.locations.some(loc => loc.id === id)))

  state.doom = 0
  state.investigators[0].location = 'orneLibrary'
  state.investigators[0].clues = 5
  state.investigators[1].clues = 1
  assert.ok(!legalMoves(state).some(command => command.action === 'advanceAct'))
  payAtRoundEnd()
  assert.equal(act(), '12111', '必须由图书馆的调查员共同支付')
  state.investigators[1].location = 'orneLibrary'
  const quad = () => state.locations.find(loc => loc.id === 'miskatonicQuad')
  const before = quad().clues
  payAtRoundEnd()
  assert.equal(act(), '12112')
  assert.deepEqual(state.investigators.map(inv => inv.clues), [0, 0])
  assert.equal(quad().clues, before + 6)
  const armitage = state.investigators[1].assets.find(asset => asset.code === '12115')
  assert.deepEqual(armitage?.ignoredSlots, ['ally'])
  assert.ok(!state.scenarioZones.setAside.includes('12115'))
  assert.equal(state.enemies.find(enemy => enemy.id === servant.id)?.location, 'miskatonicQuad')
  assert.equal(state.scenarioFlags.boa.fires.length, 2)
  assert.equal(state.encounterDiscard.filter(code => code === '12129').length, 3)

  for (const inv of state.investigators) inv.clues = 1
  state.investigators[state.currentSeat].location = 'miskatonicQuad'
  state.enemies.find(enemy => enemy.id === servant.id).damageTaken = servant.health - 2
  const action = legalMoves(state).find(command => command.rule === 'boaAct4DealDamage')
  const resign = legalMoves(state).find(command => command.rule === 'boaAct4Resign')
  assert.equal(action?.actions, 0)
  assert.equal(resign?.noOpportunityAttack, true)
  const trial = structuredClone(state)
  move(trial, resign)
  settle(trial)
  assert.equal(trial.investigators[state.currentSeat].resigned, true)
  move(state, action)
  settle(state, choice => {
    if (choice.kind === 'target') return servant.id
    if (choice.source === 'blazeOfGlory') return 'r2'
    return null
  })
  assert.equal(state.campaign.scenarioResults[0]?.resolution, 'resolution2')
})

test('12114 烈焰仆从按人数设置生命，猎手移动后优先交战敏捷最低的调查员并反击', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  state.locations.push({ id: 'dormitories', code: '12117', connections: ['yourFriendsRoom'], clues: 0, revealed: true })
  state.investigators[0].agility = 4
  state.investigators[1].agility = 1
  const hunter = spawnEnemy(state, '12114', 'dormitories', null, true)
  assert.equal(hunter.health, 10)
  assert.equal(hunter.hunter, true)
  resolveHunterMove(state, hunter)
  assert.equal(hunter.location, 'yourFriendsRoom')
  assert.equal(hunter.engagedSeat, 1)

  const solo = startFlames()
  const servant = spawnEnemy(solo, '12114', 'yourFriendsRoom', 0, true)
  assert.equal(servant.health, 5)
  solo.chaosBag = ['autofail']
  move(solo, { action: 'fight', enemyId: servant.id })
  settle(solo)
  assert.deepEqual([solo.investigators[0].damage, solo.investigators[0].horror], [2, 2])
})

test('12123 旁人被弃掉不放置毁灭，被击败时毁灭可推进当前密谋', () => {
  const state = startFlames()
  const witness = spawnEnemy(state, '12123', 'yourFriendsRoom', null, true)
  move(state, legalMoves(state).find(command => command.rule === 'boaParleyBystander'))
  settle(state)
  assert.ok(!state.enemies.some(enemy => enemy.id === witness.id))
  assert.equal(state.doom, 0)
  const victim = spawnEnemy(state, '12123', 'yourFriendsRoom', null, true)
  victim.damageTaken = victim.health - 1
  state.doom = state.agendas[0].doomThreshold - 1
  state.debugNextTokens = ['+10', '+10']
  move(state, { action: 'fight', enemyId: victim.id })
  settle(state)
  assert.ok(!state.enemies.some(enemy => enemy.id === victim.id))
  assert.equal(state.agendaIndex, 1)
})

test('12105 烈火渐起的两档标记数值、石碑额外揭示和旧神失败阈值从技能检定结算', () => {
  for (const difficulty of ['standard', 'hard']) {
    const state = fixture('01001', 1, { campaignId: 'brethrenOfAsh', difficulty })
    const hard = difficulty === 'hard'
    const perform = (tokens, baseValue) => {
      state.chaosBag = tokens
      state.debugNextTokens = tokens.slice()
      const run = (draft, events) => performTest(draft, 0, 'willpower', 3, { baseValue }, events)
      resolveTransaction(state, 0, { action: 'flamesChaosToken' }, run)
      for (let count = 0; state.pendingChoice; count++) {
        assert.ok(count < 15, '混乱标记检定必须完成')
        const { seat, id, options } = state.pendingChoice
        const optionId = options.find(option => ['done', 'self'].includes(option.id))?.id ?? options[0].id
        resolveTransaction(state, seat, { action: 'choose', choiceId: id, optionId }, run)
      }
      return state.lastTestResult
    }
    assert.equal(perform(['skull'], 6).value, hard ? 4 : 5)
    const damage = state.investigators[0].damage
    const tablet = perform(['tablet', '0'], 2)
    assert.deepEqual(tablet.drawn, ['tablet', '0'])
    assert.equal(tablet.value, hard ? 0 : 1)
    assert.equal(state.investigators[0].damage, damage + 1)
    assert.equal(perform(['tablet', '0'], 6).success, true)
    assert.equal(state.investigators[0].damage, damage + 1)
    state.encounterDiscard = ['12129', '12130', '12129', '12131']
    assert.equal(perform(['elderthing'], 8).value, hard ? 4 : 5)
    assert.deepEqual(state.encounterDiscard, ['12129', '12130', '12129', '12131'])
    assert.equal(perform(['elderthing'], hard ? 6 : 5).value, 2)
    if (!hard) {
      assert.deepEqual(state.encounterDiscard, ['12129', '12130', '12129', '12131'])
      assert.equal(perform(['elderthing'], 4).value, 1)
    }
    assert.deepEqual(state.encounterDiscard, ['12129', '12130', '12131'])
    assert.ok(state.locations[0].attachments.some(card => card.code === '12129'))
  }
})

for (const [code, index, skill, harm] of [
  ['12106', 0, 'willpower', 'horror'],
  ['12107', 1, 'agility', 'damage'],
]) {
  test(`${code} 密谋正面谈判选择旁人遣散，推进后按席位结算失败后果并保留遭遇牌区域守恒`, () => {
    const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
    state.agendaIndex = index
    const witnesses = [enemy(state, { code: '12123' }), enemy(state, { code: '12123' })]
    const parley = legalMoves(state, 0).find(move => move.rule === 'boaParleyBystander')
    assert.equal(parley?.scriptCard, 'agenda')
    state.chaosBag = ['autofail']
    move(state, parley)
    settle(state)
    assert.equal(state.enemies.length, 2)
    state.chaosBag = ['0']
    move(state, parley)
    settle(state, choice => choice.kind === 'target' ? witnesses[1].id : null)
    assert.ok(state.enemies.some(enemy => enemy.id === witnesses[0].id))
    assert.ok(!state.enemies.some(enemy => enemy.id === witnesses[1].id))
    assert.equal(state.encounterDiscard.filter(card => card === '12123').length, 1)

    state.doom = state.agendas[index].doomThreshold - 1
    state.encounterDeck = ['12121', '12121', '12121']
    state.debugNextTokens = ['autofail', '+10']
    endTurn(state)
    endTurn(state)
    assert.equal(state.agendaIndex, index + 1)
    assert.equal(state.lastTestResult.skill, skill)
    assert.deepEqual(state.investigators.map(inv => inv[harm]), [1, 0])
    assert.equal(state.encounterDiscard.filter(card => card === '12129').length, index === 1 ? 4 : 0)
    assert.equal(state.scenarioZones.setAside.filter(card => card === '12129').length, index === 1 ? 1 : 5)
  })
}

test('12116 大学广场仅两人以内的本人回合可零行动移动，跨席共享每轮一次限制', () => {
  const ownMove = (state, seat) => legalMoves(state, seat).find(command => command.rule === 'boaQuadQuickMove')
  for (const seats of [2, 3]) {
    const state = fixture('01001', seats, { campaignId: 'brethrenOfAsh' })
    state.locations.push(
      { id: 'miskatonicQuad', code: '12116', connections: ['yourFriendsRoom'], clues: 0, revealed: true },
    )
    for (const inv of state.investigators) inv.location = 'miskatonicQuad'
    if (seats === 3) {
      assert.equal(ownMove(state, 0), undefined)
      continue
    }
    const before = state.investigators[0].actionsLeft
    const command = ownMove(state, 0)
    assert.equal(command?.actions, 0)
    assert.ok(validateMove(state, 1, command))
    move(state, command)
    settle(state)
    assert.equal(state.investigators[0].location, 'yourFriendsRoom')
    assert.equal(state.investigators[0].actionsLeft, before)
    endTurn(state)
    assert.equal(state.currentSeat, 1)
    assert.equal(ownMove(state, 1), undefined)
    endTurn(state)
    state.investigators[state.currentSeat].location = 'miskatonicQuad'
    assert.ok(ownMove(state, state.currentSeat))
  }
})

test('12108 野火遍地仅在密谋放置毁灭时由领队抽火，翻面仅击败仍在游戏的调查员并记肉体创伤', () => {
  const state = fixture('01001', 3, { campaignId: 'brethrenOfAsh' })
  state.agendaIndex = 2
  state.campaign.leadSeat = 1
  state.investigators[2].resigned = true
  state.encounterDiscard = ['12129', '12130']
  const witness = enemy(state, { code: '12123', exhausted: true })
  const parley = legalMoves(state, 0).find(move => move.rule === 'boaParleyBystander')
  assert.equal(parley?.scriptCard, 'agenda')
  const events = []
  placeDoomOnCard(state, witness, 1, events)
  assert.deepEqual(state.encounterDiscard, ['12129', '12130'])
  addDoom(state, 1, events)
  assert.deepEqual(state.encounterDiscard, ['12130'])
  const draw = events.find(event => event.presentation?.effect === 'encounter' && event.presentation.code === '12129')
  assert.equal(draw?.presentation.seat, 1)
  assert.ok(state.locations[0].attachments.some(card => card.code === '12129'))
  move(state, parley)
  settle(state)
  assert.ok(!state.enemies.some(enemy => enemy.id === witness.id))
  assert.ok(state.encounterDiscard.includes('12123'))
  state.doom = state.agendas[2].doomThreshold - 1
  endTurn(state)
  endTurn(state)
  const result = state.campaign.scenarioResults.find(item => item.scenarioId === 'spreadingFlames')
  assert.equal(result?.resolution, 'noResolution')
  assert.deepEqual(result.investigators.map(inv => inv.defeated), [true, true, false])
  assert.deepEqual(Object.values(state.campaign.investigators).map(inv => inv.trauma.physical), [1, 1, 0])
})

test('12117 宿舍行动各治愈一点伤害与恐惧，每位调查员每局限一次', () => {
  const state = fixture('01001', 2, { campaignId: 'brethrenOfAsh' })
  state.locations.push({ id: 'dormitories', code: '12117', connections: [], clues: 0, revealed: true })
  for (const inv of state.investigators) Object.assign(inv, { location: 'dormitories', damage: 2, horror: 2 })
  for (const seat of [0, 1]) {
    const findAction = () => legalMoves(state, seat).find(command => command.rule === 'boaDormHeal')
    const before = state.investigators[seat].actionsLeft
    const command = findAction()
    assert.equal(command?.actions, 1)
    move(state, command)
    settle(state)
    const inv = state.investigators[seat]
    assert.deepEqual([inv.damage, inv.horror, inv.actionsLeft], [1, 1, before - 1])
    assert.equal(findAction(), undefined)
    if (seat === 0) endTurn(state)
  }
})

test('12115 阿米蒂奇只能从获奖牌组打出，提升意志和智识，每轮仅首个行动免借机攻击', () => {
  const state = startFlames()
  const investigator = () => state.investigators[0]
  const stats = () => ['willpower', 'intellect'].map(skill => getStat(state, investigator(), skill))
  const baseStats = stats()
  const baseResources = investigator().resources
  const play = { action: 'play', cardId: '12115' }
  investigator().hand.push(play.cardId)
  assert.ok(!legalMoves(state, 0).some(action => action.action === play.action && action.cardId === play.cardId))

  state.campaign.investigators[0].deck.push(play.cardId)
  move(state, play)
  settle(state)
  assert.ok(investigator().assets.some(card => card.code === play.cardId))
  assert.equal(investigator().resources, baseResources - 3)
  assert.deepEqual(stats(), baseStats.map(value => value + 1))

  endTurn(state)
  assert.equal(state.round, 2)
  enemy(state, { damage: 1, horror: 0 })
  const initialDamage = investigator().damage
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(investigator().damage, initialDamage)
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(investigator().damage, initialDamage + 1)
})

test('12121 烈焰领唱由神话阶段抽出并交战，调查员攻击失败时反击', () => {
  const state = startFlames()
  state.encounterDeck = ['12121']
  endTurn(state)
  const cantor = state.enemies.find(card => card.code === '12121')
  assert.ok(cantor)
  assert.equal(cantor.engagedSeat, 0)
  assert.equal(cantor.location, state.investigators[0].location)
  assert.deepEqual([cantor.fight, cantor.evade, cantor.health, cantor.damage, cantor.horror], [2, 2, 2, 1, 0])
  assert.equal(cantor.retaliate, true)
  assert.ok(!state.encounterDiscard.includes('12121'))

  state.chaosBag = ['autofail']
  const initialDamage = state.investigators[0].damage
  move(state, { action: 'fight', enemyId: cantor.id })
  settle(state)
  assert.equal(state.lastTestResult.success, false)
  assert.equal(state.investigators[0].damage, initialDamage + 1)
})

test('12129 着火了从真实遭遇抽牌附属，阶段结算并在灭火成功后进入弃牌堆', () => {
  const state = startFlames()
  const code = '12129'
  const location = () => state.locations.find(card => card.id === state.investigators[0].location)
  const attached = () => (location().attachments || []).some(card => card.code === code)
  state.encounterDeck = [code]
  endTurn(state)
  assert.ok(attached())
  assert.ok(!state.encounterDiscard.includes(code))

  const ally = asset(state, '01018', { damage: 1 })
  const regular = enemy(state, { health: 1, exhausted: true, engagedSeat: null })
  const elite = enemy(state, { health: 1, elite: true, exhausted: true, engagedSeat: null })
  const initialDamage = state.investigators[0].damage
  state.encounterDeck = ['dissonantVoices']
  endTurn(state)
  assert.equal(state.investigators[0].damage, initialDamage + 1)
  assert.ok(!state.investigators[0].assets.some(card => card.id === ally.id))
  assert.ok(!state.enemies.some(card => card.id === regular.id))
  assert.equal(state.enemies.find(card => card.id === elite.id)?.damageTaken, 0)

  const extinguish = legalMoves(state, 0).find(move => move.rule === 'boaExtinguishFire')
  assert.ok(extinguish)
  state.chaosBag = ['autofail']
  move(state, extinguish)
  settle(state)
  assert.ok(attached())
  state.chaosBag = ['+1']
  move(state, extinguish)
  settle(state)
  assert.ok(!attached())
  assert.equal(state.encounterDiscard.filter(cardCode => cardCode === code).length, 1)
})

test('12129 调查员可在等距地点中选择，无法前往的地点不参与选择', () => {
  const state = startFlames()
  const code = '12129'
  const quadId = 'miskatonicQuad'
  const destinationIds = ['scienceHall', 'warrenObservatory', 'orneLibrary']
  const disconnected = state.locations[0]
  for (const id of [quadId, ...destinationIds]) {
    state.locations.push({ ...state.scenario.locations[id], revealed: true, attachments: [] })
  }
  state.investigators[0].location = quadId
  state.encounterDeck = [code, code]
  endTurn(state)
  const fireAt = id => state.locations.find(location => location.id === id)?.attachments?.some(card => card.code === code)
  assert.ok(fireAt(quadId))

  const selected = destinationIds[1]
  let choseFireLocation = false
  endTurn(state, choice => {
    if (choice.kind !== 'location' || choice.source !== code) return null
    assert.deepEqual(choice.options.map(option => option.id).sort(), [...destinationIds].sort())
    choseFireLocation = true
    return selected
  })
  assert.ok(choseFireLocation)
  assert.ok(fireAt(selected))
  assert.ok(!fireAt(disconnected.id))
  assert.ok(!state.encounterDiscard.includes(code))
})

test('12129 没有可达且未着火的地点时弃掉遭遇牌', () => {
  const state = startFlames()
  const code = '12129'
  const id = 'scienceHall'
  state.locations.push({ ...state.scenario.locations[id], revealed: true, attachments: [] })
  state.encounterDeck = [code, code]
  endTurn(state)
  endTurn(state)
  const fireCounts = state.locations.map(location => location.attachments?.filter(card => card.code === code).length || 0)
  assert.deepEqual(fireCounts, [1, 0])
  assert.equal(state.encounterDiscard.filter(cardCode => cardCode === code).length, 1)
})

test('12130 有毒烟雾经神话阶段显现，调查员选技能并按失败差值承伤', () => {
  for (const [skill, token, expectedDamage] of [['agility', '-1', 2], ['willpower', '0', 0]]) {
    const state = startFlames()
    state.encounterDeck = ['12130']
    state.chaosBag = [token]
    const initialDamage = state.investigators[0].damage
    let choseSkill = false
    endTurn(state, choice => {
      if (choice.kind !== 'skill') return null
      assert.deepEqual(choice.options.map(option => option.id).sort(), ['agility', 'willpower'])
      choseSkill = true
      return skill
    })
    assert.ok(choseSkill)
    assert.equal(state.lastTestResult.skill, skill)
    assert.equal(state.lastTestResult.difficulty, 3)
    assert.equal(state.investigators[0].damage, initialDamage + expectedDamage)
    assert.equal(state.encounterDiscard.filter(code => code === '12130').length, 1)
  }
})
