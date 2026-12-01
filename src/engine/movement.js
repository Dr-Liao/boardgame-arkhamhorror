import { attachmentTextBlanked } from './attachment-rules.js'
import { duringMovementWithoutEngagement, movementPreventsEngagement } from './enemy-entry.js'
import { effectSourceIsPlayer } from './effect-provenance.js'
import { enemyBody, enemyIsPart, setEnemyPosition } from './enemy-parts.js'

// 移动与位置（调查员移动 / 敌人移动 / 距离）从 engine.js 拆出的模块（Phase 6 · 6d-21）。
//
// 这一组是「谁在哪里、怎么过去」：连接图 BFS、可去地点枚举、移动执行（含进入地点的代价与
// 借机攻击）、把调查员/敌人挪走。它们被 do*（攻击/躲避/调查）与剧本运行时同时使用。
//
// 依赖注入同前；performTest / scenarioRuntime / triggerReaction 已迁出，作为函数声明引用即可。

import { eventWindowContext } from './event-window.js'
import { hunterRouteCandidates } from './enemy-routes.js'
import { quickEventView, registeredEntries } from './ability.js'
import { vehicleOf } from './vehicles.js'
import { checkAirAfterMove } from './flood.js'
import { enemyIsImmobile, enemyIsMassive } from './enemy-keyword-movement.js'
import { investigatorConnections } from './location-connections.js'
import { locationGroupClueCost, payGroupClueCost } from './group-cost.js'
import { attachmentMovementActionCost, leaveLocationActionCost } from './location-attachments.js'
import { consumeAction } from './restricted-actions.js'
import { swarmGroup } from './swarm.js'
import { applyLocationDefenses, blockKeywordMove } from './location-defenses.js'
import { withEffectSource } from './effect-provenance.js'
import { recordRegulatedAction } from './action-history.js'
import { hasWindowListener } from './window-listeners.js'

function relocatedEnemy(state, enemy) {
  const body = enemyBody(state, enemy)
  return body?.hostId ? state.enemies.find(item => item.id === body.hostId) || body : body
}

function enemyRelocationError(state, enemy, destination) {
  if (!enemy || enemy.enemyLocation || enemy.bindMonster || !destination || enemy.location === destination) return 'invalid'
  const location = state.locations.find(item => item.id === destination)
  if (!location || !enemyCanEnterLocation(state, enemy, destination)) return 'invalid'
  if (enemyIsImmobile(state, enemy)) return 'immobile'
  if (location.barricade && !enemy.elite) return 'invalid'
  return null
}

export function canRelocateEnemy(state, target, destination) {
  const enemy = relocatedEnemy(state, target)
  return state.enemies.includes(enemy) && !enemyRelocationError(state, enemy, destination)
}

export function createMovement(deps) {
  const {
    advanceAct,
    aliveInvestigators,
    applyDamage,
    applyHarm,
    applyHorror,
    applyPenalty,
    autoEngageAt,
    discardBarricades,
    disengageEnemy,
    info,
    investigatorEntryError,
    locName,
    locationExists,
    locationRevealCue,
    makeRuntime,
    movementError,
    payActionCost,
    performTest,
    placeLocation,
    processPlayerEnemyEntry,
    registeredEntry,
    requestChoice,
    // 2026-10-25 第六轮修复 05036：「移动后、将要自动交战前」的玩家反应窗口。
    reactionWindow,
    resolveEffect,
    revealLocation,
    scenarioBehavior,
    scenarioRuntime,
    triggerReaction,
  } = deps

function stepToward(state, fromId, toId) {
  if (fromId === toId) return fromId
  const from = state.locations.find((l) => l.id === fromId)
  if (!from) return null
  if (from.connections.includes(toId)) return toId
  const q = [{ id: fromId, first: null }]
  const seen = new Set([fromId])
  while (q.length) {
    const cur = q.shift()
    const loc = state.locations.find((l) => l.id === cur.id)
    for (const nb of (loc ? loc.connections : [])) {
      if (seen.has(nb)) continue
      if (nb === toId) return cur.first || nb
      seen.add(nb)
      q.push({ id: nb, first: cur.first || nb })
    }
  }
  return null
}

function distanceToInvestigator(state, fromId, targetInvestigators = aliveInvestigators(state), enemy = null) {
  const targets = new Set(targetInvestigators.map((i) => i.location))
  if (targets.has(fromId)) return 0
  const seen = new Set([fromId])
  const queue = [{ id: fromId, distance: 0 }]
  while (queue.length) {
    const cur = queue.shift()
    const loc = state.locations.find((l) => l.id === cur.id)
    const extra=enemy ? scenarioBehavior(state).enemyConnections?.(state,enemy,loc) || [] : []
    for (const nb of [...new Set([...(loc?.connections || []),...extra])]) {
      if (seen.has(nb) || !state.locations.some((l) => l.id === nb)) continue
      if (targets.has(nb)) return cur.distance + 1
      seen.add(nb)
      queue.push({ id: nb, distance: cur.distance + 1 })
    }
  }
  return Infinity
}

// 猎手移动一步：取距离最近调查员最短的相邻地点，等距路线由队长选择。

function investigatorMoveDestinations(state, seat, effect) {
  const inv = state.investigators[seat]
  const loc = state.locations.find(item => item.id === inv.location)
  let destinations = investigatorConnections(state, inv.location).filter(id => state.locations.some(item => item.id === id))
  if (effect.anyRevealed) {
    destinations = state.locations.filter(item => item.id !== inv.location && item.revealed && !state.enemies.some(enemy => enemy.location === item.id)).map(item => item.id)
  }
  return destinations.filter(id => !investigatorEntryError(state, id, seat) && (!effect.destination || id === effect.destination))
}

// 地点进入检定的失败选项：数值 / 文案 / 效果全部来自卡条目的 locationRule（onEnter.failChoice），
// 引擎只做「过滤不可用选项 + 询问 + 按效果原语结算」。墓地（REPORT.md §2.1）曾是这里的写死分支。
function resolveEntryFailChoice(state, seat, inv, loc, enterRule, events) {
  const spec = enterRule.failChoice
  const options = (spec.options || [])
    .filter(option => !option.requiresLocation || locationExists(state, option.requiresLocation))
  if (!options.length) return
  const answer = options.length === 1 ? options[0].id : requestChoice(state, {
    kind: 'location', source: loc.id, seat: inv.seat, prompt: spec.prompt,
    options: options.map(option => ({ id: option.id, label: option.label })),
  })
  const picked = options.find(option => option.id === answer)
  if (!picked) return
  if (picked.log) info(state, events, picked.log.replaceAll('{name}', inv.name).replaceAll('{location}', loc.name))
  if (picked.effect) resolveEffect(state, seat, picked.effect, makeRuntime(state, events))
}

// 地点自身的行为规则由卡条目声明（静态注册表，不进 state，因此不改重放指纹）。
function locationRuleOf(loc) {
  return registeredEntry(loc?.originalCode || loc?.code)?.locationRule || null
}

// 地点计数器型障碍（奥术屏障）：规则来自卡条目的 locationBarrier，引擎只认计数器名。
function locationBarrierEntry(counter) {
  return registeredEntries().find(entry => entry.locationBarrier?.counter === counter) || null
}

function moveInvestigatorTo(state, seat, effect, events) {
  const inv = state.investigators[seat]
  if (effect.optional || effect.maxDistance) {
    for (let step = 0; step < (effect.maxDistance || 1) && !inv.defeated && !inv.resigned; step++) {
      const from = inv.location
      const destinations = investigatorMoveDestinations(state, seat, effect)
      if (!destinations.length) break
      const selected = requestChoice(state, { kind: 'move', source: effect.source || 'move', seat,
        prompt: '选择下一处相连地点，或结束移动。',
        options: [{ id: 'skip', label: '结束移动' }, ...destinations.map(id => ({ id, label: locName(state, id) }))] })
      if (!destinations.includes(selected)) break
      moveInvestigatorTo(state, seat, { ...effect, optional: false, maxDistance: null, destination: selected }, events)
      if (inv.location === from) break
    }
    return
  }
  // 卡面条件「如果你未与任何敌人交战」（02108 探路者）：由效果体的 requiresNoEnemies 声明。
  if (effect.requiresNoEnemies && state.enemies.some(enemy => enemy.engagedSeat === seat && !enemy.defeated)) {
    info(state, events, `${inv.name} 正与敌人交战，不能使用这项移动。`)
    return
  }
  const destinations = investigatorMoveDestinations(state, seat, effect)
  if (!destinations.length) { info(state, events, '没有可移动的连接地点。'); return }
  const id = effect.destination || (destinations.length === 1 ? destinations[0] : requestChoice(state, {
    kind: 'move', source: effect.source || 'move', seat, prompt: '选择要移动到的连接地点。',
    options: destinations.map(locId => ({ id: locId, label: locName(state, locId) })),
  }))
  if (!effect.keepEngaged) for (const enemyId of inv.engaged.slice()) {
    const enemy = state.enemies.find(e => e.id === enemyId)
    if (enemy) disengageEnemy(state, enemy)
  }
  relocateInvestigator(state, seat, id, events, `${inv.name} 从「${locName(state, inv.location)}」移动到「${locName(state, id)}」；本次移动不触发借机攻击。`)
}

function doShortcutMove(state, seat, move, events) {
  const inv = state.investigators[seat]
  // Phase 5（5a-28）：「捷径」这类提供地点行动的附属由条目级 grantsShortcutMove 声明。
  const attachment = (state.playerLocationAttachments || []).find(item =>
    registeredEntry(item.code)?.grantsShortcutMove && item.location === inv.location && !item.exhausted)
  if (!attachment) return
  attachment.exhausted = true
  relocateInvestigator(state, seat, move.locationId, events,
    `${inv.name} 使用「捷径」移动到「${locName(state, move.locationId)}」。`)
}

function doDetachLocationAttachment(state, seat, move, events) {
  const inv = state.investigators[seat]
  const loc = state.locations.find(item => item.id === move.locationId)
  const attachment = loc?.attachments?.[move.attachmentIndex]
  if (!inv || !loc || !attachment) return
  if (inv.location !== loc.id) return
  const shared = attachment.hostedPlayerAsset && registeredEntry(attachment.code)?.assetRule?.sharedLocationDetach
  if (!shared && attachment.ownerSeat != null && attachment.ownerSeat !== seat) return
  payActionCost(state, inv, 'action', events)
  if (shared) return deps.abilityApi(state, events).claimHostedAsset(seat, 'location', loc.id, attachment.id)
  loc.attachments.splice(move.attachmentIndex, 1)
  const owner = state.investigators[attachment.ownerSeat ?? seat] || inv
  state.instanceCounter = (state.instanceCounter || 0) + 1
  owner.assets.push({
    id: `detached-${attachment.code}-${state.instanceCounter}`,
    code: attachment.code, exhausted: false, enteredRound: state.round,
  })
  info(state, events, `🔓 ${inv.name} 解除「${attachment.code}」并放回${owner.name}的游戏区域。`)
}

function doMove(state, seat, locationId, events) {
  const inv = state.investigators[seat]
  if (!state._actionPaid && inv.actionsLeft < 1 + leaveLocationActionCost(state, inv)
    + attachmentMovementActionCost(state, inv.location, locationId)) return
  payActionCost(state, inv, 'move', events)
  if (!locationExists(state, locationId) && (state.scenario.setAsideLocations || []).includes(locationId)) {
    placeLocation(state, locationId, events, seat)
  }
  relocateInvestigator(state, seat, locationId, events, null, { reason: 'move' })
}

function ownerAttachmentListensToEnemyMove(state) {
  return (state.playerLocationAttachments || []).some(card => {
    const entry = registeredEntry(card.code)
    return entry?.assetRule?.ownerLocationAttachmentAbility
      && entry.abilities.some(ability => ability.trigger?.includes('enemyMoved'))
  })
}

function dispatchEnemyMovement(state, enemy, from, to, options, events) {
  const context = eventWindowContext(state, {
    when: 'enemyMoved', enemy, enemyId: enemy.id, from, to, location: to,
    cause: options.cause || 'effect', hunter: options.cause === 'hunter', phaseInstance: state.phaseInstance ?? 0,
    seat: options.seat ?? null,
  })
  reactionWindow(state, 'enemyMoved', context, events, { allowNested: true })
  if (state.enemies.includes(enemy) && enemy.location === to) {
    reactionWindow(state, 'enemyEnteredLocation', { ...context, when: 'enemyEnteredLocation' }, events, { allowNested: true })
  }
}

// Entering a location has the same consequences for an action or a card effect.
// Action payment and effect-specific disengagement stay with the caller.

function relocateInvestigatorCore(state, seat, locationId, events, message = null, options = {}) {
  seat = effectRecipient(state, state.investigators[seat])?.seat ?? seat
  if (!playerEffectCanAffect(state, seat)) return
  const inv = state.investigators[seat]
  if (!inv || inv.defeated || inv.resigned || inv.location === locationId || !locationExists(state, locationId)) return
  if (vehicleOf(state, seat) && options.reason !== 'vehicle') return
  if (inv.steamImmobileRound === state.round) return
  const movementActionPaid = options.reason === 'move' && state._actionPaid === true
  const moveError = movementError(state, inv, locationId, {
    vehicle: options.reason === 'vehicle', ignoreBarriers: options.ignoreBarriers === true,
    byScenarioEffect: options.byScenarioEffect === true, movementActionPaid,
  })
  if (moveError) { info(state, events, moveError); return }
  const entryError = investigatorEntryError(state, locationId, seat)
  if (entryError) { info(state, events, entryError); return }
  const from = locName(state, inv.location)
  const prevLoc = state.locations.find((l) => l.id === inv.location)
  const leaveCost = movementActionPaid ? 0 : leaveLocationActionCost(state, inv, prevLoc)
  const attachmentCost = movementActionPaid ? 0 : attachmentMovementActionCost(state, inv.location, locationId)
  if (leaveCost + attachmentCost > (inv.actionsLeft || 0)) return
  const companions = state.enemies.filter(enemy => enemy.engagedSeat === seat).map(enemy => enemy.id)
  const enterLocation = () => {
  if (prevLoc && prevLoc.barricade) {
    discardBarricades(state, prevLoc)
    info(state, events, `🚧 「${prevLoc.name}」上的屏障因调查员离开而被弃掉。`)
  }
  inv.location = locationId
  for (const enemy of state.enemies.filter(item => item.attachedToAssetId
    && inv.assets.some(asset => asset.id === item.attachedToAssetId))) {
    setEnemyPosition(state, enemy, locationId)
  }
  recordRegulatedAction(state, inv, 'move', registeredEntry)
  checkAirAfterMove(state, seat)
  const enteredLocation = state.locations.find(location => location.id === locationId)
  // 03250：手部槽位 -1 只在该地点调查时生效，不能常驻。
  inv.handSlotsPenalty = registeredEntry(enteredLocation?.originalCode || enteredLocation?.code)?.handSlotsPenaltyWhileInvestigating
    ? 0 : (enteredLocation?.handSlotsPenalty || 0)
  // 03148 埋伏：被附属地点没有调查员时立刻弃掉（持续条件）。
  if (prevLoc) {
    for (const attachment of (state.playerLocationAttachments || []).filter(item =>
      item.location === prevLoc.id && registeredEntry(item.code)?.discardWhenNoInvestigator)) {
      if (state.investigators.some(other => !other.defeated && !other.resigned && other.location === prevLoc.id)) continue
      const index = state.playerLocationAttachments.indexOf(attachment)
      if (index >= 0) state.playerLocationAttachments.splice(index, 1)
      const owner = state.investigators[attachment.ownerSeat]
      if (owner) owner.discard.push(attachment.code)
      info(state, events, `🪤 「${attachment.code}」因「${prevLoc.name || prevLoc.id}」没有调查员而被弃掉。`)
    }
  }
  if (state.phase === 'investigation' && state.turnSerial) {
    if (inv.hiddenMoves?.turnSerial !== state.turnSerial) inv.hiddenMoves = { turnSerial: state.turnSerial, count: 0 }
    inv.hiddenMoves.count++
  }
  info(state, events, message || `🚶 ${inv.name} 从「${from}」移动到「${locName(state, locationId)}」。`)
  for (const enemy of state.enemies.filter(enemy => enemy.engagedSeat === seat)) {
    if (enemy.bindMonster) { disengageEnemy(state, enemy); continue }
    if (!enemyCanEnterLocation(state, enemy, locationId)) { disengageEnemy(state, enemy); continue }
    const previous = enemy.location
    setEnemyPosition(state, enemy, locationId)
    scenarioBehavior(state).enemyMoved?.(state, enemy, previous, scenarioRuntime(state, events), seat)
    if (previous !== locationId && ownerAttachmentListensToEnemyMove(state)) {
      dispatchEnemyMovement(state, enemy, previous, locationId, { cause: 'engagedMovement', seat }, events)
    }
  }
  const alreadyRevealed = state.locations.find(l => l.id === locationId)?.revealed
  revealLocation(state, locationId, events, seat, { from: prevLoc?.id, ignoreForced: options.ignoreLocationForced === true })
  // 2026-10-25 第六轮修复 05036：进入地点后、自动交战前开反应窗口（05236 钉鞋等）。
  const engageCandidates = state.enemies.filter(enemy => enemy.location === locationId
    && !enemyIsPart(enemy) && !enemy.defeated && enemy.engagedSeat == null && !enemyIsMassive(state, enemy))
  if (!movementPreventsEngagement(state, seat)) {
    reactionWindow(state, 'moveBeforeEngage', {
      when: 'moveBeforeEngage', seat: inv.seat, location: locationId,
      enemy: engageCandidates[0], enemies: engageCandidates.map(enemy => enemy.id),
      prompt: `${inv.name} 进入「${locName(state, locationId)}」并将与 ${engageCandidates.length} 个敌人交战`,
    }, events)
  }
  autoEngageAt(state, locationId, events)
  const loc = state.locations.find((l) => l.id === locationId)
  for (const location of [prevLoc, loc]) {
    for (const source of (location?.attachments || []).slice()) {
      if (!location.attachments.includes(source) || attachmentTextBlanked(state, source)) continue
      registeredEntry(source.originalCode || source.code)?.treacheryRule?.onInvestigatorMove?.({
        state, inv, source, location, from: prevLoc, to: loc, api: scenarioRuntime(state, events),
      })
    }
  }
  scenarioBehavior(state).locationEntered?.(state, inv, loc, scenarioRuntime(state, events), companions)
  // 第 55 轮：地点卡自己的「进入时」自定义效果（02132/02134 等）；与剧本钩子同序。
  locationRuleOf(loc)?.onEnter?.effect?.(state, loc, scenarioRuntime(state, events), inv)
  const enterRule = (loc ? locationRuleOf(loc)?.onEnter : null) || loc?.onEnter
  if (loc && enterRule) {
    if (alreadyRevealed) info(state, events, `${inv.name} 进入「${loc.name}」，触发地点效果。`, locationRevealCue(loc, true, seat))
    if (loc.onEnter?.horror) { info(state, events, `😱 进入「${loc.name}」：${inv.name} 受到 ${loc.onEnter.horror} 点恐惧。`); applyHorror(state, inv, loc.onEnter.horror, events) }
    if (loc.onEnter?.damage) { info(state, events, `💥 进入「${loc.name}」：${inv.name} 受到 ${loc.onEnter.damage} 点伤害。`); applyDamage(state, inv, loc.onEnter.damage, events) }
    if (enterRule.test) {
      performTest(state, seat, enterRule.test.skill, enterRule.test.difficulty, { source: { label: '进入地点', name: loc.name, code: loc.originalCode || loc.code }, resolve: r => {
        if (r.success) return
        if (enterRule.failChoice) {
          resolveEntryFailChoice(state, seat, inv, loc, enterRule, events)
          return
        }
        applyPenalty(state, inv, enterRule.fail || loc.onEnter?.fail, Math.max(0, enterRule.test.difficulty - r.value), events)
      } })
    }
  }
  // 批次 3（60562/60563/60565/60566/60578/60581）：调查员进入带玩家地点附属的地点后开同一窗口。
  if (!inv.defeated && !inv.resigned && inv.location === locationId
    && (state.playerLocationAttachments || []).some(item => item.location === locationId)
    && hasWindowListener(state, 'entersAttachedLocation')) {
    reactionWindow(state, 'entersAttachedLocation', { when: 'entersAttachedLocation', investigator: inv,
      seat, location: locationId, from: prevLoc?.id || null }, events, { allowNested: true })
  }
  if (!inv.defeated && !inv.resigned && inv.location === locationId) {
    triggerReaction(state, seat, 'move', events, { when: 'move', seat, location: locationId, from: prevLoc?.id || null })
  }
  // 地底噬魔场景 2 目标：进入仪式地。关卡自带 checkObjectives 的剧本用 scenarioAdvance
  // 标记「推进由剧本结算」，避免在移动结算中途提前触发 actReveal。
  const act = state.acts[state.actIndex]
  if (act && act.objective && act.objective.type === 'enterLocation'
    && !act.objective.scenarioAdvance && locationId === act.objective.location) {
    advanceAct(state, events)
  }
  }
  const enter = () => options.preventEnemyEngagement
    ? duringMovementWithoutEngagement(state, seat, enterLocation)
    : enterLocation()
  const moveAfterCosts = () => {
  // 2026-10-25 本循环修复 05254：beforeMove 第 5 参携带位移来源 { reason: 'move' | 'effect' }，
  // 使「下一次移动行动额外花费」只对移动行动生效、效果位移不加价。
  const destination = state.locations.find(loc => loc.id === locationId)
  if (leaveCost) inv.actionsLeft -= leaveCost
  if (attachmentCost) consumeAction(inv, attachmentCost)
  if (scenarioBehavior(state).beforeMove?.(state, inv, destination, scenarioRuntime(state, events),
    { reason: options.reason === 'move' ? 'move' : 'effect' }) === false) return
  // beforeEnter 与 entryError 同属未揭示面：揭示后不再收费，忽略未揭示面文字的效果同样跳过。
  const unrevealedText = destination && !destination.revealed
    && scenarioBehavior(state).ignoreLocationRevealText?.(state, inv, destination) !== true
  if (unrevealedText) {
    locationRuleOf(destination)?.beforeEnter?.(state, destination, inv, scenarioRuntime(state, events))
  }
  const api = scenarioRuntime(state, events)
  const alternative = locationRuleOf(destination)?.enterMirageCost
  if (alternative) {
    const canShuffle = api.mechanics.tekeli.size() >= alternative.tekeli
    const canPayAction = inv.actionsLeft >= alternative.actions
    const options = [
      ...(canShuffle ? [{ id: 'tekeli', label: '洗入忒咳哩-哩' }] : []),
      ...(canPayAction ? [{ id: 'action', label: '支付额外行动' }] : []),
    ]
    if (!options.length) return
    const choice = options.length === 1 ? options[0].id : requestChoice(state, {
      kind: 'effect', seat, source: destination.originalCode || destination.code,
      prompt: '选择进入地点的额外费用', options,
    })
    if (choice === 'tekeli' ? !api.mechanics.tekeli.shuffleIn(seat, alternative.tekeli)
      : !api.spendAdditionalAction(seat)) return
  }
  if (options.reason === 'move' || effectSourceIsPlayer(state)) {
    for (const location of [prevLoc, destination]) {
      for (const source of (location?.attachments || []).slice()) {
        const code = source.originalCode || source.code
        const rule = registeredEntry(code)?.flags?.moveEntryTest
        if (!rule || attachmentTextBlanked(state, source)) continue
        const result = performTest(state, seat, rule.skill, rule.difficulty, {
          source: { type: 'treachery', code, label: '移动额外费用' },
        })
        if (result.success) continue
        if (rule.discardOnFail) api.discardAttachment(source)
        applyHarm(state, inv, rule.damage || 0, rule.horror || 0, events)
        if (rule.cancelMove || inv.defeated || inv.resigned) return
      }
    }
  }
  const groupCost = scenarioBehavior(state).ignoreLocationRevealText?.(state, inv, destination) === true
    ? null : locationGroupClueCost(state, destination)
  if (groupCost && !payGroupClueCost(state, inv, groupCost.count, spec => requestChoice(state, spec),
    other => api.canSpendClues(other.seat), groupCost.scope)) return
  // 离开地点的检定由地点卡条目声明（locationRule.onLeave.test）；P7 TDC 11576 起，
  // 附属于地点的遭遇卡也可用 treacheryRule.onLeave 声明同一窗口（结算后可选弃置该附属）。
  const hostAttachment = (prevLoc?.attachments || []).find(attachment =>
    registeredEntry(attachment.originalCode || attachment.code)?.treacheryRule?.onLeave) || null
  const attachmentLeaveRule = hostAttachment
    ? registeredEntry(hostAttachment.originalCode || hostAttachment.code)?.treacheryRule?.onLeave
    : null
  const leaveRule = locationRuleOf(prevLoc)?.onLeave || prevLoc?.onLeave || attachmentLeaveRule
  const leaveDestination = destination
  const leaveTestApplies = leaveRule?.test && (!leaveRule.test.onlyUnrevealedDestination || !leaveDestination?.revealed)
  if (leaveTestApplies) {
    const skills = Array.isArray(leaveRule.test.skills) && leaveRule.test.skills.length
      ? leaveRule.test.skills : [leaveRule.test.skill]
    const skill = skills.length > 1 ? requestChoice(state, {
      kind: 'leave', source: prevLoc?.originalCode || prevLoc?.code || 'location', seat,
      prompt: '选择离开地点的检定技能。',
      options: skills.map(item => ({ id: item, label: item })),
    }) : skills[0]
    let autoSuccess = false
    const autoCost = leaveRule.test.autoSucceedCost
    if (autoCost?.clues) {
      for (const payer of aliveInvestigators(state)) {
        const nearby = payer.location === prevLoc.id || (autoCost.sameOrAdjacent && investigatorConnections(state, payer.location).includes(prevLoc.id))
        if (!nearby || payer.clues < autoCost.clues) continue
        const answer = requestChoice(state, {
          kind: 'payment', source: prevLoc.originalCode || prevLoc.code, seat: payer.seat,
          prompt: `是否花费 ${autoCost.clues} 个线索，让这次离开地点的检定自动成功？`,
          options: [{ id: 'skip', label: '跳过' }, { id: 'pay', label: '支付线索' }],
        })
        if (answer !== 'pay') continue
        scenarioRuntime(state, events).spendClues(payer.seat, autoCost.clues)
        autoSuccess = true
        break
      }
    }
    performTest(state, seat, skill, leaveRule.test.difficulty, { ...(autoSuccess ? { autoSuccess } : {}), source: { label: '离开地点', name: prevLoc.name, code: prevLoc.originalCode || prevLoc.code }, resolve: r => {
        // 附属于地点的诡计：无论成功失败，结算后按声明弃置（11576 饥饿的墙壁）。
        if (leaveRule.discardOnResolve !== false && hostAttachment) {
          const index = (prevLoc.attachments || []).indexOf(hostAttachment)
          if (index >= 0) prevLoc.attachments.splice(index, 1)
          state.encounterDiscard ||= []
          state.encounterDiscard.push(hostAttachment.originalCode || hostAttachment.code)
        }
        if (r.success) enter()
        else {
          if (leaveRule.cancelOnFail !== false) {
            inv.location = prevLoc.id
            const text = leaveRule.cancelMessage || `🌀 「${prevLoc.name}」：${inv.name} 的移动被取消。`
            info(state, events, text.replaceAll('{name}', inv.name))
          } else enter()
          leaveRule.onFail?.(state, prevLoc, scenarioRuntime(state, events), inv,
            { skill, success: false, value: r.value, difficulty: leaveRule.test.difficulty })
        }
    } })
  } else {
    const leaveTest = scenarioBehavior(state).locationLeaveTest?.(state, inv, prevLoc, locationId)
    if (leaveTest) performTest(state, seat, leaveTest.skill, leaveTest.difficulty,
      { source: { label: '离开地点', name: prevLoc.name, code: prevLoc.originalCode || prevLoc.code }, resolve: result => {
        if (result.success || scenarioBehavior(state).locationLeaveFailed?.(state, inv, prevLoc, scenarioRuntime(state, events)) === true) enter()
      } })
    else enter()
  }
  if (prevLoc && prevLoc.id !== inv.location) {
    scenarioBehavior(state).locationLeft?.(state, inv, prevLoc, scenarioRuntime(state, events))
    // 第 66 轮：地点卡自己的「离开后」效果（02326 无尽之桥）。
    locationRuleOf(prevLoc)?.onLeave?.effect?.(state, prevLoc, scenarioRuntime(state, events), inv)
  }
  // P7 TDC 11571 酸性体腔：从本地点移动到指定目的地的额外费用（必须支付，移动成功后结算）。
  if (inv.location === locationId && !inv.defeated && !inv.resigned) {
    const extra = locationRuleOf(prevLoc)?.movementExtraCost
    const destinationCode = destination?.originalCode || destination?.code
    const destinationTraits = (destination?.traits || []).map(trait => String(trait).toLowerCase())
    const matches = extra && ((extra.toOriginalCodes || []).includes(destinationCode)
      || (extra.toTraits || []).some(trait => destinationTraits.includes(String(trait).toLowerCase())))
    if (matches) {
      if (extra.cost.kind === 'damage') {
        info(state, events, `💥 「${prevLoc.name}」：移动到「${destination?.name || locationId}」的额外费用，${inv.name} 受到 ${extra.cost.amount} 点伤害。`)
        applyDamage(state, inv, extra.cost.amount, events)
      } else {
        info(state, events, `😱 「${prevLoc.name}」：移动到「${destination?.name || locationId}」的额外费用，${inv.name} 受到 ${extra.cost.amount} 点恐惧。`)
        applyHorror(state, inv, extra.cost.amount, events)
      }
    }
  }
  }
  const barriers = state.locations.filter(loc => [inv.location, locationId].includes(loc.id))
    .flatMap(loc => Array(loc.arcaneBarriers || 0).fill(loc))
  const barrierEntry = barriers.length ? locationBarrierEntry('arcaneBarriers') : null
  if (barriers.length && !barrierEntry) throw new Error('arcaneBarriers 计数器缺少卡条目的 locationBarrier 声明')
  const payBarrier = index => {
    if (index >= barriers.length) return moveAfterCosts()
    const loc = barriers[index]
    const rule = barrierEntry.locationBarrier
    performTest(state, seat, rule.test.skill, rule.test.difficulty, { source: { label: rule.label, code: barrierEntry.code }, resolve: result => {
      if (result.success) {
        loc.arcaneBarriers--
        state.encounterDiscard.push(barrierEntry.code)
        payBarrier(index + 1)
        return
      }
      const mill = (rule.options || []).find(option => option.mill)
      const answer = requestChoice(state, { kind: 'encounter', source: barrierEntry.code, seat,
        prompt: rule.prompt,
        options: rule.options.map(option => ({ id: option.id, label: option.label })) })
      if (mill && answer === mill.id) {
        scenarioRuntime(state, events).discardTop(seat, mill.mill)
        if (!inv.defeated) payBarrier(index + 1)
      }
    } })
  }
  payBarrier(0)
}

// P7 TDC 11662 等：「你将要进入本地点时，若不控制 X：花 N 线索或检定[敏捷](D)，失败取消移动」。
// 条目声明 locationRule.entryToll = { unlessControls?, cost?:{clues}, test?:{skill,difficulty}, cancelOnFail? }；
// 读点：所有位移（移动行动/卡牌效果/车辆/地点改道）都经本函数，一处声明覆盖全部进入路径。
function entryTollFor(state, inv, locationId) {
  const destination = state.locations.find(location => location.id === locationId)
  const rule = locationRuleOf(destination)?.entryToll
  if (!rule) return null
  // P7 TDC 11649/11650：入场费只印在未揭示面——`onlyUnrevealed:true` 时揭示后不再收费。
  if (rule.onlyUnrevealed === true && destination?.revealed === true) return null
  const unless = rule.unlessControls == null ? []
    : (Array.isArray(rule.unlessControls) ? rule.unlessControls : [rule.unlessControls])
  if (unless.length && inv) {
    const controlled = [...(inv.assets || []),
      ...(state.storyAssets || []).filter(asset => asset.controllerSeat === inv.seat)]
    if (controlled.some(card => unless.map(String).includes(String(card.originalCode || card.code)))) return null
  }
  return rule
}

function relocateInvestigator(state, seat, locationId, events, message = null, options = {}) {
  seat = effectRecipient(state, state.investigators[seat])?.seat ?? seat
  if (!playerEffectCanAffect(state, seat)) return
  const inv = state.investigators[seat]
  const toll = inv && !inv.defeated && !inv.resigned && inv.location !== locationId && locationExists(state, locationId)
    ? entryTollFor(state, inv, locationId) : null
  if (!toll) return relocateInvestigatorCore(state, seat, locationId, events, message, options)
  const proceed = () => relocateInvestigatorCore(state, seat, locationId, events, message, options)
  const cost = Number(toll.cost?.clues) || 0
  const test = toll.test || null
  const choices = []
  if (cost > 0 && (inv.clues || 0) >= cost) choices.push({ id: 'pay', label: `花费 ${cost} 个线索` })
  if (test) choices.push({ id: 'test', label: `检定 ${test.skill || 'agility'}(${test.difficulty})` })
  const destination = state.locations.find(location => location.id === locationId)
  if (!choices.length) {
    info(state, events, `进入「${destination?.name || locationId}」的费用无法支付，移动取消。`)
    return
  }
  const answer = choices.length === 1 ? choices[0].id
    : requestChoice(state, { kind: 'move', source: 'entryToll', seat,
      prompt: `进入「${destination?.name || locationId}」：选择支付方式。`, options: choices })
  if (answer === 'pay') {
    scenarioRuntime(state, events).spendClues(seat, cost)
    info(state, events, `支付 ${cost} 个线索进入「${destination?.name || locationId}」。`)
    proceed()
    return
  }
  if (!test) return
  performTest(state, seat, test.skill || 'agility', test.difficulty, {
    source: { label: '进入地点的检定', name: destination?.name || locationId, code: destination?.originalCode || destination?.code },
    resolve: result => {
      if (result?.success) { proceed(); return }
      if (toll.cancelOnFail !== false) {
        info(state, events, `检定失败：进入「${destination?.name || locationId}」的移动被取消。`)
        return
      }
      proceed()
    },
  })
}

function relocateEnemy(state, enemy, destination, events, options = {}) {
  enemy = relocatedEnemy(state, enemy)
  if (!enemy || enemy.enemyLocation || enemy.bindMonster || !destination) return
  if (state.phase === 'enemy' && !options.routeSelected && (!options.cause || options.cause==='hunter') && !registeredEntry(enemy.originalCode || enemy.code)?.movesThroughVoid) {
    const lures = (state.playerLocationAttachments || []).filter(a => registeredEntry(a.code)?.locationLure)
    if (lures.length) {
      const distance = id => distanceToInvestigator(state, enemy.location, [{ location: id }])
      const best = Math.min(...lures.map(a => distance(a.location)))
      const destinations = [...new Set(lures.filter(a => distance(a.location) === best).map(a => a.location))]
      const target = destinations.length === 1 ? destinations[0] : requestChoice(state, { kind: 'location', source: 'locationLure',
        seat: state.campaign.leadSeat ?? 0, prompt: '选择敌人朝向的诱饵。', options: destinations.map(id => ({ id, label: locName(state, id) })) })
      if (enemy.location === target) return
      const here = state.locations.find(l => l.id === enemy.location)
      const neighbours = (here?.connections || []).filter(id => enemy.elite || !state.locations.find(l => l.id === id)?.barricade)
      const distances = neighbours.map(id => distanceToInvestigator(state, id, [{ location: target }]))
      const minimum = Math.min(...distances)
      const routes = neighbours.filter((id, i) => distances[i] === minimum && Number.isFinite(minimum))
      if (!routes.length) return
      destination = routes.length === 1 ? routes[0] : requestChoice(state, { kind: 'hunter', source: 'locationLure',
        seat: state.campaign.leadSeat ?? 0, prompt: '选择敌人朝诱饵移动的最短路线。', options: routes.map(id => ({ id, label: locName(state, id) })) })
    }
  }
  const error = enemyRelocationError(state, enemy, destination)
  if (error) {
    if (error === 'immobile') info(state, events, `⛔ 「${enemy.name}」不能移动，也不能被移动。`)
    return
  }
  const defenseRule = state.scenario?.mechanics?.defenses ? registeredEntry(enemy.originalCode || enemy.code)?.enemyRule : null
  const ignoredDefenses = defenseRule?.ignoreDefenses || []
  if (blockKeywordMove(state, enemy, destination, options.cause, ignoredDefenses)) return { moved: false, blockedBy: 'barrier' }
  const previous = enemy.location
  setEnemyPosition(state, enemy, destination)
  for (const member of swarmGroup(state, enemy)) member.location = destination
  if (enemy.engagedSeat != null && state.investigators[enemy.engagedSeat]?.location !== destination) disengageEnemy(state, enemy)
  const result={moved:true,from:previous,to:destination,enemyId:enemy.id,cause:options.cause||'effect'}
  if(state.scenario?.eventWindowInstances&&options.cause==='hunter')enemy.lastHunterMove={round:state.round,phase:state.phase,phaseInstance:options.phaseInstance??state.phaseInstance??0,from:previous,to:destination}
  if (state.scenario?.mechanics?.defenses) {
    const api = scenarioRuntime(state, events)
    applyLocationDefenses(state, enemy, ignoredDefenses, { disengage: api.disengage, exhaust: api.exhaustEnemy,
      choose: types => requestChoice(state, { kind: 'effect', source: enemy.id, seat: state.campaign.leadSeat,
        prompt: '选择先结算的工事。', options: types.map(id => ({ id, label: id === 'decoy' ? '诱饵' : '陷阱' })) }),
      damage: (item, amount) => withEffectSource(state, { kind: 'scenarioRule' },
        () => api.damageEnemy(item.id, amount, state.campaign?.leadSeat ?? 0)) })
    if (!state.enemies.includes(enemy)) return result
  }
  processPlayerEnemyEntry(state, enemy, events)
  scenarioBehavior(state).enemyMoved?.(state, enemy, previous, scenarioRuntime(state, events), result)
  const handEntryReaction = aliveInvestigators(state).some(inv => inv.location === destination && inv.hand.some(code =>
    quickEventView(code)?.trigger.includes('enemyEnteredLocation')
    || registeredEntry(code)?.abilities.some(ability => ability.fromHand && ability.trigger.includes('enemyEnteredLocation'))))
  if (handEntryReaction) dispatchEnemyMovement(state, enemy, previous, destination, options, events)
  if(!options.skipAutoEngage)autoEngageAt(state, destination, events,{ignoreAloofFor:options.ignoreAloof?enemy.id:null})
  if (!handEntryReaction && (state.scenario?.eventWindowInstances || ownerAttachmentListensToEnemyMove(state))) {
    dispatchEnemyMovement(state, enemy, previous, destination, options, events)
  }
  return result
}

function moveEnemyToward(state,enemy,destination,events,options={}) {
 if(!enemy||!state.enemies.includes(enemy)||enemy.location===destination)return {moved:false}
 // Effect movement ignores edge barriers; recompute with a barrier-free view.
 const clean={...state,scenarioFlags:{...state.scenarioFlags,mechanics:{...state.scenarioFlags?.mechanics,barriers:[]}}}
 const routes=hunterRouteCandidates(clean,enemy,[destination],{connections:id=>state.locations.find(l=>l.id===id)?.connections||[],canEnter:(e,id)=>enemyCanEnterLocation(state,e,id)&&(!state.locations.find(l=>l.id===id)?.barricade||e.elite)}).destinations
 if(!routes.length)return {moved:false}
 const to=routes.length===1?routes[0]:requestChoice(state,{kind:'location',source:options.source||enemy.id,seat:state.campaign?.leadSeat??0,prompt:'选择敌人向目标移动的最短路线。',options:routes.map(id=>({id,label:locName(state,id)}))})
 if(!routes.includes(to))return {moved:false}
 return relocateEnemy(state,enemy,to,events,{...options,cause:'effect'})||{moved:false}
}

  return { stepToward, distanceToInvestigator, investigatorMoveDestinations, moveInvestigatorTo, doShortcutMove, doDetachLocationAttachment, doMove, relocateInvestigator, relocateEnemy, moveEnemyToward }
}
import { enemyCanEnterLocation } from './enemy-entry.js'
import { effectRecipient, playerEffectCanAffect } from './effect-recipient.js'
