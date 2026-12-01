import { enemyIsMassive } from './enemy-keyword-movement.js'
import { spliceHand } from './hand-icons.js'
import { registeredEntry } from './ability.js'
import { enemyTextBlanked } from './card-text.js'
import { vehicleOf } from './vehicles.js'
import { barrierCount } from './edge-barriers.js'
import { enemyIsAloof } from './enemy-aloof.js'
import { capturedActionError } from './capture.js'
import { discardPlayerCards } from './player-zones.js'
import { attachmentMovementActionCost } from './location-attachments.js'
import { actionsAvailable } from './restricted-actions.js'
// hidden-rules.js · Phase 6 从 engine.js 拆出（依赖注入同前几批）。
// 「隐私卡 / 文本空白 / 布尔规则」的读点：隐藏卡（hidden）、被清空的调查员/敌人文本、
// 敌人能否攻击/被攻击/引发借机攻击，以及移动前的禁止判定。


export const isHiddenPlayerWeakness = code => registeredEntry(code)?.hiddenRule?.playerWeakness === true

export function hiddenScenarioExperience(inv) {
  return inv.hiddenExperienceOnElimination ?? (inv.hiddenCards || []).reduce((total, code) =>
    total + (isHiddenPlayerWeakness(code) ? registeredEntry(code).hiddenRule.scenarioXpModifier || 0 : 0), 0)
}

function hiddenDefinition(state, code) {
  const definition = state.scenario?.treacheries?.[code]
  return definition?.hidden ? definition : null
}

function hiddenRule(state, code) {
  return hiddenDefinition(state, code)?.hiddenRule
    || (isHiddenPlayerWeakness(code) ? registeredEntry(code).hiddenRule : null)
}

function activeHiddenRules(state, inv) {
  return (inv.hiddenCards || []).map(code => ({ code, rule: hiddenRule(state, code) }))
    .filter(item => item.rule)
}

function printedParity(def, property) {
  if (!def) return null
  if (property === 'cost') return Number.isInteger(def.cost) && def.cost >= 0 ? def.cost % 2 : null
  if (property === 'icons') return Object.values(def.icons || {}).reduce((sum, count) => sum + count, 0) % 2
  if (property === 'title') return def.name?.trim().split(/\s+/).length % 2
  return null
}

export function hiddenParityBlocks(state, inv, def, action) {
  return activeHiddenRules(state, inv).some(({ rule }) => {
    const property = rule.parity?.[action]
    return property && printedParity(def, property) === 1
  })
}

export function hiddenDiscardCandidates(inv, discard, cardDef) {
  if (!discard?.even) return []
  return inv.hand.map((code, index) => ({ code, index })).filter(({ code }) => {
    const def = cardDef(code)
    return !inv.hiddenCards?.includes(code) && !def?.encounterCode && def?.type !== 'treachery'
      && !registeredEntry(code)?.cannotLeaveHand && printedParity(def, discard.even) === 0
  })
}

export function createHiddenRules(deps) {
  const {
    capabilityBlocked,
    cardName,
    entityRuleActive,
    info,
    isTextBlankEnemy,
    privateInfo,
    scenarioBehavior,
  } = deps

  function hasHiddenCard(inv, code = null) {
    return (inv.hiddenCards || []).some(hidden => code == null || hidden === code)
  }

  function removeHiddenMarker(inv, code) {
    const index = (inv.hiddenCards || []).indexOf(code)
    if (index >= 0) inv.hiddenCards.splice(index, 1)
  }

  function canDiscardFromHand(inv, code) {
    return !hasHiddenCard(inv, code)
  }

  function discardHiddenCard(state, inv, code, events) {
    const handIndex = inv.hand.indexOf(code)
    if (handIndex < 0 || !hasHiddenCard(inv, code)) return false
    spliceHand(inv, handIndex, 1)
    removeHiddenMarker(inv, code)
    if (isHiddenPlayerWeakness(code)) discardPlayerCards(state, inv, code)
    else state.encounterDiscard.push(code)
    info(state, events, `${inv.name} 弃掉了隐私牌「${cardName(code)}」。`)
    return true
  }

  function placeHiddenCard(state, inv, definition, events) {
    inv.hand.push(definition.code)
    inv.hiddenCards ||= []
    inv.hiddenCards.push(definition.code)
    if (!isHiddenPlayerWeakness(definition.code)) info(state, events, `${inv.name} 秘密将一张隐私遭遇卡加入手牌。`)
    privateInfo(state, events, inv.seat, `你秘密将「${definition.name}」加入手牌：${definition.text || ''}`, {
      kind: 'automatic', phase: state.phase, round: state.round, text: `你获得隐私牌「${definition.name}」`,
      code: definition.originalCode || definition.code, name: definition.name, effect: 'privateEncounter', seat: inv.seat,
    })
  }

  // 隐私牌的「每轮最多投入 N 张」限制（食梦者 06319–06321 无眠之旅）。
  // 数据：条目的 `hiddenRule.maxCommitsPerRound = 1`；计数按 (座位, state.round) 存在
  // `state.scenarioFlags.hiddenCommitCounts`，跨多次检定累计，换轮自动重置（只比较 round）。
  function hiddenCommitLimit(state, inv) {
    const limits = activeHiddenRules(state, inv)
      .map(item => Number(item.rule.maxCommitsPerRound))
      .filter(value => Number.isInteger(value) && value >= 0)
    return limits.length ? Math.min(...limits) : null
  }

  function hiddenCommitCount(state, inv) {
    const entry = state.scenarioFlags?.hiddenCommitCounts?.[inv.seat]
    return entry && entry.round === state.round ? Number(entry.count) || 0 : 0
  }

  function hiddenCommitLimitReached(state, inv) {
    const limit = hiddenCommitLimit(state, inv)
    return limit != null && hiddenCommitCount(state, inv) >= limit
  }

  function noteHiddenCommit(state, inv) {
    if (hiddenCommitLimit(state, inv) == null) return
    state.scenarioFlags ||= {}
    state.scenarioFlags.hiddenCommitCounts ||= {}
    state.scenarioFlags.hiddenCommitCounts[inv.seat] = {
      round: state.round,
      count: hiddenCommitCount(state, inv) + 1,
    }
  }

  // 隐私牌的「不能打出某类卡」限制（03084d 疑惑：你不能打出事件）。
  // 唯一的类型级读点：普通出牌（moves.js）、快速事件反应窗口（encounter.js）、
  // fromHand 描述子（ability-rules.js）与快速事件执行器（assets.js）都问这里，
  // 避免「普通事件被挡、快速事件漏打」的两套口径。
  function playTypeBlocked(state, inv, type) {
    return activeHiddenRules(state, inv).some(item => item.rule.cannotPlayTypes?.includes(type))
  }

  function cannotTriggerFreeAbility(state, inv) {
    // Phase 2（C1）：能力禁止走声明式修正（capability:triggerAbilities），
    // 不再需要给「不能触发能力」类卡面加引擎字段。
    if (capabilityBlocked(state, inv, 'triggerAbilities')) return true
    return activeHiddenRules(state, inv).some(item => item.rule.cannotTriggerFree)
  }

  function hiddenFightBlocked(state, inv, enemy) {
    const traits = (enemy?.traits || []).map(trait => String(trait).toLowerCase())
    return activeHiddenRules(state, inv).some(item =>
      item.rule.cannotFightTraits?.some(trait => traits.includes(String(trait).toLowerCase())))
  }

  function movementError(state, inv, destinationId = null, { vehicle = false, ignoreBarriers = false, byScenarioEffect = false, movementActionPaid = false } = {}) {
    // TIC 捕获：被俘的调查员不能移动（印刷 07252）。这里是合法移动枚举 / validateMove /
    // 效果位移 / canMoveTo / shortcutMove 共用的唯一读点；捕获自身的搬家由 capture.js 瞬态放行。
    const captureError = capturedActionError(state, inv, 'move')
    if (captureError) return captureError
    if (!ignoreBarriers && destinationId != null && barrierCount(state, inv.location, destinationId) > 0) return '路障阻挡了这条通道'
    if (!vehicle && vehicleOf(state, inv.seat)) return '在载具中时不能独立移动'
    // Phase 2（C1）：capability:move —— 「不能移动」由卡面声明，引擎只问读点。
    if (capabilityBlocked(state, inv, 'move')) return '当前效果禁止你移动'
    // 「本轮不能离开本地点」（03256 堵塞通道）：地点实例上的轮次标记是全阶段读点。
    const currentLocation = state.locations?.find(location => location.id === inv?.location)
    if (currentLocation?.cannotLeaveRound === state.round) {
      return `本轮不能离开「${currentLocation.name || currentLocation.id}」`
    }
    // 地球边缘 P5（08009 被埋葬的秘密）：威胁区卡声明「所在地点可被调查时不能移动」。
    // 印刷例外：剧本卡效果位移不受此限（调用方传 byScenarioEffect:true 时跳过）。
    if (!byScenarioEffect && currentLocation && currentLocation.locked !== true
      && (inv.threat || []).some(card => registeredEntry(card.originalCode || card.code)?.threatEffect?.blocksMovementWhileInvestigable === true)) {
      return `「${currentLocation.name || currentLocation.id}」的效果禁止你移动`
    }
    // 「石障为重整状态时，调查员不能移动离开附属地点」（07299）：地点附属的声明式读点。
    // legalMoves / validateMove / 效果位移共用本函数，所以三处同时生效。
    const readyBlocker = (currentLocation?.attachments || []).find(attachment =>
      attachment.exhausted !== true
      && registeredEntry(attachment.originalCode || attachment.code)?.treacheryRule?.blocksMovementWhileReady === true)
    if (readyBlocker) return `「${currentLocation.name || currentLocation.id}」的附属效果禁止你离开`
    // 2026-10-25 本循环修复 movement-error-destination-all-phases（05053/05054）：
    // 剧本级移动限制在任何阶段都生效（含效果位移），并携带目标地点；此前只在调查阶段、
    // 且不传目标地点，导致「不能移动到某调查员所在地点」在效果移动/神话阶段被绕过。
    const destination = destinationId == null
      ? null : state.locations?.find(location => location.id === destinationId) || null
    const movementActionCost = movementActionPaid ? 0 : attachmentMovementActionCost(state, inv.location, destinationId)
    if (movementActionCost && (state.phase !== 'investigation' || state.currentSeat !== inv.seat
      || inv.turnEnded || actionsAvailable(inv) < movementActionCost)) return '必须有足够行动支付进入或离开地点的额外费用'
    const discardCosts = [currentLocation, destination].filter(location => location?.revealed
      && registeredEntry(location.originalCode || location.code)?.locationRule?.extraHandDiscardOnMove).length
    if (discardCosts && (inv.hand || []).filter(code => canDiscardFromHand(inv, code)).length < discardCosts) return '必须有足够手牌支付进入或离开地点的额外费用'
    const scenarioError = scenarioBehavior(state).movementError?.(state, inv, destination, destinationId) || null
    if (scenarioError) return scenarioError
    if (state.phase !== 'investigation' || !state.turnSerial) return null
    const maximum = Math.min(...activeHiddenRules(state, inv)
      .map(item => item.rule.maxMovesPerTurn).filter(Number.isFinite), Infinity)
    return Number.isFinite(maximum) && inv.hiddenMoves?.turnSerial === state.turnSerial
      && inv.hiddenMoves.count >= maximum ? '隐私牌限制你本回合不能再次移动' : null
  }

  function currentInv(state) {
    return state.investigators[state.currentSeat]
  }

  function investigatorTextBlanked(state, inv) {
    // Phase 5（5a-2）：按内容层的数据标记判断（不再是卡号字面量）。
    return !!inv && state.enemies.some(enemy => isTextBlankEnemy(enemy.code)
      && enemy.location === inv.location && !enemy.defeated && !enemyTextBlanked(state, enemy))
  }

  function enemyCannotAttack(state, enemy) {
    if (!enemyTextBlanked(state, enemy) && registeredEntry(enemy?.originalCode || enemy?.code)?.enemyRule?.cannotAttack) return true
    if (entityRuleActive(state, enemy, 'cannot:attack')) return true
    return scenarioBehavior(state).enemyCannotAttack?.(state, enemy) === true
  }

  function enemyCannotBeAttacked(state, enemy, seat = null) {
    if (enemy.global) return true
    if (seat != null && enemy.bearerSeat === seat && !enemyTextBlanked(state, enemy)
      && registeredEntry(enemy.originalCode || enemy.code)?.enemyRule?.bearerCannotFightDamageDefeat) return true
    if (!enemyTextBlanked(state, enemy) && registeredEntry(enemy.originalCode || enemy.code)?.enemyRule?.cannotBeAttacked) return true
    if (entityRuleActive(state, enemy, 'cannot:beAttacked')) return true
    return scenarioBehavior(state).enemyCannotBeAttacked?.(state, enemy) === true
  }

  // 冷漠（aloof）：未与调查员交战的冷漠敌人不能被攻击——调查员必须先主动交战，
  // 或使用写明「忽略冷漠」的攻击（04104 枪法如神等，通过 options.ignoreAloof 放行）。
  // 庞大敌人视为与所在地点每位调查员交战（规则书「庞大」），因此不受这条限制。
  // 「冷漠」读点是 enemyIsAloof：印刷正文里的连续条件（07086 洛依高尔）在这里求值。
  function aloofPreventsAttack(state, inv, enemy, options = {}) {
    if (!enemy || options.ignoreAloof === true) return false
    if (!enemyIsAloof(state, enemy, { isBlanked: enemyTextBlanked })) return false
    if (enemy.engagedSeat != null) return false
    if (enemyIsMassive(state, enemy) && enemy.location === inv?.location) return false
    return true
  }

  function enemyCanOpportunityAttack(state, enemy) {
    if (enemy?.attachedToAssetId) return false
    if (entityRuleActive(state, enemy, 'cannot:opportunityAttack')) return false
    return scenarioBehavior(state).canOpportunityAttack?.(state, enemy) !== false
  }

  function enemyCanBeDefeated(state, enemy, source = null, seat = null) {
    if (enemy.global) return false
    if (enemy.swarmCards?.some(card => !card.defeated)) return false
    if (seat != null && enemy.bearerSeat === seat && !enemyTextBlanked(state, enemy)
      && registeredEntry(enemy.originalCode || enemy.code)?.enemyRule?.bearerCannotFightDamageDefeat) return false
    if (enemy?.cannotBeDefeated) return false
    if (!enemyTextBlanked(state, enemy) && registeredEntry(enemy?.originalCode || enemy?.code)?.enemyRule?.cannotBeDefeated) return false
    if (entityRuleActive(state, enemy, 'cannot:beDefeated')) return false
    return scenarioBehavior(state).enemyCanBeDefeated?.(state, enemy, source, seat) !== false
  }

  return { hiddenDefinition, hiddenRule, hasHiddenCard, removeHiddenMarker, canDiscardFromHand, discardHiddenCard, placeHiddenCard, activeHiddenRules, playTypeBlocked, cannotTriggerFreeAbility, hiddenFightBlocked, movementError, currentInv, investigatorTextBlanked, enemyTextBlanked, enemyCannotAttack, enemyCannotBeAttacked, aloofPreventsAttack, enemyCanOpportunityAttack, enemyCanBeDefeated, hiddenCommitLimitReached, noteHiddenCommit }
}

