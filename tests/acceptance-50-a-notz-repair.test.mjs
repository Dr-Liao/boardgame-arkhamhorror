import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, enemy, asset, legalMoves, move, play, settle, use, validateMove } from './core-fixture.mjs'
import {
  drawEncounter, enemyTextBlanked, performTest, placeLocation, reactionWindow, spawnEnemy, startScenario,
} from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'

const campaignId = 'returnToNightOfTheZealot'

function chapter(index, seats = 1) {
  const state = fixture('01001', seats, { campaignId })
  if (index) {
    startScenario(state, index, [])
    settle(state)
  }
  for (const inv of state.investigators) {
    inv.hand = []
    inv.assets = []
    inv.discard = []
    inv.deck = Array(30).fill('01088')
    inv.resources = 20
  }
  state.chaosBag = ['0']
  return state
}

function transact(state, execute, select = () => null) {
  resolveTransaction(state, 0, { action: 'acceptance-50-a-notz' }, execute)
  for (let index = 0; state.pendingChoice; index++) {
    assert.ok(index < 40)
    const choice = state.pendingChoice
    const optionId = select(choice) ?? choice.options.find(option =>
      ['done', 'skip', 'self'].includes(option.id))?.id ?? choice.options[0].id
    resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId }, execute)
  }
}

function reveal(state, code, select) {
  state.encounterDeck.push(code)
  transact(state, draft => drawEncounter(draft, draft.investigators[0], []), select)
}

function parley(state, code) {
  const character = state.enemies.find(card => card.code === code)
  assert.ok(character, code)
  state.investigators[0].location = character.location
  const command = legalMoves(state, 0).find(candidate =>
    candidate.action === 'entityAbility' && candidate.entityId === character.id)
  assert.ok(command, code)
  move(state, command)
  settle(state)
}

for (const [code, skills] of [
  ['50001', ['willpower', 'combat']],
  ['50003', ['intellect', 'agility']],
  ['50005', ['combat', 'agility']],
  ['50007', ['willpower', 'intellect']],
  ['50009', ['willpower', 'agility']],
]) {
  test(`${code} 仅在对应两种技能检定中可重复各花 1 资源获取 +1`, () => {
    const state = fixture()
    play(state, code)
    settle(state)
    const played = state.investigators[0].assets.find(card => card.code === code)
    assert.ok(played)
    let resources = state.investigators[0].resources
    for (const skill of ['willpower', 'intellect', 'combat', 'agility']) {
      const boosts = skills.includes(skill) ? 2 : 0
      let paid = 0
      let result
      transact(state, draft => { result = performTest(draft, 0, skill, 4, { baseValue: 2 }) }, choice => {
        if (choice.kind !== 'boost') return null
        assert.equal(choice.source, played.id)
        assert.ok(skills.includes(skill), skill)
        return paid++ < boosts ? 'pay' : 'skip'
      })
      assert.equal(result?.value, 2 + boosts)
      assert.equal(result?.success, Boolean(boosts))
      resources -= boosts
      assert.equal(state.investigators[0].resources, resources)
      assert.equal(state.investigators[0].assets.find(card => card.code === code).exhausted, false)
    }
  })
}

test('50002 选择当前或相连地点，对该处每名调查员与敌人各造成 3 伤且不触发借机攻击', () => {
  for (const locationId of ['study', 'guestHall']) {
    const state = chapter(0, 2)
    const [actor, other] = state.investigators
    other.location = locationId
    const here = enemy(state, { damage: 1, horror: 1 })
    const next = enemy(state, { location: 'guestHall', engagedSeat: null })
    const remote = enemy(state, { location: 'bedroom', engagedSeat: null })
    const actions = actor.actionsLeft
    play(state, '50002')
    assert.equal(state.pendingChoice.kind, 'target')
    assert.deepEqual(state.pendingChoice.options.map(option => option.id).sort(), ['guestHall', 'study'])
    settle(state, () => locationId)
    const getEnemy = id => state.enemies.find(card => card.id === id)
    assert.equal(getEnemy(here.id).damageTaken, locationId === 'study' ? 3 : 0)
    assert.equal(getEnemy(next.id).damageTaken, locationId === 'guestHall' ? 3 : 0)
    assert.equal(getEnemy(remote.id).damageTaken, 0)
    assert.equal(state.investigators[0].damage, locationId === 'study' ? 3 : 0)
    assert.equal(state.investigators[0].horror, 0)
    assert.equal(state.investigators[1].damage, 3)
    assert.equal(state.investigators[0].actionsLeft, actions - 1)
    assert.ok(state.investigators[0].discard.includes('50002'))
  }
})

test('50004 附属地点阻止非精英生成与移动，精英不受限，调查员离开后弃置屏障', () => {
  const state = chapter(0)
  play(state, '50004')
  settle(state)
  assert.ok(state.locations.find(location => location.id === 'study').barricades.some(card => card.code === '50004'))
  assert.ok(!state.investigators[0].discard.includes('50004'))
  reveal(state, 'ghoulMinion')
  assert.equal(state.enemies.find(card => card.code === 'ghoulMinion')?.location, 'guestHall')
  reveal(state, 'ghoulPriest')
  assert.equal(state.enemies.find(card => card.code === 'ghoulPriest')?.location, 'study')
  const hunter = enemy(state, { location: 'guestHall', engagedSeat: null, hunter: true })
  state.encounterDeck = []
  state.encounterDiscard = []
  move(state, { action: 'endTurn' })
  settle(state)
  const hunterLocation = state.enemies.find(card => card.id === hunter.id)?.location
  assert.ok(hunterLocation)
  assert.notEqual(hunterLocation, 'study')
  move(state, { action: 'move', locationId: 'guestHall' })
  settle(state)
  assert.ok(state.investigators[0].discard.includes('50004'))
  assert.equal(state.locations.find(location => location.id === 'study').barricades, undefined)
})

test('50008 仅在阶段开始可选同地点非精英，文本失效且攻击伤害和恐惧减 1，阶段后恢复', () => {
  const active = fixture()
  active.investigators[0].hand = ['50008']
  const blanked = enemy(active, { retaliate: true, traits: ['Monster'] })
  const immune = enemy(active, { elite: true, engagedSeat: null })
  enemy(active, { location: 'elsewhere', engagedSeat: null })
  transact(active, draft => reactionWindow(draft, 'phaseBegins', {
    when: 'phaseBegins', phase: draft.phase, seat: 0,
  }, []), choice => choice.options.find(option => option.cardCode === '50008')?.id ?? '0')
  assert.equal(enemyTextBlanked(active, active.enemies.find(card => card.id === blanked.id)), true)
  assert.equal(enemyTextBlanked(active, active.enemies.find(card => card.id === immune.id)), false)

  const state = fixture()
  const inv = state.investigators[0]
  inv.hand = ['50008']
  const target = enemy(state, { damage: 2, horror: 2, retaliate: true, traits: ['Monster'] })
  enemy(state, { elite: true, engagedSeat: null })
  assert.notEqual(validateMove(state, 0, { action: 'play', cardId: '50008' }), null)
  state.encounterDeck = []
  state.encounterDiscard = []
  move(state, { action: 'endTurn' })
  assert.equal(state.pendingChoice?.source?.when, 'phaseBegins')
  settle(state, choice => choice.source?.when === 'phaseBegins'
    ? choice.options.find(option => option.cardCode === '50008')?.id ?? '0' : null)
  const actor = state.investigators[0]
  assert.ok(actor.discard.includes('50008'))
  assert.equal(actor.damage, 1)
  assert.equal(actor.horror, 1)
  const resolved = state.enemies.find(card => card.id === target.id)
  assert.deepEqual(resolved.traits, ['Monster'])
  assert.equal(enemyTextBlanked(state, resolved), false)
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(state.investigators[0].damage, 3)
  assert.equal(state.investigators[0].horror, 3)
})

test('50010 自己检定失败后可横置并选抽失败差值范围内的牌，其余牌洗回且成功时不触发', () => {
  const state = fixture('01001', 2)
  const rabbit = asset(state, '50010')
  const inv = state.investigators[0]
  const deck = ['01017', '01018', '01019', '01020', '01021', '01022']
  inv.deck = [...deck]
  transact(state, draft => performTest(draft, 0, 'willpower', 1, { baseValue: 2 }), choice => {
    assert.notEqual(choice.kind, 'reaction')
  })
  transact(state, draft => performTest(draft, 1, 'willpower', 4, { baseValue: 1 }), choice => {
    assert.notEqual(choice.kind, 'reaction')
  })
  transact(state, draft => performTest(draft, 0, 'willpower', 4, { baseValue: 1 }), choice => {
    if (choice.kind === 'reaction') return choice.options.find(option => option.id !== 'skip')?.id
    if (choice.kind !== 'search') return null
    assert.deepEqual(choice.options.map(option => option.cardCode), deck.slice(-3))
    return choice.options.find(option => option.cardCode === '01021').id
  })
  const actor = state.investigators[0]
  assert.deepEqual(actor.hand, ['01021'])
  assert.deepEqual([...actor.deck].sort(), deck.filter(code => code !== '01021'))
  assert.notDeepEqual(actor.deck, deck.filter(code => code !== '01021'))
  assert.equal(actor.assets.find(card => card.id === rabbit.id).exhausted, true)
})

test('50012 只使用会客厅调查员持有的线索组队推进第一幕', () => {
  const state = chapter(0, 2)
  state.investigators[0].location = 'guestHall'
  state.investigators[0].clues = 3
  state.investigators[1].clues = 3
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(state.actIndex, 0)
  assert.deepEqual(state.investigators.map(inv => inv.clues), [3, 3])
  state.investigators[1].location = 'guestHall'
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(state.actIndex, 1)
  assert.deepEqual(state.investigators.map(inv => inv.clues), [0, 0])
})

test('50013 只有领队能花两行动抽三张，且可为尝试生成的敌人放置缺席地点', () => {
  const state = chapter(0, 2)
  const findStudy = () => legalMoves(state, state.currentSeat).find(move =>
    move.action === 'scenarioAction' && move.rule === 'retGatheringStudyDraw')
  const action = findStudy()
  assert.ok(action)
  const actions = state.investigators[0].actionsLeft
  move(state, action)
  settle(state)
  assert.equal(state.investigators[0].actionsLeft, actions - 2)
  assert.deepEqual(state.investigators[0].hand, Array(3).fill('01088'))
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(state.currentSeat, 1)
  assert.ok(validateMove(state, 1, action))
  assert.ok(!state.locations.some(location => location.id === 'holeInTheWall'))
  transact(state, draft => spawnEnemy(draft, 'ghoulMinion', 'holeInTheWall'))
  assert.ok(state.locations.some(location => location.id === 'holeInTheWall'))
  assert.equal(state.enemies.find(card => card.code === 'ghoulMinion')?.location, 'holeInTheWall')
})

test('50015 卧室调查失败才随机弃一张，成功保留手牌', () => {
  for (const token of ['0', 'autofail']) {
    const state = chapter(0)
    move(state, { action: 'move', locationId: 'guestHall' })
    settle(state)
    move(state, { action: 'move', locationId: 'bedroom' })
    settle(state)
    const inv = state.investigators[0]
    inv.intellect = 6
    inv.hand = ['01017', '01018', '01019']
    state.chaosBag = [token]
    move(state, { action: 'investigate' })
    settle(state)
    const success = token === '0'
    assert.equal(state.lastTestResult.success, success)
    assert.equal(state.investigators[0].hand.length, success ? 3 : 2)
    assert.equal(state.investigators[0].discard.length, success ? 0 : 1)
  }
})

test('50019 揭示后意志难度 4，按失败差值让两位调查员分别随机弃牌', () => {
  for (const baseValue of [2, 4]) {
    const state = chapter(0, 2)
    placeLocation(state, 'atticReturn', [])
    placeLocation(state, 'farAboveYourHouse', [])
    state.investigators[0].location = 'atticReturn'
    state.investigators[0].willpower = baseValue
    for (const inv of state.investigators) inv.hand = ['01017', '01018', '01019']
    move(state, { action: 'move', locationId: 'farAboveYourHouse' })
    settle(state)
    assert.equal(state.lastTestResult.skill, 'willpower')
    assert.equal(state.lastTestResult.difficulty, 4)
    assert.deepEqual(state.investigators.map(inv => inv.discard.length), Array(2).fill(4 - baseValue))
  }
})

test('50021 揭示后敏捷难度 3，按失败差值从遭遇牌库和弃牌堆抽鼠群', () => {
  for (const baseValue of [1, 3]) {
    const state = chapter(0)
    placeLocation(state, 'cellarReturn', [])
    placeLocation(state, 'deepBelowYourHouse', [])
    state.investigators[0].location = 'cellarReturn'
    state.investigators[0].agility = baseValue
    state.encounterDeck = ['dissonantVoices', '01159']
    state.encounterDiscard = ['01159']
    move(state, { action: 'move', locationId: 'deepBelowYourHouse' })
    settle(state)
    assert.equal(state.lastTestResult.skill, 'agility')
    assert.equal(state.lastTestResult.difficulty, 3)
    assert.equal(state.enemies.filter(card => card.originalCode === '01159' || card.code === '01159').length, 3 - baseValue)
    assert.equal([...state.encounterDeck, ...state.encounterDiscard].filter(code => code === '01159').length, baseValue - 1)
  }
})

test('50024 显现按手牌 3/4 分流，少牌者同时受伤及恐惧，多牌者失败弃两张且成功保留', () => {
  const state = chapter(0, 3)
  const hands = [
    ['01017', '01018', '01019'],
    ['01020', '01021', '01022', '01023'],
    ['01024', '01025', '01026', '01027'],
  ]
  for (const [seat, inv] of state.investigators.entries()) inv.hand = [...hands[seat]]
  state.investigators[1].willpower = 1
  state.investigators[2].willpower = 3
  reveal(state, '50024')
  const [low, failure, success] = state.investigators
  assert.deepEqual([low.damage, low.horror], [1, 1])
  assert.deepEqual(low.hand, hands[0])
  assert.deepEqual([failure.damage, failure.horror], [0, 0])
  assert.equal(failure.hand.length, 2)
  assert.deepEqual([...failure.hand, ...failure.discard].sort(), hands[1])
  assert.deepEqual([success.damage, success.horror], [0, 0])
  assert.deepEqual(success.hand, hands[2])
  assert.ok(state.encounterDiscard.includes('50024'))
})

test('50031 按实际恐惧决定是否加毁灭，支援承受计入，完全防止可直接推进密谋', () => {
  const normal = chapter(1, 2)
  normal.investigators[0].clues = 2
  normal.investigators[1].clues = 1
  reveal(normal, '50031')
  assert.deepEqual(normal.investigators.map(inv => inv.horror), [2, 0])
  assert.equal(normal.doom, 0)
  assert.ok(normal.encounterDiscard.includes('50031'))

  const soaked = chapter(1)
  soaked.investigators[0].clues = 2
  const ally = asset(soaked, '01033')
  reveal(soaked, '50031', choice => choice.options.find(option => option.id === ally.id)?.id)
  assert.equal(soaked.investigators[0].horror, 0)
  assert.ok(soaked.investigators[0].discard.includes('01033'))
  assert.equal(soaked.doom, 0)

  const prevented = chapter(1)
  prevented.investigators[0].clues = 2
  prevented.investigators[0].hand = ['05280']
  prevented.doom = prevented.agendas[0].doomThreshold - 1
  reveal(prevented, '50031', choice => choice.options.find(option => option.cardCode === '05280')?.id)
  assert.equal(prevented.investigators[0].horror, 0)
  assert.ok(prevented.investigators[0].discard.includes('05280'))
  assert.equal(prevented.agendaIndex, 1)
})

test('50033 本地诡计检定成功后每轮仅为一张诡计赋予涌动', () => {
  const state = chapter(2)
  placeLocation(state, 'greatWillow', [])
  const location = state.locations.find(card => card.id === 'greatWillow')
  location.revealed = true
  state.investigators[0].location = location.id
  state.investigators[0].willpower = 3
  state.encounterDeck = ['ghoulMinion', 'ghoulMinion']
  reveal(state, '50040')
  assert.equal(state.enemies.filter(card => card.code === 'ghoulMinion').length, 1)
  reveal(state, '50040')
  assert.equal(state.enemies.filter(card => card.code === 'ghoulMinion').length, 1)
  state.round++
  reveal(state, '50040')
  assert.equal(state.enemies.filter(card => card.code === 'ghoulMinion').length, 2)
})

for (const [code, locationId, action, otherAction] of [
  ['50034', 'lakeside', 'investigate', 'evade'],
  ['50036', 'woodenBridge', 'evade', 'investigate'],
]) {
  test(`${code} 仅对应的${action === 'investigate' ? '调查' : '躲避'}检定额外揭示并结算一枚标记`, () => {
    for (const selected of [action, otherAction]) {
      const state = chapter(2)
      placeLocation(state, locationId, [])
      const location = state.locations.find(card => card.id === locationId)
      location.revealed = true
      location.shroud = 2
      state.investigators[0].location = locationId
      state.investigators[0].intellect = 5
      state.investigators[0].agility = 5
      state.chaosBag = ['-1', '-2', '0']
      const target = selected === 'evade' ? { enemyId: enemy(state).id } : {}
      move(state, { action: selected, ...target })
      settle(state)
      const result = state.lastTestResult
      assert.equal(result.drawn.length, selected === action ? 2 : 1)
      assert.equal(result.value, 5 + result.drawn.reduce((sum, face) => sum + Number(face), 0))
    }
  })
}

test('50035 限制每次攻击的伤害，炸药爆破等非攻击伤害不封顶', () => {
  const state = chapter(2)
  const locationId = 'corpseRiddenClearing'
  placeLocation(state, locationId, [])
  state.locations.find(card => card.id === locationId).revealed = true
  state.investigators[0].location = locationId
  const target = enemy(state)
  const weapon = asset(state, '01016')
  use(state, weapon, { enemyId: target.id })
  settle(state)
  assert.equal(state.enemies.find(card => card.id === target.id).damageTaken, 1)
  play(state, '50002')
  settle(state, choice => choice.options.find(option => option.id === locationId)?.id)
  assert.equal(state.enemies.find(card => card.id === target.id).damageTaken, 4)
})

test('50037 随机弃一张后检查空手阵亡，场上的每名受伤敌人各治愈 1 点', () => {
  const state = chapter(2, 3)
  state.investigators[0].hand = ['01017', '01018']
  state.investigators[1].hand = ['01019']
  const hurt = enemy(state, { damageTaken: 2, engagedSeat: null })
  const healthy = enemy(state, { engagedSeat: null })
  reveal(state, '50037')
  assert.deepEqual(state.investigators.map(inv => Boolean(inv.defeated)), [false, true, true])
  assert.equal(state.investigators[0].hand.length, 1)
  assert.deepEqual(state.investigators[1].discard, ['01019'])
  assert.equal(state.enemies.find(card => card.id === hurt.id)?.damageTaken, 1)
  assert.equal(state.enemies.find(card => card.id === healthy.id)?.damageTaken, 0)
  assert.ok(state.encounterDiscard.includes('50037'))
})

test('50038 攻击结算后使受攻击的调查员随机弃一张手牌', () => {
  const state = chapter(2)
  state.investigators[0].hand = ['01017', '01018']
  state.encounterDeck = []
  state.encounterDiscard = []
  reveal(state, '50038')
  move(state, { action: 'endTurn' })
  settle(state)
  assert.equal(state.investigators[0].discard.length, 1)
  assert.equal(state.investigators[0].hand.filter(code => ['01017', '01018'].includes(code)).length, 1)
})

test('50040 失败差值由随机弃牌和不足部分的伤害补足，成功无惩罚', () => {
  for (const [willpower, expectedDiscard, expectedDamage] of [[1, 1, 1], [3, 0, 0]]) {
    const state = chapter(0)
    const inv = state.investigators[0]
    inv.willpower = willpower
    inv.hand = ['01017']
    reveal(state, '50040')
    assert.equal(state.investigators[0].discard.length, expectedDiscard)
    assert.equal(state.investigators[0].damage, expectedDamage)
    assert.equal(state.investigators[0].hand.length, 1 - expectedDiscard)
    assert.ok(state.encounterDiscard.includes('50040'))
  }
})

test('50044 优先在房屋生成，否则在河岸城，谈判先入胜利区，失败依差值加毁灭', () => {
  for (const [hasHouse, willpower] of [[false, 2], [true, 4]]) {
    const state = chapter(1)
    if (!hasHouse) state.locations = state.locations.filter(location => location.id !== 'yourHouse')
    state.investigators[0].willpower = willpower
    const fails = 4 - willpower
    const threshold = state.agendas[0].doomThreshold
    reveal(state, '50044')
    assert.equal(state.enemies.find(card => card.code === '50044')?.location, hasHouse ? 'yourHouse' : 'rivertown')
    parley(state, '50044')
    assert.ok(state.victoryDisplay.some(card => (card.code || card) === '50044'))
    assert.ok(!state.enemies.some(card => card.code === '50044'))
    assert.equal(state.lastTestResult.failedBy, fails)
    assert.equal(state.log.some(line => line.includes('在当前密谋上放置 2 个毁灭标记')), fails > 0)
    assert.equal(state.agendaIndex, Number(fails >= threshold))
    assert.equal(state.doom, fails >= threshold ? 0 : fails)
  }
})

test('50045 东城区生成，只在本地点怪物被击败时进入胜利区', () => {
  const state = chapter(1)
  reveal(state, '50045')
  assert.equal(state.enemies.find(card => card.code === '50045')?.location, 'easttown')
  for (const [location, traits, shouldRescue] of [
    ['rivertown', ['Monster'], false],
    ['easttown', ['Humanoid'], false],
    ['easttown', ['Monster'], true],
  ]) {
    state.investigators[0].location = location
    const target = enemy(state, { location, traits, health: 1 })
    move(state, { action: 'fight', enemyId: target.id })
    settle(state)
    assert.ok(!state.enemies.some(card => card.id === target.id))
    assert.equal(state.victoryDisplay.some(card => (card.code || card) === '50045'), shouldRescue)
  }
})

test('50046 南区生成，谈判逐张抽取并结算牌库顶三张遭遇后进入胜利区', () => {
  const state = chapter(1)
  reveal(state, '50046')
  assert.equal(state.enemies.find(card => card.code === '50046')?.location, 'southside')
  state.encounterDeck = ['ghoulMinion', 'dissonantVoices', 'ghoulMinion', 'dissonantVoices']
  parley(state, '50046')
  assert.deepEqual(state.encounterDeck, ['ghoulMinion'])
  assert.equal(state.enemies.filter(card => card.code === 'ghoulMinion').length, 1)
  assert.equal(state.investigators[0].threat.filter(card => card.code === 'dissonantVoices').length, 2)
  assert.ok(state.victoryDisplay.some(card => (card.code || card) === '50046'))
  assert.ok(!state.enemies.some(card => card.code === '50046'))
})
