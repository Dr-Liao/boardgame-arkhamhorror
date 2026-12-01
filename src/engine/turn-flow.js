import { spliceHand } from './hand-icons.js'
import { grantedEnemyVictory, wouldAddToVictory } from './victory-destination.js'
import { routeEnemyDiscardToScenarioDeck } from './scenario-decks.js'
import { discardPlayerCards, splicePlayerDiscard } from './player-zones.js'
import { putInHand } from './hand-entry.js'
import { effectRecipient, playerEffectCanAffect } from './effect-recipient.js'
import { firstAssetDiscount, roundPlayRules } from './action-history.js'
import { availableResources } from './resource-bank.js'
import { optionalPlayActionCapacity } from './play-attempt.js'
import { playTimingSource } from './play-timing.js'
import { endAirTurn } from './flood.js'
import { withDirectDamageHint } from '../integration/direct-damage.js'
import { investigatorRule } from '../cards/card-rules.js'
import { weaknessOwnerSeat } from './card-lookup.js'
import { attachmentMovementActionCost, leaveLocationActionCost, locationAttachmentTotal } from './location-attachments.js'
import { locationExploreExtraActions } from './location-action-cost.js'
import { noteChaosTokenChange } from './chaos-bag.js'
import { afterHandDiscard } from './hand-discard-window.js'
import { vehicleOf } from './vehicles.js'
import { reactionSource } from './reaction-source.js'
import { hasWindowListener } from './window-listeners.js'
import { nextPlayDiscount } from './effect-state.js'
import { typedCardActionBlocked } from './modifiers.js'
import { normalizeCostValues } from './cost.js'
// 2026-11-16 P2-3/P2-5：《绯红密钥》定制卡的 `customizationEffects.playCost`（-1 费用类）真实读点。
// 此前只注册不读（费用修正实际未生效）；与条目的 `playCostModifier` 二选一，避免同一效果双重减费。
import { customizationChecked, customizationPlayCostDelta } from './tsk-customizable.js'
// 2026-11-13：行动点用尽后的空档期，behavior.fastActions 的 [fast] 行动按条目自带的
// `actions: 0` 计费（它们不在 behavior.actions() 里，原读点找不到就落到默认 1）。
import { gapFastActionMoves } from './gap-actions.js'
// turn-flow.js · Phase 6 从 engine.js 拆出（依赖注入同前几批）。
// 调查员回合内的推进与代价：advanceInvestigator（行动/结束回合的推进）、
// 打出费用与折扣、旧印结算、反应规格与条件评估、以及「支付/选择」的共用小函数。
export function createTurnFlow(deps) {
  const {
    campaignState,
    ALL_CARDS,
    EFFECTS,
    LITA_CHANDLER_CODE,
    abilityApi,
    abilityOfMove,
    abilityShim,
    actionKind,
    advanceAct,
    aliveInvestigators,
    applyDamage,
    applyHorror,
    assetEffect,
    autoEngageAt,
    availableThreatAbilities,
    beginInvestigationPhase,
    blanksTraits,
    canDiscardFromHand,
    canSpendClues,
    cardDef,
    cardKeyword,
    cardName,
    cardPlayFlag,
    controlledAbilityCard,
    createAbilityRulesApi,
    damageEnemy,
    discardableHandCards,
    disengageEnemy,
    elderSignDescriptor,
    enemyDef,
    enemyTextBlanked,
    expireEffects,
    getThreatEffect,
    groupClues,
    hiddenRule,
    info,
    investigateExtraActionsFor,
    investigatorTextBlanked,
    isWeaknessCode,
    leaveAsset,
    legacyReactionLimit,
    legalMoves,
    locationExists,
    newEnemyId,
    nextSeat,
    playCostDelta,
    registeredEntry,
    relicDiscountLocation,
    removeOne,
    requestChoice,
    // 2026-10-25：05280 的「忽略弃手牌/失资源/失行动」窗口需要从这里开反应窗口。
    reactionWindow,
    resolveCallOfTheUnknown,
    runBetweenInvestigationPhases,
    runThreatEndTurn,
    scenarioBehavior,
    scenarioRuntime,
    spendClues,
    campaignPlayCostPreview,
    tokenLabel,
    turnBeginningWindow,
    unpaidExtraActionThreats,
    useGoldPocketWatch,
    // 第 5 步 P6：直觉牌库揭示的那张牌打出时少付 2 资源；资源寄存的回合结束结算。
    hunchDeck,
    resourceBank,
  } = deps

  function tryAquinnahRedirect(state, enemy, inv, events, extraDamage = 0, extraHorror = 0) {
    // Phase 5（5a-31）：会让盟友文字空白化的威胁用 BLANKS_TRAITS 判断。
    if (inv.threat.some(item => blanksTraits(item.code).includes('ally'))) return false
    // Phase 5（5b-8）：「安奎娜」这类「横置并放 1 点恐惧，把这次攻击的伤害转给另一个敌人」由条目级标记声明。
    const aquinnah = inv.assets.find(asset => registeredEntry(asset.code)?.redirectAttackToAsset && !asset.exhausted)
    if (!aquinnah) return false
    const candidates = state.enemies.filter(item => item.location === inv.location && item.id !== enemy.id)
    if (!candidates.length) return false
    const answer = requestChoice(state, { kind: 'reaction', source: aquinnah.id, seat: inv.seat, prompt: '是否横置安奎娜并放置 1 点恐惧，将这次攻击的伤害转移给另一个敌人？', canSkip: true, options: [{ id: 'skip', label: '正常承受攻击' }, { id: 'trigger', label: '转移伤害' }] })
    if (answer !== 'trigger') return false
    aquinnah.exhausted = true
    aquinnah.horror = (aquinnah.horror || 0) + 1
    if ((aquinnah.horror || 0) >= (cardDef(aquinnah.code)?.sanity || Infinity)) {
      leaveAsset(state, inv, aquinnah)
      inv.discard.push(aquinnah.code)
      info(state, events, `「安奎娜」恐惧达到上限并被弃掉。`)
    }
    const targetId = requestChoice(state, { kind: 'target', source: aquinnah.id, seat: inv.seat, prompt: '选择另一个敌人承受伤害。', options: candidates.map(item => ({ id: item.id, label: item.name })) })
    const target = candidates.find(item => item.id === targetId)
    if (target) {
      damageEnemy(state, target, enemy.damage + extraDamage, inv.seat, events, null,
        { code: aquinnah.code, assetId: aquinnah.id, sourceSeat: inv.seat })
      info(state, events, '安奎娜将「' + enemy.name + '」的 ' + enemy.damage + ' 点伤害转移给「' + target.name + '」。')
    }
    if (enemy.horror + extraHorror) applyHorror(state, inv, enemy.horror + extraHorror, events)
    return true
  }

  function codexSealedElderSign(state, inv, seat, events) {
    const codex = inv.assets.find(asset => (registeredEntry(asset.code)?.substituteSealedElderSign)
      && (state.chaos?.sealed || []).some(entry => entry.source === asset.id && entry.token === 'eldersign'))
    if (!codex) return null
    const answer = requestChoice(state, { kind: 'reaction', source: codex.id, seat, canSkip: true,
      prompt: '古代抄本：是否弃掉它并结算封印的旧印标记？',
      options: [{ id: 'skip', label: '照常揭示混乱袋' }, { id: 'trigger', label: '结算封印的旧印' }] })
    if (answer !== 'trigger') return null
    leaveAsset(state, inv, codex, events)
    inv.discard.push(codex.code)
    info(state, events, `${inv.name} 弃掉「${cardName(codex.code)}」，改为结算封印的 ${tokenLabel('eldersign')}。`)
    return 'eldersign'
  }

  function elderSignEffect(state, inv, events = []) {
    // 剧本可以整体替换旧印效果（如 04244 伊斯人身体：+2、抽 1 张）。
    const scenarioEffect = scenarioBehavior(state).elderSign?.(state, inv, scenarioRuntime(state, events))
    if (scenarioEffect) return scenarioEffect
    if (investigatorTextBlanked(state, inv)) return { delta: 0 }
    // 能力层：调查员的旧印效果写在 src/cards/entries/<code>.js（kind: 'elderSign'），
    // 与卡牌能力共用同一套描述子、同样可被测试与审计枚举。
    const registered = elderSignDescriptor(inv.code)
    if (registered) {
      const ctx = {
        state, seat: inv.seat, inv, source: { investigator: inv.seat, code: inv.code },
        descriptor: registered, window: 'eldersign', context: {}, events,
        api: abilityApi(state, events),
      }
      return withDirectDamageHint(state, { code: inv.code, sourceSeat: inv.seat },
        () => registered.resolve?.(ctx)) || { delta: 0 }
    }
    // 21 位可玩调查员的旧印全部迁移到能力层（src/cards/entries/<code>.js）；
    // 未登记的新调查员在补描述子之前按默认 +1 结算。
    return { delta: 1 }
  }

  function spawnStoryEnemy(state, code, locationId, stats = {}, extra = {}, events = []) {
    if (!locationExists(state, locationId)) return null
    const enemy = {
      id: newEnemyId(state), code, originalCode: code,
      name: stats.name || code,
      fight: stats.fight ?? 0, evade: stats.evade ?? 0, health: stats.health ?? 1,
      damage: stats.damage ?? 0, horror: stats.horror ?? 0,
      hunter: !!stats.hunter, retaliate: !!stats.retaliate, alert: !!stats.alert,
      elite: !!stats.elite, aloof: !!stats.aloof, massive: !!stats.massive,
      traits: [...(stats.traits || [])], victory: stats.victory || 0, vengeance: 0,
      // 每调查员生命的剧情敌人（安妮特 4/调查员等）保留声明值，供存档/审计/重现读回；
      // 结算用 health 已是乘算后的数值。
      ...(stats.healthPerInvestigator ? { healthPerInvestigator: stats.healthPerInvestigator } : {}),
      damageTaken: 0, exhausted: false, doom: 0, engagedSeat: null, location: locationId,
      ...extra,
    }
    state.enemies.push(enemy)
    scenarioBehavior(state).enemySpawned?.(state, enemy, scenarioRuntime(state, events))
    autoEngageAt(state, locationId, events)
    return enemy
  }

  function processPlayerEnemyEntry(state, enemy, events, spawned = false) {  const attachments = state.playerLocationAttachments || []
    for (const source of attachments.slice()) {
      const rule = registeredEntry(source.code)?.assetRule?.enemyEntryAmbush
      if (!rule || enemy.elite || source.location !== enemy.location) continue
      removeOne(attachments, source)
      state.investigators[source.ownerSeat]?.discard.push(source.code)
      if (rule.autoEvade) abilityApi(state, events).autoEvadeEnemy(enemy, source.ownerSeat)
      if (rule.clues) abilityApi(state, events).discoverClue(source.ownerSeat, rule.clues, enemy.location)
      if (rule.preventReady) enemy.preventReady = { rounds: rule.preventReady, from: state.round }
    }
    // Phase 5（5a-26）：「藏身处」这类给敌人 aloof 的附属由条目级 grantsHidingSpot 声明。
    enemy.hidingSpotAloof = !enemy.elite
      && attachments.some(item => registeredEntry(item.code)?.grantsHidingSpot && item.location === enemy.location)
    // 剧本赋予的冷漠（02063 四叶草俱乐部）在敌人移动后仍然保留。
    enemy.aloof = !!enemy.printedAloof || enemy.hidingSpotAloof || enemy.grantedAloof === true
      || enemy.aloofUntilRound === state.round
    // Phase 5（5a-27）：「伏击」这类敌人入场即触发伤害的附属由条目级 ambushAttachment 声明。
    const ambush = spawned && attachments.find(item => registeredEntry(item.code)?.ambushAttachment && item.location === enemy.location)
    if (ambush) {
      removeOne(attachments, ambush)
      state.investigators[ambush.ownerSeat]?.discard.push(ambush.code)
      enemy.defeatedBy = ambush.ownerSeat
      damageEnemy(state, enemy, 2, ambush.ownerSeat, events, null,
        { code: ambush.code, assetId: ambush.id, sourceSeat: ambush.ownerSeat })
    }
    // 批次 3（60562/60563/60565/60566/60578/60581）：敌人入场或移动进入带玩家地点附属的地点后，
    // 打开通用「进入附属地点后」窗口；是否结算由各附属条目的 forced/reaction 声明决定。
    if ((state.playerLocationAttachments || []).some(item => item.location === enemy.location)
      && hasWindowListener(state, 'entersAttachedLocation')) {
      reactionWindow(state, 'entersAttachedLocation', { when: 'entersAttachedLocation', enemy,
        enemyId: enemy.id, location: enemy.location, spawned, seat: enemy.engagedSeat ?? null },
        events, { allowNested: true })
    }
    if (!state.enemies.includes(enemy)) return
    const snare = attachments.find(item => registeredEntry(item.code)?.snareAttachment && item.location === enemy.location && !enemy.elite)
    if (snare) {
      removeOne(attachments, snare)
      enemy.exhausted = true
      disengageEnemy(state, enemy)
      enemy.snareTrap = snare
    }
  }

  // 共同支付线索。allowShort 时**能付多少付多少**并返回 { paid, shortfall }——
  // 道路危害模板「每有一个线索不能花费，就……」要的正是这个差额，与幕目标「付不出就推进不了」
  // 的严格支付共用一份分摊交互。
  function groupPayment(state, amount, location, events, { allowShort = false, recordContributions = false } = {}) {
    const payers = aliveInvestigators(state).filter(inv => canSpendClues(state, inv)).filter(inv => !location || inv.location === location)
    const available = groupClues(state, location)
    const required = Math.max(0, Number(amount) || 0)
    if (!allowShort && available < required) throw new Error('符合地点条件的共同线索不足')
    const target = allowShort ? Math.min(required, available) : required
    let remaining = target
    const contributions = recordContributions ? {} : null
    for (let i = 0; remaining && payers.length; i++) {
      const inv = payers[i % payers.length]
      if (!inv.clues) continue
      const min = 1
      const max = Math.min(remaining, inv.clues)
      const options = Array.from({ length: max - min + 1 }, (_, offset) => ({ id: String(min + offset), label: `支付 ${min + offset} 个线索` }))
      const round = Math.floor(i / payers.length) + 1
      const answer = requestChoice(state, { kind: 'payment', source: 'group-clues', seat: inv.seat,
        prompt: `第 ${round} 轮分摊 · 共同支付还需 ${remaining} 个线索，请决定个人贡献。`, options,
        payment: { required: target, remaining, paid: target - remaining, round, min, max, available: inv.clues } })
      const paid = Number(answer)
      spendClues(state, inv, paid, events)
      if (contributions) contributions[inv.seat] = (contributions[inv.seat] || 0) + paid
      remaining -= paid
      info(state, events, `${inv.name} 支付 ${paid} 个线索。`)
    }
    return { paid: target - remaining, shortfall: required - (target - remaining), ...(contributions ? { contributions } : {}) }
  }

  function addVictory(state, enemy, events, attachment = null) {
    const originalCode = enemy.originalCode || enemyDef(enemy.code)?.originalCode || enemy.code
    const vengeance = enemy.vengeance || enemyDef(enemy.code)?.vengeance || 0
    let addedToVictory = false
    const points = (enemy.victory || 0) + (grantedEnemyVictory(state, enemy) ?? 0)
    // 复仇：带复仇点数的敌人被击败时同样进入胜利区（即使没有胜利点）。
    if (attachment || wouldAddToVictory(enemy, enemyDef, state)) {
      let enemyInVictory = state.victoryDisplay.find(card => card.id === enemy.id)
      if (!enemyInVictory) {
        enemyInVictory = {
          id: enemy.id, code: enemy.code, originalCode, victory: points,
          ...(vengeance ? { vengeance } : {}),
        }
        state.victoryDisplay.push(enemyInVictory)
        addedToVictory = true
      }
      if (attachment) deps.attachCardTo(state, attachment.ownerSeat, attachment.code, enemyInVictory)
    } else if (isWeaknessCode(enemy.code)) {
      // 弱点牌属于某位调查员的牌组：优先用生成时记录的 bearerSeat，其次查战役牌组记录
      // （剧本从「放到一边」生成、旧存档里没有 bearerSeat 的弱点敌人）。
      // 都找不到时按剧本敌人处理进遭遇弃牌堆——击败结算发生在一次行动中途，不能因为
      // 「缺归属」抛错中止整次行动（联机下还会把客户端留在需要强制同步的错误状态）。
      const owner = state.investigators[enemy.bearerSeat]
        ?? state.investigators[weaknessOwnerSeat(state, enemy.code)]
      if (owner) owner.discard.push(enemy.code)
      else state.encounterDiscard.push(enemy.code)
    } else if (!routeEnemyDiscardToScenarioDeck(state, enemy)) state.encounterDiscard.push(enemy.code)
    if (points) {
      state.victory += points
      info(state, events, `💥 「${enemy.name}」被击败了！胜利点 +${points}（累计 ${state.victory}）。`)
    }
    if (vengeance) info(state, events, `🐍 「${enemy.name}」带有 ${vengeance} 点复仇。`)
    scenarioBehavior(state).victoryChanged?.(state, scenarioRuntime(state, events))
    if (enemy.uniqueCultist && !state.cultistsInVictory.includes(enemy.code)) {
      state.cultistsInVictory.push(enemy.code)
      info(state, events, `🕵️ 「${enemy.name}」被盘问/击败，加入胜利区（${state.cultistsInVictory.length}/6）。`)
    }
    return addedToVictory
  }

  function descriptorReactionSpec(descriptor, when) {
    const flags = descriptor.criteria && typeof descriptor.criteria === 'object' && !Array.isArray(descriptor.criteria)
      ? descriptor.criteria
      : {}
    return {
      ...flags,
      id: descriptor.id || undefined,
      when,
      cost: descriptor.cost || {},
      limit: legacyReactionLimit(descriptor.limit),
      effect: descriptor.effect,
      prompt: null,
      resolve: descriptor.resolve || null,
      criteriaFn: typeof descriptor.criteria === 'function' ? descriptor.criteria : null,
      descriptor,
    }
  }

  function cannotPlayTypes(inv, state = null) {
    const set = new Set()
    for (const t of inv.threat) {
      const th = getThreatEffect(t, state)
      if (th && th.cannotPlay) for (const k of th.cannotPlay) set.add(k)
    }
    if (state) for (const type of ['asset', 'event', 'skill']) {
      if (typedCardActionBlocked(state, inv, 'play', type)) set.add(type)
    }
    return set
  }

  function chooseEnemyFrom(state, seat, candidates, source) {
    if (candidates.length === 1) return candidates[0]
    const id = requestChoice(state, { kind: 'enemy', source, seat, prompt: '选择敌人。',
      options: candidates.map(enemy => ({ id: enemy.id, label: enemy.name })) })
    return candidates.find(enemy => enemy.id === id)
  }

  function sealRevealedChaosToken(state, token, source, seat = state.skillTest?.seat) {
    const revealed = state.chaos?.revealed || []
    const index = revealed.lastIndexOf(token)
    if (index < (state.chaos?.frames?.at(-1) ?? 0)) return false
    revealed.splice(index, 1)
    state.chaos.sealed ||= []
    state.chaos.sealed.push({ token, source })
    noteChaosTokenChange(state, seat)
    state.sealedTokens = state.chaos.sealed.map(entry => entry.token)
    return true
  }

  function discardHandTo(state, inv, keep, events) {
    inv = effectRecipient(state, inv)
    if (!inv || !playerEffectCanAffect(state, inv.seat)) return
    const limit = () => typeof keep === 'function' ? keep() : keep
    while (inv.hand.length > limit()) {
      const amount = inv.hand.length - limit()
      const context = reactionWindow(state, 'wouldDiscardFromHand', {
        when: 'wouldDiscardFromHand', seat: inv.seat, amount, what: 'discard', location: inv.location,
        source: reactionSource(state),
        prompt: `${inv.name} 将要弃 ${amount} 张手牌（手牌上限）`,
      }, events)
      if (context.cancelled) {
        info(state, events, `🛡️ ${inv.name} 忽略了弃掉手牌的效果。`)
        return
      }
      const options = inv.hand.map((code, index) => ({ code, index }))
        .filter(item => !isWeaknessCode(item.code) && canDiscardFromHand(inv, item.code))
        .map(item => ({ id: String(item.index), label: cardName(item.code) }))
      if (!options.length) break
      const answer = requestChoice(state, { kind: 'discard', source: 'hand-limit', seat: inv.seat, prompt: `选择弃牌，保留至 ${limit()} 张。`, options })
      const code = spliceHand(inv, Number(answer), 1)[0]
      discardPlayerCards(state, inv, code)
      info(state, events, `${inv.name} 弃掉了「${cardName(code)}」。`)
      afterHandDiscard(state, inv, code, events, reactionWindow, cardName)
    }
  }

  function discardChosenCards(state, inv, count, events, source, requiredIcon = null) {
    inv = effectRecipient(state, inv)
    if (!inv || !playerEffectCanAffect(state, inv.seat)) return 0
    // 2026-10-25：05280 的「忽略弃掉手牌的效果」窗口（按面向，条目用 criteria 限定
    // 遭遇卡/敌人攻击来源；本函数也被手牌上限等调用，故窗口只提供事实）。
    const context = reactionWindow(state, 'wouldDiscardFromHand', {
      when: 'wouldDiscardFromHand', seat: inv.seat, amount: count, what: 'discard', location: inv.location,
      source: reactionSource(state),
      prompt: `${inv.name} 将要弃掉 ${count} 张手牌`,
    }, events)
    if (context.cancelled) {
      info(state, events, `🛡️ ${inv.name} 忽略了弃掉手牌的效果。`)
      return 0
    }
    let discarded = 0
    for (let i = 0; i < count && discardableHandCards(inv, requiredIcon).length; i++) {
      const answer = requestChoice(state, {
        kind: 'discard', source, seat: inv.seat, prompt: `选择要弃掉的手牌（还需 ${count - i} 张）。`,
        options: discardableHandCards(inv, requiredIcon)
          .map(({ code, index }) => ({ id: String(index), cardCode: code, label: cardName(code) })),
      })
      const code = spliceHand(inv, Number(answer), 1)[0]
      discardPlayerCards(state, inv, code)
      info(state, events, `${inv.name} 弃掉了「${cardName(code)}」。`)
      afterHandDiscard(state, inv, code, events, reactionWindow, cardName)
      discarded++
    }
    return discarded
  }

  function advanceInvestigator(state, seat, events) {
    const inv = state.investigators[seat]
    if (inv && !inv.defeated && !inv.resigned) resolveCallOfTheUnknown(state, inv, events)
    if (inv && state.status !== 'playing') return
    if (inv && !inv.defeated && !inv.resigned && inv.actionsLeft <= 0
        && !inv.tomeActionUsed && !investigatorTextBlanked(state, inv) && investigatorRule(inv.code)?.extraTomeAction
        && legalMoves(state).some(move => tomeActionEligible(state, inv, move))) return
    if (inv) {
      runThreatEndTurn(state, inv, events)
      // 04031 保护咒语：回合结束时花费 1 资源，或弃掉它。
      for (const asset of [...inv.assets]) {
        const pay = registeredEntry(asset.code)?.forcedTurnEndPayOrDiscard
        if (!pay) continue
        const answer = requestChoice(state, {
          kind: 'reaction', source: asset.code, seat: inv.seat, canSkip: true,
          prompt: `「${cardName(asset.code)}」：花费 ${pay} 资源，或弃掉它。`,
          options: [
            { id: 'pay', label: `花费 ${pay} 资源保留` },
            { id: 'discard', label: '弃掉它' },
          ],
        })
        if (answer === 'pay' && availableResources(inv) >= pay) {
          resourceBank.spendFromPool(inv, pay, state)
          info(state, events, `💸 ${inv.name} 为「${cardName(asset.code)}」支付 ${pay} 资源。`)
        } else {
          inv.discard.push(asset.code)
          leaveAsset(state, inv, asset, events)
          info(state, events, `🗑️ ${inv.name} 弃掉了「${cardName(asset.code)}」。`)
        }
      }
      scenarioBehavior(state).turnEnded?.(state, inv, scenarioRuntime(state, events))
      if (inv.deferredEventReturns?.length) {
        for (const { code, index } of inv.deferredEventReturns.slice().sort((a, b) => b.index - a.index)) {
          if (inv.discard[index] !== code) continue
          splicePlayerDiscard(inv, index, 1)
          putInHand(state, inv, code)
        }
        delete inv.deferredEventReturns
      }
      endAirTurn(state, inv.seat, (seat, amount) => abilityApi(state, events).directDamage(seat, amount))
      reactionWindow(state, 'turnEnded', { when: 'turnEnded', seat: inv.seat, location: inv.location,
        prompt: `${inv.name} 的回合结束。` }, events)
      // 第 5 步 P6：「当你的回合结束时，弃掉这张卡牌上的所有资源」（家族遗产）。
      resourceBank.endTurn(state, inv, events)
      for (const asset of inv.assets) {
        const heal = assetEffect(inv, asset)?.healSelfHorrorAfterTurn || 0
        if (heal && (asset.horror || 0) > 0) asset.horror = Math.max(0, asset.horror - heal)
      }
      // 留在手牌中的弱点：回合结束时揭示并结算条目声明的恐惧/伤害（09125 量子悖论、09126 该付账了）。
      for (const code of inv.hand.slice()) {
        const entry = registeredEntry(code)
        const horror = entry?.endTurnInHandHorror
        const damage = entry?.endTurnInHandDamage
        if (!horror && !damage) continue
        const effects = [horror ? `${horror} 恐惧` : null, damage ? `${damage} 伤害` : null].filter(Boolean).join('、')
        info(state, events, `🌑 ${inv.name} 回合结束时揭示「${cardName(code)}」，受到 ${effects}，卡牌留在手中。`)
        if (horror) applyHorror(state, inv, horror, events)
        if (damage) applyDamage(state, inv, damage, events, false, { code, sourceSeat: inv.seat })
      }
      inv.tomeActionUsed = true
      inv.ignoreChaosThisTurn = false
    }
    // 回合结束：本回合内生效的效果到期（A1 的统一过期点）。
    for (const effect of expireEffects(state, 'endOfTurn')) {
      if (effect.label) info(state, events, `⌛ 「${effect.label}」到期（回合结束）。`)
    }
    if (state.treacheryTextBlankedThisTurn) {
      for (const { attachment } of abilityApi(state, events).cardsInPlayTreacheries()) delete attachment.textBlankTurn
      delete state.treacheryTextBlankedThisTurn
    }
    const next = nextSeat(state, seat)
    if (next != null && next !== seat) {
      state.currentSeat = next
      state.phase = 'investigation'
      turnBeginningWindow(state, events)
      return
    }
    // 批次 3（60480）：重复调查阶段——先重开阶段，阶段结束时的代价留到下一次阶段交界结算。
    if (state.investigationRepeat) {
      const record = state.investigationRepeat
      delete state.investigationRepeat
      state.investigationRepeatEnd = record
      beginInvestigationPhase(state, events, true)
      return
    }
    if (useGoldPocketWatch(state, 'end', 'investigation', events)) {
      beginInvestigationPhase(state, events, true)
      return
    }
    runBetweenInvestigationPhases(state, events)
    if (state.status !== 'playing') return
    while (useGoldPocketWatch(state, 'begin', 'investigation', events)) {
      runBetweenInvestigationPhases(state, events)
      if (state.status !== 'playing') return
    }
    beginInvestigationPhase(state, events)
  }

  function scenarioResignAvailable(state) {
    if (state.scenario?.resignAnywhere) return true
    if (state.locations.some(loc => loc.resign)) return true
    return [...(state.acts || []), ...(state.agendas || [])]
      .some(card => /(^|\n)\s*(Resign|撤退)[.。]/i.test(card.text || ''))
  }

  function playCost(state, inv, def, { rawActionDiscount = false } = {}) {
    const factions = def.factions || [def.klass, def.klass2, def.klass3].filter(Boolean)
    const lola = inv.lolaDiscount?.round === state.round && inv.lolaDiscount?.turnSeat === state.currentSeat
      && factions.includes(inv.lolaDiscount.role) ? inv.lolaDiscount.amount : 0
    // Phase 6：这两项都是「打出折扣」的通用通道（名字里的战役前缀是历史遗留的 state 字段）。
    const cardDiscount = campaignState.playDiscount(inv)
    const playDiscount = (inv.playDiscount || 0) + nextPlayDiscount(state, inv.seat)
    const threatIncrease = inv.threat.reduce((sum, threat) =>
      sum + (getThreatEffect(threat, state)?.playCostIncrease || 0), 0)
    const loc = state.locations.find(location => location.id === inv.location)
    const playRule = registeredEntry(loc?.originalCode || loc?.code)?.locationRule?.playDiscount
    const discount = playRule && def.type === playRule.cardType
      && (def.traits || []).some(trait => trait.toLowerCase() === String(playRule.trait).toLowerCase())
      ? playRule.amount : 0
    const firstRule = loc?.revealed && registeredEntry(loc.originalCode || loc.code)?.locationRule?.firstMatchingTraitOfRound
    const matching = firstRule?.traits?.map(trait => trait.toLowerCase()) || []
    const firstDiscount = firstRule && (def.traits || []).some(trait => matching.includes(trait.toLowerCase()))
      && !(inv.playedCardsHistory?.round === state.round && inv.playedCardsHistory.traits.some(trait => matching.includes(trait))) ? firstRule.amount : 0
    // 2026-11-13 P1-11：剧本层的「在此地点打出每张支援费用 +N」读点（TSK 09532 废弃版杰马广场）。
    const locationIncrease = (loc?.playCostIncrease || 0)
      + (scenarioBehavior(state).playCostIncrease?.(state, inv, def) || 0)
    // 04142 珍品店：位于此处时打出每个 [[遗物]] 支援的费用 -2。
    const relicDiscount = loc && relicDiscountLocation(loc.originalCode || loc.code)
      && def.type === 'asset' && (def.traits || []).some(trait => String(trait).toLowerCase() === 'relic') ? 2 : 0
    const charles = itemDiscountAtLocation(state, inv, def)
    // 能力层修正：例如 03142「黑玛瑙扣环」在手牌中时其他手牌 +1 费用（负数为折扣）。
    // 定制卡（09021/09022/09023/09061 等）的 -1 费用走 tsk-customizable 注册表（勾满才生效），
    // 与条目级 `playCostModifier` 同一条汇总线；卡牌侧只保留一个声明。
    const rate = registeredEntry(def.code)?.optionalPlayActionDiscount
    const actionDiscount = rate && !rawActionDiscount ? rate * optionalPlayActionCapacity(state, inv) : 0
    const abilityLayer = playCostDelta(state, inv, def.code) - actionDiscount
      + (registeredEntry(def.code)?.playCostModifier?.({ state, inv, card: def }) || 0)
      + customizationPlayCostDelta(inv.seat, def.code, customizationChecked(state, inv.seat, def.code) || [])
    // 2026-10-25 第七轮修复 05002：揭示牌的 -2 折扣只通过 fromHunch 路径的 inv.playDiscount 生效，
    // 不再按卡号在 playCost 里减（避免手中同名另一张也吃折扣）。
    return Math.max(0, (def.cost || 0) - discount - firstDiscount - firstAssetDiscount(state, inv, def, registeredEntry)
      - lola - cardDiscount - playDiscount + threatIncrease + locationIncrease - relicDiscount - charles + abilityLayer)
  }

  function itemDiscountAtLocation(state, inv, def) {
    if (!def || def.type !== 'asset') return 0
    if (!(def.traits || []).some(trait => String(trait).toLowerCase() === 'item')) return 0
    const holder = state.investigators.find(other => other.location === inv.location
      && other.assets.some(asset => asset.itemDiscountAtLocation
        && asset.itemDiscountAtLocation.round === state.round
        && asset.itemDiscountAtLocation.phase === state.phase))
    if (!holder) return 0
    const asset = holder.assets.find(item => item.itemDiscountAtLocation
      && item.itemDiscountAtLocation.round === state.round && item.itemDiscountAtLocation.phase === state.phase)
    return asset?.itemDiscountAtLocation?.amount || 1
  }

  function consumeItemDiscountAtLocation(state, inv) {
    for (const other of state.investigators.filter(item => item.location === inv.location)) {
      for (const asset of other.assets.filter(item => item.itemDiscountAtLocation)) {
        if (asset.itemDiscountAtLocation.round === state.round && asset.itemDiscountAtLocation.phase === state.phase) {
          delete asset.itemDiscountAtLocation
          return true
        }
      }
    }
    return false
  }

  function charlesPayCandidate(state, inv, cost, def = null) {
    // 只允许代付[[道具]]支援；与「横置减 1」能力互相独立。
    if (def && !(def.type === 'asset' && (def.traits || []).some(trait => String(trait).toLowerCase() === 'item'))) return null
    return state.investigators.find(other => other !== inv && other.location === inv.location
      && !other.defeated && !other.resigned && other.resources >= cost
      && other.assets.some(asset => registeredEntry(asset.code)?.charlesRoss)) || null
  }

  function tomeActionEligible(state, inv, move) {
    if (!investigatorRule(inv.code)?.extraTomeAction || investigatorTextBlanked(state, inv) || inv.tomeActionUsed
        || state.phase !== 'investigation' || state.currentSeat !== inv.seat) return false
    let source
    if (move.action === 'ability') {
      source = controlledAbilityCard(inv, move.assetId)
      // Phase 5：从牌桌使用的能力可能是旧 DSL 条目，也可能是能力层描述子（abilityShim 折叠后
      // 与 legalMoves 同序）；「书籍额外行动」只能用于真正消耗行动的能力。
      const ability = assetEffect(inv, source)?.abilities?.[move.abilityIndex]
      if (!ability || ability.cost?.action === false || ability.cost?.action === 0) return false
    } else if (move.action === 'purgeThreat') {
      source = inv.threat.find(item => item.id === move.threatId)
      if (!getThreatEffect(source)?.purgeAbility) return false
    } else return false
    return (cardDef(source?.code)?.traits || []).some(trait => trait.toLowerCase() === 'tome')
  }

  // 「你不在载具上时，作为移动的额外费用，你必须花费 2 行动」（印斯茅斯 07164/07165/07166
  // 的「在[[海洋]]地点间移动」，以及 07199–07201 的「任何移动」）。读点在这里统一结算：
  //   · 只有在**基础移动行动**（move.action='move'）上加费，效果移动不受影响；
  //   · 在载具上的调查员不付（vehicleOf 按 mechanicState.vehicles 的乘客判定）；
  //   · 声明写在**当前幕/议程**的条目录上（两张在场条目相加，但同一张卡只算一次）。
  function movementActionSurcharge(state, inv, move) {
    if (!inv || vehicleOf(state, inv.seat)) return 0
    const destination = state.locations.find(location => location.id === (move.locationId || inv.location))
    const origin = state.locations.find(location => location.id === inv.location)
    let total = leaveLocationActionCost(state, inv, origin)
      + attachmentMovementActionCost(state, inv.location, move.locationId)
    for (const enemy of state.enemies) {
      if (enemyTextBlanked(state, enemy) || ![origin?.id, destination?.id].includes(enemy.location)) continue
      total += Number(registeredEntry(enemy.originalCode || enemy.code)?.flags?.moveSurchargeAtEnemyLocation) || 0
    }
    if (origin?.attachments?.some(card => cardDef(card.originalCode || card.code)?.type === 'treachery')) {
      for (const card of inv.threat || []) {
        total += Number(registeredEntry(card.originalCode || card.code)?.flags?.moveSurchargeFromTreacheryLocation) || 0
      }
    }
    for (const stage of [state.acts?.[state.actIndex], state.agendas?.[state.agendaIndex]]) {
      const entry = registeredEntry(stage?.originalCode || stage?.code)
      const rule = entry?.agendaRule?.movementActionSurcharge ?? entry?.actRule?.movementActionSurcharge
      if (!rule) continue
      const spec = typeof rule === 'number' ? { amount: rule } : rule
      const amount = Number(spec.amount) || 0
      if (!amount) continue
      if (spec.betweenTraits?.length) {
        const hasTrait = location => Boolean(location
          && spec.betweenTraits.some(trait => (location.traits || []).some(value =>
            String(value).toLowerCase() === String(trait).toLowerCase())))
        if (!hasTrait(origin) || !hasTrait(destination)) continue
      }
      total += amount
    }
    return total
  }

  function actionCost(state, inv, move, applyTome = true) {
    if (move.action === 'play' && move.fastSourceId && playTimingSource(state, inv, cardDef(move.cardId), move.fastSourceId)) return 0
    if (['endTurn', 'advanceAct', 'shortcutMove', 'extraEvade'].includes(move.action)) return 0
    // 2026-11-13 P1-2：绯红密钥的 Shift/移交是 [fast] 触发，不消耗行动、不引发借机攻击。
    if (['shiftKey', 'transferKey'].includes(move.action)) return 0
    if (move.action === 'freeAction') return investigatorRule(inv.code)?.freeAction?.actionCost || 0
    let cost = 1
    const investigateLoc = state.locations.find(loc => loc.id === (move.locationId || inv.location))
    // Phase 5（5a-11）：某些地点调查要多花行动，映射在卡号规则数据里。
    if (move.action === 'investigate') cost += investigateExtraActionsFor(investigateLoc?.originalCode || investigateLoc?.code)
    if (move.action === 'explore') cost += locationExploreExtraActions(state, inv)
    // 04145「屋中无人」：附属地点调查额外 +1 行动（附属数据读点；地点实例上的旧字段继续兼容）。
    const attachmentInvestigateCost = locationAttachmentTotal(investigateLoc, 'investigateExtraActions')
    if (move.action === 'investigate' && (investigateLoc?.investigateExtraActions || attachmentInvestigateCost)) {
      cost += (investigateLoc?.investigateExtraActions || 0) + attachmentInvestigateCost
    }
    if (move.action === 'searchIzzie') cost = 2
  // 地球边缘 P5：08006 预示者的「2 行动弃掉牌库顶的它」与 validateMove/moves 同口径。
  if (move.action === 'deckTopWeaknessDiscard') cost = 2
    // 步行额外行动费用（见 movementActionSurcharge）：只加在基础移动行动上。
    if (move.action === 'move') cost += movementActionSurcharge(state, inv, move)
    if (move.action === 'hiddenAction') cost = hiddenRule(state, move.cardId)?.discard?.actions ?? 1
    // 2026-11-13：behavior.fastActions 的 [fast] 行动不在 actions() 里，费用改读空档期条目自带的
    // `actions` 声明（0 = 不消耗行动），否则会被当成默认 1 行动、在 0 行动空档期被校验拒绝。
    if (move.action === 'scenarioAction') {
      const declared = scenarioBehavior(state).actions?.(state, inv).find(m => m.rule === move.rule && !m.reason)
        ?? gapFastActionMoves(state, inv, scenarioBehavior(state)).find(m => m.rule === move.rule)
      cost = declared?.actions ?? 1
    }
    if (move.action === 'encounterAction') cost = scenarioBehavior(state).encounterActions?.(state, inv).find(m => m.rule === move.rule && !m.reason)?.actions ?? 1
    let kind = actionKind(state, inv, move)
    if (move.action === 'discardThreat') {
      const threat = availableThreatAbilities(state, inv).find(item => item.id === move.threatId)
      cost = getThreatEffect(threat)?.discardCost?.action ?? 1
    }
    if (['ability', 'entityAbility'].includes(move.action)) {
      const ability = abilityOfMove(state, inv, move)
      const action = normalizeCostValues({ action: ability?.cost?.action },
        { state, inv, source: ability?.source, descriptor: ability?.descriptor })?.action
      cost = action === false ? 0 : typeof action === 'number' ? action : 1
      // Phase 5：描述子可以用 countsAs 声明「按哪种行动结算」（旧式能力把这件事写在 effect.kind 上，
      // 例如「意志闪避」按 evade 结算、不引发借机攻击）。
      kind = ability?.descriptor
        ? (ability.descriptor.actionKind || ability.descriptor.countsAs || ability.descriptor.kind)
        : (ability?.effect?.kind || ability?.effect?.type)
    }
    // fast 有三个来源：卡面 EFFECTS、描述子的 fast 字段（cardPlayFlag）、
    // 以及 C2 的 add:keyword 授予（卡在运行期获得"快速"）。三处汇合在 actionCost 一处。
    if (move.action === 'play' && (cardPlayFlag(move.copyCode || move.cardId, 'fast')
      || cardKeyword(state, inv, move.copyCode || move.cardId, 'fast')
      || campaignPlayCostPreview(state, inv, move.copyCode || move.cardId)?.noAction)) cost = 0
    if (cost) cost += unpaidExtraActionThreats(state, inv, kind).length
    if (applyTome && cost > 0 && tomeActionEligible(state, inv, move)) cost--
    return cost
  }

  function canParleyCultist(state, inv, cost) {
    if (!cost) return false
    if (cost.clues && !canSpendClues(state, inv)) return false
    if (cost.clues && inv.clues < cost.clues) return false
    if (cost.resources && availableResources(inv) < cost.resources) return false
    if (cost.discardHand && inv.hand.filter(code => !isWeaknessCode(code) && canDiscardFromHand(inv, code)).length < cost.discardHand) return false
    return true
  }

  function litaControlled(state, seat = null) {
    return state.investigators.some(inv => !inv.defeated && !inv.resigned
      && (seat == null || inv.seat === seat) && inv.assets.some(asset => asset.code === LITA_CHANDLER_CODE))
  }

  function litaUncontrolled(state, locationId = null) {
    return state.actIndex === scenarioBehavior(state).litaParleyActIndex && !litaControlled(state)
      && (state.storyAssets || []).some(asset => asset.code === LITA_CHANDLER_CODE && asset.controllerSeat == null
        && (locationId == null || asset.location === locationId))
  }

  function unique(arr) {
    return [...new Set(arr)]
  }

  function evaluateCriteria(...args) { return createAbilityRulesApi().evaluateCriteria(...args) }

  function playConditionHelpers(...args) { return createAbilityRulesApi().playConditionHelpers(...args) }

  // 批次 3（60480）：登记「重复一次调查阶段」。回合结束推进会消费它并直接重开调查阶段。
  function repeatInvestigationPhase(state, events, { seat = state.currentSeat, physicalTrauma = 0 } = {}) {
    if (!state || state.phase !== 'investigation' || state.investigationRepeat) return false
    const inv = state.investigators[seat]
    if (!inv || inv.defeated || inv.resigned) return false
    state.investigationRepeat = { seat, physicalTrauma: Number.isSafeInteger(physicalTrauma) ? physicalTrauma : 0 }
    info(state, events, `🔁 ${inv.name} 将重复本次调查阶段。`)
    return true
  }
  return { repeatInvestigationPhase, tryAquinnahRedirect, codexSealedElderSign, elderSignEffect, spawnStoryEnemy, processPlayerEnemyEntry, groupPayment, addVictory, descriptorReactionSpec, cannotPlayTypes, chooseEnemyFrom, sealRevealedChaosToken, discardHandTo, discardChosenCards, advanceInvestigator, scenarioResignAvailable, playCost, itemDiscountAtLocation, consumeItemDiscountAtLocation, charlesPayCandidate, tomeActionEligible, actionCost, canParleyCultist, litaControlled, litaUncontrolled, unique, evaluateCriteria, playConditionHelpers }
}
