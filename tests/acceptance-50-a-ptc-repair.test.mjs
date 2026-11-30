import test from 'node:test'
import assert from 'node:assert/strict'
import { asset, enemy, fixture, legalMoves, move, play, settle, use, validateMove } from './core-fixture.mjs'
import { replacementOptions } from '../src/campaign/campaign.js'
import { startScenario } from '../src/engine/engine.js'
import { viewState } from '../src/integration/observation.js'

const lead = state => state.investigators[0]
const owned = (state, code) => lead(state).assets.find(card => card.code === code)
const here = state => state.locations.find(location => location.id === lead(state).location)
const byCode = code => choice => choice.options.find(option => option.cardCode === code)?.id

test('52001 装弹、耗弹攻击、支付资源返回手牌和重新装弹', () => {
  const state = fixture()
  play(state, '52001')
  settle(state)
  const gun = owned(state, '52001')
  assert.equal(gun.uses, 6)
  assert.equal(gun.usesType, 'ammo')
  assert.equal(lead(state).resources, 28)
  const target = enemy(state)
  use(state, gun, { enemyId: target.id })
  settle(state)
  assert.equal(state.enemies[0].damageTaken, 2)
  assert.equal(owned(state, '52001').uses, 5)
  assert.equal(lead(state).actionsLeft, 18)

  move(state, { action: 'ability', assetId: gun.id, abilityIndex: 1 })
  settle(state)
  assert.equal(lead(state).resources, 27)
  assert.equal(lead(state).actionsLeft, 18)
  assert.deepEqual(lead(state).hand, ['52001'])
  assert.equal(owned(state, '52001'), undefined)
  move(state, { action: 'play', cardId: '52001' })
  settle(state)
  assert.equal(owned(state, '52001').uses, 6)
})

test('52002 枪械攻击才可支付额外弹药，选择一个标记结算并无视另一个', () => {
  for (const useEvent of [false, true]) {
    const state = fixture()
    lead(state).hand = ['52002']
    const gun = asset(state, '52001', { uses: useEvent ? 2 : 1 })
    const target = enemy(state)
    state.chaosBag = ['0', 'autofail']
    assert.ok(validateMove(state, 0, { action: 'play', cardId: '52002' }))
    use(state, gun, { enemyId: target.id })
    let wasOffered = false
    settle(state, choice => {
      const card = byCode('52002')(choice)
      if (card) {
        wasOffered = true
        return card
      }
      if (choice.kind === 'token') return choice.options.find(option => option.label === '0')?.id
      return null
    })
    assert.equal(wasOffered, useEvent)
    assert.equal(lead(state).hand.includes('52002'), !useEvent)
    assert.equal(lead(state).discard.includes('52002'), useEvent)
    assert.equal(lead(state).resources, useEvent ? 29 : 30)
    assert.equal(owned(state, '52001').uses, 0)
    if (useEvent) {
      assert.deepEqual(state.lastTestResult.drawn, ['0'])
      assert.deepEqual([...state.chaosBag].sort(), ['0', 'autofail'])
      assert.equal(state.enemies[0].damageTaken, 2)
    }
  }
})

test('52003 按线索重复治疗或弃置同地点恐怖牌，至多三次且保留线索', () => {
  const state = fixture('01002', 2)
  const command = { action: 'play', cardId: '52003' }
  lead(state).hand = ['52003']
  assert.ok(validateMove(state, 0, command))
  lead(state).horror = 6
  lead(state).clues = 4
  const other = state.investigators[1]
  other.horror = 3
  other.threat = [{ id: 'terror', code: '01165' }, { id: 'omen', code: '01166' }]
  move(state, command)
  settle(state, choice => {
    if (choice.options.some(option => option.id === 'discard:0')) return 'discard:0'
    return state.investigators[1].horror >= 3 ? 'heal:1' : 'heal:0'
  })
  assert.equal(lead(state).horror, 4)
  assert.equal(state.investigators[1].horror, 1)
  assert.deepEqual(state.investigators[1].threat.map(card => card.code), ['01166'])
  assert.equal(lead(state).clues, 4)
})

test('52004 翻译后可升级，消耗充能调查成功后按差值从手里免费放置支援', () => {
  const state = fixture('01002')
  const record = state.campaign.investigators[0]
  if (!record.deck.includes('03025')) {
    const replace = record.deck.indexOf('01033')
    assert.ok(replace >= 0)
    record.deck[replace] = '03025'
  }
  record.xp = 4
  state.campaign.phase = 'interlude'
  assert.deepEqual(replacementOptions(record, '52004', state.campaign.records), [])
  state.campaign.records.translatedGlyphs = true
  assert.ok(replacementOptions(record, '52004', state.campaign.records).some(row => row.code === '03025'))
  state.campaign.phase = 'scenario'

  play(state, '52004')
  settle(state)
  const glyphs = owned(state, '52004')
  assert.equal(glyphs.usesType, 'charges')
  assert.equal(glyphs.uses, 3)
  lead(state).hand = ['52009', '01029']
  lead(state).intellect = 5
  lead(state).resources = 0
  here(state).clues = 2
  here(state).shroud = 4
  use(state, glyphs)
  settle(state, choice => {
    if (choice.source !== '52004') return null
    assert.ok(!choice.options.some(option => option.cardCode === '01029'))
    return byCode('52009')(choice)
  })
  assert.equal(lead(state).resources, 0)
  assert.equal(lead(state).clues, 1)
  assert.equal(owned(state, '52004').uses, 2)
  assert.ok(owned(state, '52009'))
  assert.deepEqual(lead(state).hand, ['01029'])
})

test('52005 免费横置降低躲避难度，解除交战但保持敌人重整', () => {
  const state = fixture('01001', 2)
  play(state, '52005')
  settle(state)
  const card = owned(state, '52005')
  const target = enemy(state, { evade: lead(state).agility + 2 })
  use(state, card, { enemyId: target.id })
  settle(state)
  const opponent = state.enemies[0]
  assert.equal(state.lastTestResult.success, true)
  assert.equal(state.lastTestResult.difficulty, lead(state).agility)
  assert.equal(lead(state).actionsLeft, 19)
  assert.equal(owned(state, '52005').exhausted, true)
  assert.ok(!lead(state).engaged.includes(opponent.id))
  assert.equal(opponent.exhausted, false)
  assert.equal(opponent.engagedSeat, null)
  move(state, { action: 'resource' })
  settle(state)
  assert.equal(state.enemies[0].engagedSeat, null)
})

test('52006 躲避加入意志，成功差值不足二或失败时才消耗充能，耗尽后弃置', () => {
  for (const [difference, success] of [[2, true], [1, true], [-1, false]]) {
    const state = fixture()
    play(state, '52006')
    settle(state)
    const suggestion = owned(state, '52006')
    assert.equal(suggestion.uses, 3)
    suggestion.uses = 1
    const investigator = lead(state)
    const skill = investigator.agility + investigator.willpower
    const target = enemy(state, { evade: skill - difference })
    use(state, suggestion, { targetId: target.id })
    settle(state)
    assert.equal(state.lastTestResult.value, skill)
    assert.equal(state.lastTestResult.success, success)
    assert.equal(lead(state).discard.includes('52006'), difference < 2)
    assert.equal(owned(state, '52006')?.uses ?? 0, difference < 2 ? 0 : 1)
    if (difference === 2) assert.equal(owned(state, '52006').exhausted, true)
  }
})

test('52007 支付行动、横置与充能进行检定，差值资源累计封顶且指定符号造成伤害', () => {
  for (const token of ['0', 'skull', 'cultist', 'tablet', 'elderthing', 'autofail']) {
    const state = fixture()
    play(state, '52007')
    settle(state)
    const card = owned(state, '52007')
    assert.equal(card.uses, 4)
    state.chaosBag = [token]
    lead(state).willpower = 20
    use(state, card)
    settle(state)
    assert.equal(state.lastTestResult.skill, 'willpower')
    assert.equal(state.lastTestResult.difficulty, 0)
    assert.equal(lead(state).resources, token === 'autofail' ? 30 : 34)
    assert.equal(lead(state).damage, token === '0' ? 0 : 1)
    assert.equal(lead(state).actionsLeft, 18)
    assert.equal(owned(state, '52007').uses, 3)
    assert.equal(owned(state, '52007').exhausted, true)
  }
})

test('52008 意志加二攻击，成功伤害同地点敌人，指定符号即使失败也伤害当地调查员', () => {
  for (const token of ['0', 'autofail']) {
    const state = fixture('01001', 3)
    lead(state).willpower = 4
    lead(state).combat = 1
    const target = enemy(state, { fight: 6 })
    const next = enemy(state, { engagedSeat: null })
    const distant = 'off-site'
    state.locations.push({ id: distant, name: '远处', revealed: true, connections: [], clues: 0, shroud: 1 })
    state.investigators[2].location = distant
    const far = enemy(state, { location: distant, engagedSeat: null })
    state.chaosBag = [token]
    play(state, '52008')
    settle(state, choice => choice.options.find(option => option.id === target.id)?.id)
    const succeeded = token === '0'
    assert.equal(state.lastTestResult.skill, 'willpower')
    assert.equal(state.lastTestResult.value, succeeded ? 6 : 0)
    assert.equal(state.lastTestResult.success, succeeded)
    assert.deepEqual([target, next, far].map(foe => state.enemies.find(actual => actual.id === foe.id).damageTaken),
      [succeeded ? 3 : 0, succeeded ? 3 : 0, 0])
    assert.deepEqual(state.investigators.map(inv => inv.damage), [succeeded ? 0 : 2, succeeded ? 0 : 2, 0])
  }
})

test('52009 调查降低一帷幕，弃置伤害一或移出伤害二，伤害行动无借机攻击', () => {
  for (const abilityIndex of [1, 2]) {
    const state = fixture()
    play(state, '52009')
    settle(state)
    const card = owned(state, '52009')
    here(state).clues = 2
    here(state).shroud = lead(state).intellect + 1
    use(state, card)
    settle(state)
    assert.equal(state.lastTestResult.success, true)
    assert.equal(state.lastTestResult.difficulty, lead(state).intellect)
    const target = enemy(state, { damage: 2 })
    move(state, { action: 'ability', assetId: card.id, abilityIndex, enemyId: target.id, targetId: target.id })
    settle(state, choice => choice.options.find(option => option.id === target.id)?.id)
    assert.equal(lead(state).damage, 0)
    assert.equal(state.enemies[0].damageTaken, abilityIndex)
    assert.equal(lead(state).discard.includes('52009'), abilityIndex === 1)
    assert.equal((state.removedFromGame || []).includes('52009'), abilityIndex === 2)
  }
})

test('52010 攻击加二战斗，弃置发现一线索或移出发现两线索', () => {
  for (const abilityIndex of [1, 2]) {
    const state = fixture()
    play(state, '52010')
    settle(state)
    const card = owned(state, '52010')
    const foe = enemy(state, { fight: lead(state).combat + 2 })
    use(state, card, { enemyId: foe.id })
    settle(state)
    assert.equal(state.lastTestResult.value, lead(state).combat + 2)
    assert.equal(state.enemies[0].damageTaken, 1)
    here(state).clues = 3
    move(state, { action: 'ability', assetId: card.id, abilityIndex })
    settle(state)
    assert.equal(lead(state).clues, abilityIndex)
    assert.equal(here(state).clues, 3 - abilityIndex)
    assert.equal(lead(state).discard.includes('52010'), abilityIndex === 1)
    assert.equal((state.removedFromGame || []).includes('52010'), abilityIndex === 2)
  }
})

const returnCarcosa = { campaignId: 'returnToThePathToCarcosa' }
const oathCodes = ['52011', '52012', '52013']

function drawOath(code) {
  const state = fixture('01001', 2, returnCarcosa)
  lead(state).deck.push(code)
  move(state, { action: 'draw' })
  settle(state)
  assert.ok(lead(state).hand.includes(code))
  assert.ok(lead(state).hiddenCards.includes(code))
  assert.ok(viewState(state, 0).investigators[0].hand.includes(code))
  assert.ok(!viewState(state, 1).investigators[0].hand.includes(code))
  return state
}

function endWithExperience(state, expectedDifference) {
  state.victoryDisplay.push({ id: 'test-victory', code: '03088', victory: 4 })
  move(state, { action: 'debug', kind: 'endScenario', resolutionKey: 'noResolution' })
  settle(state)
  const [affected, unaffected] = state.campaign.scenarioResults.at(-1).investigators
  assert.equal(unaffected.xpAwarded - affected.xpAwarded, expectedDifference)
}

test('52011 恰好击败时保留隐私弱点，伤害超出剩余生命时可以弃置', () => {
  for (const health of [2, 1]) {
    const state = drawOath('52011')
    const gun = asset(state, '52001')
    const foe = enemy(state, { health })
    use(state, gun, { enemyId: foe.id })
    settle(state, byCode('52011'))
    assert.ok(!state.enemies.some(enemy => enemy.id === foe.id))
    assert.equal(lead(state).hiddenCards.includes('52011'), health === 2)
    assert.equal(lead(state).discard.includes('52011'), health === 1)
    endWithExperience(state, health === 2 ? 2 : 0)
  }
})

test('52012 调查开始有线索或检定失败时保留隐私弱点，成功调查空地点可弃置', () => {
  const state = drawOath('52012')
  here(state).clues = 1
  here(state).shroud = 2
  for (const [token, remains] of [['0', true], ['autofail', true], ['0', false]]) {
    state.chaosBag = [token]
    move(state, { action: 'investigate' })
    settle(state, byCode('52012'))
    assert.equal(lead(state).hiddenCards.includes('52012'), remains)
  }
  assert.equal(lead(state).clues, 1)
  assert.ok(lead(state).discard.includes('52012'))
  endWithExperience(state, 0)
})

test('52013 只能选择同地点已横置且未交战的敌人，成功躲避后弃置', () => {
  const state = drawOath('52013')
  const target = enemy(state, { exhausted: true, engagedSeat: null })
  enemy(state, { exhausted: false, engagedSeat: null })
  enemy(state, { exhausted: true, engagedSeat: 0 })
  enemy(state, { exhausted: true, engagedSeat: null, location: 'far' })
  for (const [token, retained] of [['autofail', true], ['0', false]]) {
    const moves = legalMoves(state, 0).filter(move => move.assetId?.endsWith(':52013'))
    assert.deepEqual(moves.map(move => move.targetId), [target.id])
    state.chaosBag = [token]
    move(state, moves[0])
    settle(state)
    assert.equal(state.lastTestResult.success, !retained)
    assert.equal(lead(state).hiddenCards.includes('52013'), retained)
  }
  assert.ok(lead(state).discard.includes('52013'))
  assert.equal(lead(state).actionsLeft, 17)
  endWithExperience(state, 0)
})

for (const code of oathCodes) {
  test(`${code} 留在手中时，关末或提前退场均少获两点经验`, () => {
    for (const eliminated of [false, true]) {
      const state = drawOath(code)
      if (eliminated) {
        move(state, { action: 'debug', kind: 'harm', targetSeat: 0, damage: lead(state).health })
        settle(state)
        assert.equal(lead(state).defeated, true)
        assert.ok(!lead(state).hiddenCards.includes(code))
      }
      endWithExperience(state, 2)
    }
  })
}

test('52066 神话阶段按当前地点帷幕检定，失败损失下一调查阶段行动并受恐惧', () => {
  for (const [token, success] of [['0', true], ['autofail', false]]) {
    const state = fixture('01001', 1, returnCarcosa)
    startScenario(state, 1, [])
    settle(state)
    assert.equal(state.scenario.id, 'returnToTheLastKing')
    assert.ok(state.encounterDeck.includes('52066'))
    state.encounterDeck = ['52066']
    state.encounterDiscard = []
    state.chaosBag = [token]
    here(state).shroud = 2
    here(state).shroudMod = 1
    lead(state).willpower = 5
    move(state, { action: 'endTurn' })
    settle(state)
    assert.equal(state.lastTestResult.skill, 'willpower')
    assert.equal(state.lastTestResult.difficulty, 3)
    assert.equal(state.lastTestResult.success, success)
    assert.equal(lead(state).actionsLeft, success ? 3 : 2)
    assert.equal(lead(state).horror, success ? 0 : 1)
    assert.deepEqual(state.encounterDiscard, ['52066'])
  }
})
