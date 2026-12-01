import test from 'node:test'
import assert from 'node:assert/strict'
import { addDoom, drawEncounter, performTest, relocateInvestigator, resolveHunterMove, scenarioRuntime, spawnEnemy, startScenario } from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'
import { asset, enemy, fixture, legalMoves, move, settle } from './core-fixture.mjs'

function smoke({ seats = 2, burned = false, difficulty = 'standard' } = {}) {
  const state = fixture('01001', seats, { campaignId: 'brethrenOfAsh', seed: 'smoketest', difficulty })
  state.campaign.records.miskatonicUniversityBurned = burned
  startScenario(state, 1, [])
  settle(state)
  assert.equal(state.scenario.id, 'smokeAndMirrors')
  return state
}

function run(state, execute, select = () => null) {
  const seat = state.currentSeat
  resolveTransaction(state, seat, { action: 'acceptanceSmoke' }, execute)
  for (let attempts = 0; state.pendingChoice; attempts += 1) {
    assert.ok(attempts < 100, '过多的待决选择')
    const { seat: chooser, id: choiceId, options } = state.pendingChoice
    const optionId = select(state.pendingChoice)
      ?? options.find(option => option.id === 'done')?.id ?? options[0].id
    resolveTransaction(state, chooser, { action: 'choose', choiceId, optionId }, execute)
  }
}

function draw(state, code, select) {
  state.encounterDeck.push(code)
  run(state, (draft, seat, command, events) => drawEncounter(draft, draft.investigators[seat], events), select)
}

function endRound(state) {
  state.encounterDeck = state.investigators.map(() => '12166')
  for (const _ of state.investigators) {
    move(state, { action: 'endTurn' })
    settle(state)
  }
}

function enterSmokeLocation(state, code, id) {
  const old = state.locations.find(location => location.id === id)
  if (old) Object.assign(old, { code, originalCode: code, revealed: true })
  else state.locations.push({ id, code, originalCode: code, revealed: true, clues: 1, shroud: 1, traits: ['Arkham'], connections: [] })
  state.investigators[state.currentSeat].location = id
  return state.locations.find(location => location.id === id)
}

const smokeAbility = (state, id, targetId) => legalMoves(state).find(command =>
  command.action === 'entityAbility' && command.entityId === id
    && (targetId == null || command.targetId === targetId))
const acceptReaction = choice => choice.kind === 'reaction'
  ? choice.options.find(option => option.id !== 'skip')?.id : null

test('12145 12146 12150 发现街区线索获得资源或治疗盟友，最后线索触发一次付费打出盟友', () => {
  const state = smoke()
  const first = () => state.investigators[0]
  const second = () => state.investigators[1]
  first().resources = 5
  first().actionsLeft = 10
  const bank = enterSmokeLocation(state, '12145', 'downtownFirstBank')
  bank.clues = 1
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state, acceptReaction)
  assert.equal(first().resources, 6)
  const sanatorium = enterSmokeLocation(state, '12146', 'downtownSanatorium')
  sanatorium.clues = 1
  second().location = sanatorium.id
  second().horror = 1
  const ally = asset(state, '01018', { horror: 1 }, 1)
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state, choice => choice.source === '12146' ? ally.id : acceptReaction(choice))
  assert.equal(second().assets.find(card => card.id === ally.id).horror, 0)
  assert.equal(second().horror, 1)
  const easttown = enterSmokeLocation(state, '12150', 'easttown')
  easttown.clues = 2
  first().deck = ['01018', '01087']
  for (const clues of [1, 0]) {
    state.debugNextTokens = ['+10']
    move(state, { action: 'investigate' })
    settle(state, choice => choice.source === '12150' && choice.kind === 'search'
      ? choice.options.find(option => option.cardCode === '01018')?.id : acceptReaction(choice))
    assert.equal(state.locations.find(location => location.id === easttown.id).clues, clues)
    assert.equal(first().assets.some(card => card.code === '01018'), clues === 0)
  }
  assert.equal(first().resources, 2)
  state.locations.find(location => location.id === easttown.id).clues = 1
  first().deck.push('01033')
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state, acceptReaction)
  assert.ok(!first().assets.some(card => card.code === '01033'))
})

test('12147 12148 12149 医院分配治疗、商店检索真实牌库顶以及跨地点发现线索', () => {
  const state = smoke()
  const first = () => state.investigators[0]
  const second = () => state.investigators[1]
  first().actionsLeft = 12
  first().hand = []
  const hospital = enterSmokeLocation(state, '12147', 'uptownHospital')
  second().location = hospital.id
  first().damage = 2
  second().damage = 2
  const heal = smokeAbility(state, hospital.id)
  move(state, heal)
  let chosen = 0
  settle(state, choice => choice.source === '12147' ? `investigator:${chosen++}` : null)
  assert.deepEqual(state.investigators.map(inv => inv.damage), [1, 1])
  assert.equal(smokeAbility(state, hospital.id), undefined)
  const shop = enterSmokeLocation(state, '12148', 'uptownMagickShoppe')
  first().deck = ['01065', ...Array(9).fill('01087'), '01060']
  move(state, smokeAbility(state, shop.id))
  settle(state, choice => choice.source === '12148' ? choice.options.find(option => option.cardCode === '01060')?.id : null)
  assert.deepEqual(first().hand, ['01060'])
  assert.equal(first().deck.length, 10)
  move(state, smokeAbility(state, shop.id))
  settle(state)
  assert.equal(first().hand.length, 2, '找不到符合的支援时正常抽牌')
  const north = enterSmokeLocation(state, '12149', 'northside')
  first().resources = 10
  Object.assign(state.locations.find(location => location.id === shop.id), { clues: 2, traits: ['Arkham'] })
  const before = first().clues
  move(state, smokeAbility(state, north.id, shop.id))
  settle(state)
  assert.equal(first().resources, 5)
  assert.equal(first().clues, before + 1)
  assert.equal(state.locations.find(location => location.id === shop.id).clues, 1)
  assert.equal(smokeAbility(state, north.id, shop.id), undefined)
})

test('12151 12152 12153 商人区免行动移动，滨水区双费调查，南区跨席分配并共享轮限', () => {
  const state = smoke()
  const first = () => state.investigators[0]
  const merchant = enterSmokeLocation(state, '12151', 'merchantDistrict')
  const destination = merchant.connections.find(id => state.locations.some(location => location.id === id))
  assert.ok(destination)
  const actions = first().actionsLeft
  move(state, smokeAbility(state, merchant.id))
  settle(state, choice => choice.options.some(option => option.id === destination) ? destination : null)
  assert.equal(first().location, destination)
  assert.equal(first().actionsLeft, actions)
  first().location = merchant.id
  assert.equal(smokeAbility(state, merchant.id), undefined)
  const waterfront = enterSmokeLocation(state, '12152', 'waterfrontDistrict')
  waterfront.clues = 1
  first().actionsLeft = 1
  assert.ok(!legalMoves(state).some(command => command.action === 'investigate'))
  first().actionsLeft = 2
  state.debugNextTokens = ['+10']
  move(state, { action: 'investigate' })
  settle(state)
  assert.equal(first().actionsLeft, 0)
  assert.equal(state.locations.find(location => location.id === waterfront.id).clues, 0)
  const south = enterSmokeLocation(state, '12153', 'southside')
  state.investigators[1].location = south.id
  for (const inv of state.investigators) inv.deck = Array(4).fill('01087')
  first().actionsLeft = 2
  const hands = state.investigators.map(inv => inv.hand.length)
  move(state, smokeAbility(state, south.id))
  let draws = 0
  settle(state, choice => choice.source === '12153' ? (draws++ === 0 ? '0' : '1') : null)
  assert.deepEqual(state.investigators.map(inv => inv.hand.length), [hands[0] + 1, hands[1] + 2])
  assert.equal(first().actionsLeft, 0)
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(smokeAbility(state, south.id), undefined)
})

test('12154 12156 弃指定手牌后增加秘密，校园折扣打出弃牌堆支援并执行每局限制', () => {
  const state = smoke()
  const inv = () => state.investigators[0]
  inv().actionsLeft = 6
  inv().hand = ['01087']
  const hill = enterSmokeLocation(state, '12154', 'frenchHill')
  const book = asset(state, '01031')
  move(state, smokeAbility(state, hill.id, book.id))
  settle(state, choice => choice.source === '12154' && choice.kind === 'effect' ? 'secret' : null)
  assert.ok(inv().discard.includes('01087'))
  assert.equal(inv().assets.find(card => card.id === book.id).useTokens.secret, 1)
  assert.equal(smokeAbility(state, hill.id, book.id), undefined)
  const campus = enterSmokeLocation(state, '12156', 'miskatonicUniversityQuietCampus')
  inv().discard.push('01060')
  inv().resources = 1
  move(state, smokeAbility(state, campus.id))
  settle(state, choice => choice.options.find(option => option.cardCode === '01060')?.id)
  assert.equal(inv().resources, 0)
  assert.ok(inv().assets.some(card => card.code === '01060'))
  assert.ok(!inv().discard.includes('01060'))
  inv().resources = 9
  inv().discard.push('01061')
  assert.equal(smokeAbility(state, campus.id), undefined)
})

test('12157 移动收取起终点附属费用，效果移动也支付，成功检定解除附属', () => {
  const state = smoke()
  const inv = () => state.investigators[0]
  const here = inv().location
  const there = state.locations.find(location => location.id === here).connections[0]
  const attachments = () => state.locations.find(location => location.id === here).attachments
  draw(state, '12157')
  draw(state, '12157')
  assert.equal(attachments().filter(card => card.code === '12157').length, 1)
  inv().actionsLeft = 0
  run(state, (draft, seat, command, events) => relocateInvestigator(draft, seat, there, events))
  assert.equal(inv().location, here)
  inv().actionsLeft = 1
  run(state, (draft, seat, command, events) => relocateInvestigator(draft, seat, there, events))
  assert.deepEqual([inv().location, inv().actionsLeft], [there, 0])
  draw(state, '12157')
  inv().actionsLeft = 2
  assert.ok(!legalMoves(state).some(command => command.action === 'move' && command.locationId === here))
  inv().actionsLeft = 3
  move(state, { action: 'move', locationId: here })
  settle(state)
  assert.deepEqual([inv().location, inv().actionsLeft], [here, 0])
  inv().actionsLeft = 1
  state.debugNextTokens = ['+10']
  move(state, smokeAbility(state, attachments()[0].id))
  settle(state, choice => choice.kind === 'skill' ? 'intellect' : null)
  assert.equal(state.lastTestResult.difficulty, 4)
  assert.ok(!attachments().some(card => card.code === '12157'))
  assert.equal(state.encounterDiscard.filter(code => code === '12157').length, 2)
})

test('12158 12159 12161 12165 遭遇检定兑现行动与线索损失，洪水可叠加且轮末弃置', () => {
  const state = smoke({ seats: 3 })
  const inv = () => state.investigators[0]
  const loc = () => state.locations.find(location => location.id === inv().location)
  const shroud = () => scenarioRuntime(state, []).locationShroud(loc().id, 0)
  inv().actionsLeft = 3
  inv().clues = 2
  const clues = loc().clues
  let choices = 0
  state.debugNextTokens = ['autofail']
  draw(state, '12158', choice => choice.source === '12158' ? (choices++ === 0 ? 'action' : 'clue') : null)
  assert.deepEqual([inv().actionsLeft, inv().clues, loc().clues], [2, 0, clues + 2])
  const originalShroud = shroud()
  draw(state, '12159')
  draw(state, '12159')
  assert.equal(shroud(), originalShroud + 8)
  inv().clues = 2
  state.debugNextTokens = ['autofail']
  draw(state, '12161')
  assert.deepEqual([state.lastTestResult.difficulty, inv().clues, inv().horror], [4, 1, 1])
  state.investigators[1].location = loc().id
  state.investigators[2].location = state.locations.find(location => location.id !== loc().id).id
  const damage = state.investigators.map(other => other.damage)
  state.debugNextTokens = ['autofail']
  draw(state, '12165')
  assert.deepEqual(state.investigators.map(other => other.damage), damage.map((amount, seat) => amount + (seat < 2 ? 1 : 0)))
  endRound(state)
  assert.equal(shroud(), originalShroud)
  assert.equal(state.encounterDiscard.filter(code => code === '12159').length, 2)
})

test('12160 12163 12164 最近敌人的毁灭与移动攻击、涌动及资源猎物按真实遭遇结算', () => {
  const state = smoke()
  const inv = () => state.investigators[0]
  const at = inv().location
  const next = state.locations.find(location => location.id === at).connections[0]
  const first = enemy(state, { location: next, engagedSeat: null, damage: 1, horror: 0 })
  const tied = enemy(state, { location: next, engagedSeat: null })
  const enemyById = id => state.enemies.find(enemy => enemy.id === id)
  draw(state, '12160', choice => choice.source === '12160' ? first.id : null)
  assert.equal(enemyById(first.id).doom, 1)
  assert.equal(enemyById(tied.id).doom ?? 0, 0)
  enemyById(tied.id).doom = 1
  state.encounterDeck = ['12161']
  state.debugNextTokens = ['+10']
  draw(state, '12160')
  assert.deepEqual(state.encounterDiscard.slice(-2), ['12160', '12161'])
  state.encounterDeck = ['12161']
  state.debugNextTokens = ['+10']
  state.investigators[1].location = state.locations.find(loc => loc.id !== at && loc.id !== next).id
  inv().assets = []
  const damage = inv().damage
  draw(state, '12163', choice => choice.source === '12163' ? first.id : null)
  assert.deepEqual([enemyById(first.id).location, enemyById(first.id).engagedSeat], [at, 0])
  assert.equal(inv().damage, damage + 1)
  assert.deepEqual(state.encounterDiscard.slice(-2), ['12163', '12161'])
  inv().resources = 1
  draw(state, '12164')
  const gangster = state.enemies.find(enemy => enemy.code === '12164')
  assert.deepEqual([inv().resources, gangster.prey, gangster.hunter, gangster.retaliate], [0, 'mostResources', true, true])
  const damageBefore = inv().damage
  draw(state, '12164')
  assert.ok(inv().damage > damageBefore)
  state.investigators[1].location = at
  state.investigators[1].resources = 5
  const hunting = spawnEnemy(state, '12164', next, null, true)
  run(state, (draft, seat, command, events) =>
    resolveHunterMove(draft, draft.enemies.find(enemy => enemy.id === hunting.id), events))
  assert.equal(enemyById(hunting.id).engagedSeat, 1)
  assert.equal(state.investigators[1].resources, 4)
})

test('12134 12137 正常推进逐席抽取搁置弱点，记录战役牌组，伤害只在持有者回合结算并可跨席弃置', () => {
  const state = smoke()
  state.campaign.leadSeat = 1
  state.doom = state.agendas[0].doomThreshold - 1
  const beforeCounts = state.investigators.map(inv => inv.deck.length)
  const events = []
  addDoom(state, 1, events)
  assert.equal(state.agendas[state.agendaIndex].code, '12135')
  assert.equal(state.scenarioZones.setAside.filter(code => code === '12137').length, 2)
  const [first, second] = state.investigators.map(inv => inv.threat.find(card => card.code === '12137'))
  assert.ok(first?.id && second?.id && first.id !== second.id)
  const revealSeats = events.filter(event => event.kind === 'weakness' && event.code === '12137').map(event => event.seat)
  assert.deepEqual(revealSeats, [1, 0])
  for (const inv of state.investigators) {
    assert.equal(inv.deck.length, beforeCounts[inv.seat])
    assert.equal(state.campaign.investigators[inv.seat].deck.filter(code => code === '12137').length, 1)
    assert.ok(state.campaign.investigators[inv.seat].campaignCards.includes('12137'))
  }

  const own = asset(state, '01018', {}, 0)
  const ally = asset(state, '02109', {}, 1)
  move(state, { action: 'endTurn' })
  settle(state, choice => {
    if (choice.kind !== 'assign-damage') return null
    assert.deepEqual(choice.options.map(option => option.id), [own.id])
    return own.id
  })
  assert.equal(state.investigators[0].assets.find(card => card.id === own.id).damage, 1)
  assert.equal(state.investigators[1].assets.find(card => card.id === ally.id).damage ?? 0, 0)
  assert.equal(state.investigators[1].damage, 0)
  const discard = legalMoves(state).find(command => command.action === 'discardThreat' && command.threatId === first.id)
  assert.ok(discard)
  const actions = state.investigators[1].actionsLeft
  move(state, discard)
  settle(state)
  assert.equal(state.investigators[1].actionsLeft, actions - 2)
  assert.ok(!state.investigators[0].threat.some(card => card.id === first.id))
  assert.ok(state.investigators[0].discard.includes('12137'))
  assert.ok(state.investigators[1].threat.some(card => card.id === second.id))

  startScenario(state, 2, [])
  settle(state)
  const highestSeat = state.currentSeat
  const investigator = () => state.investigators[highestSeat]
  assert.ok(investigator().deck.includes('12137') || investigator().threat.some(card => card.code === '12137'))
  if (!investigator().threat.some(card => card.code === '12137')) {
    const index = investigator().deck.indexOf('12137')
    investigator().deck.push(investigator().deck.splice(index, 1)[0])
    move(state, { action: 'draw' })
    settle(state)
  }
  assert.ok(investigator().threat.some(card => card.code === '12137'))
  const before = investigator().damage
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(investigator().damage, before + 1)
})

test('12142 门罗警司受攻击时隐遁，谈判按受伤数降低难度，成功治愈并将线索嫌疑人置于幕下', () => {
  const state = smoke({ seats: 1 })
  draw(state, '12142')
  const monroe = () => state.enemies.find(enemy => enemy.code === '12142')
  assert.equal(monroe()?.elusive, true)
  const fleeing = structuredClone(state)
  const from = monroe().location
  fleeing.debugNextTokens = ['+10']
  move(fleeing, { action: 'fight', enemyId: monroe().id })
  settle(fleeing)
  assert.notEqual(fleeing.enemies.find(enemy => enemy.id === monroe().id)?.location, from)
  assert.equal(fleeing.enemies.find(enemy => enemy.id === monroe().id)?.exhausted, true)
  const parley = () => legalMoves(state).find(command => command.rule === 'boaCodex4Monroe')
  state.investigators[0].damage = 1
  monroe().damageTaken = 1
  state.debugNextTokens = ['autofail']
  move(state, parley())
  settle(state)
  assert.equal(state.lastTestResult.difficulty, 3)
  assert.equal(state.investigators[0].damage, 1)
  state.debugNextTokens = ['+10']
  move(state, parley())
  settle(state)
  assert.equal(state.investigators[0].damage, 0)
  assert.ok(state.scenarioFlags.boa.underAct.includes('12142'))
})

test('12138 仆从在正常对局中具有猎手、反击与隐遁，击败者决定进入胜利区还是幕下', () => {
  const state = smoke()
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(state.currentSeat, 1)
  draw(state, '12138')
  const servant = state.enemies.find(enemy => enemy.code === '12138')
  assert.ok(servant?.hunter && servant.retaliate && servant.elusive)
  const failed = structuredClone(state)
  failed.debugNextTokens = ['autofail']
  move(failed, { action: 'fight', enemyId: servant.id })
  settle(failed)
  const fled = failed.enemies.find(enemy => enemy.id === servant.id)
  assert.ok(fled.exhausted && fled.location !== servant.location)
  assert.ok(failed.investigators[1].damage > 0 || failed.investigators[1].horror > 0)
  for (const answer of ['addToVictory', 'placeUnderAct']) {
    const resolved = structuredClone(state)
    for (const inv of resolved.investigators) {
      inv.clues = 0
      inv.resources = 5
      inv.deck = ['01088', '01088', '01088', '01097']
    }
    resolved.enemies.find(enemy => enemy.id === servant.id).damageTaken = servant.health - 1
    resolved.debugNextTokens = ['+10']
    move(resolved, { action: 'fight', enemyId: servant.id })
    settle(resolved, choice => {
      if (choice.source !== 'codexPhiServant') return null
      assert.equal(choice.seat, 1)
      return answer
    })
    assert.ok(!resolved.enemies.some(enemy => enemy.id === servant.id))
    const inVictory = answer === 'addToVictory'
    assert.equal(resolved.victoryDisplay.some(enemy => enemy.code === '12138'), inVictory)
    assert.equal(resolved.scenarioFlags.boa.underAct.includes('12138'), !inVictory)
    assert.deepEqual(resolved.investigators.map(inv => inv.clues), inVictory ? [0, 0] : [1, 1])
    assert.deepEqual(resolved.investigators.map(inv => inv.resources), inVictory ? [0, 0] : [5, 5])
  }
})

test('12143 福尔曼冷漠，谈判难度随地点线索，成功补线索并通过正常抽牌揭示牌库顶弱点', () => {
  const state = smoke({ seats: 1 })
  draw(state, '12143')
  const abigail = state.enemies.find(enemy => enemy.code === '12143')
  assert.equal(abigail?.aloof, true)
  assert.equal(abigail?.engagedSeat, null)
  const location = () => state.locations.find(item => item.id === abigail.location)
  location().clues = 3
  state.investigators[0].deck = ['01088', '01097']
  state.investigators[0].resources = 5
  const parley = () => legalMoves(state).find(command => command.rule === 'boaCodex5Foreman')
  state.debugNextTokens = ['autofail']
  move(state, parley())
  settle(state)
  assert.equal(state.lastTestResult.difficulty, 3)
  assert.equal(location().clues, 3)
  assert.deepEqual(state.investigators[0].deck, ['01088', '01097'])
  state.debugNextTokens = ['+10']
  move(state, parley())
  settle(state)
  assert.equal(location().clues, 4)
  assert.deepEqual(state.investigators[0].deck, ['01088'])
  assert.equal(state.investigators[0].resources, 0)
  assert.ok(state.scenarioFlags.boa.underAct.includes('12143'))
})

test('12139 伦费尔德仅在调查其地点成功后可选发动，逃向选择的无人连接地点并取得迹象', () => {
  const state = smoke()
  draw(state, '12139')
  const findDavid = () => state.enemies.find(enemy => enemy.code === '12139')
  const here = findDavid().location
  assert.equal(findDavid().engagedSeat, null)
  const connections = state.locations.find(loc => loc.id === here).connections
  state.investigators[1].location = connections[0]
  assert.ok(!legalMoves(state).some(command => command.rule === 'boaCodex1Renfield'))
  state.investigators[0].actionsLeft = 5
  state.debugNextTokens = ['autofail', '+10', '+10']
  move(state, { action: 'investigate' })
  settle(state, choice => {
    assert.notEqual(choice.source, '12139')
    return null
  })
  move(state, { action: 'investigate' })
  settle(state, choice => choice.source === '12139' && choice.kind === 'reaction' ? 'skip' : null)
  assert.equal(findDavid().location, here)
  let destination
  move(state, { action: 'investigate' })
  settle(state, choice => {
    if (choice.source !== '12139') return null
    if (choice.kind === 'reaction') return 'resolve'
    if (choice.kind === 'location') {
      assert.ok(!choice.options.some(option => option.id === connections[0]))
      destination = choice.options.at(-1).id
      return destination
    }
    return null
  })
  assert.ok(connections.includes(findDavid().location))
  assert.notEqual(findDavid().location, connections[0])
  if (destination) assert.equal(findDavid().location, destination)
  assert.equal(state.scenarioFlags.boa.leads['12139'], 1)
})

test('12140 躲避失败触发警觉，成功后可以跳过抄本或重整阿克里并治愈恐惧', () => {
  const state = smoke()
  draw(state, '12140')
  const findAkely = draft => draft.enemies.find(enemy => enemy.code === '12140')
  const id = findAkely(state).id
  const failed = structuredClone(state)
  failed.debugNextTokens = ['autofail']
  move(failed, { action: 'evade', enemyId: id })
  settle(failed)
  assert.equal(findAkely(failed).alert, true)
  assert.ok(failed.investigators[0].damage > 0 || failed.investigators[0].horror > 0)
  for (const result of ['skip', 'resolve']) {
    const trial = structuredClone(state)
    trial.investigators[0].horror = 1
    trial.debugNextTokens = ['+10']
    move(trial, { action: 'evade', enemyId: id })
    settle(trial, choice => choice.source === '12140' && choice.kind === 'reaction' ? result : null)
    assert.equal(findAkely(trial).exhausted, result === 'skip')
    assert.equal(trial.investigators[0].horror, result === 'skip' ? 1 : 0)
    assert.equal(trial.scenarioFlags.boa.leads['12140'] ?? 0, result === 'skip' ? 0 : 1)
  }
})

test('12141 内奥米的谈判实际付款，可选择击败异地非类人敌人或跳过，保留其他敌人', () => {
  const state = smoke({ seats: 1 })
  draw(state, '12141')
  const naomi = state.enemies.find(enemy => enemy.code === '12141')
  assert.equal(naomi?.retaliate, true)
  const remote = state.locations.find(location => location.id !== naomi.location)
  const bug = enemy(state, { code: '12162', traits: ['Monster'], location: remote.id, engagedSeat: null })
  const human = enemy(state, { code: '12164', traits: ['Humanoid'], location: remote.id, engagedSeat: null })
  const resources = state.investigators[0].resources
  for (const answer of ['skip', bug.id]) {
    const trial = structuredClone(state)
    const parley = legalMoves(trial).find(command => command.rule === 'boaCodex3Naomi')
    move(trial, parley)
    settle(trial, choice => {
      if (choice.source !== '12141' || choice.kind !== 'target') return null
      assert.deepEqual(choice.options.map(option => option.id), ['skip', bug.id])
      return answer
    })
    assert.equal(trial.investigators[0].resources, resources - 1)
    assert.equal(trial.enemies.some(enemy => enemy.id === bug.id), answer === 'skip')
    assert.ok(trial.enemies.some(enemy => enemy.id === human.id))
    assert.ok(trial.scenarioFlags.boa.underAct.includes('12141'))
    assert.equal(trial.encounterDiscard.includes('12162'), answer !== 'skip')
  }
})

test('12144 柳玛丽只在她所在地点成功超过至少 2 点时可查看真正牌库顶并选择保留或弃掉', () => {
  const state = smoke()
  draw(state, '12144')
  const liu = state.enemies.find(enemy => enemy.code === '12144')
  assert.equal(liu?.engagedSeat, null)
  assert.ok(!legalMoves(state).some(command => command.rule === 'boaCodex6Liu'))
  state.encounterDeck = ['12159', '12166']
  for (const [base, discard] of [[4, false], [5, false], [5, true]]) {
    const trial = structuredClone(state)
    trial.chaosBag = ['0']
    const execute = (draft, events) => performTest(draft, 0, 'willpower', 3, { baseValue: base }, events)
    resolveTransaction(trial, 0, { action: 'smokeLiuSkillTest' }, execute)
    let offered = false
    while (trial.pendingChoice) {
      const choice = trial.pendingChoice
      const isCodex = choice.source === '12144'
      if (isCodex) assert.equal(base, 5)
      if (isCodex && choice.kind === 'reaction') offered = true
      const optionId = !isCodex ? choice.options.find(option => option.id === 'done')?.id ?? choice.options[0].id
        : choice.kind === 'reaction' ? 'resolve' : choice.kind === 'look' ? 'continue'
        : discard ? 'discard' : 'keep'
      if (isCodex && choice.kind === 'look') assert.deepEqual(choice.options[0].cardCodes, ['12166'])
      resolveTransaction(trial, 0, { action: 'choose', choiceId: choice.id, optionId }, execute)
    }
    assert.equal(offered, base >= 5)
    assert.equal(trial.scenarioFlags.boa.leads['12144'] ?? 0, base >= 5 ? 1 : 0)
    assert.deepEqual(trial.encounterDeck, discard ? ['12159'] : ['12159', '12166'])
    assert.equal(trial.encounterDiscard.includes('12166'), discard)
  }
})

test('12135 邪恶渐起：正面撤退归密谋，毁灭达阈值后全员撤退并写入无结局', () => {
  const state = smoke()
  state.doom = state.agendas[0].doomThreshold - 1
  endRound(state)
  assert.equal(state.agendas[state.agendaIndex].code, '12135')
  const resign = legalMoves(state, 0).find(candidate => candidate.rule === 'boaSmokeResign')
  assert.equal(resign?.scriptCard, 'agenda')

  const resignState = structuredClone(state)
  move(resignState, resign)
  settle(resignState)
  assert.equal(resignState.investigators[0].resigned, true)
  assert.equal(resignState.investigators[1].resigned, false)

  state.doom = state.agendas[1].doomThreshold - 1
  endRound(state)
  const result = state.campaign.scenarioResults.find(item => item.scenarioId === 'smokeAndMirrors')
  assert.equal(result?.resolution, 'noResolution')
  assert.equal(result.investigators.length, 2)
  assert.ok(result.investigators.every(inv => inv.resigned && !inv.defeated))
})

test('12136 烈焰预言：幕牌行动跨席支付线索并消费暗置副本，非冷漠嫌疑人与抽牌者交战', () => {
  const state = smoke()
  const locationId = 'frenchHill'
  const code = state.scenarioFlags.boa.underLocations[locationId]
  assert.equal(code, '12138')
  const acting = state.investigators[0]
  acting.location = locationId
  acting.clues = 2
  state.investigators[1].clues = 2
  state.clues = 4
  const beforeActions = acting.actionsLeft
  const command = legalMoves(state, 0).find(candidate => candidate.rule === 'boaDrawBeneathLocation')
  assert.equal(command?.scriptCard, 'act')
  move(state, command)
  settle(state, choice => choice.kind === 'payment' ? choice.options.at(-1).id : null)

  assert.deepEqual(state.investigators.map(inv => inv.clues), [0, 0])
  assert.equal(state.clues, 0)
  assert.equal(state.investigators[0].actionsLeft, beforeActions - 1)
  assert.ok(!Object.hasOwn(state.scenarioFlags.boa.underLocations, locationId))
  assert.ok(!state.scenarioZones.setAside.includes(code))
  const drawn = state.enemies.find(item => item.code === code)
  assert.equal(drawn?.location, locationId)
  assert.equal(drawn.engagedSeat, 0)
  assert.ok(state.investigators[0].engaged.includes(drawn.id))
  assert.ok(!legalMoves(state, 0).some(candidate => candidate.rule === 'boaDrawBeneathLocation'))
})

test('12136 烈焰预言：真实击败使胜利区与幕下精英合计六名后自动结算', () => {
  const state = smoke({ seats: 1 })
  state.victoryDisplay = [{ code: '12139' }, { code: '12140' }]
  state.scenarioFlags.boa.underAct = ['12141', '12142']
  for (const code of ['12143', '12144']) {
    const suspect = enemy(state, { code, elite: true, health: 1, victory: 1 })
    state.chaosBag = ['0']
    move(state, { action: 'fight', enemyId: suspect.id })
    settle(state)
    if (code === '12143') {
      assert.equal(state.uiState, 'inScenario')
      assert.equal(state.acts[state.actIndex].code, '12136')
      assert.ok(state.victoryDisplay.some(item => item.code === code))
    }
  }
  const result = state.campaign.scenarioResults.find(item => item.scenarioId === 'smokeAndMirrors')
  assert.equal(result?.resolution, 'resolution1')
})

test('12155 一片火海：回合切换正常结算所在地玩家卡的直接伤害', () => {
  const state = smoke({ burned: true })
  assert.equal(state.investigators[0].location, 'miskatonicUniversityInFlames')
  state.investigators[1].location = 'merchantDistrict'
  const ally = asset(state, '01018')
  const tool = asset(state, '01087')
  const safeAsset = asset(state, '01033', {}, 1)
  endRound(state)
  const [first, second] = state.investigators
  assert.equal(first.damage, 1)
  assert.equal(first.assets.find(item => item.id === ally.id).damage, 1)
  assert.equal(first.assets.find(item => item.id === tool.id).damage || 0, 0)
  assert.equal(second.damage, 0)
  assert.equal(second.assets.find(item => item.id === safeAsset.id).damage || 0, 0)
})

test('12162 蝙蝠恐魔：真实遭遇生成猎手，被攻击后脱离交战、逃离并横置', () => {
  const state = smoke()
  state.chaosBag = ['0']
  draw(state, '12162')
  const enemyBefore = state.enemies.find(item => item.code === '12162')
  assert.ok(enemyBefore?.hunter)
  assert.equal(enemyBefore.engagedSeat, 0)
  const start = enemyBefore.location
  const destinations = state.locations.find(entry => entry.id === start).connections
  move(state, { action: 'fight', enemyId: enemyBefore.id })
  settle(state)
  const enemyAfter = state.enemies.find(item => item.id === enemyBefore.id)
  assert.equal(enemyAfter.damageTaken, 1)
  assert.equal(enemyAfter.exhausted, true)
  assert.equal(enemyAfter.engagedSeat, null)
  assert.notEqual(enemyAfter.location, start)
  assert.ok(destinations.includes(enemyAfter.location))
  endRound(state)
  assert.equal(state.enemies.find(item => item.id === enemyBefore.id).exhausted, false)
  run(state, draft => resolveHunterMove(draft, draft.enemies.find(item => item.id === enemyBefore.id)))
  assert.equal(state.enemies.find(item => item.id === enemyBefore.id).location, start)
})

test('12133 迷烟重重：两档场景标记真实结算，并只在精英敌人检定额外揭示', () => {
  for (const difficulty of ['standard', 'hard']) {
    const state = smoke({ seats: 1, difficulty })
    const inv = state.investigators[0]
    const here = state.locations.find(location => location.id === inv.location)
    const initialClues = here.clues
    state.victoryDisplay = [{ code: '12139' }]
    state.scenarioFlags.boa.underAct = ['12140']
    const perform = (tokens, baseValue) => {
      state.chaosBag = tokens
      run(state, draft => performTest(draft, 0, 'willpower', 1, { baseValue }, []))
      return state.lastTestResult
    }

    assert.equal(perform(['skull'], 9).value, difficulty === 'hard' ? 5 : 7)
    state.investigators[0].clues = 3
    assert.equal(perform(['elderthing'], 9).value, difficulty === 'hard' ? 3 : 6)
    assert.equal(perform(['tablet'], 0).success, false)
    assert.equal(state.investigators[0].clues, 2)
    assert.equal(state.locations.find(location => location.id === here.id).clues, initialClues + 1)
  }

  for (const action of ['fight', 'evade']) {
    for (const elite of [false, true]) {
      const state = smoke({ seats: 1 })
      const target = enemy(state, { elite, ...(elite ? { code: '12138' } : {}) })
      state.chaosBag = ['cultist', '0']
      state.debugNextTokens = ['cultist', '0']
      move(state, { action, enemyId: target.id })
      settle(state)
      assert.deepEqual(state.lastTestResult.drawn, elite ? ['cultist', '0'] : ['cultist'])
    }
  }
})
