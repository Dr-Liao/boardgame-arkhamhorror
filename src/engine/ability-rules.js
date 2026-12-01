import { attachmentTextBlanked } from './attachment-rules.js'
import { hiddenParityBlocks } from './hidden-rules.js'
import { storyFightTargets } from './fight-targets.js'
import { createDiscardCostApi, discardOneHandCardAsCost } from './discard-costs.js'
import { enemyBody, enemyCombatTargets, enemyIsBody } from './enemy-parts.js'
import { cardEffectSource } from './effect-provenance.js'
import { discardPlayerCards } from './player-zones.js'
import { afterHandDiscard } from './hand-discard-window.js'
import { isEnemyUnengaged,nearestEnemies } from './enemy-query.js'
import { keyCostAvailable, payKeyCost } from './key-cost.js'
import { selectMechanic } from './mechanic-choices.js'
import { availableResources } from './resource-bank.js'
import { availablePlayResources } from './play-payment.js'
import { tokenCostAvailable, payTokenCost } from './token-cost.js'
import { availableUseCost, payUseCost } from './use-transfer.js'
// ability-rules.js · Phase 6 从 engine.js 拆出（依赖注入同前几批）。
// 能力层的规则侧：描述子的可用性 / 费用 / 目标枚举 / 修正来源枚举。
// 读点：canAffordAbility + payAbilityCost（legalMoves 与 doAbility 共用）、
// descriptorSources（窗口枚举）、nonPlayerAbilitySources（D1 非玩家卡）。

import { currentRevelation } from './resolution-scope.js'
import { poolTokenRoom } from './chaos-token-pool.js'
import { canDiscardControlledAsset } from './asset-departure.js'
import { afterSuppliesSubstituted, afterUsesSpent } from './uses.js'
import { assetTextBlanked, assetTextBlankedExceptForced } from './card-text.js'
import { entityAbilityInRange, parleyForbidden } from './parley.js'
import { entityRuleActive } from './modifiers.js'
import { NON_PLAYER_SCOPES } from './ability.js'
import { groupClueTotal, payGroupClueCost } from './group-cost.js'
import { hasWindowListener } from './window-listeners.js'
import { effectiveFloodLevel, floodLevel } from './flood.js'
import { actsInPlay } from './parallel-acts.js'

export function createAbilityRules(deps) {
  const {
    all,
    aloofPreventsAttack,
    applyDamage,
    applyHorror,
    cannotPlayTypes,
    capabilityBlocked,
    cardDef,
    cardName,
    canMoveTo,
    canDiscoverClueAt,
    canAutoEvade,
    bondedAvailable,
    controlledAbilityCards,
    costIsDynamic,
    defeatEnemy,
    describeCost,
    discardChosenCards,
    discardLocked,
    discardableHandCards,
    doAbility,
    effectAbilitySources,
    enemiesEngagedWith,
    enemyRuleFlags,
    enemyTextBlanked,
    exilePlayerCard,
    getMaxSanity,
    hasNonPlayerBehavior,
    engagedWithClueBlocker,
    hiddenFightBlocked,
    // 2026-10-27 修复 05002：直觉牌库揭示牌的 -2 折扣（能力层 fromHand 快速事件同用）。
    hunchDeck,
    // 2026-10-27：「如同手牌」通道统一原语（能力窗口的通道来源与折扣）。
    playChannels,
    info,
    isWeaknessCode,
    investigatorTextBlanked,
    leaveAsset,
    legalMoves,
    limitUsed,
    normalizeCostValues,
    openAbilityWindow,
    playCost,
    playTypeBlocked,
    registeredEntry,
    resourceBank,
    scenarioBehavior,
    scenarioResignAvailable,
    syncClues,
  } = deps

  function discardCost(state) {
    return createDiscardCostApi(state,{discardableHandCards,printedCard:cardDef,canDiscardControlledAsset,
      choose:spec=>deps.requestChoice(state,spec),cardName,leaveAsset,discardPlayerCards,afterHandDiscard,reactionWindow:deps.reactionWindow})
  }
  function encounterCostAvailable(state, inv, cost) {
    if (!cost.drawEncounter) return true
    const deckId = scenarioBehavior(state).encounterDeckFor?.(state, inv) || 'encounter'
    const piles = deckId === 'encounter' ? { deck: state.encounterDeck, discard: state.encounterDiscard } : state.extraEncounterDecks?.[deckId]
    return !!piles && (piles.deck.length + piles.discard.length) > 0
  }

  function payAbilityCost(state, inv, source, cost = {}, events, descriptor = null) {
    // Phase 2（C3）：先把费用表达式求值成数字——校验与扣费必须用同一份结果，
    // 否则「每有 1 个线索付 1 资源」会在校验和扣费之间看到不同的线索数。
    const resolved = normalizeCostValues(cost, { state, inv, source, descriptor })
    if (!resolved) return false
    cost = resolved
    // 先整体校验，再逐项扣费：避免「付了一半失败」留下部分修改。
    if (cost.exhaust && (!source || source.exhausted)) return false
    if (cost.uses && availableUseCost(state, source, registeredEntry) < cost.uses) return false
    if (!encounterCostAvailable(state, inv, cost)) return false
    if (cost.resources && availableResources(inv) < cost.resources) return false
    if (cost.clues && (inv.clues || 0) < cost.clues) return false
    if (cost.clues && !deps.canSpendClues(state, inv)) return false
    if (cost.groupClues && groupClueTotal(state, inv, other => !engagedWithClueBlocker(state, other) && deps.canSpendClues(state, other), descriptor?.groupClueScope) < cost.groupClues) return false
    if((cost.discardHandIcons||cost.discardControlledAsset||cost.discardHandType)?!discardCost(state).available(inv,cost,source):(cost.discardHand&&discardableHandCards(inv,cost.discardHandIcon,cost.discardHandType).length<cost.discardHand))return false
    if (!tokenCostAvailable(state, inv, descriptor?.additionalTokenCost)) return false
    if (!keyCostAvailable(state, inv, source, descriptor?.additionalKeyCost)) return false
    if (cost.doomOnSource) {
      const before = source?.doom || 0
      deps.placeDoomOnCard(state, source, cost.doomOnSource, events)
      if ((source?.doom || 0) - before !== cost.doomOnSource) return false
    }
    if (!payTokenCost(state, inv, descriptor?.additionalTokenCost)) return false
    if (!payKeyCost(state, inv, source, descriptor?.additionalKeyCost, spec => selectMechanic(state, inv.seat, spec))) return false
    if (cost.exhaust) source.exhausted = true
    if (cost.uses && !payUseCost(state, inv.seat, source, cost.uses, registeredEntry, spec => deps.requestChoice(state, spec),
      (provider, count) => afterSuppliesSubstituted(state, inv, source, provider, count, events, deps))) return false
    if (cost.resources) resourceBank.spendFromPool(inv, cost.resources, state)
    if (cost.clues) deps.spendClues(state, inv, cost.clues, events, cardEffectSource(state, source, descriptor, inv, { cardDef }))
    if (cost.groupClues) {
      payGroupClueCost(state, inv, cost.groupClues, spec => deps.requestChoice(state, spec), other => !engagedWithClueBlocker(state, other) && deps.canSpendClues(state, other), descriptor?.groupClueScope)
      syncClues(state)
    }
    if(cost.discardHandIcons||cost.discardControlledAsset||cost.discardHandType){if(!discardCost(state).pay(inv,cost,source,events))return false}
    else if (cost.discardHand) discardChosenCards(state, inv, cost.discardHand, events, source?.code, cost.discardHandIcon)
    const harmPresentation = { code: descriptor?.code || source?.code, assetId: source?.id, sourceSeat: inv.seat }
    if (cost.damage) deps.applyHarm(state, inv, cost.damage, cost.horror || 0, events, false, null, false, null, harmPresentation)
    else if (cost.horror) applyHorror(state, inv, cost.horror, events)
    if (cost.drawEncounter) for (let i = 0; i < cost.drawEncounter; i++) deps.drawEncounter(state, inv, events)
    if (cost.damageSelf) applyDamage(state, inv, cost.damageSelf, events, true, harmPresentation)
    if (cost.assetDamage && source) {
      deps.presentCardDamage?.(state, inv, source, cost.assetDamage, events, { ...harmPresentation, audio: 'cardDamage' })
      source.damage = (source.damage || 0) + cost.assetDamage
      const def = cardDef(source.code)
      if (def?.health > 0 && source.damage >= def.health) {
        leaveAsset(state, inv, source)
        if (!source.removedFromGame && !source.returnedToHand) inv.discard.push(source.code)
        info(state, events, `${cardName(source.code)} 因自身伤害被弃置。`)
      }
    }
    if (cost.discardSelf && descriptor?.kind === 'action' && descriptor.fromHand) {
      if (!discardOneHandCardAsCost(state, inv, source.handAbilityIndex, source.code, events, {
        discardableHandCards, discardPlayerCards, afterHandDiscard, reactionWindow: deps.reactionWindow, cardName,
      })) return false
    } else if (cost.discardSelf && source) {
      leaveAsset(state, inv, source)
      if (!source.removedFromGame && !source.returnedToHand) inv.discard.push(source.code)
      info(state, events, `♻️ ${inv.name} 弃掉了「${cardName(source.code)}」。`)
    }
    if (cost.exileSelf && source) {
      leaveAsset(state, inv, source)
      exilePlayerCard(state, inv, source.code, events)
    }
    if (cost.uses) afterUsesSpent(state, inv, source, cost.uses, events, deps)
    if (cost.exhaust && hasWindowListener(state, 'assetExhausted')) {
      const owner = state.investigators.find(other => other.assets?.includes(source))
      if (owner) deps.reactionWindow(state, 'assetExhausted', {
        when: 'assetExhausted', seat: owner.seat, assetId: source.id, assetCode: source.code, location: owner.location,
      }, events, { allowNested: true })
    }
    return true
  }

  function descriptorCost(descriptor, ignoreActionCost = false) {
    return descriptor.kind === 'free' || ignoreActionCost ? { ...descriptor.cost, action: false } : descriptor.cost
  }

  // P7 TDC 11752 异星机械：「你不能触发[[符文]]或[[神器]]卡牌的能力」。
  // 声明来自调查员威胁区的实例（威胁区卡的 threatEffect.cannotTriggerAbilityTraits）；
  // 命中触发源卡片的印刷/有效特性时拒绝 action/free/reaction，forced 仍按规则结算。
  function traitTriggerBlocked(state, inv, source) {
    const blocked = (inv?.threat || []).flatMap(card => {
      const entry = registeredEntry(card.originalCode || card.code)
      return entry?.threatEffect?.cannotTriggerAbilityTraits || entry?.flags?.cannotTriggerCardAbilitiesWithTraits || []
    })
    // P7 TDC 11661 磁性尖塔：「你在此地时不能触发[[枪械]]支援的能力」（地点侧声明）。
    const here = (state.locations || []).find(location => location.id === inv?.location)
    const locationBlocked = registeredEntry(here?.originalCode || here?.code)?.locationRule?.cannotTriggerAbilityTraits || []
    if (!blocked.length && !locationBlocked.length) return false
    if (!source) return false
    const code = typeof source === 'string' ? source : source.originalCode || source.code
    const traits = [...(cardDef(code)?.traits || []), ...(source?.traits || [])]
      .map(trait => String(trait).toLowerCase())
    return [...blocked, ...locationBlocked].some(trait => traits.includes(String(trait).toLowerCase()))
  }

  function descriptorUsable(state, inv, source, descriptor, { windowId = null, context = {}, mode = 'window', fromChannel = null, ignoreCosts = false, ignoreActionCost = false } = {}) {
    if (attachmentTextBlanked(state, source)) return false
    if (descriptor.fromDiscard && (!source?.discardedCard || discardLocked(state, inv) || !inv.discard.includes(source.code))) return false
    if (state.scenario?.mechanics?.noEncounterDeck && (descriptor.requiresEncounterDeck || descriptor.cost?.drawEncounter)) return false
    if (['action', 'free'].includes(descriptor.kind) && descriptor.actionKind && source
      && NON_PLAYER_SCOPES.includes(registeredEntry(source.originalCode || source.code)?.scope)
      && !entityAbilityInRange(state, inv, source, descriptor)) return false
    if (source?.investigator != null && investigatorTextBlanked(state, inv)) return false
    if (descriptor.kind === 'free' && state.locations?.includes(source)
      && (state.agendaAside || []).some(card => !attachmentTextBlanked(state, card)
        && registeredEntry(card.originalCode || card.code || card)?.treacheryRule?.blocksLocationFastAbilities)) return false
    const timing = state.timingWindow
    if (mode === 'free') {
      if (descriptor.kind !== 'free') return false
      if (descriptor.trigger.length && !descriptor.trigger.includes(timing)) return false
    } else if (mode === 'action') {
      if (!['action', 'free'].includes(descriptor.kind)) return false
      if (descriptor.kind === 'free' && descriptor.trigger.length && !descriptor.trigger.includes(timing)) return false
    } else if (!['reaction', 'forced'].includes(descriptor.kind)) {
      return false
    }
    if (descriptor.duringOwnSkillTest && state.skillTest?.seat !== inv.seat) return false
    // Phase 2（C1）：capability:triggerAbilities 只禁止"可选"的能力；
    // forced（强制）在规则上仍然结算，不能被"不能触发能力"挡住。
    if (descriptor.kind !== 'forced' && capabilityBlocked(state, inv, 'triggerAbilities')) return false
    // 批次 3（12012）：控制中的某张支援可禁止触发其它支援上的能力（自身能力不受影响）。
    if (descriptor.kind !== 'forced' && source
      && [...(inv.assets || []), ...(inv.threat || [])].some(card => card !== source
        && registeredEntry(card.code)?.cannotTriggerOtherAssetAbilities === true)) return false
    if (descriptor.kind !== 'forced' && traitTriggerBlocked(state, inv, source)) return false
    if (descriptor.kind !== 'forced' && hiddenParityBlocks(state, inv, cardDef(source?.code), 'trigger')) return false
    if (descriptor.kind !== 'forced' && assetTextBlankedExceptForced(source)) return false
    // 2026-11-06：04099 毒蛇灾厄 / 02088 等「文本框视为空白」的整类规则也压到描述子上。
    // 旧 DSL 走 stats.assetEffect 已被清空，描述子却是 legalMoves / 反应窗口 / playerWindow 的
    // 唯一枚举来源；漏掉这一句，被空白化的支援仍会出现在窗口里（06013 门之匣 + 04099 实机复现）。
    // 与逐张宿主的 blankHostExceptForced 不同，整张文本框空白没有强制例外。
    if (assetTextBlanked(source, inv, state)) return false
    if (descriptor.requiresNoClues) {
      const here = state.locations.find(location => location.id === inv.location)
      if (here && here.clues > 0) return false
    }
    if (limitUsed(state, inv, descriptor, context, windowId, source)) return false
    // 手牌事件按打出费用结算，不套用资产的「横置/充能」检查。
    if (descriptor.kind === 'action' && (descriptor.fromHand || source?.handAbilityIndex != null)) {
      if (!descriptor.fromHand || source?.handAbilityIndex == null
        || inv.hand[source.handAbilityIndex] !== source.code
        || (!registeredEntry(source.code)?.hiddenRule?.playerWeakness
          && !discardableHandCards(inv).some(row => row.index === source.handAbilityIndex))) return false
      if (!ignoreCosts && !canAffordAbility(state, inv, source, { cost: descriptorCost(descriptor, ignoreActionCost), descriptor })) return false
    } else if (descriptor.fromHand) {
      let channelDiscount = 0
      // 2026-10-27「如同手牌」通道统一原语（play-channels.js）：fromChannel 由窗口标记
      // （弃牌堆/威胁区/宿主附属/背包/原定计划/银暮匕首下方/直觉牌库），
      // 通道可用性与 -2 之类的折扣都由原语给出；没有通道标记时必须是手牌。
      if (fromChannel) {
        if (playChannels.entryError(state, inv, fromChannel, fromChannel.def)) return false
        channelDiscount = playChannels.discountOf(fromChannel)
      } else if (!(inv.hand || []).includes(descriptor.code)) return false
      const def = cardDef(descriptor.code)
      if (!def) return false
      if (cannotPlayTypes(inv, state).has(def.type)) return false
      // 隐私弱点（03084d「你不能打出事件」）：fromHand 描述子与普通出牌同一读点。
      if (playTypeBlocked(state, inv, def.type) || hiddenParityBlocks(state, inv, def, 'play') || (!descriptor.noPlayCost && capabilityBlocked(state, inv, 'play'))) return false
      if (!descriptor.noPlayCost && availablePlayResources(state, inv, def) < playCost(state, inv, def) - channelDiscount) return false
    } else if (!ignoreCosts && !canAffordAbility(state, inv, source, { cost: descriptorCost(descriptor, ignoreActionCost), descriptor })) return false
    if (descriptor.criteria && !evaluateCriteria(descriptor.criteria, {
      state, inv, source, windowId, context,
      // 条件里常用的读点：内容层不直接 import 引擎，也不需要 api 的完整面。
      helpers: {
        eventPlayChoices: options => deps.eventPlayChoices(state, inv, options),
        availableResources: () => availableResources(inv),
        baseSkillValue: (seat, skill) => deps.baseStatValue(state, state.investigators[seat], skill),
        poolTokenRoom: token => poolTokenRoom(state, token),
        effectiveFloodLevel: (seat, options) => effectiveFloodLevel(state, seat, options),
        floodLevel: id => floodLevel(state, id),
        bondedAvailable: (seat, main, copy) => bondedAvailable(state, seat, main, copy),
        canMoveTo: (seat, id, options) => canMoveTo(state, seat, id, options),
        locationShroud: (id, seat = inv.seat, options) => deps.scenarioRuntime(state, []).locationShroud(id, seat, options),
        canDiscoverClueAt: (seat, id) => canDiscoverClueAt(state, state.investigators[seat], state.locations.find(loc => loc.id === id)),
        isEnemyUnengaged: enemy => isEnemyUnengaged(state,enemy,enemiesEngagedWith),
        nearestEnemies: (from,options) => nearestEnemies(state,from,options),
        canAutoEvade: (enemy, seat) => canAutoEvade(state, enemy, seat),
        canDamageEnemy: (enemy, seat = inv.seat, source = null) => deps.canDamageEnemy(state, enemy, seat, source),
        canDefeatEnemy: (enemy, seat = inv.seat, source = null) => deps.enemyCanBeDefeated(state, enemy, source, seat),
        isWeakness: code => isWeaknessCode(code),
        cardDef,
        cardAbilityOptions: (source, options) => deps.abilityApi(state, []).cardAbilityOptions(inv.seat, source, options),
        playHandCardOptions: (seat, options) => deps.abilityApi(state, []).playHandCardOptions(seat, options),
        canPlayAsEffect: (seat, code, options) => deps.abilityApi(state, []).canPlayAsEffect(seat, code, options),
        canPlayAssetAtNoCost: (seat, code) => deps.abilityApi(state, []).canPlayAssetAtNoCost(seat, code),
        canSearchPlayableAsset: (owner, options) => deps.canPlayNamedAsset(state, owner, options),
        canCommitCard: (code, options) => deps.abilityApi(state, []).canCommitCard(inv.seat, code, options),
        discardableHandCards: () => discardableHandCards(inv),
        hasImmediateAction: (seat, options) => deps.hasImmediateAction(state, seat, options),
        canRepeatAssetAbility: (context, options) => deps.canRepeatAssetAbility(state, context, options),
        cardType: code => cardDef(code)?.type || null,
        cardSubtype: code => cardDef(code)?.subtype || null,
        cardName: code => cardDef(code)?.name || code,
        playCost: code => playCost(state, inv, cardDef(code)),
        availablePlayResources: def => availablePlayResources(state, inv, def),
        parleyForbidden: enemy => parleyForbidden(state, inv, enemy),
        capabilityBlocked: kind => capabilityBlocked(state, inv, kind),
        entityRuleActive: (entity, target) => entityRuleActive(state, entity, target),
        canDiscardAsset: asset => canDiscardControlledAsset(state, inv, asset),
        cardTraits: code => cardDef(code)?.traits || [],
        isResolvingAction: () => state._resolvingAction === true,
        canGainResources: (seat = inv.seat) => {
          const other = state.investigators[seat]
          return !!other && !other.defeated && !other.resigned && !capabilityBlocked(state, other, 'gainResources')
            && scenarioBehavior(state).canGainResources?.(state, other) !== false
        },
        discardLocked: () => discardLocked(state, inv),
        canDrawCards: (seat = inv.seat) => {
          const other = state.investigators[seat]
          return !!other && !other.storyInvestigator && !other.defeated && !other.resigned
            && !capabilityBlocked(state, other, 'drawCards')
            && (other.deck.length > 0 || (!discardLocked(state, other) && other.discard.length > 0))
        },
        // 2026-10-25 第五轮修复 05049：「是否正在结算显现效果」的只读判定（进程内作用域）。
        revelationResolving: () => currentRevelation() != null || Boolean(state._treacheryResolving),
      },
    })) return false
    return true
  }

  function evaluateCriteria(criteria, ctx) {
    if (criteria == null) return true
    const list = Array.isArray(criteria) ? criteria : [criteria]
    return all(...list)(ctx)
  }

  function descriptorSources(state, inv, { includeDiscard = false } = {}) {
    const out = []
    const revealed = state._revealedAbility
    if (revealed?.seat === inv.seat) {
      const entry = registeredEntry(revealed.source.code)
      const abilities = (entry?.abilities || []).filter(descriptor => descriptor.partOfAbility === revealed.abilityIndex)
      if (abilities.length) out.push({ source: revealed.source, code: revealed.source.code, entry: { ...entry, abilities }, controlled: true })
    }
    for (const card of controlledAbilityCards(inv)) {
      const entry = registeredEntry(card.code)
      // 2026-10-25 第五轮修复 05150：受控的剧情支援（scope:'storyAsset'）也要按玩家卡来源
      // 参与窗口询问；controlled 标记供 ability-exec 区分「受控」与「场上非玩家实体」。
      if (entry?.abilities.length) out.push({ source: card, code: card.code, entry, controlled: true })
      // 2026-10-25：附属在支援上的卡（05230 瞄准镜等升级附属）也作为能力来源；
      // source 带 hostAssetId/hostCode，供卡面能力读「所附属支援」上下文。
      for (const attachment of card.attachments || []) {
        if (attachment.assetReference) continue
        const attachedEntry = registeredEntry(attachment.code)
        if (attachedEntry?.abilities.length) {
          // 2026-10-25 第七轮修复 05230：附属能力必须写回真实附件实例；
          // hostAssetId/hostCode 设为不可枚举，避免进入存档 JSON / stateHash。
          const attachmentSource = attachment
          Object.defineProperty(attachmentSource, 'hostAssetId', { value: card.id, enumerable: false, writable: true, configurable: true })
          Object.defineProperty(attachmentSource, 'hostCode', { value: card.code, enumerable: false, writable: true, configurable: true })
          out.push({ source: attachmentSource, code: attachment.code, entry: attachedEntry, attachedTo: card })
        }
      }
    }
    for (const source of state.playerLocationAttachments || []) {
      const entry = registeredEntry(source.code)
      if ((source.location === inv.location && entry?.assetRule?.sharedLocationAbility)
        || (source.ownerSeat === inv.seat && entry?.assetRule?.ownerLocationAttachmentAbility)) {
        out.push({ source, code: source.code, entry, controlled: true })
      }
    }
    for (const enemy of state.enemies || []) for (const source of enemy.attachments || []) {
      const entry = registeredEntry(source.code)
      if (entry?.assetRule?.sharedEnemyAttachment
        || (entry?.assetRule?.teamEnemyAttachmentReaction && inv.location === enemy.location)) {
        out.push({ source, code: source.code, entry, controlled: true })
      }
    }
    for (const source of state.agendaAside || []) {
      const entry = registeredEntry(source.code)
      if (source.ownerSeat === inv.seat && entry?.scope === 'card' && entry.abilities.length) {
        out.push({ source, code: source.code, entry, controlled: true })
      }
    }
    // 2026-10-25：05021「附属到调查员」的卡（attachTo.kind='investigator'）同样作为能力来源。
    for (const attachment of inv.attachments || []) {
      const attachedEntry = registeredEntry(attachment.code)
      if (attachedEntry?.abilities.length) {
        out.push({ source: { ...attachment, hostInvestigatorSeat: inv.seat }, code: attachment.code, entry: attachedEntry })
      }
    }
    const investigatorEntry = registeredEntry(inv.code)
    for (const item of state.skillTest?.committed || []) {
      if (item.seat !== inv.seat) continue
      const entry = registeredEntry(item.code)
      if (entry?.abilities.some(descriptor => ['reaction', 'forced'].includes(descriptor.kind))) out.push({ source: item, code: item.code, entry, controlled: true })
    }
    if (investigatorEntry?.abilities.length) {
      out.push({ source: { investigator: inv.seat, code: inv.code }, code: inv.code, entry: investigatorEntry })
    }
    for (const [index, code] of (inv.hand || []).entries()) {
      const entry = registeredEntry(code)
      if (!entry?.abilities.length) continue
      out.push({ source: null, code, entry, fromHandIndex: index })
    }
    if (includeDiscard) for (const code of new Set(inv.discard || [])) {
      const entry = registeredEntry(code)
      const abilities = entry?.abilities.filter(descriptor => descriptor.fromDiscard)
      if (abilities?.length) out.push({ source: { id: `discard:${code}`, code, discardedCard: true },
        code, entry: { ...entry, abilities }, controlled: true })
    }
    // 2026-10-27「如同手牌」通道统一原语：能力层 fromHand 反应描述子（01522 证据！/05025 串联线索等）
    // 从所有通道枚举（弃牌堆/威胁区/宿主附属/背包/原定计划/银暮匕首下方/直觉牌库），
    // 与手牌同一套窗口判定；新增通道不需要再改本函数。
    for (const candidate of playChannels.entries(state, inv)) {
      const channelEntry = registeredEntry(candidate.code)
      if (!channelEntry?.abilities.some(descriptor => descriptor.fromHand === true)) continue
      out.push({ source: null, code: candidate.code, entry: channelEntry, fromChannel: candidate })
    }
    // Phase 1（A1）：持续效果也可以挂反应/强制能力（"本阶段内每当……"类卡面）。
    // 它们只在效果有效期内出现，来源是效果记录本身（上限/条件读点与卡片一致）。
    for (const { effect, abilities } of effectAbilitySources(state, inv.seat)) {
      const code = effect.sourceCode || 'effect'
      out.push({ source: { effectId: effect.id, code }, code, entry: { abilities }, effect })
    }
    // Phase 3（D1）：非玩家卡（敌人/地点/幕/议程/剧情支援）的能力来源。
    // descriptorSources 的签名没有 window context，实体能力因此读 state；
    // 窗口上下文里带但已离场的实体（被击败的敌人）在 openAbilityWindow 里补一次。
    for (const row of nonPlayerAbilitySources(state)) out.push(row)
    return out
  }

  function entityAbilityEntry(entity) {
    for (const code of [entity?.originalCode, entity?.code]) {
      if (!code || !hasNonPlayerBehavior(code)) continue
      const entry = registeredEntry(code)
      if (entry?.abilities.length) return { entry, code }
    }
    return null
  }

  function nonPlayerAbilitySources(state, context = {}) {
    const out = []
    const seen = new Set()
    const push = (entity, { requireRevealed = false } = {}) => {
      if (!entity || attachmentTextBlanked(state, entity)) return
      if (requireRevealed && !entity.revealed) return
      const key = entity.id ?? entity.code
      if (key != null) {
        if (seen.has(key)) return
        seen.add(key)
      }
      const found = entityAbilityEntry(entity)
      if (!found) return
      out.push({ source: entity, code: found.code, entry: found.entry })
    }
    for (const enemy of state.enemies || []) {
      if (enemy.defeated || enemy.removedFromGame) continue
      push(enemy)
      // 附属在敌人身上的遭遇卡（07259 尽腥尽力）也是窗口来源：它声明在敌人身上的强制
      // （猎手移动后再次移动、攻击加成）由该附属条目结算。
      for (const attachment of enemy.attachments || []) push(attachment)
    }
    for (const location of state.locations || []) {
      push(location, { requireRevealed: true })
      for (const attachment of location.attachments || []) push(attachment)
    }
    for (const inv of state.investigators || []) {
      for (const asset of inv.assets || []) for (const attachment of asset.attachments || []) push(attachment)
    }
    if(registeredEntry(state.scenario?.originalCode || state.scenario?.code)?.scope==='scenario')push(state.scenario)
    // P7 并行幕：额外的活动幕（深海之城 v.I/II/III）也要作为窗口里的强制/反应来源。
    // 没有 parallelActs 时 actsInPlay 退化为 [当前幕]，与旧的单点读法逐字一致。
    for (const act of actsInPlay(state)) push(act)
    push((state.agendas || [])[state.agendaIndex])
    // 2026-11-13 P1-16：放在密谋牌库旁的遭遇卡（09735/09740「放在密谋牌库旁」）也是
    // 窗口里的强制/反应来源；此前 agendaAside 完全不在枚举里，这些卡的 forced 永不派发。
    for (const aside of state.agendaAside || []) push(aside)
    for (const asset of state.storyAssets || []) {
      if (!asset.uncontrolled) push(asset)
      // 附属在剧情支援上的遭遇卡（07099 机械故障）同样作为窗口来源。
      for (const attachment of asset.attachments || []) push(attachment)
    }
    // 窗口上下文里带的实体也算来源：`defeatEnemy` 打开时敌人已经从 state 移除，
    // 但它的「被击败时」能力仍然要结算（来源就是这次结算的敌人本身）。
    push(context.enemy)
    if (context.location != null) {
      const location = (state.locations || []).find(entry => entry.id === context.location)
      push(location, { requireRevealed: true })
    }
    return out
  }

  function playConditionHelpers(state) {
    return {
      maxSanity: inv => getMaxSanity(inv),
      resignAvailable: () => scenarioResignAvailable(state),
      playCost: (inv, code) => playCost(state, inv, cardDef(code)),
      playedLimitUsed: (inv, code) => registeredEntry(code)?.abilities.some(descriptor => descriptor.kind === 'played'
        && descriptor.limit?.scope === 'perGame' && limitUsed(state, inv, descriptor, null, null, { code, id: code })),
      parleyForbidden: (seat, enemy) => parleyForbidden(state, state.investigators[seat], enemy),
      canDiscoverClueAt: (seat, id) => canDiscoverClueAt(state, state.investigators[seat],
        state.locations.find(location => location.id === id)),
      cardDef,
      capabilityBlocked: (seat, kind) => capabilityBlocked(state, state.investigators[seat], kind),
      entityRuleActive: (entity, target) => entityRuleActive(state, entity, target),
      canGainResources: seat => {
        const inv = state.investigators[seat]
        return Boolean(inv) && !inv.defeated && !inv.resigned && !capabilityBlocked(state, inv, 'gainResources')
          && scenarioBehavior(state).canGainResources?.(state, inv) !== false
      },
      canSearchPlayableAsset: (inv, options) => deps.canPlayNamedAsset(state, inv, options),
      canPlayAsEffect: (seat, code, options) => deps.abilityApi(state, []).canPlayAsEffect(seat, code, options),
      playHandCardOptions: (seat, options) => deps.abilityApi(state, []).playHandCardOptions(seat, options),
      cardAbilityOptions: (seat, asset, options) => deps.abilityApi(state, []).cardAbilityOptions(seat, asset, options),
      copyableInvestigatorFronts: seat => deps.copyableInvestigatorFronts(state, seat),
    }
  }

  function canAffordAbility(state, inv, asset, ability) {
    if (!tokenCostAvailable(state, inv, ability.descriptor?.additionalTokenCost)) return false
    if (!keyCostAvailable(state, inv, asset, ability.descriptor?.additionalKeyCost)) return false
    if (ability.cost?.doomOnSource && !asset) return false
    const cost = normalizeCostValues(ability.cost || {}, { state, inv, source: asset, descriptor: ability.descriptor || null })
    if (!cost) return false
    // 没有来源就不能付横置费。手牌枚举进来的 source 是 null；只看 asset?.exhausted
    // 会把「卡不在场」误判成「没横置」，免费能力就会从手里被当成可用。
    if (cost.exhaust && (!asset || asset.exhausted)) return false
    if (cost.uses && availableUseCost(state, asset, registeredEntry) < cost.uses) return false
    if (!encounterCostAvailable(state, inv, cost)) return false
    if (cost.resources && availableResources(inv) < cost.resources) return false
    if (cost.clues && (inv.clues || 0) < cost.clues) return false
    if (cost.clues && !deps.canSpendClues(state, inv)) return false
    if((cost.discardHandIcons||cost.discardControlledAsset||cost.discardHandType)?!discardCost(state).available(inv,cost,asset):(cost.discardHand&&discardableHandCards(inv,cost.discardHandIcon,cost.discardHandType).length<cost.discardHand))return false
    if (cost.groupClues && groupClueTotal(state, inv, other => !engagedWithClueBlocker(state, other) && deps.canSpendClues(state, other), ability.descriptor?.groupClueScope) < cost.groupClues) return false
    if (cost.damageSelf && inv.damage + cost.damageSelf >= inv.health) return false
    if (ability.maximumInvestigatorDamage != null && inv.damage > ability.maximumInvestigatorDamage) return false
    if (ability.maxClicks != null && (asset.clicks || 0) >= ability.maxClicks) return false
    return true
  }

  function costPreviewSuffix(state, inv, source, ability) {
    const raw = ability?.cost
    if (!raw || !costIsDynamic(raw)) return null
    const resolved = normalizeCostValues(raw, { state, inv, source, descriptor: ability.descriptor || null })
    if (!resolved) return '（费用不合法）'
    const text = describeCost(raw, { state, inv, source })
    return text ? `（${text}）` : null
  }

  function abilityTargets(state, inv, effect) {
    if (!effect) return []
    if (effect.type === 'dealDamage') {
      if (effect.target === 'here') return state.enemies.filter(e => !enemyIsBody(e) && e.location === inv.location)
      return enemiesEngagedWith(state, inv).flatMap(enemy => enemyCombatTargets(state, enemy))
    }
    if (effect.type === 'fight') return [...state.enemies, ...storyFightTargets(state).filter(asset =>
      scenarioBehavior(state).canFightEnemy?.(state, inv, asset) !== false)].filter(enemy => !enemyIsBody(enemy) && enemy.location === inv.location
      && (!effect.requireNotEngagedTarget || enemyBody(state, enemy)?.engagedSeat !== inv.seat)
      && !aloofPreventsAttack(state, inv, enemy, effect)
      && (!enemyRuleFlags(enemy.code).damageOnlyFrom || enemyTextBlanked(state, enemy))
      && !hiddenFightBlocked(state, inv, enemy))
    if (effect.type === 'evade') return enemiesEngagedWith(state, inv).flatMap(enemy => enemyCombatTargets(state, enemy))
    return []
  }

  function applyAbilityTarget(effect, targetId) {
    if (!effect) return effect
    if (effect.type === 'dealDamage') return { ...effect, target: 'id:' + targetId }
    if (effect.type === 'fight' || effect.type === 'evade') return { ...effect, enemyId: targetId }
    return effect
  }

  return { payAbilityCost, descriptorCost, descriptorUsable, evaluateCriteria, descriptorSources, entityAbilityEntry, nonPlayerAbilitySources, playConditionHelpers, canAffordAbility, costPreviewSuffix, abilityTargets, applyAbilityTarget }
}
