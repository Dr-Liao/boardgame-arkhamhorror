import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import { asset, enemy, fixture, legalMoves, move, play, settle, use, validateMove } from './core-fixture.mjs'
import { ALL_CARDS } from '../src/cards/cards-data.js'
import { registerCardAbilities, registeredEntry } from '../src/engine/ability.js'
import {
  actionPreview,
  canEquip,
  commitIcons,
  drawEncounter,
  enemyAttack,
  getStat,
  performTest,
  playCost,
  prepareInvestigator,
  reactionWindow,
} from '../src/engine/engine.js'
import { resolveTransaction } from '../src/engine/resolution.js'
import { tarotInfo } from '../src/engine/tarot.js'
import { mulliganCandidates, mulliganProtectedCodes, tarotSlotInfo } from '../src/engine/tarot-slot.js'

const TFA_CODES = Array.from({ length: 15 }, (_, idx) => String(53001 + idx))
const TCU_CODES = Array.from({ length: 15 }, (_, idx) => String(54001 + idx))
const ALL_30_CODES = [...TFA_CODES, ...TCU_CODES]
const TEST_INVESTIGATORS = ['01001', '01002', '01003', '01004', '01005']

const ENTRY_DIR = path.resolve(process.cwd(), 'src', 'cards', 'entries')
const loadedEntries = []
for (const code of ALL_30_CODES) {
  const mod = await import(pathToFileURL(path.join(ENTRY_DIR, `${code}.js`)).href)
  loadedEntries.push(mod.default)
}

// 仅注册尚未注册的条目（兼容独立单测与重建索引后的全量环境）。
const unregistered = loadedEntries.filter(entry => !registeredEntry(entry.code))
if (unregistered.length) registerCardAbilities(unregistered)

function ensureConnectedLocation(state) {
  const startId = state.investigators[0].location
  let next = state.locations.find(loc => loc.id !== startId)
  if (!next) {
    next = { id: 'test-hallway', code: 'hallway', name: '测试走廊', shroud: 2, clues: 0, revealed: true, connections: [startId], attachments: [] }
    state.locations.push(next)
  }
  const start = state.locations.find(loc => loc.id === startId)
  if (!start.connections.includes(next.id)) start.connections.push(next.id)
  if (!next.connections.includes(startId)) next.connections.push(startId)
  return next.id
}

function runTx(state, seat, fn, select = () => null) {
  let result
  const execute = draft => { result = fn(draft) }
  resolveTransaction(state, seat, { action: 'test-tx' }, execute)
  for (let step = 0; state.pendingChoice; step++) {
    assert.ok(step < 80, `Choice loop: ${state.pendingChoice.kind}`)
    const choice = state.pendingChoice
    const picked = select(choice, state)
      ?? ['done', 'skip', 'self'].find(id => choice.options.some(option => option.id === id))
      ?? choice.options[0]?.id
    assert.ok(picked != null, JSON.stringify(choice))
    resolveTransaction(state, choice.seat, { action: 'choose', choiceId: choice.id, optionId: picked }, execute)
  }
  return result
}

test('全部 30 张卡（53001–53015 / 54001–54015）均无报错注册且符合卡型/快速/行动指示契约', () => {
  assert.equal(loadedEntries.length, 30)
  for (const code of ALL_30_CODES) {
    const entry = registeredEntry(code)
    const def = ALL_CARDS[code]
    assert.ok(entry, `${code} 未注册`)
    assert.equal(entry.code, code, `${code} code 不一致`)
    assert.ok(def, `${code} 缺少 cards-data 定义`)

    const abilities = entry.abilities || []
    const kinds = new Set(abilities.map(a => a.kind))
    if (def.type === 'event' && !def.subtype) {
      assert.ok(kinds.has('played'), `${code}（事件）必须有 played 描述子`)
    }
    if (def.type === 'asset') {
      assert.ok(!(kinds.size === 1 && kinds.has('played')), `${code}（支援）不得只有 played`)
    }
    if (/(^|\n)\s*Fast\./.test(String(def.text || ''))) {
      const hasFast = entry.fast === true || abilities.some(a => a.fast === true)
      assert.ok(hasFast, `${code} 卡面含 Fast.，必须声明 fast: true`)
    }
    if (/Play only during your turn/i.test(String(def.text || ''))) {
      assert.ok(Array.isArray(entry.playCondition) && entry.playCondition.length > 0, `${code} 必须声明 playCondition`)
    }
  }
})

// ---------------------------------------------------------------------------
// 重返失落的时代（53001–53015）
// ---------------------------------------------------------------------------

test('53001 鲜血失色 (1)：要求可攻击目标，额外受 2 伤，意志 +2 且伤害 +2 且不引发借机攻击', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  inv.willpower = 3
  inv.combat = 1
  inv.hand = ['53001']
  // 无敌人时 playCondition 拦截
  assert.notEqual(validateMove(state, 0, { action: 'play', cardId: '53001' }), null)

  const target = enemy(state, { fight: 5, health: 10, damage: 2 })
  const preview = actionPreview(state, 0, { action: 'play', cardId: '53001' })
  assert.equal(preview?.opportunityAttacks?.length || 0, 0)

  move(state, { action: 'play', cardId: '53001' })
  settle(state)
  assert.equal(state.investigators[0].damage, 2)
  assert.equal(state.enemies.find(e => e.id === target.id).damageTaken, 3)
})

test('53002 求生匕首 (2)：主动攻击 +2 战斗；敌军阶段攻击前横置反击击败敌人可阻止敌方伤害', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  inv.combat = 3
  const knife = asset(state, '53002')
  const target = enemy(state, { fight: 5, health: 10, damage: 2 })

  use(state, knife)
  settle(state)
  assert.equal(state.enemies.find(e => e.id === target.id).damageTaken, 1)

  // 敌军阶段反击：攻击前横置求生匕首（+2 战斗，+1 伤害 = 2 伤）直接击败 2 血敌人，自身不受敌攻伤害
  const state2 = fixture('01001')
  state2.phase = 'enemy'
  state2.investigators[0].combat = 3
  const knife2 = asset(state2, '53002')
  const attacker = enemy(state2, { fight: 5, health: 2, damage: 3, horror: 2 })

  runTx(state2, 0, draft => {
    const e = draft.enemies.find(item => item.id === attacker.id)
    enemyAttack(draft, e, draft.investigators[0], [], '敌军阶段攻击')
  }, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id)

  assert.equal(state2.enemies.some(e => e.id === attacker.id), false)
  assert.equal(state2.investigators[0].damage, 0)
  assert.equal(state2.investigators[0].horror, 0)
  assert.equal(state2.investigators[0].assets.find(a => a.id === knife2.id).exhausted, true)
})

test('53003 去伪存真 (2)：无属性线索放 2 秘密，有线索放 3 秘密且可分配给同地点队友支援', () => {
  const state = fixture('01002', 2)
  const here = state.locations.find(l => l.id === state.investigators[0].location)
  here.clues = 0
  const a0 = asset(state, '04152', { uses: 0, usesType: 'secrets' }, 0)
  const a1 = asset(state, '04152', { uses: 0, usesType: 'secrets' }, 1)

  play(state, '53003')
  let picks = 0
  settle(state, choice => {
    if (choice.kind === 'target') return picks++ === 0 ? a0.id : a1.id
    return null
  })
  assert.equal(state.investigators[0].assets.find(a => a.id === a0.id).uses, 1)
  assert.equal(state.investigators[1].assets.find(a => a.id === a1.id).uses, 1)

  state.locations.find(l => l.id === state.investigators[0].location).clues = 2
  play(state, '53003')
  settle(state, choice => (choice.kind === 'target' ? a0.id : null))
  assert.equal(state.investigators[0].assets.find(a => a.id === a0.id).uses, 4)
})

test('53004 古代巨石·一瞬思绪 (4，研究升级)：带研究需求与记录秘密，抽牌后花等量秘密移动等量次数', () => {
  const entry = registeredEntry('53004')
  assert.equal(entry.researchRequirement, 'identifiedTheAncientStone')
  assert.equal(entry.usesFromStoneRecord, true)

  const state = fixture('01002')
  const nextId = ensureConnectedLocation(state)

  const stone = asset(state, '53004', { uses: 3, usesType: 'secrets' })
  move(state, { action: 'draw' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id || choice.options.find(o => o.id === nextId)?.id)

  assert.equal(state.investigators[0].location, nextId)
  assert.equal(state.investigators[0].assets.find(a => a.id === stone.id).uses, 2)
})

test('53005 彩饰骷髅 (3)：击败敌人获得 1 充能（不重复），主动花费最多 3 充能抽等量牌并获等量资源', () => {
  const state = fixture('01003')
  const inv = state.investigators[0]
  inv.combat = 5
  const skull = asset(state, '53005', { uses: 0, usesType: 'charges' })
  const foe = enemy(state, { fight: 1, health: 1 })

  move(state, { action: 'fight', enemyId: foe.id })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id)
  assert.equal(state.investigators[0].assets.find(a => a.id === skull.id).uses, 1)

  // 再补充充能到 3，测试花费 2 充能 → 抽 2 牌 + 获 2 资源
  state.investigators[0].assets.find(a => a.id === skull.id).uses = 3
  const handBefore = state.investigators[0].hand.length
  const resBefore = state.investigators[0].resources
  use(state, state.investigators[0].assets.find(a => a.id === skull.id))
  settle(state, choice => (choice.kind === 'resource' ? '2' : null))
  assert.equal(state.investigators[0].assets.find(a => a.id === skull.id).uses, 1)
  assert.equal(state.investigators[0].hand.length, handBefore + 2)
  assert.equal(state.investigators[0].resources, resBefore + 2)
})

test('53006 柯尔特袖珍手枪 (2)：未开火轮末不弃置；开火（+2 战 +1 伤）后轮末强制弃置', () => {
  const state = fixture('01003')
  const inv = state.investigators[0]
  inv.combat = 3
  const gun = asset(state, '53006')
  assert.equal(gun.uses, 5)

  // 本轮未开火，轮末保留
  runTx(state, 0, draft => reactionWindow(draft, 'roundEnds', { when: 'roundEnds', round: draft.round }, []))
  assert.ok(state.investigators[0].assets.some(a => a.id === gun.id))

  // 开火一次（+2 战斗 = 5，+1 伤害 = 2 伤）
  const foe = enemy(state, { fight: 5, health: 10 })
  use(state, state.investigators[0].assets.find(a => a.id === gun.id))
  settle(state)
  assert.equal(state.enemies.find(e => e.id === foe.id).damageTaken, 2)
  assert.equal(state.investigators[0].assets.find(a => a.id === gun.id).uses, 4)

  // 本轮已开火，轮末强制弃置
  runTx(state, 0, draft => reactionWindow(draft, 'roundEnds', { when: 'roundEnds', round: draft.round }, []))
  assert.ok(!state.investigators[0].assets.some(a => a.id === gun.id))
  assert.ok(state.investigators[0].discard.includes('53006'))
})

test('53007 拉莱耶迷雾 (2)：5 充能，意志 +1 躲避，成功后可移动，揭示符号弃 1 手牌', () => {
  const state = fixture('01004')
  const inv = state.investigators[0]
  inv.willpower = 4
  inv.agility = 1
  inv.hand = ['01088']
  const nextId = ensureConnectedLocation(state)
  state.chaosBag = ['skull']
  const mists = asset(state, '53007')
  assert.equal(mists.uses, 5)
  const foe = enemy(state, { evade: 2 })

  use(state, mists)
  settle(state, choice => {
    if (choice.options.some(o => o.id === nextId)) return nextId
    return choice.options.find(o => o.cardCode === '01088')?.id ?? null
  })
  assert.equal(state.investigators[0].assets.find(a => a.id === mists.id).uses, 4)
  assert.equal(state.enemies.find(e => e.id === foe.id).exhausted, true)
  assert.equal(state.investigators[0].location, nextId)
  assert.ok(state.investigators[0].discard.includes('01088'))
})

test('53008 钻地魔虫之石 (3)：入场封印符号，3 充能；揭示自动失败移 1 充能，归零返回手牌', () => {
  const state = fixture('01004')
  state.chaosBag = ['skull', '0']
  play(state, '53008')
  settle(state)
  const stone = state.investigators[0].assets.find(a => a.code === '53008')
  assert.ok(stone)
  assert.equal(stone.uses, 3)
  assert.ok(state.chaos.sealed.some(item => item.source === stone.id && item.token === 'skull'))

  // 揭示 autofail 3 次：每次扣 1 充能，第 3 次归零回手牌
  state.chaosBag = ['autofail']
  for (let i = 1; i <= 3; i++) {
    runTx(state, 0, draft => performTest(draft, 0, 'willpower', 1))
    const live = state.investigators[0].assets.find(a => a.id === stone.id)
    if (i < 3) {
      assert.ok(live)
      assert.equal(live.uses, 3 - i)
    } else {
      assert.equal(live, undefined)
      assert.ok(state.investigators[0].hand.includes('53008'))
    }
  }
})

test('53009 改变命运 (1)：非快速事件，弃掉非弱点且未附属精英敌人的场上诡计', () => {
  const state = fixture('01005')
  const inv = state.investigators[0]
  inv.threat.push({ id: 't1', code: 'frozenInFear' })
  const actionsBefore = inv.actionsLeft

  play(state, '53009')
  settle(state)
  assert.equal(state.investigators[0].threat.length, 0)
  assert.equal(state.investigators[0].actionsLeft, actionsBefore - 1)
})

test('53010 自食其力 (3，永久)：开局自动入场，打出幸存者事件费用 -2 并横置，无盟友自毁', () => {
  const state = fixture('01005')
  const inv = state.investigators[0]
  state.campaign.investigators[0].deck.push('53010')
  prepareInvestigator(state, inv, [], inv.location)
  const oyo = inv.assets.find(a => a.code === '53010')
  assert.ok(oyo, '永久卡 53010 应在 setup 自动入场')

  // 53009 是费用 3 的幸存者事件
  inv.resources = 2
  inv.hand = ['53009']
  assert.equal(validateMove(state, 0, { action: 'play', cardId: '53009' }), null)
  move(state, { action: 'play', cardId: '53009' })
  settle(state)
  assert.equal(state.investigators[0].resources, 1)
  assert.equal(state.investigators[0].assets.find(a => a.code === '53010').exhausted, true)
})

test('53011 背包 (2)：入场检索牌库顶 12 张并附属道具，可如同手牌打出，打空后弃置背包', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  // 把一件道具（01016 .45自动手枪，Item）放在从顶数第 10 张位置（超过旧版 6 张、在 12 张内）
  inv.deck = [...Array(20).fill('01088'), '01016', ...Array(9).fill('01088')]

  play(state, '53011')
  settle(state, choice => choice.options.find(o => o.cardCode === '01016')?.id ?? null)

  const bag = state.investigators[0].assets.find(a => a.code === '53011')
  assert.ok(bag)
  assert.deepEqual(bag.attachedCards, ['01016'])

  // 从背包打出 01016，背包打空后自动弃置
  const playFromBag = legalMoves(state, 0).find(m => m.action === 'play' && m.cardId === '01016' && m.fromBackpackId === bag.id)
  assert.ok(playFromBag, '背包内道具应可如同手牌打出')
  move(state, playFromBag)
  settle(state)
  assert.ok(state.investigators[0].assets.some(a => a.code === '01016'))
  assert.ok(!state.investigators[0].assets.some(a => a.code === '53011'))
  assert.ok(state.investigators[0].discard.includes('53011'))
})

test('53012 植形异变（基础弱点）：进威胁区占双手槽，无伤害不能离场，[free] 自受 1 伤后击败离场', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  asset(state, '01016') // 占 1 手部槽位
  inv.deck.push('53012')

  move(state, { action: 'draw' })
  settle(state)
  const dendro = state.investigators[0].threat.find(t => t.code === '53012')
  assert.ok(dendro, '植形异变应进入威胁区')
  assert.equal(registeredEntry('53012').cannotLeavePlayWhile(state, state.investigators[0], dendro), true)
  // 原先的手部武器被双手弱点挤掉
  assert.ok(!state.investigators[0].assets.some(a => a.code === '01016'))

  // 发动 [free] 能力：受到 1 点直接伤害并击败植形异变
  const freeMove = legalMoves(state, 0).find(m => m.action === 'ability' && m.assetId === dendro.id)
  assert.ok(freeMove, '威胁区植形异变的 [free] 能力应可执行')
  move(state, freeMove)
  settle(state)
  assert.equal(state.investigators[0].damage, 1)
  assert.ok(!state.investigators[0].threat.some(t => t.code === '53012'))
  assert.ok(state.investigators[0].discard.includes('53012'))
})

test('53013 无法拒绝的提议 -> 53014 附加条款 -> 53015 出卖灵魂：支付资源或逐步升级直至发疯', () => {
  // 53013 资源足够：失去 5 资源
  const s1 = fixture('01001')
  s1.investigators[0].resources = 6
  s1.investigators[0].deck.push('53013')
  move(s1, { action: 'draw' })
  settle(s1)
  assert.equal(s1.investigators[0].resources, 1)
  assert.ok(s1.investigators[0].discard.includes('53013'))

  // 53013 资源不足：移除 53013，53014 进入弃牌堆
  const s2 = fixture('01001')
  s2.investigators[0].resources = 4
  s2.campaign.investigators[0].deck.push('53013')
  s2.investigators[0].deck.push('53013')
  move(s2, { action: 'draw' })
  settle(s2)
  assert.equal(s2.investigators[0].resources, 4)
  assert.ok(!s2.investigators[0].discard.includes('53013'))
  assert.ok(s2.investigators[0].discard.includes('53014'))
  assert.ok(!s2.campaign.investigators[0].deck.includes('53013'))
  assert.ok(s2.campaign.investigators[0].deck.includes('53014'))

  // 53014 附加条款资源足够：失去 7 资源
  const s3 = fixture('01001')
  assert.equal(registeredEntry('53014').upgradesFrom, 'offerYouCannotRefuse')
  s3.investigators[0].resources = 8
  s3.investigators[0].deck.push('53014')
  move(s3, { action: 'draw' })
  settle(s3)
  assert.equal(s3.investigators[0].resources, 1)

  // 53014 资源不足：移除 53014，53015 进入弃牌堆
  const s4 = fixture('01001')
  s4.investigators[0].resources = 6
  s4.campaign.investigators[0].deck.push('53014')
  s4.investigators[0].deck.push('53014')
  move(s4, { action: 'draw' })
  settle(s4)
  assert.ok(!s4.investigators[0].discard.includes('53014'))
  assert.ok(s4.investigators[0].discard.includes('53015'))

  // 53015 出卖灵魂资源足够：失去 10 资源；不足则发疯
  const s5 = fixture('01001')
  assert.equal(registeredEntry('53015').upgradesFrom, 'finePrint')
  s5.investigators[0].resources = 10
  s5.investigators[0].deck.push('53015')
  move(s5, { action: 'draw' })
  settle(s5)
  assert.equal(s5.investigators[0].resources, 0)
  assert.equal(s5.investigators[0].drivenInsane, undefined)

  const s6 = fixture('01001')
  s6.investigators[0].resources = 9
  s6.investigators[0].deck.push('53015')
  move(s6, { action: 'draw' })
  settle(s6)
  assert.equal(s6.investigators[0].drivenInsane, true)
  assert.equal(s6.investigators[0].defeated, true)
})

// ---------------------------------------------------------------------------
// 重返万象无终（54001–54015）
// ---------------------------------------------------------------------------

test('54001 星星·XVII (3)：声明受控支援生命/神智 +1 光环，开局起始手牌可免费放入塔罗槽', () => {
  const entry = registeredEntry('54001')
  assert.equal(entry.passive.assetHealthBonus, 1)
  assert.equal(entry.passive.assetSanityBonus, 1)

  const state = fixture('01001')
  state.investigators[0].hand = ['54001']
  runTx(state, 0, draft => reactionWindow(draft, 'scenarioStarts', { when: 'scenarioStarts' }, []),
    choice => choice.options.find(o => o.id.startsWith('desc:'))?.id)
  assert.ok(state.investigators[0].assets.some(a => a.code === '54001'))
  assert.ok(!state.investigators[0].hand.includes('54001'))
})

test('54002 圣化之镜 (3)：入场检索 3 张绑定舒缓旋律；打出时可选额外治愈第 3 点或洗回牌库', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  inv.damage = 3

  play(state, '54002')
  settle(state)
  assert.ok(state.investigators[0].assets.some(a => a.code === '54002'))
  assert.ok(state.investigators[0].hand.includes('05314'))
  assert.equal(state.investigators[0].deck.filter(c => c === '05314').length, 2)

  // 选择「将 2 改为 3」→ 共治愈 3 点伤害
  move(state, { action: 'play', cardId: '05314' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id
    || choice.options.find(o => o.id === 'upgrade')?.id
    || choice.options.find(o => o.id.startsWith('dmg:'))?.id)
  assert.equal(state.investigators[0].damage, 0)
  assert.ok(state.investigators[0].discard.includes('05314'))

  // 选择「洗回牌库」→ 不进弃牌堆，洗回牌库
  state.investigators[0].hand.push('05314')
  const deckBefore = state.investigators[0].deck.length
  const discard05314Before = state.investigators[0].discard.filter(c => c === '05314').length
  move(state, { action: 'play', cardId: '05314' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id
    || choice.options.find(o => o.id === 'shuffle')?.id)
  // 05314 自身抽 1 张（deck -1），然后 05314 被洗回牌库（deck +1）→ 净变化 0，弃牌堆中 05314 数量不增
  assert.equal(state.investigators[0].deck.length, deckBefore)
  assert.equal(state.investigators[0].discard.filter(c => c === '05314').length, discard05314Before)
})

test('54003 世界·XXI (3)：手牌不足 8 张不可发动，>=8 张时横置抽 1 张；开局手牌可入场', () => {
  const state = fixture('01002')
  const world = asset(state, '54003')
  state.investigators[0].hand = Array(7).fill('01088')
  assert.equal(legalMoves(state, 0).some(m => m.action === 'ability' && m.assetId === world.id), false)

  state.investigators[0].hand = Array(8).fill('01088')
  const freeMove = legalMoves(state, 0).find(m => m.action === 'ability' && m.assetId === world.id)
  assert.ok(freeMove)
  move(state, freeMove)
  settle(state)
  assert.equal(state.investigators[0].hand.length, 9)
  assert.equal(state.investigators[0].assets.find(a => a.id === world.id).exhausted, true)
})

test('54004 密教词典 (3)：入场检索 3 张鲜血仪式；打出时可选强化为 3（多抽 1 + 多弃 1）或洗回牌库', () => {
  const state = fixture('01002')
  play(state, '54004')
  settle(state)
  assert.ok(state.investigators[0].hand.includes('05317'))
  assert.equal(state.investigators[0].deck.filter(c => c === '05317').length, 2)

  // 选择 upgrade：基础抽 2 + 额外抽 1 = 3 张，不弃牌，手牌从 1(05317) -> 3
  move(state, { action: 'play', cardId: '05317' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id
    || choice.options.find(o => o.id === 'upgrade')?.id
    || choice.options.find(o => o.id === 'done')?.id)
  assert.equal(state.investigators[0].hand.length, 3)

  // 选择 shuffle：05317 洗回牌库而不留在弃牌堆
  state.investigators[0].hand.push('05317')
  const discardBefore = state.investigators[0].discard.filter(c => c === '05317').length
  move(state, { action: 'play', cardId: '05317' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id
    || choice.options.find(o => o.id === 'shuffle')?.id
    || choice.options.find(o => o.id === 'done')?.id)
  assert.equal(state.investigators[0].discard.filter(c => c === '05317').length, discardBefore)
})

test('54005 宝剑骑士 (3)：检定将要成功时可保留获得 +1，或弃置自身改为 +3', () => {
  const state = fixture('01003')
  state.investigators[0].agility = 4
  const knight = asset(state, '54005')

  const r1 = runTx(state, 0, draft => performTest(draft, 0, 'agility', 4),
    choice => choice.options.find(o => o.id.startsWith('desc:'))?.id || choice.options.find(o => o.id === 'keep')?.id)
  assert.equal(r1.value, 5)
  assert.ok(state.investigators[0].assets.some(a => a.id === knight.id))

  const r2 = runTx(state, 0, draft => performTest(draft, 0, 'agility', 4),
    choice => choice.options.find(o => o.id.startsWith('desc:'))?.id || choice.options.find(o => o.id === 'discard')?.id)
  assert.equal(r2.value, 7)
  assert.ok(!state.investigators[0].assets.some(a => a.id === knight.id))
  assert.ok(state.investigators[0].discard.includes('54005'))
})

test('54006 良好人脉 (3)：每 4 资源 +1 技能值；花 2 资源重整（每轮限一次）', () => {
  const state = fixture('01003')
  const inv = state.investigators[0]
  inv.willpower = 2
  inv.resources = 12
  const wc = asset(state, '54006')

  const result = runTx(state, 0, draft => performTest(draft, 0, 'willpower', 4),
    choice => choice.options.find(o => o.label?.includes('每 4 资源'))?.id)
  assert.equal(result.value, 5) // 2 + floor(12/4) = 5
  assert.equal(state.investigators[0].assets.find(a => a.id === wc.id).exhausted, true)

  // 花 2 资源重整
  const readyMove = legalMoves(state, 0).find(m => m.action === 'ability' && m.assetId === wc.id && m.abilityIndex === 1)
  assert.ok(readyMove)
  move(state, readyMove)
  settle(state)
  assert.equal(state.investigators[0].assets.find(a => a.id === wc.id).exhausted, false)
  assert.equal(state.investigators[0].resources, 10)

  // 再次横置后本轮不能再重整（每轮限一次）
  state.investigators[0].assets.find(a => a.id === wc.id).exhausted = true
  assert.equal(legalMoves(state, 0).some(m => m.action === 'ability' && m.assetId === wc.id && m.abilityIndex === 1), false)
})

test('54007 教皇·V (3)：提供 1 个可在法术/饰品槽间动态分配的额外槽位', () => {
  const state = fixture('01004')
  const inv = state.investigators[0]
  asset(state, '54007')
  // 装 2 法术（01060 凋零术）+ 1 饰品（01059 圣念珠）后，可再装第 3 法术 OR 第 2 饰品
  asset(state, '01060')
  asset(state, '01060')
  asset(state, '01059')
  assert.equal(canEquip(inv, ALL_CARDS['01060']), true)
  assert.equal(canEquip(inv, ALL_CARDS['01059']), true)

  // 若已装第 2 饰品，则不能再装第 3 法术（总容量准确 +1）
  asset(state, '01059')
  assert.equal(canEquip(inv, ALL_CARDS['01060']), false)
})

test('54008 魔法手势 (3)：快速 + 受限法术槽；执行法术行动后横置免费执行另一法术支援行动', () => {
  assert.equal(registeredEntry('54008').fast, true)
  const state = fixture('01004')
  const inv = state.investigators[0]
  inv.willpower = 5
  const sign = asset(state, '54008')
  const mists = asset(state, '53007') // 法术支援 1（躲避）
  const shrivelling = asset(state, '01060') // 法术支援 2（攻击）
  const foe = enemy(state, { fight: 2, evade: 2, health: 10 })

  const actionsBefore = inv.actionsLeft
  use(state, shrivelling)
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id
    || choice.options.find(o => o.id.startsWith(`${mists.id}:`))?.id)

  assert.equal(state.investigators[0].assets.find(a => a.id === sign.id).exhausted, true)
  assert.equal(state.investigators[0].assets.find(a => a.id === mists.id).uses, 4)
  assert.equal(state.enemies.find(e => e.id === foe.id).exhausted, true)
  assert.equal(state.investigators[0].actionsLeft, actionsBefore - 1) // 仅花费了第一次行动
})

test('54009 权杖九 (3)：抽到非弱点遭遇卡时横置取消、洗回遭遇牌库并重抽一张', () => {
  const state = fixture('01005')
  const rods = asset(state, '54009')
  state.encounterDeck = ['ancientEvils', 'cryptChill']
  state.encounterDiscard = []

  runTx(state, 0, draft => drawEncounter(draft, draft.investigators[0], []),
    choice => choice.options.find(o => o.id.startsWith('desc:'))?.id)

  assert.equal(state.investigators[0].assets.find(a => a.id === rods.id).exhausted, true)
  // 原抽到的 cryptChill 被取消洗回遭遇牌库，并重抽了一张（遭遇牌库应仍剩 1 张）
  assert.equal(state.encounterDeck.length, 1)
})

test('54010 勇闯火线 (3)：快速且仅限自己回合；可选全部技能基础值设 5 或单项设 7', () => {
  const s1 = fixture('01005')
  s1.phase = 'mythos'
  s1.investigators[0].hand = ['54010']
  assert.notEqual(validateMove(s1, 0, { action: 'play', cardId: '54010' }), null)

  // 模式 1：全部基础值 5
  const s2 = fixture('01005')
  const actionsBefore = s2.investigators[0].actionsLeft
  play(s2, '54010')
  settle(s2, choice => (choice.options.some(o => o.id === 'all5') ? 'all5' : null))
  assert.equal(s2.investigators[0].actionsLeft, actionsBefore) // 快速不花行动
  for (const skill of ['willpower', 'intellect', 'combat', 'agility']) {
    assert.equal(getStat(s2, s2.investigators[0], skill), 5)
  }

  // 模式 2：单项基础值 7
  const s3 = fixture('01005')
  play(s3, '54010')
  settle(s3, choice => (choice.options.some(o => o.id === 'one7') ? 'one7'
    : choice.options.some(o => o.id === 'intellect') ? 'intellect' : null))
  assert.equal(getStat(s3, s3.investigators[0], 'intellect'), 7)
})

test('54011 愚者·0 (3)：打出卡牌时可横置使费用 -1（含刚好差 1 资源时仍可打出）', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  const fool = asset(state, '54011')
  inv.resources = 2
  inv.hand = ['53009'] // 费用 3 的事件

  assert.equal(validateMove(state, 0, { action: 'play', cardId: '53009' }), null)
  move(state, { action: 'play', cardId: '53009' })
  settle(state, choice => choice.options.find(o => o.id.startsWith('desc:'))?.id)
  assert.equal(state.investigators[0].resources, 0)
  assert.equal(state.investigators[0].assets.find(a => a.id === fool.id).exhausted, true)
})

test('54012 月之吊坠 (2)：+1 塔罗槽，非弱点塔罗支援获得 [wild][wild]，弱点塔罗不获得', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  assert.equal(tarotSlotInfo(state, inv).capacity, 1)
  asset(state, '54012')
  assert.equal(tarotSlotInfo(state, inv).capacity, 2)

  assert.equal(commitIcons(state, inv, '54001', 'willpower'), 2)
  assert.equal(commitIcons(state, inv, '54005', 'intellect'), 2)
  assert.equal(commitIcons(state, inv, '54015', 'combat'), 0) // 弱点塔罗不获得图标
})

test('54013 赐福注目 (4，永久)：setup 从塔罗牌库抽 3 选 1 正位放置面前，其余洗回塔罗牌库', () => {
  const state = fixture('01001')
  state.campaign.investigators[0].deck.push('54013')

  runTx(state, 0, draft => prepareInvestigator(draft, draft.investigators[0], [], draft.investigators[0].location),
    choice => (choice.kind === 'pickTarot' ? choice.options[1]?.id : null))

  assert.ok(state.investigators[0].assets.some(a => a.code === '54013'))
  const info = tarotInfo(state)
  assert.ok(info)
  assert.equal(info.drawn.length, 1)
  assert.equal(info.drawn[0].orientation, 'upright')
  assert.equal(info.deck, 21)
  const reading = state.scenarioFlags?.['tarotReading:54013:0']
  assert.equal(reading?.arcana, info.drawn[0].arcana)
  assert.equal(reading?.orientation, 'upright')
})

test('54014 诅咒缠身（基础弱点，永久）：setup 进入威胁区并从塔罗牌库随机抽 1 张逆位放置面前', () => {
  const state = fixture('01001')
  state.campaign.investigators[0].deck.push('54014')

  runTx(state, 0, draft => prepareInvestigator(draft, draft.investigators[0], [], draft.investigators[0].location))

  assert.ok(state.investigators[0].threat.some(t => t.code === '54014'))
  const info = tarotInfo(state)
  assert.ok(info)
  assert.equal(info.drawn.length, 1)
  assert.equal(info.drawn[0].orientation, 'reverse')
  assert.equal(info.deck, 21)
  const reading = state.scenarioFlags?.['tarotReading:54014:0']
  assert.equal(reading?.arcana, info.drawn[0].arcana)
  assert.equal(reading?.orientation, 'reverse')
})

test('54015 恶魔·XV（基础弱点，塔罗）：起手不可换掉，留在手中时阻止打出其他支援但可打出自身或事件', () => {
  const state = fixture('01001')
  const inv = state.investigators[0]
  inv.hand = ['54015', '01016', '53009']

  // 换牌保护
  assert.deepEqual(mulliganProtectedCodes(inv, registeredEntry), ['54015'])
  assert.ok(!mulliganCandidates(inv, registeredEntry).some(item => item.code === '54015'))

  // 手中有 54015 时，其他支援 01016 被阻断，事件 53009 与 54015 自身正常可打出
  assert.ok(playCost(state, inv, ALL_CARDS['01016']) > 1_000_000)
  assert.equal(legalMoves(state, 0).some(m => m.action === 'play' && m.cardId === '01016'), false)
  assert.equal(legalMoves(state, 0).some(m => m.action === 'play' && m.cardId === '53009'), true)
  assert.equal(legalMoves(state, 0).some(m => m.action === 'play' && m.cardId === '54015'), true)

  // 打出 54015 离手后，其他支援恢复正常可打出
  move(state, { action: 'play', cardId: '54015' })
  settle(state)
  assert.ok(state.investigators[0].assets.some(a => a.code === '54015'))
  assert.equal(playCost(state, state.investigators[0], ALL_CARDS['01016']), ALL_CARDS['01016'].cost)
  assert.equal(legalMoves(state, 0).some(m => m.action === 'play' && m.cardId === '01016'), true)
})
