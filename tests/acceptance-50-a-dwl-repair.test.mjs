import test from 'node:test'
import assert from 'node:assert/strict'
import { asset, enemy, fixture, legalMoves, move, play, settle, use, validateMove } from './core-fixture.mjs'
import { autoEvadeEnemy, damageEnemy, drawEncounter, enemyAttack, getStat, moveEnemyToward, startScenario } from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'
import { replacementOptions } from '../src/campaign/campaign.js'
import { ALL_CARDS } from '../src/cards/cards-data.js'

const actor = (state, seat = 0) => state.investigators[seat]
const equipped = (state, code, seat = 0) => actor(state, seat).assets.find(card => card.code === code)
const putDown = (state, code) => {
  play(state, code)
  settle(state)
  const card = equipped(state, code)
  assert.ok(card, code)
  return card
}

function resolve(state, execute, select) {
  resolveTransaction(state, 0, { action: 'test-encounter' }, execute)
  for (let attempts = 0; state.pendingChoice; attempts++) {
    assert.ok(attempts < 100)
    const choice = state.pendingChoice
    const id = select(choice) ?? choice.options.find(option => ['done', 'skip'].includes(option.id))?.id ?? choice.options[0].id
    resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId: id }, execute)
  }
}

function returnState(chapter = 0, players = 1, settings = {}) {
  const state = fixture('01001', players, { campaignId: 'returnToTheDunwichLegacy', ...settings })
  if (chapter > 0) {
    resolve(state, draft => startScenario(draft, chapter, []), () => null)
    for (const inv of state.investigators) {
      inv.hand = []
      inv.deck = Array(30).fill('01088')
      inv.discard = []
    }
    state.chaosBag = ['0']
  }
  return state
}

function advanceThroughTrain(state, destination) {
  const train = state.scenarioZones.train
  const route = train.slice(train.indexOf(actor(state).location), train.indexOf(destination) + 1)
  actor(state).actionsLeft = route.length
  for (const [index, locationId] of route.slice(1).entries()) {
    if (locationId === destination) {
      const from = state.locations.find(location => location.id === route[index])
      const to = state.locations.find(location => location.id === locationId)
      assert.equal(to.revealed, false)
      from.clues = 1
      assert.ok(validateMove(state, 0, { action: 'move', locationId }))
    }
    state.locations.find(location => location.id === route[index]).clues = 0
    move(state, { action: 'move', locationId })
    settle(state)
  }
}

function draw(state, code, select = () => null) {
  state.encounterDeck.push(code)
  resolve(state, draft => drawEncounter(draft, actor(draft), []), select)
}

test('51001 同时容纳两件普通手持物和两件武器，仅武器占用至少两格时加意志', () => {
  const state = fixture('01001')
  const printed = actor(state).willpower
  putDown(state, '51001')
  putDown(state, '01031')
  putDown(state, '01035')
  putDown(state, '01020')
  assert.equal(getStat(state, actor(state), 'willpower'), printed)
  putDown(state, '51002')
  assert.equal(getStat(state, actor(state), 'willpower'), printed + 1)
  assert.deepEqual(actor(state).discard, [])
  assert.equal(actor(state).assets.length, 5)
  actor(state).hand = ['01030']
  move(state, { action: 'play', cardId: '01030' })
  assert.equal(state.pendingChoice?.kind, 'assetReplacement', '非武器需要先释放普通手槽')
  assert.equal(state.pendingChoice.options.some(option => option.id.includes(equipped(state, '01020').id)), false)
  settle(state)
  assert.ok(equipped(state, '01030'))
  assert.ok(equipped(state, '01020') && equipped(state, '51002'))
  assert.equal(getStat(state, actor(state), 'willpower'), printed + 1)
})

test('51002 攻击检定加二，只有对队友交战敌人成功才增加伤害，失败不误伤队友', () => {
  for (const [engagedSeat, success, expected] of [[0, true, 1], [1, true, 2], [1, false, 0]]) {
    const state = fixture('01001', 2)
    const bat = putDown(state, '51002')
    const target = enemy(state, { fight: actor(state).combat + (success ? 2 : 3), engagedSeat })
    use(state, bat, { targetId: target.id })
    settle(state)
    assert.equal(state.lastTestResult.value, actor(state).combat + 2)
    assert.equal(state.lastTestResult.success, success)
    assert.equal(state.enemies[0].damageTaken, expected)
    assert.equal(actor(state, 1).damage, 0)
    assert.equal(actor(state).actionsLeft, 18)
  }
})

test('51004 研究记录解锁升级，效果只可选择同地调查员并扣一补给和横置', () => {
  const state = fixture('01002', 2)
  const campaign = state.campaign
  const owner = campaign.investigators[0]
  if (!owner.deck.includes('02021')) {
    const index = owner.deck.findIndex(code => ALL_CARDS[code]?.type === 'asset' && !ALL_CARDS[code]?.signatureFor)
    assert.ok(index >= 0)
    owner.deck[index] = '02021'
  }
  owner.xp = 4
  campaign.phase = 'interlude'
  assert.deepEqual(replacementOptions(owner, '51004', campaign.records), [])
  campaign.records.identifiedStrangeSolution = true
  assert.ok(replacementOptions(owner, '51004', campaign.records).some(option => option.code === '02021'))
  const solution = putDown(state, '51004')
  assert.equal(solution.uses, 3)
  const home = actor(state, 1).location
  actor(state, 1).location = 'hallway'
  assert.equal(legalMoves(state, 0).filter(command => command.assetId === solution.id).length, 1)
  actor(state, 1).location = home
  assert.equal(legalMoves(state, 0).filter(command => command.assetId === solution.id).length, 2)
  const ability = legalMoves(state, 0).find(command => command.assetId === solution.id && command.targetId === '1')
  assert.ok(ability)
  move(state, ability)
  settle(state)
  assert.equal(actor(state, 1).resources, 32)
  assert.deepEqual(actor(state, 1).hand, ['01088'])
  assert.deepEqual(actor(state).hand, [])
  assert.equal(equipped(state, '51004').uses, 2)
  assert.equal(equipped(state, '51004').exhausted, true)
  assert.match(validateMove(state, 0, ability), /横置|成本/)
})

test('51005 选择同地队友支援补充两个弹药并抽牌，或翻倍补给且不抽牌', () => {
  for (const mode of ['refill', 'double']) {
    const state = fixture('01001', 2)
    const ammo = asset(state, '01016', { uses: 0, usesType: 'ammo' }, 1)
    const supplies = asset(state, '51004', { uses: 3, usesType: 'supplies' }, 1)
    const spell = asset(state, '51008', { uses: 2, usesType: 'charges' })
    const home = actor(state, 1).location
    actor(state, 1).location = 'hallway'
    actor(state).hand = ['51005']
    const command = { action: 'play', cardId: '51005' }
    assert.match(validateMove(state, 0, command), /弹药或补给/)
    actor(state, 1).location = home
    move(state, command)
    settle(state, choice => {
      if (choice.source !== '51005') return null
      if (choice.kind === 'asset') {
        assert.deepEqual(choice.options.map(option => option.id), [ammo.id, supplies.id])
        return mode === 'refill' ? ammo.id : supplies.id
      }
      return mode
    })
    assert.equal(equipped(state, ammo.code, 1).uses, mode === 'refill' ? 2 : 0)
    assert.equal(equipped(state, supplies.code, 1).uses, mode === 'double' ? 6 : 3)
    assert.equal(equipped(state, spell.code).uses, 2)
    assert.deepEqual(actor(state).hand, mode === 'refill' ? ['01088'] : [])
    assert.equal(actor(state).resources, 27)
  }
})

test('51006 遭遇敌人生成或由相邻地点进入时可立即移动，敌人留在原地', () => {
  for (const entry of ['spawn', 'move']) {
    const state = fixture('01001')
    const home = actor(state).location
    const origin = state.locations.find(location => location.id === home)
    const other = { id: 'side-room', name: '侧室', revealed: true, connections: [home], clues: 0, shroud: 1 }
    origin.connections = [other.id]
    state.locations.push(other)
    actor(state).hand = ['51006']
    const command = { action: 'play', cardId: '51006' }
    assert.ok(validateMove(state, 0, command))
    const foe = entry === 'move' ? enemy(state, { location: other.id, engagedSeat: null }) : null
    state.encounterDeck = ['ghoulMinion']
    resolve(state, draft => {
      if (foe) moveEnemyToward(draft, draft.enemies.find(item => item.id === foe.id), home, [])
      else drawEncounter(draft, actor(draft), [])
    }, choice => choice.options.find(option => option.cardCode === '51006')?.id)
    assert.equal(actor(state).location, other.id)
    assert.equal(actor(state).actionsLeft, 20)
    assert.deepEqual(actor(state).discard, ['51006'])
    assert.equal(state.enemies[0].location, home)
    assert.equal(state.enemies[0].engagedSeat, null)
  }
})

test('51008 治疗两点恐惧，可同一人或与同地队友分摊，每次花一行动和充能', () => {
  for (const split of [false, true]) {
    const state = fixture('01001', 2)
    actor(state).horror = split ? 1 : 2
    actor(state, 1).horror = 2
    const spell = putDown(state, '51008')
    assert.equal(spell.uses, 4)
    const home = actor(state, 1).location
    actor(state, 1).location = 'hallway'
    assert.equal(legalMoves(state, 0).filter(command => command.assetId === spell.id).length, 1)
    actor(state, 1).location = home
    use(state, spell, { targetId: '0' })
    settle(state, choice => choice.kind === 'investigator' ? '0' : null)
    assert.equal(actor(state).horror, 0)
    assert.equal(actor(state, 1).horror, split ? 1 : 2)
    assert.equal(actor(state).actionsLeft, 18)
    assert.equal(equipped(state, spell.code).uses, 3)
  }
})

test('51009 差值三点仍可改伤其他敌人且免队友误伤，四点没有反应', () => {
  for (const failedBy of [3, 4]) {
    const state = fixture('01001', 2)
    actor(state).hand = ['51009']
    const target = enemy(state, { fight: actor(state).combat + failedBy, engagedSeat: 1 })
    const other = enemy(state, { engagedSeat: null })
    move(state, { action: 'fight', enemyId: target.id })
    let prompted = false
    settle(state, choice => {
      const fast = choice.options.find(option => option.cardCode === '51009')
      if (fast) {
        prompted = true
        return fast.id
      }
      if (choice.source === '51009') return other.id
      return null
    })
    assert.equal(state.lastTestResult.failedBy, failedBy)
    assert.equal(prompted, failedBy === 3)
    assert.equal(state.enemies[0].damageTaken, 0)
    assert.equal(state.enemies[1].damageTaken, failedBy === 3 ? 1 : 0)
    assert.equal(actor(state, 1).damage, failedBy === 3 ? 0 : 1)
  }
})

test('51011 先打开实际抽取的反应窗口，然后移出拥有者副本，弱点正常结算', () => {
  for (const code of ['50001', '01097']) {
    const state = fixture('01001', 2)
    const armitage = asset(state, '02040')
    actor(state).deck = ['01088', code, '51011']
    actor(state).hand = [code]
    actor(state).discard = [code]
    actor(state, 1).hand = [code]
    move(state, { action: 'draw' })
    let reacted = false
    settle(state, choice => {
      const reaction = choice.options.find(option => option.label.includes(ALL_CARDS[armitage.code].nameZh || '阿米蒂奇'))
      if (!reaction) return null
      reacted = true
      return reaction.id
    })
    assert.equal(reacted, code === '50001')
    assert.equal(actor(state).resources, code === '50001' ? 33 : 0)
    assert.equal(!!equipped(state, '02040').exhausted, code === '50001')
    assert.equal((state.removedFromGame || []).filter(card => card === code).length, code === '50001' ? 3 : 0)
    assert.deepEqual(actor(state, 1).hand, [code])
    assert.ok(actor(state).discard.includes('51011'))
  }
})

test('51014 真实抽取具猎手和反击，攻击弃两张牌，成功躲避或自动躲避都会击败保安', () => {
  for (const automatic of [false, true]) {
    const state = returnState()
    draw(state, '51014')
    const guard = state.enemies.find(card => card.code === '51014')
    assert.ok(guard.hunter && guard.retaliate)
    assert.equal(guard.health, 3)
    assert.equal(guard.evade, 4)
    assert.equal(guard.fight, 2)
    resolve(state, draft => enemyAttack(draft, draft.enemies.find(item => item.id === guard.id), actor(draft), []), () => null)
    assert.equal(actor(state).deck.length, 28)
    assert.deepEqual(actor(state).discard, ['01088', '01088'])
    if (automatic) resolve(state, draft => autoEvadeEnemy(draft, draft.enemies.find(item => item.id === guard.id), []), () => null)
    else {
      actor(state).agility = 4
      move(state, { action: 'evade', enemyId: guard.id })
      settle(state)
      assert.equal(state.lastTestResult.success, true)
    }
    assert.ok(!state.enemies.some(card => card.id === guard.id))
    assert.ok(state.encounterDiscard.includes('51014'))
  }
})

test('51028 车头只有左邻，消除左邻线索后可揭示，机修工移出放一边区并入场', () => {
  const state = returnState(3, 1, { seed: 'return-audit-10' })
  const engine = state.locations.find(location => location.originalCode === '51028')
  assert.ok(engine)
  const beforeEngine = state.scenarioZones.train.at(-2)
  assert.deepEqual(engine.connections, [beforeEngine])
  assert.ok(state.scenarioZones.setAside.includes('51031'))
  actor(state).location = beforeEngine
  state.locations.find(location => location.id === beforeEngine).revealed = true
  advanceThroughTrain(state, engine.id)
  assert.ok(state.locations.find(location => location.id === engine.id).revealed)
  assert.match(validateMove(state, 0, { action: 'investigate' }), /不能被调查/)
  assert.equal(state.storyAssets.filter(card => card.code === '51031' && card.location === engine.id).length, 1)
  assert.ok(!state.scenarioZones.setAside.includes('51031'))
})

test('51030 真实列车的行李车厢前后相邻，禁止调查并付行动和弃手牌发现线索', () => {
  const state = returnState(3)
  const car = state.locations.find(location => location.originalCode === '51030')
  const index = state.scenarioZones.train.indexOf(car.id)
  assert.deepEqual(car.connections, [state.scenarioZones.train[index - 1], state.scenarioZones.train[index + 1]])
  advanceThroughTrain(state, car.id)
  const realCar = () => state.locations.find(location => location.id === car.id)
  assert.ok(realCar().revealed)
  assert.match(validateMove(state, 0, { action: 'investigate' }), /不能被调查/)
  const findAction = () => legalMoves(state, 0).find(command => command.entityId === car.id && command.abilityIndex === 0)
  assert.equal(findAction(), undefined)
  actor(state).hand = ['01088', '01087']
  actor(state).actionsLeft = 3
  const before = realCar().clues
  assert.ok(findAction())
  move(state, findAction())
  settle(state, choice => choice.options.find(option => option.cardCode === '01087')?.id)
  assert.deepEqual(actor(state).hand, ['01088'])
  assert.ok(actor(state).discard.includes('01087'))
  assert.equal(actor(state).actionsLeft, 2)
  assert.equal(actor(state).clues, 1)
  assert.equal(realCar().clues, before - 1)
})

test('51043 和 51044 双席开局分别有 6 与 3 生命，均庞大，仅咒文可攻击或伤害', () => {
  const state = returnState(5, 2, { seed: 'return-audit-0' })
  for (const [code, health, retaliate] of [['51043', 6, false], ['51044', 3, true]]) {
    const brood = state.enemies.find(card => card.code === code)
    assert.equal(brood.health, health)
    assert.equal(brood.massive, true)
    assert.equal(brood.retaliate, retaliate)
    actor(state).location = brood.location
    actor(state).actionsLeft = 3
    assert.match(validateMove(state, 0, { action: 'fight', enemyId: brood.id }), /深奥的咒文/)
    damageEnemy(state, brood, 1, 0, [], '01020')
    assert.equal(brood.damageTaken || 0, 0)
    damageEnemy(state, brood, 1, 0, [], '02254')
    assert.equal(brood.damageTaken, 1)
  }
})

test('51061 同标题的不同等级也算副本，恐惧三点封顶，无匹配时弃牌库顶三张', () => {
  for (const matching of [true, false]) {
    const state = returnState()
    actor(state).hand = ['50001', '50001', '50001', '50001']
    actor(state).discard = [matching ? '01017' : '01087']
    draw(state, '51061')
    assert.equal(actor(state).horror, matching ? 3 : 0)
    assert.equal(actor(state).deck.length, matching ? 30 : 27)
    assert.deepEqual(actor(state).discard, matching ? ['01017'] : ['01087', '01088', '01088', '01088'])
    assert.ok(state.encounterDiscard.includes('51061'))
  }
})

test('51064 险境下由抽卡者选毁灭并推进密谋，或继续抽两张遭遇', () => {
  for (const answer of ['doom', 'draw']) {
    const state = returnState(0, 2)
    const before = state.agendaIndex
    state.doom = state.agendas[before].doomThreshold - 1
    state.encounterDeck = ['51014', '02090']
    draw(state, '51064', choice => {
      if (choice.source !== '51064') return null
      assert.equal(choice.seat, 0)
      return answer
    })
    assert.ok(state.encounterDiscard.includes('51064'))
    if (answer === 'doom') {
      assert.equal(state.agendaIndex, before + 1)
      assert.equal(state.doom, 0)
      assert.equal(state.encounterDeck.length, 2)
    } else {
      assert.equal(state.agendaIndex, before)
      assert.equal(state.enemies.filter(card => ['51014', '02090'].includes(card.originalCode || card.code)).length, 2)
      assert.equal(state.encounterDeck.length, 0)
    }
  }
})

test('51066 敏捷检定失败三点可逐点选择弃手牌、弃场上支援或受伤，成功不触发惩罚', () => {
  for (const success of [false, true]) {
    const state = returnState(2)
    const sword = asset(state, '01020')
    actor(state).agility = success ? 4 : 1
    actor(state).hand = ['01088', '01097']
    const answers = [`asset:${sword.id}`, 'hand:01088', 'damage']
    draw(state, '51066', choice => {
      if (choice.source !== '51066') return null
      assert.ok(choice.options.every(option => option.cardCode !== '01097'))
      return answers.shift()
    })
    assert.equal(state.lastTestResult.skill, 'agility')
    assert.equal(state.lastTestResult.difficulty, 4)
    assert.equal(state.lastTestResult.success, success)
    assert.equal(actor(state).damage, success ? 0 : 1)
    assert.equal(Boolean(equipped(state, '01020')), success)
    assert.deepEqual(actor(state).hand, success ? ['01088', '01097'] : ['01097'])
    assert.deepEqual(actor(state).discard, success ? [] : ['01020', '01088'])
    assert.ok(state.encounterDiscard.includes('51066'))
  }
})

test('51068 持有者回合结束检定，同地点任一调查员可发动伤害效果并弃置', () => {
  for (const exercise of ['end-turn', 'activate', 'teammate']) {
    const state = returnState(3, 2)
    draw(state, '51068')
    const command = actor(state).threat.find(card => card.code === '51068')
    assert.ok(command)
    assert.ok(!state.encounterDiscard.includes('51068'))
    if (exercise === 'end-turn') {
      state.chaosBag = ['autofail']
      move(state, { action: 'endTurn' })
      settle(state)
      assert.equal(state.lastTestResult.skill, 'willpower')
      assert.equal(state.lastTestResult.difficulty, 3)
      assert.equal(actor(state).horror, 1)
      assert.equal(actor(state, 1).horror, 0)
      assert.ok(actor(state).threat.some(card => card.id === command.id))
    } else {
      const actingSeat = exercise === 'teammate' ? 1 : 0
      const target = 1 - actingSeat
      const canActivate = move => (move.assetId ?? move.entityId) === command.id
      if (actingSeat === 1) {
        move(state, { action: 'endTurn' })
        settle(state)
        assert.equal(state.currentSeat, actingSeat)
        assert.equal(actor(state).horror, 0)
        assert.equal(state.lastTestResult.success, true)
        const home = actor(state, 1).location
        actor(state, 1).location = state.scenarioZones.train[1]
        assert.ok(!legalMoves(state, 1).some(canActivate))
        actor(state, 1).location = home
      }
      const action = legalMoves(state, actingSeat).find(move => canActivate(move) && move.targetId === String(target))
      assert.ok(action)
      const before = actor(state, actingSeat).actionsLeft
      move(state, action)
      settle(state)
      assert.equal(actor(state, actingSeat).actionsLeft, before - 1)
      assert.equal(actor(state, target).damage, 2)
      assert.ok(!actor(state).threat.some(card => card.id === command.id))
      assert.ok(state.encounterDiscard.includes('51068'))
    }
  }
})

test('51071 敌军阶段结束时只让同地点调查员弃掉一张牌，并在整备抽牌前结算', () => {
  const state = returnState(0, 3)
  actor(state, 2).location = 'studentUnion'
  draw(state, '51071')
  const enemy = state.enemies.find(card => card.code === '51071')
  assert.ok(enemy.hunter)
  state.encounterDeck = Array(8).fill('02090')
  const initialLogLength = state.log.length
  for (const seat of [0, 1, 2]) {
    assert.equal(state.currentSeat, seat)
    move(state, { action: 'endTurn' })
    settle(state)
  }
  assert.deepEqual(state.investigators.map(inv => inv.discard.filter(code => code === '01088').length), [1, 1, 0])
  const log = state.log.slice(initialLogLength)
  const forced = log.findIndex(entry => entry.includes('本地点每位调查员弃掉牌库顶'))
  const upkeep = log.findIndex(entry => entry.includes('重整阶段'))
  assert.ok(forced >= 0 && upkeep > forced)
})
