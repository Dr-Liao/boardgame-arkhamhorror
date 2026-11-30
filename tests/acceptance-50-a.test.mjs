import test from 'node:test'
import assert from 'node:assert/strict'
import { asset, enemy, fixture, legalMoves, play, use, move, settle, validateMove } from './core-fixture.mjs'
import { createGameState, drawCards, drawEncounter, performTest, startScenario } from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'
import { viewState } from '../src/integration/observation.js'

test('50006 打出后支付费用、消耗一次行动并获得十个资源', () => {
  const state = fixture('01003')
  play(state, '50006')
  settle(state)
  const inv = state.investigators[0]
  assert.equal(inv.resources, 35)
  assert.equal(inv.actionsLeft, 19)
  assert.deepEqual(inv.discard, ['50006'])
})

test('51003 无线索时不能打出，有线索时抽三张且不发现线索', () => {
  const state = fixture('01002')
  const inv = state.investigators[0]
  const location = state.locations.find(location => location.id === inv.location)
  const command = { action: 'play', cardId: '51003' }
  inv.hand = ['51003']
  location.clues = 0
  assert.match(validateMove(state, 0, command), /线索/)
  location.clues = 1
  move(state, command)
  settle(state)
  assert.deepEqual(state.investigators[0].hand, Array(3).fill('01088'))
  assert.equal(state.investigators[0].deck.length, 27)
  assert.equal(state.locations.find(item => item.id === location.id).clues, 1)
})

for (const code of ['51007', '01689']) {
  test(`${code} 礼寻术支付四资源入场，三次充能以意志加二调查并在本地发现额外线索`, () => {
    const state = fixture('01001', 2)
    const inv = state.investigators[0]
    const locationId = inv.location
    const location = () => state.locations.find(item => item.id === locationId)
    location().clues = 8
    location().shroud = 6
    inv.intellect = 1
    inv.willpower = 4
    play(state, code)
    settle(state)
    const caster = () => state.investigators[0]
    const spell = () => caster().assets.find(item => item.code === code)
    assert.equal(caster().resources, 26)
    assert.equal(caster().actionsLeft, 19)
    assert.equal(spell().uses, 3)
    assert.equal(spell().usesType, 'charges')

    for (const [index, token] of ['0', '-1', '0'].entries()) {
      state.chaosBag = [token]
      use(state, spell())
      settle(state)
      const success = token === '0'
      const clues = [2, 2, 4][index]
      assert.equal(state.lastTestResult.skill, 'willpower')
      assert.equal(state.lastTestResult.value, success ? 6 : 5)
      assert.equal(state.lastTestResult.success, success)
      assert.equal(caster().clues, clues)
      assert.equal(location().clues, 8 - clues)
      assert.equal(caster().actionsLeft, 18 - index)
      assert.equal(spell().uses, 2 - index)
      assert.equal(state.currentSeat, 0)
    }
    assert.match(validateMove(state, 0, { action: 'ability', assetId: spell().id, abilityIndex: 0 }), /成本不足/)
  })

  test(`${code} 礼寻术的五种指定符号都在调查结算后结束回合，包括自动失败`, () => {
    for (const token of ['skull', 'cultist', 'tablet', 'elderthing', 'autofail']) {
      const state = fixture('01001', 2)
      const inv = state.investigators[0]
      const location = state.locations.find(item => item.id === inv.location)
      location.shroud = 0
      location.clues = 5
      play(state, code)
      settle(state)
      state.chaosBag = [token]
      use(state, state.investigators[0].assets.find(item => item.code === code))
      settle(state)
      const actor = state.investigators[0]
      const expectedClues = token === 'autofail' ? 0 : 2
      assert.deepEqual(state.lastTestResult.drawn, [token])
      assert.equal(state.lastTestResult.success, token !== 'autofail')
      assert.equal(actor.clues, expectedClues, token)
      assert.equal(state.locations.find(item => item.id === location.id).clues, 5 - expectedClues)
      assert.equal(actor.assets.find(item => item.code === code).uses, 2)
      assert.equal(actor.actionsLeft, 0)
      assert.equal(actor.turnEnded, true)
      assert.equal(state.currentSeat, 1)
      const resultLine = state.log.findIndex(line => expectedClues ? /获得 2 个线索/.test(line) : /调查失败/.test(line))
      const endLine = state.log.findIndex(line => line.includes('失去所有剩余行动并结束本回合'))
      assert.ok(resultLine >= 0 && resultLine < endLine, `${token} 应先结算调查再结束回合`)
    }
  })
}

test('51010 只能投入自己的较难检定且万能图标最多三个', () => {
  for (const [difficulty, expected] of [[2, null], [4, 2], [7, 3]]) {
    const state = fixture('01002', 2)
    for (const inv of state.investigators) inv.hand = ['51010']
    let result
    let offered = false
    const execute = draft => { result = performTest(draft, 0, 'willpower', difficulty, { baseValue: 2 }) }
    resolveTransaction(state, 0, { action: 'acceptance-test' }, execute)
    for (let step = 0; state.pendingChoice; step++) {
      assert.ok(step < 20)
      const choice = state.pendingChoice
      const commit = choice.kind === 'commit' && choice.options.find(option => option.id === '0')
      if (commit) {
        assert.equal(choice.seat, 0)
        offered = true
      }
      const optionId = commit?.id ?? choice.options.find(option => ['done', 'skip'].includes(option.id))?.id
        ?? choice.options[0].id
      resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId }, execute)
    }
    assert.equal(offered, expected !== null)
    assert.equal(result.value, expected === null ? 2 : 2 + 2 + expected)
    assert.deepEqual(state.investigators[1].hand, ['51010'])
  }
})

test('51011 普通牌移除拥有者的同号副本，牌库顶是弱点则按常规抽取', () => {
  for (const topIsWeakness of [false, true]) {
    const state = fixture('01001', 2)
    const code = topIsWeakness ? '01097' : '01088'
    const [owner, teammate] = state.investigators
    owner.deck = [code, code, '51011']
    owner.hand = [code]
    owner.discard = [code]
    teammate.hand = [code]
    move(state, { action: 'draw' })
    settle(state)
    assert.equal((state.removedFromGame || []).filter(item => item === code).length, topIsWeakness ? 0 : 4)
    assert.equal(state.investigators[0].deck.filter(item => item === code).length, topIsWeakness ? 1 : 0)
    if (topIsWeakness) assert.equal(state.investigators[0].resources, 0)
    assert.deepEqual(state.investigators[1].hand, [code])
  }
})

function gathering(seats = 1) {
  return fixture('01001', seats, { campaignId: 'returnToNightOfTheZealot' })
}

test('50011 真实开局用新幕与书房，随机保留一阁楼一地窖，并移出未选印刷', () => {
  const seenAttic = new Set()
  const seenCellar = new Set()
  for (const seed of ['core-acceptance', 'rtg0', 'rtg5']) {
    const state = createGameState({ playerInvestigator: '01001', campaignId: 'returnToNightOfTheZealot', seed },
      [{ seat: 0 }, { seat: 1 }])
    settle(state)
    assert.equal(state.scenario.id, 'returnToTheGathering')
    const { atticId, cellarId } = state.scenarioFlags.retGatheringVariants
    const chosenAttic = atticId === 'attic' ? '01113' : '50018'
    const chosenCellar = cellarId === 'cellar' ? '01114' : '50020'
    seenAttic.add(chosenAttic)
    seenCellar.add(chosenCellar)
    assert.deepEqual(state.locations.map(card => card.originalCode || card.code).sort(), ['50013', '50014', '50015', '50016'])
    assert.ok(state.investigators.every(inv => inv.location === 'study'))
    assert.equal(state.acts[0].originalCode, '50012')
    assert.ok(state.encounterDeck.includes('50024'))
    assert.ok(!state.encounterDeck.includes('01116'))
    assert.deepEqual(state.scenarioZones.setAside.slice().sort(),
      ['01115', '01116', '01117', '50017', '50019', '50021', chosenAttic, chosenCellar].sort())
    assert.deepEqual(state.removedFromGame.slice().sort(),
      ['01108', '01111', '01112', chosenAttic === '01113' ? '50018' : '01113', chosenCellar === '01114' ? '50020' : '01114'].sort())
  }
  assert.equal(seenAttic.size, 2)
  assert.equal(seenCellar.size, 2)
})

test('50014 会客厅禁止基本抽牌行动，牌效抽牌及离开后的基本抽牌仍可执行', () => {
  const state = gathering()
  move(state, { action: 'move', locationId: 'guestHall' })
  settle(state)
  assert.ok(!legalMoves(state, 0).some(candidate => candidate.action === 'draw'))
  assert.match(validateMove(state, 0, { action: 'draw' }), /禁止/)
  resolveTransaction(state, 0, { action: 'testDraw' }, draft => drawCards(draft, draft.investigators[0], 1, []))
  assert.equal(state.investigators[0].hand.length, 1)
  move(state, { action: 'move', locationId: 'study' })
  settle(state)
  move(state, { action: 'draw' })
  settle(state)
  assert.equal(state.investigators[0].hand.length, 2)
})

test('50016 调查浴室时四种指定符号在标记窗口结束当前回合，普通标记继续行动', () => {
  for (const token of ['skull', 'cultist', 'tablet', 'autofail', '0']) {
    const state = gathering(2)
    move(state, { action: 'move', locationId: 'guestHall' })
    settle(state)
    move(state, { action: 'move', locationId: 'bathroom' })
    settle(state)
    state.chaosBag = [token]
    move(state, { action: 'investigate' })
    settle(state)
    assert.equal(state.currentSeat, token === '0' ? 0 : 1)
    assert.equal(state.investigators[0].actionsLeft, token === '0' ? 17 : 0)
    if (token !== '0') {
      const window = state.log.findIndex(line => line.includes('调查浴室时揭示指定符号'))
      const result = state.log.findIndex(line => /调查(成功|失败)/.test(line))
      assert.ok(window >= 0 && result > window)
    }
  }
})

test('50017 揭示走廊后将选中的阁楼、地窖及客厅放置入场', () => {
  const state = gathering()
  const { atticId, cellarId } = state.scenarioFlags.retGatheringVariants
  const rooms = [atticId, cellarId, 'parlor']
  const roomCodes = ['50017', ...rooms.map(id => state.scenario.locations[id].code)]
  assert.ok(roomCodes.every(code => state.scenarioZones.setAside.includes(code)))
  assert.ok(rooms.every(id => !state.locations.some(location => location.id === id)))
  state.investigators[0].location = 'guestHall'
  state.investigators[0].clues = 3
  move(state, { action: 'resource' })
  settle(state)
  assert.ok(state.locations.find(location => location.code === '50017')?.revealed)
  assert.ok(rooms.every(id => state.locations.some(location => location.id === id && !location.revealed)))
  assert.ok(roomCodes.every(code => !state.scenarioZones.setAside.includes(code)))
  assert.ok(viewState(state, 0).setAsideCards.every(card => !roomCodes.includes(card.code)))
})

for (const [code, locationId, variantField, destination] of [
  ['50018', 'atticReturn', 'atticId', 'farAboveYourHouse'],
  ['50020', 'cellarReturn', 'cellarId', 'deepBelowYourHouse'],
]) {
  test(`${code} 首次揭示后放置关联地点，关联地点保持未揭示`, () => {
    const state = gathering()
    assert.equal(state.scenarioFlags.retGatheringVariants[variantField], locationId)
    const destinationCode = state.scenario.locations[destination].code
    assert.ok(state.scenarioZones.setAside.includes(destinationCode))
    state.investigators[0].location = 'guestHall'
    state.investigators[0].clues = 3
    move(state, { action: 'resource' })
    settle(state)
    assert.ok(!state.locations.some(location => location.id === destination))
    move(state, { action: 'move', locationId })
    settle(state)
    assert.ok(state.locations.find(location => location.code === code)?.revealed)
    assert.equal(state.locations.find(location => location.id === destination)?.revealed, false)
    assert.ok(!state.scenarioZones.setAside.includes(destinationCode))
  })
}

function masksWithNewLocations() {
  const state = fixture('01001', 2, { campaignId: 'returnToNightOfTheZealot', seed: 'rtg2' })
  startScenario(state, 1, [])
  settle(state)
  for (const inv of state.investigators) {
    inv.hand = []
    inv.assets = []
  }
  return state
}

const locationAbility = (state, seat, id) => legalMoves(state, seat).find(candidate =>
  candidate.action === 'entityAbility' && candidate.entityId === id)

test('50027 东城区仅补充自控弹药或补给，每席独立享有一次', () => {
  const state = masksWithNewLocations()
  const east = state.locations.find(card => card.code === '50027')
  assert.ok(east)
  east.revealed = true
  for (const inv of state.investigators) inv.location = east.id
  const weapon = asset(state, '01016', { usesType: 'ammo', uses: 1 })
  asset(state, '01058', { usesType: 'charges', uses: 1 })
  const supplies = asset(state, '01095', { usesType: 'supplies', uses: 0 }, 1)
  move(state, locationAbility(state, 0, east.id))
  settle(state)
  assert.equal(state.investigators[0].assets.find(card => card.id === weapon.id).uses, 3)
  assert.ok(!locationAbility(state, 0, east.id))
  move(state, { action: 'endTurn' })
  settle(state)
  move(state, locationAbility(state, 1, east.id))
  settle(state)
  assert.equal(state.investigators[1].assets.find(card => card.id === supplies.id).uses, 2)
  assert.ok(!locationAbility(state, 1, east.id))
})

test('50030 河岸城弃有意志图标的牌，移除远处异教徒对应毁灭并用尽团队限次', () => {
  const state = masksWithNewLocations()
  const river = state.locations.find(card => card.code === '50030')
  assert.ok(river)
  river.revealed = true
  for (const inv of state.investigators) {
    inv.location = river.id
    inv.hand = ['01089']
  }
  const cultist = enemy(state, { traits: ['Cultist'], location: 'easttown', engagedSeat: null, doom: 3 })
  const other = enemy(state, { traits: ['Monster'], location: 'easttown', engagedSeat: null, doom: 3 })
  move(state, locationAbility(state, 0, river.id))
  settle(state)
  assert.ok(state.investigators[0].discard.includes('01089'))
  assert.equal(state.enemies.find(card => card.id === cultist.id).doom, 1)
  assert.equal(state.enemies.find(card => card.id === other.id).doom, 3)
  move(state, { action: 'endTurn' })
  settle(state)
  assert.ok(!locationAbility(state, 1, river.id))
  assert.ok(state.investigators[1].hand.includes('01089'))
})

for (const [code, locationId, keyword] of [
  ['50022', 'bedroom', 'hunter'],
  ['50023', 'bathroom', 'retaliate'],
]) {
  test(`${code} 从遭遇牌库抽取后在印刷指定地点生成并携带关键词`, () => {
    const state = gathering()
    state.encounterDeck = [code]
    resolveTransaction(state, 0, { action: 'acceptance-encounter' }, draft => {
      drawEncounter(draft, draft.investigators[0], [])
    })
    settle(state)
    const drawn = state.enemies.find(enemy => enemy.code === code)
    assert.equal(drawn?.location, locationId)
    assert.equal(drawn?.[keyword], true)
    assert.equal(drawn?.victory, 1)
  })
}
