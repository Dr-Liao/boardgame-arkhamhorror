import { spliceHand } from './hand-icons.js'
import { revealTopForSharedPlay } from './shared-play.js'
import { nameDrawPrediction } from './draw-predictions.js'
import { attachmentPreventsReady } from './attachment-rules.js'
import { putInHand } from './hand-entry.js'
import { exilePlayedEvent } from './event-play-disposal.js'
import { currentEffectSource } from './effect-provenance.js'
import { consumeEffect } from './effect-state.js'
import { canChangeChaosToken } from './chaos-reveal.js'
import { sealChaosToken as payEntrySeal } from './chaos-bag.js'
import { chooseEntrySeal } from './seal-entry.js'
import { eventWindowContext } from './event-window.js'
import { discardPlayerCards, replacePlayerZoneCards, splicePlayerDiscard } from './player-zones.js'
import { notifyPlacedAsset } from './investigator-mechanics.js'
import { setLocationFlag } from './location-state.js'
import { availableResources } from './resource-bank.js'
import { canLeaveControlledAsset } from './asset-departure.js'
import { inPlayAttachments } from './in-play-attachments.js'
// 能力 API · 通用动作与展示（Phase 6 · 6d-11，abilityApi 收尾）。
//
// abilityApi 的最后一批：通用动作（伤害/恐惧/资源/抽牌/线索/移动/混沌标记/检定入口）、
// 卡牌与地点信息读取、牌堆与牌库操作、若干状态标记。拆完这一批，abilityApi 只剩
// 一个「按域 spread」的装配函数。
//
// 依赖注入同前几批；doFight 是工厂产物，用惰性 thunk 注入避免 TDZ。

import { currentRevelation, investigationFrameRef } from './resolution-scope.js'
import { reactionSource } from './reaction-source.js'
import { removeDoomFromCard, setCardDoom } from './act-agenda.js'
import { setLocationShroudMod } from './location-attachments.js'
import { loseResources as applyResourceLoss } from './resource-loss.js'
import { applyPhysicalFace } from './physical-faces.js'
import { afterHandDiscard, afterHandDiscardBatch, afterHandEmptied } from './hand-discard-window.js'
import { discardPlayerCardWithWindow } from './player-discard.js'
import { discardOneHandCardAsCost } from './discard-costs.js'
// P6（食梦者）：伤害/恐惧移动（托米·马尔登的旧印）与卡牌具名计数器（托尼·摩根根的赏金）。
import { harmRoom, moveHarm as moveHarmBetween } from './harm-transfer.js'
import { addCardCounter, cardCounterOf, cardCountersOf, moveCardCounters } from './card-counters.js'
import { flipOrPlaceDreamGate, placeDreamGate } from './dream-gate.js'
import { attackedThisRound, blockedByDeckTopLock, commitDeckTop, grantFreeActions, markFlipAfterNextTest, roundEventsOf } from './eote-investigator-support.js'
import { consumeHarmBonus } from './effect-state.js'
import { enemyPlayerEffectBlocked } from './effect-provenance.js'
import { canRelocateEnemy } from './movement.js'
import { ignoreLimitForRound } from './limits.js'
import { capabilityBlocked, entityRuleActive } from './modifiers.js'
import { parleyForbidden } from './parley.js'
import { resolveEmptyUses, afterUsesSpent } from './uses.js'
import { ignoreLocationTrigger } from './location-effect-scope.js'
import { availableUseCost, payUseCost } from './use-transfer.js'
import { hasWindowListener } from './window-listeners.js'
import { cancelAssignedHarm } from './enemies.js'
import { deferTestEffect } from './test-deferred-effects.js'

export function createMiscApi(state, events, deps) {
  const {
    discardableHandCards,
    abilityApi,
    SKILL_NAMES,
    abilityTargets,
    activeEffects,
    addDoom,
    discardLocked,
    addTrauma,
    defeatInvestigatorWithTrauma,
    aliveInvestigators,
    applyDamage,
    applyHorror,
    assetsCannotReady,
    attachCardTo,
    autoEvadeEnemy,
    canDiscoverClueAt,
    canMoveTo,
    canAutoEvade,
    cardDef,
    cardHasTrait,
    cardName,
    checkDefeated,
    createEffect,
    damageEnemy,
    canDamageEnemy,
    enemyHealth,
    canPlayCardAsEffect,
    enemyCanBeDefeated,
    discoverClueAt,
    disengageEnemy,
    discardRandomFromHand,
    discardHandTo,
    drawCards,
    drawEncounter,
    effectiveTraits,
    investigatorTraits,
    investigatorHasTrait,
    engageEnemy,
    failedTestResolves,
    finishScenario,
    getHandSize,
    getMaxHealth,
    getStat,
    handSize,
    info,
    isWeaknessCard,
    leaveAsset,
    // P6（食梦者）：支援被击败判定（移动伤害后立刻判定；引擎侧已绑定好依赖）。
    checkAssetDefeated,
    // P6（食梦者 · 托尼的 .38）：从手牌免费打出（与 dispatch 同一入口）。
    doPlay,
    locName,
    // 2026-10-28：地点特性原语与地点帷幕临时修正（location-traits.js / locations.js）。
    locationTraits,
    newCardInstance,
    newPlayerAssetInstance,
    performTest,
    placeCluesOnLocation,
    playCost,
    playedEffect,
    randomValue,
    relocateEnemy,
    relocateInvestigator,
    removeCardByCode,
    removeOne,
    requestChoice,
    returnAssetToHand,
    searchTop,
    shuffle,
    tokenLabel,
    unique,
    // 第 122 轮（第 4 批收尾）：照明弹的搜索入场与杜克的移动目的地点需要这两个引擎入口。
    triggerReaction,
    investigatorMoveDestinations,
    doResign,
    doFightRaw,
    performImmediateAction,
    playCardFromDiscardForced,
    playCardFromOtherHandForced,
    resolveTekeliWeakness,
    resolveTekeliTop,
    returnTekeliFromDeck,
    // 第 5 步 P6：治疗恐惧的统一入口 / 资源寄存 / 取消记账（都要能开窗口）。
    healHorrorFrom,
    // P6 原语：治疗伤害的统一入口（与 healHorrorFrom 对称；威胁区 threatDamageSink 从那里承接）。
    healDamageFrom,
    // P6 原语：放逐玩家手牌的引擎唯一账本写点（state.exiled / exiledBySeat）。
    exilePlayerCard,
    resourceBank,
    hunchDeck,
    reactionWindow,
    noteCardCancelled,
    getMaxSanity,
    privateInfo,
    // 2026-10-25 第五轮修复 05186。
    registeredEntry,
    // 2026-10-25 第五轮：通用读点（敌人运行期修正 / 地点帷幕 / 显现作用域）。
    scenarioRuntime,
    scenarioBehavior,
    extendHealHorror,
  } = deps

  // 沉睡敌人（enemyRule.slumbering）对**玩家卡效果**的写入口守卫：来源未知（敌人阶段/剧本
  // 自动结算）照常，只有明确来自玩家卡的效果才拒绝。
  const slumberDeps = { entryOf: registeredEntry, isBlanked: deps.enemyTextBlanked }

  const doFight = (...args) => doFightRaw(...args)

  return {
    resolveEmptyUses: () => resolveEmptyUses(state, abilityApi(state, events), registeredEntry),
    distributeMythosEncounterDraw: seat => {
      if (state.phase !== 'mythos' || state.mythosEncounterReplacementRound === state.round) return false
      const investigators = aliveInvestigators(state)
      const cards = []
      while (cards.length < investigators.length) {
        if (!state.encounterDeck.length && state.encounterDiscard.length) {
          state.encounterDeck = shuffle(state.encounterDiscard.splice(0), () => randomValue(state))
        }
        if (!state.encounterDeck.length) break
        cards.push(state.encounterDeck.pop())
      }
      const assignments = []
      for (const [index, code] of cards.entries()) {
        const recipients = investigators.filter(inv => inv.seat === seat || !assignments.some(item => item.seat === inv.seat))
        const target = Number(requestChoice(state, { kind: 'investigator', source: 'distributeEncounters', seat,
          prompt: `查看第 ${index + 1} 张「${cardName(code)}」，选择由谁抽取。`,
          options: recipients.map(inv => ({ id: String(inv.seat), label: inv.name, cardCode: code })) }))
        assignments.push({ seat: target, code })
      }
      state.mythosEncounterReplacementRound = state.round
      const ordered = [...investigators].sort((a,b) =>
        (a.seat - state.campaign.leadSeat + state.numInvestigators) % state.numInvestigators
        - (b.seat - state.campaign.leadSeat + state.numInvestigators) % state.numInvestigators)
      for (const inv of ordered) for (const assigned of assignments.filter(item => item.seat === inv.seat)) {
        state.encounterDeck.push(assigned.code)
        drawEncounter(state, inv, events)
      }
      return true
    },
    attachPlayerCardToAsset: (code, asset, options = {}) => {
      const owner = state.investigators[options.ownerSeat ?? state.currentSeat]
      if (!owner || !asset) return null
      return attachCardTo(state, owner.seat, code, asset, options)
    },
    movePlayerAttachment: (source, destination, { draw = false, seat = source?.ownerSeat } = {}) => {
      const owner = state.investigators[seat]
      if (!owner || !source || !['hand', 'discard'].includes(destination) || source.assetReference || source.encounterAttached) return false
      const zones = [state.playerLocationAttachments, ...state.locations.map(location => location.attachments),
        ...state.enemies.map(enemy => enemy.attachments),
        ...state.investigators.flatMap(inv => [inv.attachments, ...inv.assets.map(asset => asset.attachments)])]
      const matches = card => card === source || (source.id != null && card.id === source.id)
      const zone = zones.find(cards => cards?.some(matches))
      const index = zone?.findIndex(matches) ?? -1
      if (index < 0) return false
      zone.splice(index, 1)
      if (destination === 'discard') discardPlayerCards(state, owner, source.originalCode || source.code)
      else if (draw) {
        owner.deck.push(source.originalCode || source.code)
        for (const message of drawCards(state, owner, 1, events)) info(state, events, message)
      } else putInHand(state, owner, source.originalCode || source.code)
      return true
    },
    spendPlayerLocationAttachmentUses: (attachment, amount = 1) => {
      if (!state.playerLocationAttachments?.includes(attachment) || !Number.isSafeInteger(amount)
        || amount <= 0 || attachment.uses < amount) return false
      attachment.uses -= amount
      return true
    },
    placePlayerLocationAttachment: (seat, code, locationId, fields = {}) => {
      const location = state.locations.find(card => card.id === locationId)
      if (!location || !state.investigators[seat]) return null
      const attachment = attachCardTo(state, seat, code, location, { location: locationId, ...fields })
      location.attachments = location.attachments.filter(card => card !== attachment)
      ;(state.playerLocationAttachments ||= []).push(attachment)
      return attachment
    },
    discardPlayerAttachment: source => abilityApi(state, events).movePlayerAttachment(source, 'discard'),
    cancelAssignedHarm: (context, kind, amount, seat = state._resolvingSeat ?? context?.seat) => {
      const cancelled = cancelAssignedHarm(context, kind, amount)
      if (cancelled) noteCardCancelled(reactionWindow, state, events, { seat, what: 'harm' })
      return cancelled
    },
    returnLocationAttachmentToHand: source => abilityApi(state, events).movePlayerAttachment(source, 'hand'),
    attachDepartingAsset: (host, context, { facedown = false } = {}) => {
      const owner = state.investigators[context?.seat]
      const asset = context?.asset
      if (!owner?.assets.includes(host) || context.when !== 'assetLeavesPlay' || context.reason !== 'discard'
        || !asset || asset.removedFromGame || asset.returnedToHand || host.attachments?.some(card => card.facedown)) return false
      const attachment = attachCardTo(state, asset.ownerSeat ?? owner.seat, asset.originalCode || asset.code, host, { facedown })
      asset.returnedToHand = true
      return attachment
    },
    deferPlayedEventReturn: (context, seat) => {
      const owner = state.investigators[seat]
      const card = context?.discardedEvent
      if (context?.when !== 'eventPlayed' || context.seat !== seat || !card || owner?.discard[card.index] !== card.code) return false
      ;(owner.deferredEventReturns ||= []).push({ ...card })
      return true
    },
    returnPlayedEventAtEndOfTurn: context => {
      if (!context?.cardId) return false
      context.returnAtEndOfTurn = true
      return true
    },
    availableUses: card => availableUseCost(state, card, registeredEntry),
    spendUses: (card, amount = 1, { allowSubstitution = false } = {}) => {
      const inv = state.investigators.find(owner => owner.assets.includes(card))
      if (!inv || !Number.isSafeInteger(amount) || amount < 1) return false
      if (allowSubstitution || ['charge', 'charges'].includes(card.usesType)) {
        if (!payUseCost(state, inv.seat, card, amount, registeredEntry, spec => requestChoice(state, spec))) return false
      } else {
        if ((card.uses || 0) < amount) return false
        card.uses -= amount
      }
      afterUsesSpent(state, inv, card, amount, events, deps)
      resolveEmptyUses(state, abilityApi(state, events), registeredEntry)
      return true
    },
    isResolvingAction: () => state._resolvingAction === true,
    ignoreLocationTrigger: (locationId, label) => ignoreLocationTrigger(state, locationId, requestChoice, label),
    cancelCardPlay: (context, options = {}) => {
      if (context?.when !== 'beforePlayAttempt') return false
      context.cancelled = true
      if (options.forbidSameNameUntilRoundEnd) {
        const inv = state.investigators[context.seat]
        inv.forbiddenPlayNames = inv.forbiddenPlayNames?.round === state.round ? inv.forbiddenPlayNames : { round: state.round, names: [] }
        const name = cardDef(context.cardCode)?.name || context.cardCode
        if (!inv.forbiddenPlayNames.names.includes(name)) inv.forbiddenPlayNames.names.push(name)
      }
      return true
    },
    info: text => info(state, events, text),
    publicInfo: text => info(state, events, text, null, { public: true }),
    // 「撤退」类事件/能力的统一入口（02151 “我要走了！”）。
    resign: seat => doResign(state, seat, events),
    random: () => randomValue(state),
    scenario: scenarioRuntime(state, events),
    resolveEnemyPhaseOf: (enemy, options) => scenarioRuntime(state, events).resolveEnemyPhaseOf(enemy, options),
    spawnRandomEnemyBeneath: enemy => scenarioRuntime(state, events).spawnRandomEnemyBeneath(enemy),
    resolveTekeliWeakness: (seat, code, options) => resolveTekeliWeakness(state, seat, code, events, options),
    resolveTekeliTop: (seat, options) => resolveTekeliTop(state, seat, events, options),
    returnTekeliFromDeck: (seat, count, options) => returnTekeliFromDeck(state, seat, count, options),
    treatTokensDuringNextAssetAttack: (seat, rule) => {
      const inv = state.investigators[seat]
      if (!inv || !rule?.traits?.length || !rule.tokens?.length) return false
      inv.nextAssetAttackTokenTreatment = { turn: state.turnSerial, traits: [...rule.traits], tokens: [...rule.tokens], as: rule.as }
      return true
    },
    revealTopForSharedPlay: seat => revealTopForSharedPlay(state, seat),
    nameDrawPrediction: (seat, context, options) => nameDrawPrediction(state, state.investigators[seat], context, options),
    addTestClueBonus: (amount = 1) => {
      if (!state.skillTest || !Number.isSafeInteger(amount) || amount < 1) return false
      state.skillTest.additionalClues = (state.skillTest.additionalClues || 0) + amount
      return true
    },
    addTekeliResolution: (context = state._reaction) => {
      if (context?.when !== 'tekeliWouldResolve') return false
      context.extraResolutions = (context.extraResolutions || 0) + 1
      return true
    },
    // 剧本标记（state.scenarioFlags）的读写：卡文件不直接写 state（审计 R1），统一走这里。
    scenarioFlag: key => state.scenarioFlags?.[key] ?? null,
    setScenarioFlag: (key, value = true) => {
      state.scenarioFlags ||= {}
      if (value === undefined || value === null) delete state.scenarioFlags[key]
      else state.scenarioFlags[key] = value
      return state.scenarioFlags[key] ?? null
    },
    choice: options => requestChoice(state, options),
    replaceChaosToken: (context, token) => {
      const seat = state._resolvingSeat ?? context?.seat
      if (context?.when !== 'tokenReveal' || typeof token !== 'string'
        || !canChangeChaosToken(state, seat, context.token)) return false
      context.replacementToken = token
      context.replacingSeat = seat
      return true
    },
    // 兼容别名（2026-10-28 收口）：遭遇侧内容历史上用 `choose`，玩家侧用 `choice`。
    // 两者最终都落到同一个 requestChoice；canonical 名字是 `choice`，新卡只用 `choice`。
    choose: options => requestChoice(state, options),
    damage: (seat, amount) => applyDamage(state, state.investigators[seat], amount, events),
    controlledAssetFirstDamage: (seat, amount) => scenarioRuntime(state, events).controlledAssetFirstDamage(seat, amount),
    horror: (seat, amount) => applyHorror(state, state.investigators[seat], amount, events),
    directDamage: (seat, amount) => applyDamage(state, state.investigators[seat], amount, events, true),
    directHorror: (seat, amount) => applyHorror(state, state.investigators[seat], amount, events, true),
    healDamage: (seat, amount, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv) return 0
      // P6 原语：伤害治疗统一走 harm-threat#healDamageFrom，威胁区声明 threatDamageSink 的
      // 条目（08130/08131）可以「如同调查员身上的 1 点伤害」先承接治疗，归零时自动弃卡。
      // 旧 api.healDamage 不写日志，这里默认 log:false 保持既有对局/回放逐字不变；
      // 威胁区承接（沉静/弱点类）仍按原语在 sink 分支给出自己的日志。
      const healed = healDamageFrom(state, inv, amount, events, { log: false, ...options })
      return healed
    },
    // 第 5 步 P6：治疗恐惧走统一入口（治疗支援时 owner 是控制者），
    // 这样「在你的卡牌效果治愈恐惧后」的反应有一个事后窗口，且「理性思考」的承接规则只有一处。
    healHorror: (seat, amount, options = {}) => {
      const inv = state.investigators[seat]
      if (inv) healHorrorFrom(state, inv, amount, events, options)
    },
    gainResources: (seat, amount) => {
      const inv = state.investigators[seat]
      // 第 5 步 P6：卡牌效果获得的资源可能被「家族遗产」寄存（resourceBank 规则）。
      if (inv) resourceBank.gainResource(state, inv, amount, events)
    },
    // 2026-10-25 第七轮修复 05003/05011：资源寄存 v2 读写点。
    bankResources: (seat, amount) => {
      const inv = state.investigators[seat]
      return inv ? resourceBank.bankResources(state, inv, amount, events) : 0
    },
    // P7 TDC 11756a「好钱」：把资源放在卡上（卡级 resources 计数；任务卡结束判定读同一字段）。
    moveControlledAsset: (asset, locationId) => {
      const valid = state.investigators.some(inv => inv.assets.includes(asset))
        && state.locations.some(location => location.id === locationId)
      if (!valid) return false
      asset.location = locationId
      return true
    },
    configureControlledAsset: (asset, { health, soakDamageAtLocation } = {}) => {
      if (!state.investigators.some(inv => inv.assets.includes(asset))) return false
      if (Number.isSafeInteger(health) && health > 0) asset.customHealth = health
      if (soakDamageAtLocation) asset.soakDamageAtLocation = true
      return true
    },
    useControlledAssetAction: (asset, kind, maximum = 1) => {
      const controller = state.investigators[state.currentSeat]
      if (!controller?.assets.includes(asset) || state.phase !== 'investigation' || controller.turnEnded) return false
      const kinds = asset.ownTurnActions?.turn === state.turnSerial ? asset.ownTurnActions?.kinds || [] : []
      if (kinds.includes(kind) || kinds.length >= maximum) return false
      asset.ownTurnActions = { turn: state.turnSerial, kinds: [...kinds, kind] }
      return true
    },
    withInvestigatorAtLocation: (seat, locationId, resolve) => {
      const inv = state.investigators[seat]
      if (!inv || !state.locations.some(location => location.id === locationId) || typeof resolve !== 'function') return null
      const previous = inv.location
      inv.location = locationId
      try {
        return resolve()
      } finally {
        if (inv.location === locationId) inv.location = previous
      }
    },
    moveResourcesToAsset: (seat, asset, amount) => {
      const owner = state.investigators[seat]
      if (!owner?.assets.includes(asset) || !Number.isSafeInteger(amount) || amount <= 0 || owner.resources < amount) return 0
      owner.resources -= amount
      asset.resources = (asset.resources || 0) + amount
      return amount
    },
    placeResourceOnCard: (card, amount = 1) => {
      if (!card || !Number.isFinite(amount) || amount <= 0) return card?.resources || 0
      card.resources = (card.resources || 0) + Math.trunc(amount)
      return card.resources
    },
    resourcesOnCard: card => Math.max(0, Number(card?.resources) || 0),
    bankedResources: target => {
      const inv = Number.isInteger(target) ? state.investigators[target]
        : (target?.seat != null ? state.investigators[target.seat] : target)
      return inv ? resourceBank.bankedOf(inv) : 0
    },
    withdrawBanked: (seat, amount) => {
      const inv = state.investigators[seat]
      return inv ? resourceBank.withdrawBanked(state, inv, amount, events) : 0
    },
    spendBanked: (seat, amount) => {
      const inv = state.investigators[seat]
      return inv ? resourceBank.spendBanked(state, inv, amount, events) : 0
    },
    availableResources: target => {
      const inv = Number.isInteger(target) ? state.investigators[target]
        : (target?.seat != null ? state.investigators[target.seat] : target)
      return availableResources(inv)
    },
    spendResources: (seat, amount) => {
      const inv = state.investigators[seat]
      return inv ? resourceBank.spendResources(state, inv, amount, events) : 0
    },
    // 第 5 步 P6：资源寄存的两条卡面读写点（家族遗产）。
    resourceBank: {
      bankedOf: inv => resourceBank.bankedOf(inv),
      withdraw: inv => resourceBank.withdrawAll(state, inv, events),
    },
    // 2026-10-25：卡面描述子可读的神智上限（05114「剩余神智值」按修正后上限计算）。
    maxSanity: seat => {
      const inv = state.investigators[seat]
      return inv ? getMaxSanity(inv) : 0
    },
    // 2026-10-25：05319「查看另一位调查员手牌」的私密投影（只对该座位可见，不进公开日志）。
    privateInfo: (seat, text, presentation = null) => privateInfo(state, events, seat, text, presentation),
    // 第 5 步 P6：直觉牌库的两条卡面读写点（乔·戴蒙德的旧印）。
    hunchDeck: {
      insightsInDiscard: inv => hunchDeck.insightsInDiscard(inv),
      moveToBottom: (inv, code) => hunchDeck.moveToBottom(state, inv, code, events),
    },
    loseResources: (seat, amount) => {
      const inv = state.investigators[seat]
      if (!inv || !(amount > 0)) return 0
      return applyResourceLoss(state, inv, amount, { reactionWindow, events, info })
    },
    // 2026-10-25：05280 的「失去行动」面向。卡面把「弃手牌/失资源/失行动/受伤/受恐惧」
    // 统一成同一个替换效果；窗口名与 what 字段供条目按面向分派。
    loseActions: (seat, amount) => {
      const inv = state.investigators[seat]
      if (!inv || !(amount > 0)) return 0
      const context = reactionWindow(state, 'wouldLoseActions', {
        when: 'wouldLoseActions', seat: inv.seat, amount, what: 'actions', location: inv.location,
        // 来源判定统一走 reaction-source.js（遭遇卡/敌人攻击/其它）；「否定存在」按这个字段决定是否可打出。
        source: reactionSource(state),
        prompt: `${inv.name} 将要失去 ${amount} 个行动`,
      }, events)
      if (context.cancelled) {
        info(state, events, `🛡️ ${inv.name} 忽略了失去行动的效果。`)
        return 0
      }
      const lost = Math.min(inv.actionsLeft || 0, amount)
      inv.actionsLeft = Math.max(0, (inv.actionsLeft || 0) - lost)
      return lost
    },
    canGainResources: seat => {
      const inv = state.investigators[seat]
      return !!inv && !inv.defeated && !inv.resigned && !capabilityBlocked(state, inv, 'gainResources')
        && scenarioBehavior(state).canGainResources?.(state, inv) !== false
    },
    canDrawCards: seat => {
      const inv = state.investigators[seat]
      return !!inv && !inv.storyInvestigator && !inv.defeated && !inv.resigned
        && !capabilityBlocked(state, inv, 'drawCards') && (inv.deck.length > 0 || (!discardLocked(state, inv) && inv.discard.length > 0))
    },
    drawCards: (seat, amount, options) => drawCards(state, state.investigators[seat], amount, events, options),
    checkHandSizeNow: seat => {
      const inv = state.investigators[seat]
      if (inv && !inv.defeated && !inv.resigned) discardHandTo(state, inv,
        () => Math.max(0, getHandSize(state, inv) - (scenarioBehavior(state).handSizePenalty?.(state, inv) || 0)), events)
    },
    // Phase 5（5c-18）：抽牌并把引擎的抽牌日志写进事件流。
    // 「扒手」这类旧 handler 自己遍历 drawCards 的返回值打日志，走 api.drawCards 会丢掉
    // 「抽取了 1 张牌」这行——它进 state.log 也进重放指纹，因此需要一个同源的带日志版本。
    drawCardsLogged: (seat, amount, options) => {
      const texts = drawCards(state, state.investigators[seat], amount, events, options)
      for (const text of texts) info(state, events, text)
      return texts.length
    },
    discardHandCardsAsCost: (seat, cards) => {
      const inv = state.investigators[seat]
      if (!inv || !cards.length || new Set(cards.map(card => card.index)).size !== cards.length) return false
      const allowed = discardableHandCards(inv)
      if (!cards.every(({ index, code }) => allowed.some(card => card.index === index && card.code === code))) return false
      for (const { index } of [...cards].sort((a, b) => b.index - a.index)) spliceHand(inv, index, 1)
      for (const { code } of cards) discardPlayerCards(state, inv, code)
      for (const { code } of cards) afterHandDiscard(state, inv, code, events, reactionWindow, cardName, { deferBatch: true })
      afterHandDiscardBatch(state, inv, cards.map(card => card.code), events, reactionWindow)
      return true
    },
    discardFromHand: (seat, code) => {
      const inv = state.investigators[seat]
      const index = inv?.hand.indexOf(code)
      if (index == null || index < 0) return false
      spliceHand(inv, index, 1)
      if (discardPlayerCardWithWindow(state, inv, code, 'hand', events, reactionWindow)) {
        afterHandDiscard(state, inv, code, events, reactionWindow, cardName)
      } else afterHandEmptied(state, inv, events, reactionWindow)
      return true
    },
    chooseOptionalHandDiscard: (seat, source, { required = false } = {}) => {
      const inv = state.investigators[seat]
      const cards = inv ? discardableHandCards(inv) : []
      if (!cards.length) return false
      const picked = requestChoice(state, { kind: 'card', source, seat, prompt: required ? '选择要弃掉的 1 张手牌。' : '你可以选择弃掉 1 张手牌。',
        options: [...(required ? [] : [{ id: 'skip', label: '不弃掉' }]), ...cards.map(({ code, index }) =>
          ({ id: String(index), label: cardName(code), cardCode: code }))] })
      const card = cards.find(({ index }) => String(index) === picked)
      return card ? discardOneHandCardAsCost(state, inv, card.index, card.code, events, {
        discardableHandCards, discardPlayerCards, afterHandDiscard, reactionWindow, cardName,
      }) : false
    },
    // 2026-10-25：05152「所附属支援被弃掉后：把该支援与其升级附属返回各自所有者手牌」。
    // 标记 returnedToHand 让后续弃牌守卫跳过；升级（attachments）一并返回。
    returnAssetAndAttachmentsToHand: (seat, asset, options = {}) => {
      const controller = state.investigators[seat]
      if (!controller || !asset) return false
      // 2026-10-25 第六轮修复 05152：options 支持 onlyUpgrades（只返回 [[Upgrade]] 附属）、
      // byOwnerSeat（各归其所有者手牌，而不是全部给控制器）。
      // 2026-11-08 08102：includeAttachments:false 只返回本体（印刷「将该支援返回其拥有者手中」，
      // 升级附属仍按规则留在弃牌堆），与 onlyUpgrades 正交。
      const label = cardName(asset.code)
      const targets = []
      const mainOwner = options.byOwnerSeat && Number.isInteger(asset.ownerSeat)
        ? (state.investigators[asset.ownerSeat] || controller) : controller
      targets.push({ code: asset.code, owner: mainOwner })
      for (const attachment of options.includeAttachments === false ? [] : asset.attachments || []) {
        if (!attachment?.code) continue
        const traits = cardDef(attachment.code)?.traits || []
        if (options.onlyUpgrades && !traits.some(trait => String(trait).toLowerCase() === 'upgrade')) continue
        const owner = options.byOwnerSeat && Number.isInteger(attachment.ownerSeat)
          ? (state.investigators[attachment.ownerSeat] || controller) : controller
        targets.push({ code: attachment.code, owner, attachment })
      }
      for (const { code, owner, attachment } of targets) {
        // 标记 returnedToHand：宿主离场流程会在 assetLeavesPlay 窗口之后才弃置未返回的附属，
        // 该标记让它们不再进弃牌堆（旧实现先弃置后返回，造成同一张卡两手/弃牌堆重复）。
        if (attachment) attachment.returnedToHand = true
        if (owner && !(owner.hand || []).includes(code)) putInHand(state, owner, code)
      }
      if (options.includeAttachments !== false) asset.attachments = []
      asset.returnedToHand = true
      const countText = targets.length > 1 ? `及其 ${targets.length - 1} 张附属` : ''
      info(state, events, `♻️ ${controller.name} 把「${label}」${countText}返回手牌。`)
      return true
    },
    // 2026-10-25 第七轮修复 05021：把能力来源卡从当前区域移入其所有者弃牌堆（assets/attachments/threat）。
    discardSelf: (code = null) => {
      const targetCode = code || state._resolvingCardCode
      if (!targetCode) return false
      for (const owner of state.investigators || []) {
        const asset = (owner.assets || []).find(item => item.code === targetCode)
        if (asset) {
          leaveAsset(state, owner, asset, events)
          if (!asset.returnedToHand && !asset.removedFromGame) owner.discard.push(asset.code)
          info(state, events, `「${cardName(targetCode)}」被弃掉。`)
          return true
        }
      }
      for (const owner of state.investigators || []) {
        const attachments = owner.attachments || []
        const index = attachments.findIndex(item => item.code === targetCode)
        if (index < 0) continue
        const [attachment] = attachments.splice(index, 1)
        const discardOwner = state.investigators[Number.isInteger(attachment.ownerSeat) ? attachment.ownerSeat : owner.seat] || owner
        discardPlayerCards(state, discardOwner, targetCode)
        info(state, events, `「${cardName(targetCode)}」被弃掉。`)
        return true
      }
      for (const owner of state.investigators || []) {
        const index = (owner.threat || []).findIndex(item => item.code === targetCode)
        if (index < 0) continue
        owner.threat.splice(index, 1)
        discardPlayerCards(state, owner, targetCode)
        info(state, events, `「${cardName(targetCode)}」被弃掉。`)
        return true
      }
      return false
    },
    // 2026-10-25 第七轮修复 05235：强制从弃牌堆打出事件（结算后可从游戏移除）。
    playCardFromDiscard: (seat, code, options = {}) =>
      playCardFromDiscardForced(state, seat, code, events, options),
    // 第三个参数用于「发现任意地点的线索」（02224）：判定仍按目标地点走剧情的 canDiscoverClues。
    discoverClue: (seat, amount = 1, locationId = null, { investigation = false } = {}) =>
      discoverClueAt(state, state.investigators[seat], amount, events, { locationId: locationId ?? undefined, investigation }),
    canDiscoverClueAt: (seat, locationId, opts) =>
      canDiscoverClueAt(state, state.investigators[seat], state.locations.find(loc => loc.id === locationId), opts),
    parleyForbidden: (seat, enemy) => parleyForbidden(state, state.investigators[seat], enemy),
    capabilityBlocked: (seat, kind) => capabilityBlocked(state, state.investigators[seat], kind),
    entityRuleActive: (entity, target) => entityRuleActive(state, entity, target),
    enemyHealth: enemy => enemyHealth(state, enemy),
    transferResources: (fromSeat, toSeat, amount) => {
      const from = state.investigators[fromSeat], to = state.investigators[toSeat]
      if (!from || !to || !Number.isSafeInteger(amount) || amount < 0 || amount > from.resources) return false
      if (from !== to) { from.resources -= amount; to.resources += amount }
      return amount
    },
    placeClues: (seat, amount = 1) => placeCluesOnLocation(state, state.investigators[seat], amount, events),
    // 05016「我不会再逃了！」：本回合躲避成功可改为造成伤害（读点 combat.js 的 evadeDamageInsteadRound）。
    evadeDamageInstead: seat => {
      const inv = state.investigators[seat]
      if (!inv) return false
      inv.evadeDamageInsteadRound = state.round
      return true
    },
    // 05049 佩妮：下个回合额外一次行动（读点 beginInvestigationPhase 的 inv.extraActionNextTurn）。
    grantExtraActionNextTurn: (seat, count = 1) => {
      const inv = state.investigators[seat]
      if (!inv || !Number.isSafeInteger(count) || count < 1) return false
      inv.extraActionNextTurn = count === 1 && !Number.isInteger(inv.extraActionNextTurn)
        ? true : (Number(inv.extraActionNextTurn) || 0) + count
      return true
    },
    // 05010 悬案：fromHunch 通道打出后清掉直觉牌库揭示标记（读点 hunch-deck 的 returnHunchCard）。
    clearHunchRevealed: seat => {
      const inv = state.investigators[seat]
      if (!inv) return false
      inv.hunchRevealed = null
      return true
    },
    // 05015 可怕的秘密：弱点结算后洗回牌库（deck-ops.js 按 shuffleWeaknessAfterResolution 读点）。
    scheduleWeaknessShuffle: (seat, code) => {
      const inv = state.investigators[seat]
      if (!inv || !code) return false
      inv.shuffleWeaknessAfterResolution = String(code)
      return true
    },
    // 04195 暴露弱点：本阶段下一次对该敌人的攻击攻击值视为 0（combat.js 读点）。
    exposeEnemyWeakness: enemy => {
      if (!enemy) return false
      enemy.exposeWeakness = { round: state.round, phase: state.phase }
      return true
    },
    // 05018 神秘乐曲：本阶段密谋不能因毁灭阈值推进（act-agenda.js 读点）。
    lockAgendaDoomThisPhase: () => {
      state.agendaDoomLock = { round: state.round, phase: state.phase }
      return true
    },
    // 04010 走私货物：本次打出的卡结算后洗回牌库（actions.js 的 _playDisposal 读点）。
    shufflePlayedCardBack: () => {
      state._playDisposal = 'shuffleBack'
      return true
    },
    // 05004 黛安娜：取消效果的那张卡在本次结算结束后压到她底下（reveal.js 的 flushDeferredBeneath 读点）。
    deferCardBeneath: (seat, code, options = {}) => {
      if (!code) return false
      state.deferredBeneath = [...(state.deferredBeneath || []), {
        seat, code, log: options.log !== false,
      }]
      return true
    },
    // 03038 藏身地点：已在场的非精英敌人立即获得藏身地点提供的冷漠（敌人移动/入场时由引擎重算）。
    grantHidingSpotAloof: enemy => {
      if (!enemy || enemy.elite) return false
      enemy.hidingSpotAloof = true
      enemy.aloof = true
      return true
    },
    clearEnemyAloof: enemy => {
      if (!enemy) return false
      enemy.aloof = false
      return true
    },
    moveInvestigator: (seat, locationId, options) => relocateInvestigator(state, seat, locationId, events, null, options),
    damageEnemy: (enemy, amount, seat, source = null) => damageEnemy(state, enemy, amount, seat, events, source),
    // 敌人自愈（狼人德鲁这类「攻击时治愈 1 点伤害」）。只改实例，不触发击败/胜利结算。
    healEnemy: (enemy, amount = 1) => {
      const target = typeof enemy === 'string' ? state.enemies.find(item => item.id === enemy) : enemy
      if (!target) return 0
      const before = Number(target.damageTaken) || 0
      const heal = Math.max(0, Number(amount) || 0)
      target.damageTaken = Math.max(0, before - heal - (before > 0 && heal > 0 ? consumeHarmBonus(state, target, 'heal') : 0))
      const healed = before - target.damageTaken
      // P7 TDC 11727：治疗/离场后重算持续关键词的章节钩子。
      if (healed > 0) scenarioBehavior(state).enemyHealed?.(state, target, healed, scenarioRuntime(state, events))
      return healed
    },
    canMoveEnemyTo: (enemy, locationId) => !enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      && canRelocateEnemy(state, enemy, locationId),
    moveEnemy: (enemy, locationId, options) => enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      ? false : relocateEnemy(state, enemy, locationId, events, options),
    engage: (enemy, seat) => enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      ? false : engageEnemy(state, enemy, seat, events),
    canMoveTo: (seat, id) => canMoveTo(state, seat, id),
    canDamageEnemy: (enemy, seat, source = null) => canDamageEnemy(state, typeof enemy === 'string' ? state.enemies.find(e => e.id === enemy) : enemy, seat, source),
    discardableHandCards: seat => state.investigators[seat] ? discardableHandCards(state.investigators[seat]) : [],
    canDefeatEnemy: (enemy, seat, source = null) => enemyCanBeDefeated(state, typeof enemy === 'string' ? state.enemies.find(e => e.id === enemy) : enemy, source, seat),
    canAutoEvade: (enemy, seat) => canAutoEvade(state, typeof enemy === 'string' ? state.enemies.find(item => item.id === enemy) : enemy, seat),
    autoEvade: enemy => enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      ? false : autoEvadeEnemy(state, enemy, events),
    autoEvadeEnemy: enemy => enemyPlayerEffectBlocked(state, enemy, slumberDeps) ? false : autoEvadeEnemy(state, typeof enemy === 'string'
      ? state.enemies.find(item => item.id === enemy) : enemy, events),
    transferAssetControl: (asset, targetSeat) => {
      const owner = state.investigators.find(inv => inv.assets.includes(asset))
      const target = state.investigators[targetSeat]
      if (!owner || !target || owner === target || target.defeated || target.resigned) return false
      owner.assets.splice(owner.assets.indexOf(asset), 1)
      target.assets.push(asset)
      for (const enemy of state.enemies) {
        if (enemy.attachedToAssetId === asset.id) enemy.location = target.location
      }
      return true
    },
    setLocationFlag: (id, flag, value) => {
      const location = state.locations.find(location => location.id === id)
      if (!location) return false
      setLocationFlag(state, id, flag, value)
      if (flag === 'brazier') location.litBrazier = Boolean(value)
      return true
    },
    exhaust: card => {
      if (state.enemies.includes(card)) return scenarioRuntime(state, events).exhaustEnemy(card)
      if (!card || card.exhausted) return
      card.exhausted = true
      // 2026-11-13 P1-6（09019 邦妮）：任何来源横置一张支援都要开 assetExhausted 窗口。
      // 此前唯一派发点是旧 DSL 支援自身 cost.exhaust，`api.exhaust` 与能力支付都不派发。
      const owner = (state.investigators || []).find(inv => (inv.assets || []).includes(card))
      if (!owner) return
      reactionWindow(state, 'assetExhausted', {
        when: 'assetExhausted', seat: owner.seat, assetId: card.id, assetCode: card.code,
        location: owner.location, prompt: `「${cardName(card.code)}」被横置后`,
      }, events, { allowNested: true })
    },
    ready: card => {
      if (state.enemies.includes(card)) return scenarioRuntime(state, events).readyEnemy(card)
      if (card && !attachmentPreventsReady(state, card)) card.exhausted = false
    },
    // 移除一张场上卡上的全部/指定数量毁灭标记（月光仪式这类卡用）。
    setAssetDoom: (card, amount = 0) => setCardDoom(state, card, amount),
    removeDoomFromCard: (card, amount) => removeDoomFromCard(state, card, amount),
    addUses: (card, amount) => {
      if (!card) return
      const old = card.uses || 0
      card.uses = Math.max(0, old + amount)
      // 2026-10-25 第五轮修复 05186：条目声明「花费充能/弹药时获得等量资源」。
      if (amount < 0 && registeredEntry(card.code)?.spentUsesGainResources === true) {
        const owner = state.investigators.find(inv => (inv.assets || []).includes(card) || (inv.threat || []).includes(card))
        if (owner) {
          resourceBank.gainResource(state, owner, -amount, events)
          info(state, events, `「${cardName(card.code)}」花费 ${-amount} 个标记：${owner.name} 获得 ${-amount} 资源。`)
        }
      }
      resolveEmptyUses(state, abilityApi(state, events), registeredEntry)
    },
    // 2026-10-25 第五轮修复（05281）：把某项技能的基础值临时设为 value（until: 'endOfRound'|'endOfTurn'|'endOfPhase'）。
    setBaseSkillValue: (seat, skill, value, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv || !Object.hasOwn(SKILL_NAMES, skill)) return null
      inv.statOverrides ||= {}
      inv.statOverrides[skill] ||= []
      const entry = { value: Number(value) || 0 }
      if (options.until === 'endOfRound') entry.round = state.round
      else if (options.until === 'endOfTurn') entry.turnSerial = state.turnSerial
      else if (options.until === 'endOfPhase') { entry.round = state.round; entry.phase = state.phase }
      inv.statOverrides[skill].push(entry)
      return entry
    },
    addDoom: (amount = 1) => addDoom(state, amount, events),
    // 2026-10-25 第七轮修复 05158：调查中把目标改到连接地点（可选新/原隐藏值）。
    retargetInvestigation: (locationId, options = {}) => {
      const frame = investigationFrameRef()
      const test = state.skillTest
      if (!frame || !test) return null
      const inv = state.investigators[test.seat]
      const original = state.locations.find(loc => loc.id === frame.locationId)
      const target = state.locations.find(loc => loc.id === locationId)
      if (!target || !original || !target.revealed) return null
      if (!options.anyRevealed && !(original.connections || []).includes(locationId)) return null
      const shroudValue = options.shroud === 'original'
        ? (Number(test.difficulty) || 0)
        : (scenarioRuntime(state, events).locationShroud(locationId) ?? (target.shroud + (target.shroudMod || 0)))
      frame.retarget = { locationId, shroudValue }
      test.difficulty = shroudValue
      if (options.anyRevealed) test.retargetDifficulty = true
      info(state, events, `🔎 ${inv?.name || '调查员'} 改为在「${target.name}」调查（隐藏值 ${shroudValue}）。`)
      return { locationId, shroudValue }
    },
    replaceInvestigationClue: () => {
      const frame = investigationFrameRef()
      if (!(frame?.replaceableClues > 0)) return false
      frame.replaceableClues--
      frame.replacedClues = (frame.replacedClues || 0) + 1
      return true
    },
    // 2026-10-25 第七轮修复 05322：把本次调查变成「原地点 + 所选地点」双地点调查（≤2 连接、已揭示）。
    chooseDualInvestigation: (locationId, options = {}) => {
      const frame = investigationFrameRef()
      const test = state.skillTest
      if (!frame || !test) return null
      const original = state.locations.find(loc => loc.id === frame.locationId)
      const target = state.locations.find(loc => loc.id === locationId)
      if (!target || !original || !target.revealed) return null
      let distance = Infinity
      {
        let frontier = [original.id]
        const seen = new Set(frontier)
        for (let depth = 1; depth <= 3 && distance === Infinity; depth++) {
          const next = []
          for (const id of frontier) {
            const loc = state.locations.find(l => l.id === id)
            for (const conn of loc?.connections || []) {
              if (seen.has(conn)) continue
              seen.add(conn)
              if (conn === locationId) { distance = depth; break }
              next.push(conn)
            }
            if (distance !== Infinity) break
          }
          frontier = next
        }
      }
      if (distance > 2) return null
      const shroudValue = options.shroud === 'original'
        ? (Number(test.difficulty) || 0)
        : (scenarioRuntime(state, events).locationShroud(locationId) ?? (target.shroud + (target.shroudMod || 0)))
      frame.dual = { locationId, shroudValue }
      test.difficulty = shroudValue
      info(state, events, `🔎 ${state.investigators[test.seat]?.name || '调查员'} 同时在「${target.name}」调查（使用隐藏值 ${shroudValue}）。`)
      return { locationId, shroudValue }
    },
    // 2026-10-25 第七轮修复 05033：本次符号效果「取消某个候选 / 让某个候选再结算一次」。
    setSymbolEffect: (effect = null) => {
      if (!state.skillTest) return null
      state.skillTest.symbolEffect = effect || null
      return state.skillTest.symbolEffect
    },
    symbolEffect: () => state.skillTest?.symbolEffect || null,
    // 2026-10-25 第七轮修复 05319：看另一名调查员手牌后，从其手牌打出一张（由本调查员控制/付费）。
    playCardFromOtherHand: (fromSeat, code) =>
      playCardFromOtherHandForced(state, state.currentSeat, fromSeat, code, events),
    // 2026-10-25 第七轮修复 05320：把刚打出的事件「再次打出」（从实际落点取出、完整付费/窗口/目标）。
    replayEventAsHand: (seat, code) =>
      playCardFromDiscardForced(state, Number.isInteger(seat) ? seat : state.currentSeat, code, events, { exileAfter: false }),
    // 批次 3（12052 / 60465）：事件把某张支援放进场后，标记它在轮末返回手牌/洗回牌库。
    markAssetRoundEndReturn: (asset, mode = 'hand') => {
      if (!asset) return false
      if (mode === 'deck') asset.shuffleIntoDeckAtRoundEnd = true
      else asset.returnToHandAtRoundEnd = true
      return true
    },
    // 批次 3（60253）：威胁区卡上的数字恐惧标记（实例 counters 字段）。
    addThreatFear: (card, amount = 1) => {
      if (!card) return 0
      const current = Number.isFinite(card.counters) ? Math.max(0, card.counters) : 0
      card.counters = current + (Number(amount) || 0)
      return card.counters
    },
    threatFear: card => Number(card?.counters) || 0,
    // 批次 3（60472/60473）：把 enemyAttack 窗口的这次攻击重定向给另一名调查员。
    redirectEnemyAttack: (context, seat) => {
      if (!context || context.when !== 'enemyAttack' || context.redirectToSeat != null) return false
      const target = state.investigators[seat]
      if (!target || target.defeated || target.resigned || seat === context.seat) return false
      context.redirectToSeat = seat
      return true
    },
    // 批次 3（60552）：在 beforePlayCost 窗口把本次事件改为在连接地点结算。
    playEventAsIfAtLocation: (context, locationId) => {
      if (!context || context.when !== 'beforePlayCost' || context.cardType !== 'event') return false
      const inv = state.investigators[context.seat]
      const here = inv && state.locations.find(location => location.id === inv.location)
      if (!here || !locationId || !here.connections?.includes(locationId)) return false
      context.playAsIfLocation = locationId
      return true
    },
    // 批次 3（60253）：把当前 discoverClue 窗口改为「替换本次发现」。
    replaceClueDiscovery: () => {
      state._clueDiscoveryReplaced = true
      return true
    },
    // 批次 3（60567）：搜索遭遇牌库/弃牌堆，找出一张匹配的遭遇卡（可生成并与调查员交战）。
    searchEncounterDeck: spec => scenarioRuntime(state, events).searchEncounterCard(spec || {}),
    // 2026-10-25 第七轮修复 05040：把「下一次行动期间生效」的持续效果排队（dispatch 在行动开始时挂上）。
    scheduleActionEffects: (records = []) => {
      if (!Array.isArray(records) || !records.length) return 0
      state.pendingActionEffects ||= []
      for (const record of records) if (record) state.pendingActionEffects.push({ ...record })
      return state.pendingActionEffects.length
    },
    // 2026-10-25 第七轮修复 05004：「忽略」路径也可显式记一次取消事实（黛安娜反应读点）。
    noteCancelled: (what = null) => noteCardCancelled(reactionWindow, state, events, { seat: state.currentSeat, what }),
    // 2026-10-25 第七轮修复 05007：向当前 horrorHealed 窗口追加治疗（不新开窗口）。
    extendHealHorror: (seat, amount) => extendHealHorror(state, seat, amount, events),
    // 2026-10-25 第五轮：条目 API 的通用读点。
    addEnemyStatModifier: (enemy, mods, options) => scenarioRuntime(state, events).addEnemyStatModifier(enemy, mods, options),
    locationShroud: (locationId, seat = state.currentSeat, options) => scenarioRuntime(state, events).locationShroud(locationId, seat, options),
    revelationResolving: () => currentRevelation() != null || Boolean(state._treacheryResolving),
    cancelDoomPlacement: (card, amount = 1) => scenarioRuntime(state, events).cancelDoomPlacement(card, amount),
    // 2026-10-28 P2-6（05005 丽塔·杨的旧印）：「直到本轮结束，忽略某条能力的限制」。
    // 上限本身仍由引擎 limits.js 记账；忽略期间只在同一窗口实例内去重（见 limitUsed）。
    ignoreLimitForRound: descriptorId => ignoreLimitForRound(state, descriptorId),
    // Phase 1（A1）：持续效果的唯一创建接口。修正与能力都从 state.effects 读，
    // 到期由引擎的统一过期点处理，内容层不需要（也不允许）自己记时间戳。
    addEffect: (record, ownerSeat = null) => createEffect(state, {
      ...record,
      controllerSeat: record?.controllerSeat ?? ownerSeat ?? state.currentSeat,
    }),
    effects: () => activeEffects(state),
    consumeEffect: id => consumeEffect(state, id),
    addChaosToken: token => { state.chaosBag.push(token) },
    removeChaosToken: token => {
      const index = state.chaosBag.indexOf(token)
      if (index >= 0) state.chaosBag.splice(index, 1)
      return index >= 0
    },
    test: (seat, skill, difficulty, options = {}) => performTest(state, seat, skill, difficulty, options),
    configureEvadeTest: ({ keepEngaged, alert, drawOnSuccess } = {}, context = null) => {
      const test = state.skillTest
      if (context?.when !== 'testInitiated' || context.actionKind !== 'evade' || test?.seat !== context.seat) return false
      const config = test.evadeTest ||= { drawOnSuccess: 0 }
      if (keepEngaged === true) config.keepEngaged = true
      if (alert === true) config.alert = true
      if (Number.isSafeInteger(drawOnSuccess) && drawOnSuccess > 0) config.drawOnSuccess += drawOnSuccess
      return true
    },
    setShroudMod: (location, amount) => setLocationShroudMod(location, amount),
    // 批次 3（12088）：地点隐藏值修正直到本轮结束（actions.js 调查难度读取 roundShroudMod）。
    locationShroudModUntilRoundEnd: (location, amount = 1) => {
      const actual = typeof location === 'string' ? state.locations.find(loc => loc.id === location) : location
      if (!actual) return false
      actual.roundShroudMod = { round: state.round, amount: Number(amount) || 0 }
      return true
    },    // 2026-10-28：地点特性原语（运行期授予/撤销；连接重算与投影 grantedTraits 由原语统一处理）。
    addLocationTrait: (location, trait, options = {}) => locationTraits.add(state, location, trait, options),
    removeLocationTrait: (location, trait, options = {}) => locationTraits.remove(state, location, trait, options),
    grantedLocationTraits: location => locationTraits.granted(location),
    // 2026-10-28 P2-6：地点交换 / 移出游戏（05125 探访巫宅的地点原语）。
    // 与遭遇面 scenario-runtime 共用同一份实现（src/engine/location-swap.js），这里只是能力面入口。
    swapLocation: (fromId, toId, options = {}) => scenarioRuntime(state, events).swapLocation(fromId, toId, options),
    removeLocationFromGame: (id, options = {}) => scenarioRuntime(state, events).removeLocationFromGame(id, options),
    // 2026-11-09 P1-14（R1 收口）：序列化区域原语在「能力面」的入口。
    // 条目（玩家卡与遭遇卡）只能经 api 写这些区域；实现仍在 scenario-runtime 的唯一写点，
    // 这里只把同一实例的方法挂到能力面，避免出现第二份实现。
    encounterDeckCards: () => scenarioRuntime(state, events).encounterDeckCards(),
    encounterDiscardCards: () => scenarioRuntime(state, events).encounterDiscardCards(),
    discardEncounterCards: (codes, options) => scenarioRuntime(state, events).discardEncounterCards(codes, options),
    putOnEncounterDeck: (codes, options) => scenarioRuntime(state, events).putOnEncounterDeck(codes, options),
    discardEncounterTop: (count, options) => scenarioRuntime(state, events).discardEncounterTop(count, options),
    takeEncounterDeckCard: code => scenarioRuntime(state, events).takeEncounterDeckCard(code),
    takeEncounterDiscard: (code, options) => scenarioRuntime(state, events).takeEncounterDiscard(code, options),
    takeEncounterCard: (code, options) => scenarioRuntime(state, events).takeEncounterCard(code, options),
    rebuildEncounterDeckFromDiscard: options => scenarioRuntime(state, events).rebuildEncounterDeckFromDiscard(options),
    extraDeckInfo: id => scenarioRuntime(state, events).extraDeckInfo(id),
    discardExtra: (id, count) => scenarioRuntime(state, events).discardExtra(id, count),
    discardExtraCards: (id, codes) => scenarioRuntime(state, events).discardExtraCards(id, codes),
    takeExtraDiscard: (id, code) => scenarioRuntime(state, events).takeExtraDiscard(id, code),
    addExtra: (id, codes, options) => scenarioRuntime(state, events).addExtra(id, codes, options),
    drawExtra: (seat, id, options) => scenarioRuntime(state, events).drawExtra(seat, id, options),
    putNextToAgenda: (code, extra) => scenarioRuntime(state, events).putNextToAgenda(code, extra),
    agendaAsideCards: () => scenarioRuntime(state, events).agendaAsideCards(),
    discardAgendaAside: id => scenarioRuntime(state, events).discardAgendaAside(id),
    removeAgendaAside: id => scenarioRuntime(state, events).removeAgendaAside(id),
    takeFromSetAside: code => scenarioRuntime(state, events).takeFromSetAside(code),
    spawnEngaged: (code, location, seat) => scenarioRuntime(state, events).spawnEngaged(code, location, seat),
    setEnemyPreySeat: (enemy, seat) => scenarioRuntime(state, events).setEnemyPreySeat(enemy, seat),
    readyEnemy: enemy => scenarioRuntime(state, events).readyEnemy(enemy),
    exhaustEnemy: enemy => scenarioRuntime(state, events).exhaustEnemy(enemy),
    putInDiscard: (seat, code, options) => scenarioRuntime(state, events).putInDiscard(seat, code, options),
    putInHand: (seat, code, options) => scenarioRuntime(state, events).putInHand(seat, code, options),
    drawEncounter: (seat, options) => scenarioRuntime(state, events).drawEncounter(seat, options),
    drawEncounterDiscard: (seat, index) => scenarioRuntime(state, events).drawEncounterDiscard(seat, index),
    spendClues: (seat, n) => scenarioRuntime(state, events).spendClues(seat, n),
    loseClues: (seat, n) => scenarioRuntime(state, events).loseClues(seat, n),
    gainClues: (seat, n) => scenarioRuntime(state, events).gainClues(seat, n),
    takeControlOfClues: (seat, amount, location) => scenarioRuntime(state, events).takeControlOfClues(seat, amount, location),
    addCluesToLocation: (locationId, amount) => scenarioRuntime(state, events).addCluesToLocation(locationId, amount),
    removeLocationClues: (locationId, amount) => scenarioRuntime(state, events).removeLocationClues(locationId, amount),
    takeDiscardCard: (seat, code) => scenarioRuntime(state, events).takeDiscardCard(seat, code),
    putOnTopOfDeck: (seat, code) => scenarioRuntime(state, events).putOnTopOfDeck(seat, code),
    putOnDeckBottom: (seat, code) => scenarioRuntime(state, events).putOnDeckBottom(seat, code),
    takeDeckBottom: seat => scenarioRuntime(state, events).takeDeckBottom(seat),
    takeEncounterDeckBottom: () => scenarioRuntime(state, events).takeEncounterDeckBottom(),
    takeDeckCard: (seat, code) => scenarioRuntime(state, events).takeDeckCard(seat, code),
    removeFromGameCards: (codes, options) => scenarioRuntime(state, events).removeFromGameCards(codes, options),
    beneathCards: seat => scenarioRuntime(state, events).beneathCards(seat),
    takeBeneathCard: (seat, code, options) => scenarioRuntime(state, events).takeBeneathCard(seat, code, options),
    setEnemyDamageTaken: (enemy, amount) => scenarioRuntime(state, events).setEnemyDamageTaken(enemy, amount),
    putEnemyInPlay: enemy => scenarioRuntime(state, events).putEnemyInPlay(enemy),
    setEnemyRoundFightEvadeBonus: (enemy, amount, options) => scenarioRuntime(state, events).setEnemyRoundFightEvadeBonus(enemy, amount, options),
    preventEnemyReady: (enemy, rounds) => scenarioRuntime(state, events).preventEnemyReady(enemy, rounds),
    // 批次 3（60366/60377）：「下一个补给阶段不重整」。
    preventEnemyReadyNextUpkeep: enemy => scenarioRuntime(state, events).preventEnemyReadyNextUpkeep(enemy),
    // 批次 3（60365）：敌人获得冷漠直到本轮结束（turn-flow 的 aloof 重算读 aloofUntilRound）。
    grantEnemyAloofUntilRoundEnd: enemy => {
      const actual = state.enemies.find(candidate => candidate.id === (typeof enemy === 'string' ? enemy : enemy?.id))
      if (!actual) return false
      actual.aloofUntilRound = state.round
      actual.aloof = true
      return true
    },
    disengageEnemy: enemy => scenarioRuntime(state, events).disengage(enemy),
    connectLocations: (aId, bId) => scenarioRuntime(state, events).connectLocations(aId, bId),
    locationAttachments: locationId => scenarioRuntime(state, events).locationAttachments(locationId),
    discardAttachment: source => scenarioRuntime(state, events).discardAttachment(source),
    removeDefeatedAssetFromGame: context => {
      if (context?.when !== 'assetDefeated' || !context.asset) return false
      context.asset.removedFromGame = true
      scenarioRuntime(state, events).removeFromGameCards(context.asset.code)
      return true
    },
    defeatAsset: (seat, assetId) => {
      const owner = state.investigators[seat]
      const asset = owner?.assets.find(card => card.id === assetId)
      return Boolean(asset) && checkAssetDefeated(state, owner, asset, events, { force: true })
    },
    extendEndingTurn: (context, amount) => {
      if (context?.when !== 'turnWouldEnd' || !Number.isSafeInteger(amount) || amount <= 0) return false
      context.extraActions = (context.extraActions || 0) + amount
      return true
    },
    markRequiredFirstAction: source => { source.requiredActionTurn = state.turnSerial },
    blankTreacheryInPlay: (source, { duration = 'endOfTurn' } = {}) => {
      const entry = abilityApi(state, events).cardsInPlayTreacheries().find(item => item.attachment === source)
      if (!entry || isWeaknessCard(cardDef(entry.code))) return false
      if (duration === 'endOfRound') source.textBlankRound = state.round
      else {
        source.textBlankTurn = state.turnSerial ?? 0
        state.treacheryTextBlankedThisTurn = true
      }
      return true
    },
    blankLocationAttachment: source => {
      const actual = state.locations.flatMap(location => location.attachments || []).find(card => card.id === source?.id)
      if (!actual || cardDef(actual.originalCode || actual.code)?.type !== 'treachery') return false
      actual.textBlankTurn = state.turnSerial ?? 0
      state.treacheryTextBlankedThisTurn = true
      return true
    },
    attachEncounterToLocation: (code, locationId, extra) => scenarioRuntime(state, events).attachEncounterToLocation(code, locationId, extra),
    exileDepartingAsset: (seat, asset) => {
      const owner = state.investigators?.[seat]
      if (!owner || !asset?.code || owner.assets.includes(asset) || asset.removedFromGame) return false
      asset.removedFromGame = true
      scenarioRuntime(state, events).removeFromGameCards(asset.code)
      exilePlayerCard(state, owner, asset.code, events)
      return true
    },
    // 放逐玩家卡：走引擎唯一的 exilePlayerCard 记账（state.exiled / exiledBySeat）。
    exileCard: (code, options = {}) => {
      const seat = options.seat ?? state.currentSeat
      const owner = state.investigators?.[seat]
      if (!owner || typeof code !== 'string' || !code) return false
      exilePlayerCard(state, owner, code, events)
      return true
    },
    exilePlayedEvent,
    addCommittedExtraIcons: (icon, options = {}) => {
      const committed = state.skillTest?.committed || []
      const item = options.commitment
        ? committed.find(candidate => candidate === options.commitment)
        : committed.find(candidate => options.committedId == null || candidate.id === options.committedId)
      if (!item) return false
      item.extraIcons = [...(item.extraIcons || []), icon]
      return true
    },
    returnCommitmentOnFailure: item => {
      if (!state.skillTest?.committed.includes(item) || item.withdrawn || item.cancelled) return false
      item.onFailDestination = 'hand'
      return true
    },
    // 2026-11-09 P1-14 复核：条目里既有 `api.doomOn` 写法（多个循环的多张卡），但能力面
    // 之前只有 placeDoomOnCard —— 那些卡的毁灭放置实际是静默无操作。这里补能力面别名，
    // 返回「实际放置数」（0 = 被 canPlaceDoomOn 拦下），与测试桩和 scenario-runtime 同语义。
    // 2026-11-09 P1-14 复核：多张条目调用 api.campaignRecord / setCampaignRecord（战役记录读写），
    // 但能力面此前没有这两个入口——记录实际不会写入。补能力面别名，读写仍落在唯一 state.campaign.records。
    campaignRecord: key => scenarioRuntime(state, events).campaignRecord(key),
    setCampaignRecord: (key, value) => scenarioRuntime(state, events).setCampaignRecord(key, value),
    controlledPlayerCards: seat => {
      const owner = state.investigators[seat]
      if (!owner) return []
      return [owner, ...owner.assets, ...owner.threat, ...inPlayAttachments(state)
        .filter(card => (card.controllerSeat ?? card.ownerSeat) === seat)].filter(card => {
        const def = cardDef(card.originalCode || card.code)
        return !card.facedown && !card.isStoryAsset && !def?.encounterCode && !def?.isStoryAsset
          && ['investigator', 'asset', 'event', 'skill'].includes(def?.type)
      })
    },
    doomOn: (card, amount = 1) => scenarioRuntime(state, events).doomOn(card, amount),
    removeDoom: (amount = 1) => scenarioRuntime(state, events).removeDoom(amount),
    setEnemyAside: (enemy, options) => scenarioRuntime(state, events).setEnemyAside(enemy, options),
    restoreEnemyFromAside: (id, locationId) => scenarioRuntime(state, events).restoreEnemyFromAside(id, locationId),
    removeEnemyFromGame: enemy => scenarioRuntime(state, events).removeEnemyFromGame(enemy),
    shuffleIntoEncounterDeck: (codes, options) => scenarioRuntime(state, events).shuffleIntoEncounterDeck(codes, options),
    // 调查员获得特性（04085 伊格的诅咒「获得蛇族特性」）：写 inv.traits，读点 effectiveTraits / 投影。
    addInvestigatorTrait: (seat, trait) => {
      const owner = state.investigators[seat]
      if (!owner || !trait) return false
      owner.traits = [...new Set([...(owner.traits || []), String(trait)])]
      return true
    },
    // 「诱敌深入」：把附属地点标记为敌人本轮的移动目标；回合结束由 turn.js 弃掉。
    setLocationLure: (locationId, seat, code = null) => {
      const location = state.locations.find(item => item.id === locationId)
      if (!location) return false
      location.lure = { seat, round: state.round, code }
      return true
    },
    // 「团队合作」：把一件支援交给同地点的另一名调查员（离场钩子照走，所有权转移）。
    giveAsset: (asset, targetSeat) => {
      const target = state.investigators[targetSeat]
      const owner = state.investigators.find(person => person.assets?.includes(asset))
      if (!asset || !owner || !target || owner === target) return false
      leaveAsset(state, owner, asset)
      target.assets.push(asset)
      scenarioBehavior(state).assetControlChanged?.(state, asset, owner.seat, targetSeat, scenarioRuntime(state, events))
      return true
    },
    progressWeakness: (seat, { code, nextCode, recordKey, counterKey, addedKey }) => {
      const inv = state.investigators[seat]
      const record = state.campaign.investigators?.[seat]
      if (!inv || !record) return false
      record.storyRecords ||= {}
      const already = record.storyRecords[recordKey] === true || (inv.weaknessCounters?.[counterKey] || 0) > 0
      record.storyRecords[recordKey] = true
      state.campaign.records[recordKey] = true
      inv.weaknessCounters ||= {}
      inv.weaknessCounters[counterKey] = (inv.weaknessCounters[counterKey] || 0) + 1
      if (!already) return false
      for (const zone of ['deck', 'hand', 'discard']) inv[zone] = (inv[zone] || []).filter(item => item !== code)
      record.deck = (record.deck || []).filter(item => item !== code)
      if (!record.deck.includes(nextCode)) record.deck.push(nextCode)
      if (!inv.deck.includes(nextCode) && !inv.hand.includes(nextCode) && !inv.discard.includes(nextCode)) inv.deck.unshift(nextCode)
      record.storyRecords[addedKey] = true
      state.campaign.records[addedKey] = true
      inv.removedWeaknesses ||= []
      if (!inv.removedWeaknesses.includes(code)) inv.removedWeaknesses.push(code)
      return true
    },
    beginImmediateAction: (seat, options = {}) => performImmediateAction(state, seat, events, options.source || 'immediate-action', options),
    addScenarioXpBonus: (seat, amount) => {
      const inv = state.investigators[seat]
      if (!inv || !Number.isSafeInteger(amount)) return false
      inv.scenarioXpBonus = (inv.scenarioXpBonus || 0) + amount
      return true
    },
    prohibitActionsThisTurn: (seat, kinds) => {
      const inv = state.investigators[seat]
      if (!inv || !Array.isArray(kinds) || !kinds.length) return false
      const previous = inv.prohibitedActions && inv.prohibitedActions.turn === state.turnSerial ? inv.prohibitedActions.kinds : []
      inv.prohibitedActions = { turn: state.turnSerial, kinds: [...new Set([...previous, ...kinds])] }
      return true
    },
    scheduleActionLoss: (seat, amount = 1) => {
      const inv = state.investigators[seat]
      if (!inv || !Number.isSafeInteger(amount) || amount < 1) return false
      inv.actionLossNextTurn = (inv.actionLossNextTurn || 0) + amount
      return true
    },
    gainAction: (seat, amount = 1) => {
      const inv = state.investigators[seat]
      if (inv) inv.actionsLeft += amount
    },
    finish: key => finishScenario(state, key, events),
    // 查询与检索：内容层不直接读引擎内部实现，只通过这些窄接口。
    cardName: code => cardName(code),
    // Phase 2（C2）：运行期特性读点（含 add:trait 授予），内容层不需要 import 引擎。
    cardTraits: code => cardDef(code)?.traits || [],
    cardIcons: code => ({ ...(cardDef(code)?.icons || {}) }),
    effectiveTraits: code => effectiveTraits(state, state.investigators[state.currentSeat], code),
    // 载具正反面（07211a/b、07212a/b）等「把这张支援翻面」：走引擎的普通物理面入口，
    // 只换印刷特征，不动实例 id / 乘客 / 位置。正反面成对关系来自 cards-data 的 linkedToCode。
    flipAsset: (asset, nextCode) => applyPhysicalFace(state, asset, nextCode, { definitionFor: code => cardDef(code) }),
    // P5 地球边缘：延迟翻面（08013a）、免费战斗/躲避行动（08014a）、牌库顶投入（08005）、回合事件读点。
    flipAfterNextTest: (asset, nextCode) => markFlipAfterNextTest(asset, nextCode),
    grantFreeActions: (seat, spec = {}) => grantFreeActions(state, seat, spec),
    commitDeckTop: seat => commitDeckTop(state, seat),
    eoteRoundEvents: seat => roundEventsOf(state.investigators?.[seat]),
    eoteAttackedThisRound: seat => attackedThisRound(state, state.investigators?.[seat]),
    eoteBlockedByDeckTopLock: seat => Boolean(blockedByDeckTopLock(state, state.investigators?.[seat])),
    // 调查员本人的有效特性（含威胁区卡授予的，例如 07106 的[[深潜者]]）：
    // 读点是 stats 的 investigatorTraits，卡文件不直接读 inv.traits。
    investigatorTraits: (seat = state.currentSeat) => investigatorTraits(state, state.investigators[seat]),
    investigatorHasTrait: (trait, seat = state.currentSeat) => investigatorHasTrait(state, state.investigators[seat], trait),
    locationName: id => locName(state, id),
    // P0：02007/02011/03310 等条目写的是 api.locName；两个名字指向同一读点。
    locName: id => locName(state, id),
    // Phase 5（5c）：卡面印刷数值（恐惧/伤害上限），「治愈支援身上的恐惧」这类卡要用。
    cardSanity: code => cardDef(code)?.sanity || 0,
    cardType: code => cardDef(code)?.type || null,
    // Phase 5（5c）：治愈支援自身承受的伤害/恐惧（「急救」这类卡）。
    healAsset: (card, spec = {}) => {
      if (!card) return card
      const owner = spec.owner || state.investigators[spec.ownerSeat ?? state.currentSeat]
      if (spec.damage) {
        // 2026-11-13 P1-6（09004）：盟友被卡牌效果治愈伤害也要走统一治疗入口，
        // 这样 damageHealed 窗口带 assetId（此前直接扣 card.damage，反应永不触发）。
        if (owner) healDamageFrom(state, card, spec.damage, events, { ...spec, owner })
        else card.damage = Math.max(0, (card.damage || 0) - spec.damage)
      }
      if (spec.horror) {
        // 第 5 步 P6：支援上的恐惧同样走统一入口；owner 由调用方（描述子上下文）给出。
        if (owner) healHorrorFrom(state, card, spec.horror, events, { ...spec, owner })
        else card.horror = Math.max(0, (card.horror || 0) - spec.horror)
      }
      return card
    },
    placeAssetHarm: (card, spec = {}) => {
      const owner = state.investigators.find(inv => inv.assets.includes(card))
      if (!owner) return false
      const room = harmRoom(card, cardDef(card.code), state)
      card.damage = (card.damage || 0) + Math.min(room.damage, Math.max(0, spec.damage || 0))
      card.horror = (card.horror || 0) + Math.min(room.horror, Math.max(0, spec.horror || 0))
      checkAssetDefeated(state, owner, card, events)
      return true
    },
    placeUse: (card, type, amount = 1) => {
      if (!card) return 0
      const normalize = value => String(value || '').toLowerCase().replace(/s$/, '')
      if (normalize(registeredEntry(card.code)?.usesType || card.usesType) === normalize(type)) {
        card.uses = Math.max(0, (card.uses || 0) + amount)
        return card.uses
      }
      card.useTokens ||= {}
      const key = normalize(type)
      card.useTokens[key] = Math.max(0, (card.useTokens[key] || 0) + amount)
      return card.useTokens[key]
    },
    // P6（食梦者 · 托米·马尔登旧印）：在「调查员 ↔ 你控制的支援」之间移动伤害/恐惧。
    //   from / to: { seat, assetId? }（assetId 省略即该座位的调查员本人）
    //   返回实际移动量 { damage, horror }；目标是支援时走一次被击败判定。
    grantEncounterDrawSurge: context => {
      if (context?.when !== 'encounterDrawn') return false
      context.gainSurge = true
      return true
    },
    moveHarm: (from, to, amounts = {}, { source: harmSource } = {}) => {
      const resolveTarget = spec => {
        if (!spec) return null
        const seat = Number.isInteger(spec.seat) ? spec.seat : state.currentSeat
        const owner = state.investigators[seat]
        if (!owner) return null
        // 批次 3（12061）：敌人实例可作伤害/恐惧来源（damageTaken / horrorTaken 映射为实例字段）。
        if (spec.enemyId || spec.kind === 'enemy') {
          const enemy = state.enemies.find(item => item.id === (spec.enemyId || spec.id))
          if (!enemy) return null
          const wrapper = { kind: 'enemy', owner: null, entity: enemy }
          Object.defineProperty(wrapper, 'damage', { get: () => enemy.damageTaken || 0, set: value => { enemy.damageTaken = value } })
          Object.defineProperty(wrapper, 'horror', { get: () => enemy.horrorTaken || 0, set: value => { enemy.horrorTaken = value } })
          return wrapper
        }
        if (!spec.assetId) return { kind: 'investigator', owner, entity: owner }
        const asset = (owner.assets || []).find(item => item.id === spec.assetId)
        return asset ? { kind: 'asset', owner, entity: asset } : null
      }
      const source = resolveTarget(from)
      const destination = resolveTarget(to)
      if (!source || !destination || source.entity === destination.entity) return { damage: 0, horror: 0 }
      const origin = source.kind === 'enemy' ? source : source.entity
      if (destination.kind === 'enemy') {
        const damage = Math.min(Math.max(0, Number(amounts.damage) || 0), origin.damage || 0)
        const seat = source.owner?.seat ?? state.currentSeat
        if (!damage || !deps.canDamageEnemy(state, destination.entity, seat, harmSource)) return { damage: 0, horror: 0 }
        origin.damage -= damage
        if (!deps.damageEnemy(state, destination.entity, damage, seat, events, harmSource)) {
          origin.damage += damage
          return { damage: 0, horror: 0 }
        }
        return { damage, horror: 0 }
      }
      const applied = moveHarmBetween(origin, destination.entity, amounts, {
        toDef: destination.kind === 'asset' ? cardDef(destination.entity.code) : null,
        state,
      })
      if (applied.damage || applied.horror) {
        const label = target => target.kind === 'investigator' ? target.owner.name : cardName(target.entity.code)
        info(state, events, `↔️ ${label(source)} 与 ${label(destination)} 之间移动了 ${applied.damage} 点伤害、${applied.horror} 点恐惧。`)
        if (destination.kind === 'asset') {
          checkAssetDefeated(state, destination.owner, destination.entity, events)
        }
        if (source.kind === 'investigator' && applied.damage) checkDefeated(state, source.owner.seat, events)
      }
      return applied
    },
    // P7 TDC 11568 玛莉亚·里维拉 [reaction]：把将放在异教徒敌人上的毁灭改为放在剧情资产上（当伤害）。
    // 条目只经 ctx.api 写状态：本方法是「受控剧情资产受到伤害」的唯一写入口（含击败判定）。
    damageControlledAsset: (target, amount = 1) => {
      if (!(amount > 0)) return 0
      for (const owner of state.investigators || []) {
        const asset = (owner.assets || []).find(item => item === target || item.id === target
          || String(item.code) === String(target) || String(item.originalCode) === String(target))
        if (!asset) continue
        asset.damage = (asset.damage || 0) + amount
        info(state, events, `💥 「${cardName(asset.code)}」受到 ${amount} 点伤害。`)
        checkAssetDefeated(state, owner, asset, events, deps)
        return amount
      }
      return 0
    },
    // 目标现在还能承接多少伤害/恐惧（条目层用来枚举可移动量）。
    harmRoomOf: (spec = {}) => {
      const seat = Number.isInteger(spec.seat) ? spec.seat : state.currentSeat
      const owner = state.investigators[seat]
      if (!owner) return { damage: 0, horror: 0 }
      if (!spec.assetId) return harmRoom(owner)
      const asset = (owner.assets || []).find(item => item.id === spec.assetId)
      return asset ? harmRoom(asset, cardDef(asset.code), state) : { damage: 0, horror: 0 }
    },
    // P6（食梦者 · 托尼·摩尔根赏金）：卡牌实例上的具名计数器。
    cardCounterOf: (card, id) => cardCounterOf(card, id),
    cardCountersOf: card => cardCountersOf(card),
    addCardCounter: (card, id, amount = 1, options = {}) => addCardCounter(card, id, amount, options),
    moveCardCounters: (from, to, id, amount = 1, options = {}) => moveCardCounters(from, to, id, amount, options),
    // P6（食梦者 · 托尼的 .38）：从手牌免费打出另一张同名卡（0 费，仍走正常入场与反应窗口）。
    playCardFromHandFree: (seat, code, options = {}) => {
      const owner = state.investigators[Number.isInteger(seat) ? seat : state.currentSeat]
      if (!owner || !(owner.hand || []).includes(code)) return false
      const discount = options.discount ?? playCost(state, owner, cardDef(code))
      const before = owner.hand.filter(item => item === code).length
      doPlay(state, owner.seat, code, events, false, options.noAction === true, null, null, null, null, discount,
        null, null, { preferredAttachmentTargetId: options.preferredAttachmentTargetId, grantedEvent: options.grantedEvent,
          handIndex: options.handIndex })
      return owner.hand.filter(item => item === code).length < before
    },
    canPlayAsEffect: (seat, code, options) => {
      const owner = state.investigators[seat]
      return Boolean(owner?.hand.includes(code) && canPlayCardAsEffect(state, owner, cardDef(code), options))
    },
    playAsEffect: (seat, code, options = {}) => {
      const owner = state.investigators[seat]
      if (!owner?.hand.includes(code) || !canPlayCardAsEffect(state, owner, cardDef(code), options)) return false
      const before = owner.hand.filter(item => item === code).length
      const previousSeat = state._resolvingSeat
      const previousDisposal = state._playDisposal
      state._resolvingSeat = seat
      try {
        const played = doPlay(state, seat, code, events, false, true, null, null, null, null,
          options.free ? playCost(state, owner, cardDef(code)) : (options.discount || 0), null, null,
          { preferredAttachmentTargetId: options.preferredAttachmentTargetId, grantedEvent: options.grantedEvent,
            handIndex: options.handIndex, skillBonus: options.skillBonus })
        return played ?? owner.hand.filter(item => item === code).length < before
      } finally {
        if (previousSeat === undefined) delete state._resolvingSeat
        else state._resolvingSeat = previousSeat
        if (previousDisposal === undefined) delete state._playDisposal
        else state._playDisposal = previousDisposal
      }
    },
    playHandCardOptions: (seat, { type, trait, discount = 0 } = {}) => {
      const owner = state.investigators[seat]
      return owner ? [...new Set(owner.hand)].filter(code => {
        const card = cardDef(code)
        return (!type || card?.type === type) && (!trait || cardHasTrait(state, owner, code, trait))
          && canPlayCardAsEffect(state, owner, card, { discount })
      }) : []
    },
    canPlayAssetAtNoCost: (seat, code) => cardDef(code)?.type === 'asset'
      && abilityApi(state, events).canPlayAsEffect(seat, code, { free: true }),
    playAssetAtNoCost: (seat, code) => cardDef(code)?.type === 'asset'
      && abilityApi(state, events).playAsEffect(seat, code, { free: true }),
    cardFactions: code => {
      const def = cardDef(code)
      return def?.factions || (def?.klass ? [def.klass] : [])
    },
    // P7 TDC 11715：从混乱袋中按「指定标记」封印到卡上（[elder_sign] 或最高正数数值标记）。
    // 读点：chaos-bag 的封印区；内容层只调用本 API，不直写 chaosBag/sealed。
    sealChaosTokenFromBag: (token, card) => {
      if (!card?.id || token == null) return null
      const index = (state.chaosBag || []).indexOf(token)
      if (index < 0) return null
      state.chaosBag.splice(index, 1)
      card.sealedToken = token
      state.chaos.sealed ||= []
      state.chaos.sealed.push({ token, source: card.id })
      state.sealedTokens = state.chaos.sealed.map(entry => entry.token)
      const seat = Number.isInteger(state._resolvingSeat) ? state._resolvingSeat : state.currentSeat
      if (Number.isInteger(seat)) abilityApi(state, events).notifyChaosTokenSealed(seat, token)
      return token
    },
    // Phase 5（5c）：「本回合该敌人的战斗/躲避值 -N」（解剖图）。
    sealRandomChaosToken: card => {
      if (!card) return null
      let token
      if (state.chaosBag.length) {
        token = state.chaosBag.splice(Math.floor(randomValue(state) * state.chaosBag.length), 1)[0]
      }
      if (!token) { state.chaosBag.push(token); return null }
      card.sealedToken = token
      state.chaos.sealed ||= []
      state.chaos.sealed.push({ token, source: card.id })
      state.sealedTokens = state.chaos.sealed.map(entry => entry.token)
      const owner = state.investigators.find(inv => inv.assets.includes(card))
      if (owner) abilityApi(state, events).notifyChaosTokenSealed(owner.seat, token)
      return token
    },
    notifyChaosTokenSealed: (seat, token) => {
      if (hasWindowListener(state, 'chaosTokenChanged')) reactionWindow(state, 'chaosTokenChanged', {
        when: 'chaosTokenChanged', seat, token, change: 'seal', location: state.investigators[seat]?.location,
      }, events, { allowNested: true })
    },
    // Phase 5（5c-24）：混乱标记的展示文案（内容层写日志时用）。
    tokenLabel: token => tokenLabel(token),
    // Phase 5（5c-21）：「以折扣打出另一张牌」的候选筛选——这张牌现在打出去有没有合法目标。
    // 与 effectError / validateMove 用的是同一份 abilityTargets；没有目标要求时恒为真
    // （与旧 handler 的判定一致：`played` 为空也算"可以打"）。
    cardHasLegalTarget: (seat, code) => {
      const owner = state.investigators[seat]
      const played = playedEffect(code)
      if (!owner || !played) return true
      if (played.target === 'enemy' || ['fight', 'evade'].includes(played.type)) {
        return abilityTargets(state, owner, played).length > 0
      }
      return true
    },
    // Phase 5（5c-19）：把控制的一张支援拿回手牌（「求助盟友」）。
    // 离场钩子照常结算（leaveAsset），与旧 handler 的写法一致。
    returnAssetToHand: (seat, card, { toOwner = false } = {}) => {
      const controller = state.investigators[seat]
      if (!canLeaveControlledAsset(state, controller, card)) return false
      const recipient = toOwner ? state.investigators[card.ownerSeat] || controller : controller
      if (leaveAsset(state, controller, card, events, { reason: 'return' }) === false || card.removedFromGame) return false
      if (!card.returnedToHand) putInHand(state, recipient, card.code)
      return true
    },
    // Phase 5（5c-19）：读牌库顶 N 张的卡号（**只读**，不移动也不洗牌）。
    // 顺序与 `inv.deck.slice(-N)` 相同（末位是牌库顶），筛选逻辑留在内容层。
    topDeckCodes: (seat, count = 1) => {
      const owner = state.investigators[seat]
      if (!owner) return []
      const n = Math.min(Math.max(0, count), owner.deck.length)
      return n > 0 ? owner.deck.slice(-n) : []
    },
    // Phase 5（5c-19）：把牌库里的一张牌附属到场上的一张支援（不占用槽位）。
    attachCardFromDeck: (host, code) => {
      const owner = state.investigators.find(person => (person.assets || []).includes(host))
      if (!owner || !code) return null
      const index = owner.deck.lastIndexOf(code)
      if (index < 0) return null
      owner.deck.splice(index, 1)
      return attachCardTo(state, owner.seat, code, host)
    },
    shuffleDeck: seat => {
      const owner = state.investigators[seat]
      if (!owner) return 0
      owner.deck = replacePlayerZoneCards(state, owner, shuffle(owner.deck, () => randomValue(state)), 'shuffle')
      return owner.deck.length
    },
    // Phase 5（5c-9）：检定的「揭示计划」与额外标记数（黑暗预言 / 勇斗异劫）。
    // Phase 5（5c-12）：重试上一次失败的技能检定（学无止境）。
    retryLastFailedTest: (cardLabel, skillBonus = 0) => {
      const failed = state.lastFailedTest
      const active = state.investigators[state.currentSeat]
      if (!failed || failed.seat !== state.currentSeat) {
        info(state, events, '没有可以重新尝试的技能检定。')
        return false
      }
      info(state, events, `🔁 ${active.name} 用「${cardLabel}」重新尝试${SKILL_NAMES[failed.skill]}检定（+${skillBonus}）。`)
      performTest(state, failed.seat, failed.skill, failed.difficulty, {
        source: failed.source, skillBonus, peril: failed.peril, resolve: failedTestResolves.get(state),
      })
      return true
    },
    // Phase 5（5c-12）：这名调查员**下一次**检定不揭示混乱标记（秘籍的主动能力）。
    skipNextTestTokens: (seat, { endOfTurn = false } = {}) => {
      const owner = state.investigators[seat]
      if (!owner) return false
      if (!endOfTurn) owner.nextTestNoTokens = { round: state.round }
      else {
        if (state.phase !== 'investigation' || state.currentSeat !== seat || owner.turnEnded) return false
        const previous = owner.nextTestNoTokens
        if (previous?.round !== state.round || previous.turnSerial != null) {
          owner.nextTestNoTokens = { round: state.round, turnSerial: state.turnSerial }
        }
      }
      return true
    },
    exileAssetInstead: context => {
      if (context?.when !== 'assetDefeated' || !context.assetId) return false
      context.exiledInstead = true
      return true
    },
    // Phase 5（5c-12）：本次检定不揭示混乱标记（秘籍 / 纳克特手稿）。
    skipTestTokens: () => {
      if (!state.skillTest) return false
      state.skillTest.skipTokens = true
      return true
    },
    // 04313 改变命运：枚举「场上」的全部诡计实例（威胁区、地点/敌人/幕/议程的附属）。
    // 返回纯数据视图；真正移除走 discardCardInPlay。
    cardsInPlayTreacheries: () => {
      const out = []
      const codeOf = entry => entry?.originalCode || entry?.code || null
      for (const inv of state.investigators) {
        for (const threat of inv.threat || []) {
          out.push({ code: codeOf(threat), hostType: 'investigator', host: inv, hostId: inv.seat, attachment: threat })
        }
      }
      for (const location of state.locations || []) {
        for (const attachment of location.attachments || []) {
          out.push({ code: codeOf(attachment), hostType: 'location', host: location, hostId: location.id, attachment })
        }
      }
      for (const enemy of state.enemies || []) {
        for (const attachment of enemy.attachments || []) {
          out.push({ code: codeOf(attachment), hostType: 'enemy', host: enemy, hostId: enemy.id, attachment })
        }
      }
      for (const [hostType, hosts] of [['agenda', state.agendas || []], ['act', state.acts || []]]) {
        for (const host of hosts) {
          for (const attachment of host.attachments || []) {
            out.push({ code: codeOf(attachment), hostType, host, hostId: host.id || host.code, attachment })
          }
        }
      }
      for (const host of [...state.investigators.flatMap(owner => owner.assets || []), ...(state.storyAssets || [])]) {
        for (const attachment of host.attachments || []) {
          out.push({ code: codeOf(attachment), hostType: 'asset', host, hostId: host.id, attachment })
        }
      }
      for (const attachment of state.agendaAside || []) {
        out.push({ code: codeOf(attachment), hostType: 'agendaAside', attachment })
      }
      return out.filter(entry => cardDef(entry.code)?.type === 'treachery')
    },
    discardCardInPlay: entry => {
      if (!entry?.code) return false
      const removeFrom = list => {
        const index = (list || []).indexOf(entry.attachment)
        if (index >= 0) { list.splice(index, 1); return true }
        return false
      }
      let removed = false
      if (entry.hostType === 'investigator') removed = removeFrom(entry.host?.threat)
      else if (entry.hostType === 'agendaAside') removed = removeFrom(state.agendaAside)
      else if (['location', 'enemy', 'agenda', 'act', 'asset'].includes(entry.hostType)) {
        removed = removeFrom(entry.host?.attachments)
      }
      if (!removed) return false
      state.encounterDiscard.push(entry.code)
      info(state, events, `🃏 「${cardName(entry.code)}」从场上被弃掉。`)
      if (Number.isSafeInteger(state._resolvingSeat) && cardDef(entry.code)?.type === 'treachery') {
        reactionWindow(state, 'encounterCardDiscardedFromPlay', { when: 'encounterCardDiscardedFromPlay',
          seat: state._resolvingSeat, code: entry.code, targetId: entry.attachment?.id,
          location: entry.hostType === 'location' ? entry.hostId : entry.host?.location }, events, { allowNested: true })
      }
      return true
    },
    // Phase 5（5c-17）：把这张支援附属到敌人身上（手铐：横置 + 脱离交战）。
    attachSelfTo: (code, enemyId) => {
      const active = state.investigators[state.currentSeat]
      const enemy = state.enemies.find(item => item.id === enemyId)
      if (!active || !enemy) return false
      const existing = active.assets.find(asset => asset.code === code)
      if (existing) leaveAsset(state, active, existing, events, { keepAttachments: true })
      attachCardTo(state, active.seat, code, enemy)
      enemy.exhausted = true
      disengageEnemy(state, enemy)
      return true
    },
    // Phase 5（5c-16）：卡面费用与"直接放置入场"（发掘古物）。
    cardCost: code => cardDef(code)?.cost ?? 0,
    putAssetIntoPlay: (seat, code) => {
      const owner = state.investigators[seat]
      if (!owner || !cardDef(code) || !owner.hand.includes(code)) return false
      const seal = chooseEntrySeal(state, registeredEntry(code), { seat, code,
        choose: spec => requestChoice(state, spec), label: tokenLabel })
      if (seal === false) return false
      removeCardByCode(owner.hand, code)
      const asset = newPlayerAssetInstance(state, owner, code)
      if (seal) payEntrySeal(state, seal, asset.id)
      owner.assets.push(asset)
      notifyPlacedAsset(state, seat, asset, events, reactionWindow)
      return true
    },
    // Phase 5（5c-15）：把伤害设为上限并做击败检查（「我会在地狱里见你」这类自我击败）。
    defeatWithMentalTrauma: (seat, amount) => {
      const target = state.investigators[seat]
      if (!target || target.defeated || target.resigned) return false
      defeatInvestigatorWithTrauma(state, target, amount, events)
      return true
    },
    lethalSelfDamage: seat => {
      const target = state.investigators[seat]
      if (!target) return false
      target.damage = getMaxHealth(target)
      checkDefeated(state, seat, events)
      return true
    },
    // Phase 5（5c-15）：检定中的临时加成 / 成功后的额外结算 / 创伤 / 弃牌堆招募盟友。
    addTestPendingBonus: amount => {
      if (!state.skillTest) return 0
      state.skillTest.pendingBonus = (state.skillTest.pendingBonus || 0) + amount
      return state.skillTest.pendingBonus
    },
    addExtraOnSuccess: effectData => {
      if (!state.skillTest) return false
      state.skillTest.extraOnSuccess ||= []
      const source = currentEffectSource(state)
      state.skillTest.extraOnSuccess.push(source?.code && effectData.type === 'dealDamage' ? {
        ...effectData, _damagePresentation: { code: source.code, assetId: source.sourceId, sourceSeat: source.controllerSeat },
      } : effectData)
      return true
    },
    rerollCurrentTestToken: (context, seat = state._resolvingSeat) => {
      if (!state.skillTest || context?.when !== 'tokenEffectWouldResolve' || context.cannotCancel
        || context.returnAndReroll || context.rerollToken || !canChangeChaosToken(state, seat ?? state.skillTest.seat, context.token)
        || !state.chaos.revealed.slice(state.chaos.frames.at(-1)).includes(context.token)) return false
      context.returnAndReroll = { seat: seat ?? state.skillTest.seat }
      return true
    },
    // 批次 3（60458）：在已揭示窗口里取消当前标记并补揭示到符号标记。
    revealTokenUntilSymbol: context => {
      if (!context || context.when !== 'chaosTokenRevealed' || context.revealUntilSymbol) return false
      context.revealUntilSymbol = true
      return true
    },
    revealUntilSymbol: (context, seat = state._resolvingSeat) => {
      if (!state.skillTest || context?.when !== 'beforeChaosTokenReveal' || context.replacementToken
        || context.revealUntilSymbol || !state.chaosBag.length) return false
      context.revealUntilSymbol = { seat: seat ?? state.skillTest.seat }
      return true
    },
    spendUsesForExtraChaos: (seat, card, cap) => {
      if (!state.skillTest || state.skillTest.seat !== seat || !card) return 0
      const max = Math.min(cap, availableUseCost(state, card, registeredEntry), state.chaosBag.length - 1)
      if (max < 1) return 0
      const amount = Number(requestChoice(state, { kind: 'resource', seat, source: card.id,
        prompt: '选择花费多少充能以额外揭示标记。',
        options: Array.from({ length: max + 1 }, (_, n) => ({ id: String(n), label: String(n) })) }))
      if (!amount || !abilityApi(state, events).spendUses(card, amount)) return 0
      abilityApi(state, events).addExtraChaosChoices(amount, card.id)
      return amount
    },
    afterCurrentTest: resolve => deferTestEffect(state, resolve),
    setCommitDestination: (source, destination) => {
      if (!['hand', 'deckTop', 'deckBottom', 'shuffleIntoDeck', 'removedFromGame'].includes(destination)
        || !state.skillTest?.committed.includes(source)) return false
      source.destination = destination
      return true
    },
    addTrauma: (seat, kind, amount = 1) => {
      if (!state.investigators[seat]) return false
      addTrauma(state, seat, kind, amount, events)
      return true
    },
    recruitAllyFromDiscard: (seat, source = null) => {
      const owner = state.investigators[seat]
      if (!owner || discardLocked(state, owner)) return false
      const candidates = state.investigators.flatMap(person => person.discard
        .filter(code => cardDef(code)?.type === 'asset' && (cardDef(code)?.traits || [])
          .some(trait => String(trait).toLowerCase() === 'ally'))
        .map(code => ({ code, owner: person })))
      if (!candidates.length || !owner) return false
      // 03238 的 X 费用：按所选盟友的印刷费用支付。
      const affordable = candidates.filter(item => availableResources(owner) >= (cardDef(item.code)?.cost || 0))
      if (!affordable.length) return false
      const answer = requestChoice(state, { kind: 'card', source, seat, prompt: '选择弃牌堆中的盟友。',
        options: affordable.map((item, index) => ({ id: String(index), cardCode: item.code, label: cardName(item.code) })) })
      const picked = affordable[Number(answer)]
      if (!picked) return false
      const cost = cardDef(picked.code)?.cost || 0
      resourceBank.spendFromPool(owner, cost, state)
      splicePlayerDiscard(picked.owner, picked.owner.discard.indexOf(picked.code), 1)
      const asset = newPlayerAssetInstance(state, owner, picked.code)
      owner.assets.push(asset)
      notifyPlacedAsset(state, seat, asset, events, reactionWindow)
      return true
    },
    // 「不期而遇」：从任意玩家弃牌堆临时招募一个盟友，本轮结束弃掉。
    recruitTemporaryAllyFromDiscard: (seat, source = null) => {
      const owner = state.investigators[seat]
      if (!owner) return false
      const candidates = aliveInvestigators(state).flatMap(person => person.discard
        .map(code => ({ owner: person, code }))
        .filter(item => (cardDef(item.code)?.traits || []).some(trait => String(trait).toLowerCase() === 'ally')))
      if (!candidates.length) return false
      const chosen = candidates.length === 1 ? candidates[0] : (() => {
        const answer = requestChoice(state, {
          kind: 'card', source, seat, prompt: '选择任意玩家弃牌堆中的盟友支援。',
          options: candidates.map((item, index) => ({ id: String(index), cardCode: item.code,
            label: `${cardName(item.code)}（${item.owner.name} 的弃牌堆）` })),
        })
        return candidates[Number(answer)]
      })()
      if (!chosen) return false
      const index = chosen.owner.discard.indexOf(chosen.code)
      if (index >= 0) splicePlayerDiscard(chosen.owner, index, 1)
      const asset = newCardInstance(state, chosen.code, { exhausted: false, temporaryAllyRound: state.round })
      owner.assets.push(asset)
      notifyPlacedAsset(state, seat, asset, events, reactionWindow)
      info(state, events, `${owner.name} 让「${cardName(chosen.code)}」暂时入场。`)
      return true
    },
    discardRandomFromHand: (seat, amount = 1, options) =>
      discardRandomFromHand(state, state.investigators[seat], amount, events, options),
    // 「选择并弃掉 N 张手牌」（07088 深潜者巨怪这类强制弃牌）：场景运行时的 discardChosen 已经是
    // 唯一实现（逐张询问、走 canDiscardFromHand 与 afterHandDiscard 窗口），实体能力面只做委托，
    // 不再复制一套弃牌逻辑。此前单卡直接调 api.discardChosen 会拿到 undefined。
    discardChosen: (seat, n = 1, source = 'encounter') => scenarioRuntime(state, events).discardChosen(seat, n, source),
    // 本阶段下一次攻击该敌人时战斗值 -N（可叠加）。
    addEnemyFightReduction: (enemy, amount) => {
      if (!enemy) return 0
      const active = enemy.fightReduction?.round === state.round && enemy.fightReduction.phase === state.phase
      enemy.fightReduction = {
        amount: (active ? enemy.fightReduction.amount : 0) + amount,
        round: state.round, phase: state.phase,
      }
      return enemy.fightReduction.amount
    },
    // Phase 5（5c-14）：卡面读数与"打出标记"（时刻警惕 / 障眼戏法）。
    playCost: (seat, code) => {
      const owner = state.investigators[seat]
      const def = cardDef(code)
      return owner && def ? playCost(state, owner, def) : 0
    },
    cardName: code => cardName(code),
    cardTraits: code => (cardDef(code)?.traits || []).map(trait => String(trait).toLowerCase()),
    markSleightOfHand: code => {
      const played = state.investigators[state.currentSeat]?.assets.filter(item => item.code === code).at(-1)
      if (played) played.sleightOfHand = { round: state.round, turnSeat: state.currentSeat }
      return Boolean(played)
    },
    // Phase 5（5c-13）：启动一次技能检定（内容层自己给难度与成功后的后续动作）。
    // 注意：abilityApi 已有 test(seat, skill, difficulty, options)，这里用不同名字避免覆盖。
    startTest: spec => {
      const seat = spec.seat ?? state.currentSeat
      performTest(state, seat, spec.skill, spec.difficulty ?? 0, {
        source: spec.source || undefined,
        skillBonus: spec.skillBonus ?? 0,
        peril: spec.peril === true,
        resolve: typeof spec.resolve === 'function' ? spec.resolve : undefined,
      })
      return true
    },
    // Phase 5（5c-13）：手牌上限与直接恐惧（养神术的溢出惩罚）。
    handSize: seat => getHandSize(state, state.investigators[seat ?? state.currentSeat]),
    applyHorror: (seat, amount) => {
      const target = state.investigators[seat]
      if (!target || !amount) return
      applyHorror(state, target, amount, events)
    },
    planTestReveal: spec => {
      if (!state.skillTest) return null
      state.skillTest.pendingRevealPlan = { ...spec }
      return state.skillTest.pendingRevealPlan
    },
    addExtraChaosChoices: (amount, source = null) => {
      if (!state.skillTest) return 0
      state.skillTest.extraChaosChoices = (state.skillTest.extraChaosChoices || 0) + amount
      if (source) state.skillTest.extraChaosSource = source
      return state.skillTest.extraChaosChoices
    },
    // 调查员当前属性（与 getStat 同源）：判定「难度高出多少」这类卡要用。
    stat: (seat, skill) => getStat(state, state.investigators[seat], skill),
    // 把当前遭遇卡改由指定座位接手（可以指定别人，不只是自己）。
    redirectEncounterTo: seat => {
      const context = state._reaction?.context || state._reaction
      const owner = state.investigators[seat]
      if (!context || !owner || context.when !== 'encounterDrawn') return false
      context.redirectSeat = seat
      context.location = owner.location
      return true
    },
    // 把敌人放回遭遇牌库顶并解除交战（狗屎运）。
    shuffleEnemyToEncounterTop: enemy => {
      if (!enemy) return false
      const index = state.enemies.indexOf(enemy)
      if (index >= 0) state.enemies.splice(index, 1)
      for (const owner of state.investigators) {
        if (Array.isArray(owner.engaged)) owner.engaged = owner.engaged.filter(id => id !== enemy.id)
      }
      state.encounterDeck.push(enemy.code)
      return true
    },
    // Phase 5（5c-8）：反应窗口的上下文（快速事件的结算靠它拿到「这次遭遇/攻击」的信息）。
    reactionContext: () => state._reaction || null,
    // 在反应窗口里记录一个标记（例如「哎呀！」把这次攻击伤害转给另一个敌人）。
    // 旧式实现写的是 `_reaction.context`（存在时），这里保持同一目标。
    setReactionFlag: (key, value = true, context = null) => {
      if (!state._reaction && !context) return false
      const target = context || state._reaction.context || state._reaction
      target[key] = value
      return true
    },
    // 「绑定怪物」：横置并解除交战，然后把这张牌附到敌人身上。
    bindMonsterToEnemy: (enemy, seat, code = null) => {
      if (!enemy) return false
      enemy.exhausted = true
      if (enemy.engagedSeat != null) disengageEnemy(state, enemy)
      enemy.bindMonster = { ownerSeat: seat, code }
      return true
    },
    // 批次 3（60472/60473）：enemyAttack 窗口里取消正在结算的攻击。
    cancelEnemyAttack: (contextOrAttack = null) => {
      const isWindowContext = contextOrAttack && typeof contextOrAttack === 'object' && contextOrAttack.when === 'enemyAttack'
      const context = isWindowContext ? contextOrAttack : (state._reaction?.context || null)
      if (!context) return false
      context.cancelled = true
      const attack = isWindowContext ? contextOrAttack.attack : contextOrAttack?.attack
      if (attack && typeof attack === 'object') attack.cancelled = true
      return true
    },
    // 批次 3（12003）：威胁区卡上的伤害标记（实例 damage 字段，和支援生命伤害同字段）。
    addCardDamage: (card, amount = 1) => {
      if (!card) return 0
      card.damage = (card.damage || 0) + Math.max(0, Number(amount) || 0)
      return card.damage
    },
    cardDamage: card => card?.damage || 0,
    // 「窄路逃生」：取消正在结算的攻击，并让下一次躲避 +2。
    cancelCurrentAttack: (context = null) => {
      const current = context || state._reaction?.context || state._reaction
      if (!current) return false
      current.cancelled = true
      return true
    },
    prepareEvadeBonus: (amount = 2, seat = state.currentSeat) => {
      const owner = state.investigators[seat]
      if (!owner) return null
      owner.narrowEscape = { amount, round: state.round, turnSeat: state.currentSeat }
      return owner.narrowEscape
    },
    // 「阿登森林护甲」：取消正在分配的 N 点伤害（反应窗口里的唯一接线点）。
    cancelDamage: (amount = 1) => {
      const reaction = state._reaction
      if (!reaction) return 0
      if (reaction.context) reaction.context.cancelDamage = (reaction.context.cancelDamage || 0) + amount
      else reaction.damage = Math.max(0, (reaction.damage || 0) - amount)
      return amount
    },
    // Phase 5（5c-18）：「追忆未来」在检定开始时指定一个混乱标记。
    // 命中时横置与 +2 仍由引擎的标记揭示段处理（读点 state.skillTest.namedToken 不变）。
    nameChaosToken: (seat, options = {}) => {
      const owner = state.investigators[seat]
      const asset = options.asset || null
      if (!asset || asset.exhausted || !state.skillTest || !owner) {
        info(state, events, options.unavailableText || '现在不能指定混乱标记。')
        return null
      }
      const faces = unique(state.chaosBag)
      const chosen = faces.length === 1 ? faces[0] : requestChoice(state, { kind: 'token', source: asset.id, seat,
        prompt: options.prompt || '指定一个混乱标记；本次检定揭示它时本次检定 +2。',
        options: faces.map(face => ({ id: face, label: tokenLabel(face) })) })
      state.skillTest.namedToken = { token: faces.includes(chosen) ? chosen : faces[0], assetId: asset.id }
      info(state, events, `🔮 ${owner.name} 用「${cardName(asset.code)}」指定了 ${tokenLabel(state.skillTest.namedToken.token)}。`)
      return state.skillTest.namedToken.token
    },
    // Phase 5（5c-18）：「再试一次」把本次检定投入的一张自己的技能牌收回手牌。
    recallCommittedSkill: (seat, options = {}) => {
      const owner = state.investigators[seat]
      if (!owner) return null
      const committed = (state.skillTest?.committed || [])
        .filter(item => item.seat === seat && cardDef(item.code)?.type === 'skill')
        .filter(item => !options.code || item.code === options.code)
      if (!committed.length) {
        info(state, events, options.emptyText || '本次检定没有可收回的技能牌。')
        return null
      }
      // 检定时可以投入两张同名技能牌；选项 id 用下标，避免重复卡号。
      const chosenIndex = committed.length === 1 ? 0 : Number(requestChoice(state, { kind: 'card',
        source: options.source || committed[0].code, seat,
        prompt: options.prompt || '选择要返回手牌的一张技能牌。',
        options: committed.map((item, index) => ({ id: String(index), cardCode: item.code, label: cardName(item.code) })) }))
      const entry = committed[chosenIndex] || committed[0]
      removeOne(state.skillTest.committed, entry)
      putInHand(state, owner, entry.code, { skillIcons: entry.skillIcons })
      info(state, events, `「${cardName(options.source || entry.code)}」把「${cardName(entry.code)}」返回 ${owner.name} 的手牌。`)
      return entry.code
    },
    // 「我來处理」：把当前遭遇卡改由该座位接手结算（反应窗口里唯一的接线点）。
    redirectEncounter: (seat, bonus = 0) => {
      const context = state._reaction?.context || state._reaction
      const owner = state.investigators[seat]
      if (!context || !owner || context.when !== 'encounterDrawn' || context.seat === seat) return false
      context.redirectSeat = seat
      context.location = owner.location
      if (bonus) context.redirectBonus = bonus
      return true
    },
    // 第 121 轮（第 4 批）：反应窗口里的通用原语，取代 player-effects.js 中按卡分派的
    // cancelHarmGainResources / cancelHarm / redrawEncounter（卡面差异只剩 maximum 与文案）。
    cancelHarm: (seat, options = {}) => {
      const context = options.context ?? state._reaction
      const owner = state.investigators[seat]
      if (!context || !owner || context.when !== 'harmDealt') return null
      // 2026-11-11：「否定存在」口径 —— 卡面「造成以下一项（选择一项）……你忽略该效果的影响」，
      // 伤害与恐惧是两次独立的效果面向：只能整体忽略其中一项（2 伤害 + 2 恐惧 → 二选一），
      // 不能像“我见过更糟的/吉人天相”那样自由拆分点数（那些卡写的是“最多 N 点”，走下面的
      // maximum 分支）。whole 模式只提供整项选项；只有一项可忽略时直接结算不询问。
      if (options.whole === true) {
        const damage = Math.max(0, Number(context.damage) || 0)
        const horror = Math.max(0, Number(context.horror) || 0)
        const aspects = []
        if (damage > 0) aspects.push({ id: 'damage', damage, horror: 0 })
        if (horror > 0) aspects.push({ id: 'horror', damage: 0, horror })
        if (!aspects.length) return null
        const labelOf = aspect => {
          const amount = aspect.damage || aspect.horror
          const what = aspect.damage > 0 ? '伤害' : '恐惧'
          return options.heal === true
            ? `忽略这 ${amount} 点${what}，改为治愈 ${amount} 点${what}`
            : `忽略 ${amount} 点${what}`
        }
        const answer = aspects.length === 1 ? aspects[0].id : requestChoice(state, {
          kind: 'harm', source: options.source || 'cancelHarm', seat,
          prompt: options.prompt || '选择要忽略的那一项效果。',
          options: aspects.map(aspect => ({ id: aspect.id, label: labelOf(aspect) })),
        })
        const chosen = aspects.find(aspect => aspect.id === answer)
        if (!chosen) return null
        context.damage = Math.max(0, damage - chosen.damage)
        context.horror = Math.max(0, horror - chosen.horror)
        const amount = chosen.damage || chosen.horror
        const what = chosen.damage > 0 ? '伤害' : '恐惧'
        // 05280 的反向效果：忽略多少就治愈多少（伤害/恐惧各自对应；实际治愈量受当前伤害/恐惧限制）。
        let healed = 0
        if (options.heal === true) {
          healed = chosen.damage > 0
            ? healDamageFrom(state, owner, chosen.damage, events, { log: false })
            : healHorrorFrom(state, owner, chosen.horror, events, { log: false })
        }
        info(state, events, `${owner.name} 忽略了 ${amount} 点${what}`
          + (options.heal === true ? `，并治愈了 ${healed} 点${what}。` : '。'))
        noteCardCancelled(reactionWindow, state, events, { seat, what: 'harm' })
        return { damage: chosen.damage, horror: chosen.horror }
      }
      const maximum = options.maximum ?? 5
      const cap = Math.min(maximum, (context.damage || 0) + (context.horror || 0))
      const choices = []
      for (let damage = 0; damage <= Math.min(context.damage || 0, cap); damage++) {
        for (let horror = 0; horror <= Math.min(context.horror || 0, cap - damage); horror++) {
          if (damage + horror > 0) {
            choices.push({ id: `${damage}:${horror}`,
              label: `取消 ${damage} 伤害、${horror} 恐惧${options.gainResources ? `（获得 ${damage + horror} 资源）` : ''}` })
          }
        }
      }
      if (!choices.length) return null
      const answer = choices.length === 1 ? choices[0].id : requestChoice(state, {
        kind: 'harm', source: options.source || 'cancelHarm', seat,
        prompt: options.prompt || '选择要取消的伤害与恐惧。', options: choices,
      })
      const [damage, horror] = String(answer).split(':').map(Number)
      if (!Number.isFinite(damage) || !Number.isFinite(horror)) return null
      context.damage = Math.max(0, (context.damage || 0) - damage)
      context.horror = Math.max(0, (context.horror || 0) - horror)
      if (options.gainResources) resourceBank.gainResource(state, owner, damage + horror, events)
      info(state, events, `${owner.name} 取消 ${damage} 点伤害与 ${horror} 点恐惧`
        + (options.gainResources ? `，并获得 ${damage + horror} 资源。` : '。'))
      // 第 5 步 P6：取消效果是一张卡做的事，「你拥有的一张卡取消了……」的反应靠这份记账。
      noteCardCancelled(reactionWindow, state, events, { seat, what: 'harm' })
      return { damage, horror }
    },
    // 取消刚抽到的遭遇卡（可要求重抽一张），取代 02302 的 redrawEncounter 分派。
    cancelEncounterDraw: (seat, options = {}) => {
      const context = state._reaction?.context || state._reaction
      const when = context?.when || state._reaction?.when
      if (!context || when !== 'encounterDrawn') return false
      // 2026-10-25 第四轮修复 cannot-cancel-card-flag（05342）：卡面「不能被取消」时拒绝取消。
      if (context.cannotCancel) {
        info(state, events, '这张遭遇牌的效果不能被取消。')
        return false
      }
      context.cancelled = true
      if (options.redraw === true) context.redraw = true
      if (options.shuffleBack === true) context.shuffleBack = true
      noteCardCancelled(reactionWindow, state, events, { seat, what: 'encounter' })
      return true
    },
    // 第 122 轮（第 4 批收尾）：搜索任意调查员牌库顶 N 张，把符合特质的牌直接放进场
    // （照明弹 02115 的第二个选项）。日志与旧实现一致：不额外写「加入手牌」之类的行。
    searchDeckIntoPlay: (seat, options = {}) => {
      const controller = state.investigators[seat]
      if (!controller) return null
      const owners = aliveInvestigators(state)
      if (!owners.length) return null
      const ownerSeat = options.fromSeat != null ? options.fromSeat
        : owners.length === 1 ? owners[0].seat : Number(requestChoice(state, {
          kind: 'target', source: options.source || 'searchDeckIntoPlay', seat,
          prompt: options.ownerPrompt || '选择要搜索的牌库。',
          options: owners.map(owner => ({ id: String(owner.seat), label: `${owner.name} 的牌库` })),
        }))
      const owner = state.investigators[ownerSeat]
      if (!owner) return null
      const amount = options.amount || 9
      const trait = String(options.trait || 'ally').toLowerCase()
      const cards = owner.deck.slice(-Math.min(amount, owner.deck.length))
      const matches = cards.filter(code => (cardDef(code)?.traits || []).some(item => String(item).toLowerCase() === trait))
      let played = null
      if (matches.length) {
        const chosen = matches.length === 1 ? matches[0] : matches[Number(requestChoice(state, {
          kind: 'card', source: options.source || 'searchDeckIntoPlay', seat,
          prompt: options.prompt || '选择要放置入场的牌。',
          options: matches.map((code, index) => ({ id: String(index), cardCode: code, label: cardName(code) })),
        }))]
        const code = chosen || matches[0]
        const index = owner.deck.lastIndexOf(code)
        if (index >= 0) owner.deck.splice(index, 1)
        const asset = newCardInstance(state, code, { exhausted: false })
        controller.assets.push(asset)
        played = asset
        triggerReaction(state, seat, 'assetEnteredPlay', events,
          eventWindowContext(state, { seat, assetCode: code, assetId: asset.id, location: controller.location }))
      }
      owner.deck = replacePlayerZoneCards(state, owner, shuffle(owner.deck, () => randomValue(state)), 'shuffle')
      return played
    },
    // 杜克（02014）调查前可先移动：返回本次可移动到的地点 id 列表。
    moveDestinations: seat => investigatorMoveDestinations(state, seat, {}),
    isNonWeakness: code => {
      const def = cardDef(code)
      return Boolean(def) && !isWeaknessCard(def)
    },
    enemiesAt: locationId => state.enemies.filter(enemy => enemy.location === locationId),
    investigatorsAt: locationId => aliveInvestigators(state).filter(inv => inv.location === locationId),
    countControlled: (seat, { trait = null, usesType = null } = {}) => {
      const inv = state.investigators[seat]
      if (!inv) return []
      return [...inv.assets, ...(inv.threat || [])].filter(card => {
        // Phase 2（C2）：特性判定合并运行期授予（add:trait）。
        if (trait && !cardHasTrait(state, inv, card.code, trait)) return false
        if (usesType) {
          const type = String(card.usesType || '').toLowerCase()
          if (!(type === String(usesType).toLowerCase() || type === `${String(usesType).toLowerCase()}s`)) return false
        }
        return true
      })
    },
    assetsCannotReady: inv => assetsCannotReady(inv),
    searchTop: (seat, options) => searchTop(state, seat, options, events),
    fight: (seat, enemyId, options = {}) => doFight(state, seat, { enemyId, ...options }, events, options.noSpend === true),
    placeDreamGate: (code, options) => placeDreamGate(state, code, options),
    flipOrPlaceDreamGate: options => flipOrPlaceDreamGate(state, options),
    // Phase 5（5b-8）：技能名（「戴红手套的男子」的提示与日志要用）。
    skillName: skill => SKILL_NAMES[skill] || skill,
    // Phase 5（5a-15）：按 id 取地点（弱点附着用）。
    // -------------------------------------------------------------------------
    // P6 地球边缘玩家卡原语（群 E）：由 engine.js 合并进 api.playerTools。
    // 这些方法只用既有状态/读点，不新造卡号分支；声明口径见各方法注释。
    // -------------------------------------------------------------------------
    playerToolsExtras: {
      // 08053/08058「下一次技能检定 +N」：写既有的 inv.testBonus（tests.js#performTest 在检定开始时
      // 读取并清零，随存档往返）。多次声明按加法叠加，调用方负责先检查充能/费用。
      addNextTestBonus: (seat, amount) => {
        const inv = state.investigators[seat]
        if (!inv || !Number.isSafeInteger(amount) || amount < 1) throw new TypeError('下一次检定加值必须是正整数')
        inv.testBonus = (inv.testBonus || 0) + amount
        info(state, events, `⏱ ${inv.name} 的下一次技能检定 +${amount}。`)
        return inv.testBonus
      },
      // 08051「揭示自己手中一张 Item 支援，同地点另一名调查员可以如同自己手牌打出」：
      // 把 code 从 seat 的手牌移入 targetSeat 手牌，并登记（纯 JSON）ownerSeat 归属；
      // 是否立刻打出由内容层调用 playCardForSeat（必要时再移回）。只允许同地点转移。
      giveHandCard: (seat, targetSeat, code, options = {}) => {
        const owner = state.investigators[seat]
        const target = state.investigators[targetSeat]
        if (!owner || !target || owner === target) return false
        if (typeof code !== 'string' || !code) throw new TypeError('手牌 code 必须是非空字符串')
        if (!(owner.hand || []).includes(code)) return false
        if (!options.allowDifferentLocation && (owner.location == null || owner.location !== target.location)) return false
        spliceHand(owner, owner.hand.lastIndexOf(code), 1)
        target.hand.push(code)
        state.handCardTransfers = [...(state.handCardTransfers || [])
          .filter(item => !(item.holderSeat === targetSeat && item.code === code)),
        { code, ownerSeat: seat, holderSeat: targetSeat, round: state.round, turnSerial: state.turnSerial ?? null }]
        info(state, events, `🤝 ${owner.name} 把「${cardName(code)}」展示给 ${target.name}。`)
        return true
      },
      // 08051「另一名调查员如同自己手牌打出」：以 targetSeat 为行动者，从 fromSeat 的手牌
      // 走既有的 playCardFromOtherHandForced（费用/目标/入场/反应窗口与普通打出同一条管线）。
      playCardForSeat: (targetSeat, fromSeat, code, options) => {
        if (!Number.isSafeInteger(targetSeat) || !state.investigators[targetSeat]) throw new TypeError('代打座位无效')
        const played = playCardFromOtherHandForced(state, targetSeat, fromSeat, code, events, options)
        if (!played) return false
        state.handCardTransfers = (state.handCardTransfers || [])
          .filter(item => !(item.code === code && (item.ownerSeat === fromSeat || item.holderSeat === targetSeat)))
        info(state, events, `🤝 ${state.investigators[targetSeat].name} 以自己的名义打出了「${cardName(code)}」。`)
        return true
      },
      // 08076「放逐你手中一张等级 0-5 的卡牌」：手牌校验 + 等级（cards-data 的 xp 字段）校验后
      // 走引擎唯一的 exilePlayerCard 记账（state.exiled / exiledBySeat），不新造账本。
      exileHandCard: (seat, code, options = {}) => {
        const inv = state.investigators[seat]
        const maxLevel = options.maxLevel ?? 5
        if (!inv || typeof code !== 'string' || !code) throw new TypeError('放逐需要调查员与卡牌 code')
        if (!(inv.hand || []).includes(code)) return false
        const level = Number(cardDef(code)?.xp ?? 0)
        if (!Number.isSafeInteger(level) || level < 0 || level > maxLevel) return false
        spliceHand(inv, inv.hand.lastIndexOf(code), 1)
        exilePlayerCard(state, inv, code, events)
        return true
      },
      // 08091「指定一个符号标记为你的咒印」：标记记在支援实例上（离开场上即随实例消失），
      // 不写调查员/全局状态；非旧印/自动失败的符号标记合法。
      setSigilToken: (seat, token, options = {}) => {
        const inv = state.investigators[seat]
        const source = options.asset
          || inv?.assets.find(asset => asset.code === options.assetCode)
          || null
        if (!inv || !source || !inv.assets.includes(source)) return false
        const symbol = ['skull', 'cultist', 'tablet', 'elderthing']
        if (typeof token !== 'string' || !symbol.includes(token)) throw new TypeError('咒印必须是非旧印的符号标记')
        source.sigilToken = token
        info(state, events, `🔮 ${inv.name} 用「${cardName(source.code)}」把 ${tokenLabel(token)} 指定为咒印。`)
        return token
      },
      // 08091「把刚揭示的符号标记改为从混乱袋查找咒印并揭示它」：在 `tokenReveal` 窗口里
      // 设置 context.replacementToken = 咒印；混乱袋只读校验（不在袋中则失败）。
      // 原标记由揭示管线按替换路径归还（与「马泰奥的旧印」同一 path），不做物理搬运。
      replaceRevealedToken: (context, token) => {
        if (!context || context.when !== 'tokenReveal' || context.replacementToken) return false
        if (!state.skillTest) return false
        if (typeof token !== 'string' || !token) throw new TypeError('替换标记必须是非空标记名')
        if (!(state.chaosBag || []).includes(token)) return false
        context.replacementToken = token
        info(state, events, `🔮 改为从混乱袋查找并揭示咒印 ${tokenLabel(token)}。`)
        return token
      },
      // 08097「查看相连未揭示地点的揭示面」：只读返回揭示面数据（名称/卡号/线索/帷幕/连接），
      // 不改 revealed 状态、不写任何字段；调用方负责只把结果发给该座位。
      lookAtLocation: (seat, locationId, options = {}) => {
        const inv = state.investigators[seat]
        const location = state.locations.find(item => item.id === locationId)
        if (!inv || !location) return null
        const here = state.locations.find(item => item.id === inv.location)
        const connected = (here?.connections || []).some(id => String(id) === String(locationId))
        if (!connected && !options.anyLocation) return null
        if (location.revealed === true && options.allowRevealed !== true) return null
        const code = location.originalCode || location.code
        const def = cardDef(code) || {}
        const face = {
          locationId: location.id,
          code,
          name: location.unrevealedActualName || location.name || def.name || null,
          nameEn: location.unrevealedActualNameEn || location.nameEn || def.nameEn || null,
          shroud: Number.isFinite(location.shroud) ? location.shroud : (def.shroud ?? 0),
          clues: Number.isFinite(location.maxClues) ? location.maxClues : (def.clues || 0),
          connections: [...(location.connections || [])],
          traits: [...(def.traits || location.traits || [])],
          temporary: true,
        }
        info(state, events, `🔭 ${inv.name} 查看了相连未揭示地点的揭示面（不改变其状态）。`)
        return face
      },
      // 08062「执行一次基础行动；该行动期间的每次检定可以用 willpower 代替原技能」：
      // 借用既有 performImmediateAction(basicOnly) 与 stats.js 的 inv.skillSubstitute 读点，
      // 在行动执行前后短暂挂/摘替代（行动结束即恢复，不污染本回合后续检定）。
      takeBasicActionWithSubstitution: (seat, options = {}) => {
        const inv = state.investigators[seat]
        if (!inv || inv.defeated || inv.resigned) return false
        const from = options.from || ['combat', 'intellect', 'agility']
        const to = options.to || 'willpower'
        if (!Array.isArray(from) || !from.length || typeof to !== 'string') throw new TypeError('技能替代声明无效')
        const previous = inv.skillSubstitute
        inv.skillSubstitute = { from: [...from], to, round: state.round, ...(options.optional ? { optional: true } : {}) }
        try {
          return performImmediateAction(state, seat, events, options.source || 'takeBasicAction', {
            basicOnly: true, ...options,
          })
        } finally {
          if (previous === undefined || previous === null) delete inv.skillSubstitute
          else inv.skillSubstitute = previous
        }
      },
      // 08086「你发动一次攻击时：本次攻击 +N 伤害」：在 testInitiated 窗口里调用；
      // 写入 state.skillTest.attackDamageBonus，combat.js 在成功伤害公式里并入。
      // （窗口 context 可能被选择事务 clone，因此持久读点放 skillTest，而不是只写 context。）
      addAttackDamageBonus: (amount = 1) => {
        if (!state.skillTest) return false
        if (!Number.isSafeInteger(amount) || amount < 1) throw new TypeError('攻击伤害加值必须是正整数')
        state.skillTest.attackDamageBonus = (state.skillTest.attackDamageBonus || 0) + amount
        return state.skillTest.attackDamageBonus
      },
      // 08112「额外揭示 1 枚混乱标记，把其「-」修正变成「+」并计入本次检定；若为骷髅则自动失败」：
      // 在揭示期间登记计划，由 tests.js#performTest 的揭示循环统一追加（同一物理帧，正常归还）。
      revealAdditionalTestToken: (spec = {}) => {
        if (!state.skillTest) return false
        state.skillTest.pendingExtraReveals ||= []
        state.skillTest.pendingExtraReveals.push({
          flipSign: spec.flipSign === true,
          autoFailOn: Array.isArray(spec.autoFailOn) ? spec.autoFailOn.map(String) : [],
        })
        return true
      },
      // 08107「成功后弃掉本卡，换取本次攻击 +1 伤害 / 额外 1 线索」：在检定中登记，
      // 由 tests.js 的成功结算段统一消费（先弃置来源，再把加值并入本次攻击/线索结算）。
      onTestSuccess: (seat, spec = {}) => {
        if (!state.skillTest) return false
        const attackDamageBonus = Number(spec.attackDamageBonus) || 0
        const extraClue = Number(spec.extraClue) || 0
        if (!attackDamageBonus && !extraClue) return false
        state.skillTest.customOnSuccess ||= []
        state.skillTest.customOnSuccess.push({
          seat,
          sourceId: spec.sourceId ?? spec.assetId ?? null,
          attackDamageBonus,
          extraClue,
          discardSelf: spec.discardSelf === true,
        })
        return true
      },
      // 08074 能力 2 需要的「这次检定是否由某张支援发起」读点：支援能力发起的检定写
      // `state.skillTest.assetSourceId`（actions.js/combat.js 同一读点），条目从这里读；
      // 支援能力执行期间引擎也会设置 `state._resolvingAssetId`，作为兜底来源。
      testAssetSource: () => state.skillTest?.assetSourceId
        ?? state.skillTest?.source?.assetId
        ?? state._resolvingAssetId
        ?? null,
    },
  }
}
