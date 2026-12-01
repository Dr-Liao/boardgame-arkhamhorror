import { enemyAttackingDamageBonus } from './enemy-keyword-movement.js'
import { spliceHand } from './hand-icons.js'
import { hiddenParityBlocks } from './hidden-rules.js'
import { customizationEffect } from './tsk-customizable.js'
import { draftDeckStatus, draftDecksReady } from '../deck/draft-mode.js'
import { discardPlayerCards, replacePlayerZoneCards } from './player-zones.js'
// table-decisions.js · Phase 6 从 engine.js 拆出（依赖注入同前几批）。
// 台面决策层：谁在操作、能不能行动、行动代价与开局调度（mulligan / 起始调整）。
// 读点：legalMoves（actingSeats / actionPreview）、validateHubMove、runMulligans。
import { investigatorRule } from '../cards/card-rules.js'
import { allowsCard, cardPoolContext } from '../deck/card-pool.js'
import { campaignInvestigatorRecords, investigatorIdentity } from '../deck/investigator-identity.js'
import { alternateBuildFor } from '../deck/alternate-investigator-build.js'
import { locationEntryNotice } from './location-facts.js'
// P6（食梦者调查员）：托尼·摩尔根的「只能用于交战/攻击带赏金敌人的额外行动」需要读赏金计数。
import { cardCounterOf } from './card-counters.js'
// P5 批次 3：开局先手可能从章对门（partGate）起步，需要按双线条件过滤选项。
import { flowCondition } from '../campaign/campaign-flow.js'
import { campaignAllowsInvestigator, campaignOpeningExperience } from '../campaign/campaign.js'
import { takeStartingAdjustments } from '../campaign/starting-adjustments.js'
import { mulliganCandidates } from './tarot-slot.js'
import { actionEntityById, entityActionDescriptors, isParleyDescriptor } from './parley.js'
import { attachmentIgnoresOpportunityAttack } from './attachment-rules.js'
import { teamCanActivate } from './team-abilities.js'
import { firstActionExemptsOpportunityAttack, performedActionKinds } from './action-history.js'

export function createTableDecisions(deps) {
  const {
    ALL_INVESTIGATORS,
    CLASS_NAMES,
    EFFECTS,
    HUB_SEAT_ACTIONS,
    PLAYABLE_INVESTIGATORS,
    SELECTABLE_INVESTIGATORS,
    actionCost,
    advanceAct,
    aliveInvestigators,
    applyHorror,
    assetEffect,
    assetPassiveData,
    availablePlayerPool,
    basicWeaknessPool,
    buildDeckFromList,
    campaignGraph,
    campaignManifestFor,
    capabilityBlocked,
    cardDef,
    cardKeyword,
    cardName,
    cardPlayFlag,
    choiceSeats,
    chooseLolaRole,
    chooseTurn,
    controlledAbilityCard,
    discardRandomFromHand,
    drawOpeningHand,
    enemiesEngagedWith,
    enemyCanOpportunityAttack,
    enemyDef,
    getThreatEffect,
    groupClues,
    hubConcurrentPhase,
    hubLegalMoves,
    hubPendingSeats,
    inHub,
    info,
    investigatorTextBlanked,
    leaveAsset,
    legalMoves,
    phaseBeginningWindow,
    reactionWindow,
    playCost,
    playedEffect,
    randomValue,
    registeredEntry,
    removeOne,
    requestChoice,
    ruleIgnored,
    scenarioBehavior,
    shuffle,
    turnBeginningWindow,
  } = deps

  function decisionSeat(state) {
    if (state.status !== 'playing') return null
    if (state.pendingChoice) return state.pendingChoice.seat
    const seats = actingSeats(state)
    return seats.includes(state.currentSeat) ? state.currentSeat : seats[0]
  }

  function actingSeats(state) {
    if (state.status !== 'playing') return []
    if (state.pendingChoice) return choiceSeats(state.pendingChoice)
    const pending = inHub(state) && hubConcurrentPhase(state) ? hubActingSeats(state) : []
    return pending.length ? pending : [state.currentSeat]
  }

  function seatLocalMove(state, seat, move) {
    return inHub(state) && !state.pendingChoice && hubConcurrentPhase(state)
      && HUB_SEAT_ACTIONS.has(move?.action) && hubActingSeats(state).includes(seat)
  }

  function hubActingSeats(state) {
    // 并行出发准备：所有真人座位都能自己换线（房主只额外代操作 AI）。
    if (state.uiState === 'scenarioSetup' && state.hubReady
        && state.campaign?.mode === 'parallel' && !state.campaign.scenarioResults?.length) {
      return [...(state.humanSeats || [0])]
    }
    const pending = hubPendingSeats(state), humans = state.humanSeats || [0]
    const humanPending = pending.filter(seat => humans.includes(seat))
    if (state.deckMode === 'draft' && state.hubFlow && ['interlude', 'scenarioSetup'].includes(state.uiState)) {
      return humanPending.length ? [...humanPending, ...humans.filter(seat => !humanPending.includes(seat))] : [...pending, ...humans.filter(seat => !pending.includes(seat))]
    }
    return humanPending.length ? humanPending : pending
  }

  function initialHubScenarioMoves(state) {
    if (state.campaign.scenarioResults.length) return []
    const manifest = campaignManifestFor(state)
    const graph = campaignGraph(manifest)
    const start = graph.nodes[graph.start]
    // 双线战役的 flow 从章对门（partGate）起步：开局先手也走同一套 hub 选择，
    // 不能只认 choice 节点（否则分选模式的第一关没有被选中，进度无法推进）。
    if (start?.type !== 'choice' && start?.type !== 'partGate') return []
    return start.options
      .filter(option => flowCondition(option.when, state.campaign))
      .flatMap(option => {
        const destination = graph.nodes[option.next]
        return destination?.type === 'scenario'
          ? [{ action: 'hubSelectScenario', scenarioId: destination.scenarioId, optionId: option.id,
              label: option.label || `选择 ${destination.scenarioId}` }]
          : []
      })
  }

  function hubInvestigatorChoices(state, seat) {
    // P5 批次 2：跨线重复选人校验必须同时看两条线的记录（另一条线在 parts 快照里），
    // 同一名调查员不能同时出现在 A/B 两线。
    const identity = code => investigatorIdentity(code, ALL_INVESTIGATORS)
    const unavailable = new Set(campaignInvestigatorRecords(state.campaign)
      .filter(record => record.seat !== seat || record.status !== 'active').map(record => identity(record.code)))
    // Teammates preparing at the same time reserve a pick before saving a deck.
    for (const inv of state.investigators) {
      if (inv.seat !== seat && state.hubSeatSelected?.[inv.seat]) unavailable.add(identity(inv.code))
    }
    const context = cardPoolContext(state)
    // P10：真人候选含 SELECTABLE（第五循环食梦者 5 人在大厅可选）；AI 自动选人仍走
    // PLAYABLE_INVESTIGATORS（pickAiInvestigator 的默认池），避免既有种子对局选人漂移。
    return SELECTABLE_INVESTIGATORS.filter(code => !unavailable.has(identity(code)) && allowsCard(code, context)
      && campaignAllowsInvestigator(state.campaign, code))
  }

  function initialHubPreparation(state) {
    return state.uiState === 'scenarioSetup' && !state.campaign.scenarioResults.length
  }

  function hubStartingDeckReady(record) {
    return !!record?.deck?.length && record.startingDeckReady !== false && !record.startingDeckConfirmationPending
      && (!record.draftMode || draftDeckStatus(record).ready)
  }

  function validateHubMove(state, seat, move) {
    if (!actingSeats(state).includes(seat)) return '现在不是你的局外操作时机'
    if (!move || typeof move.action !== 'string') return '无效局外操作'
    if (move.action === 'hubSelectInvestigator' && state.campaign.investigators[seat]?.status === 'active' && !initialHubPreparation(state)) {
      return state.uiState === 'interlude' ? '关间只能为死亡或疯狂的调查员挑选替补，不能更换现役调查员' : '当前调查员仍在战役中，不能更换'
    }
    if (move.action === 'hubBeginScenario' && state.deckMode === 'draft' && !draftDecksReady(state)) return '请先补足所有调查员的牌组。'
    if (move.action === 'hubConfigureInvestigator') {
      if (!hubLegalMoves(state, seat).some(legal => legal.action === move.action)) return '当前不能配置调查员牌组版本'
      try { alternateBuildFor(state.investigators[seat].code, move.build) } catch (error) { return error.message }
      return null
    }
    if (move.action === 'hubSetDeck') {
      if (!hubLegalMoves(state, seat).some(m => m.action === 'hubSetDeck')) return '当前不能保存牌组'
      if (!Array.isArray(move.codes)) return '牌组必须是卡号数组'
      // 预校验的许可池必须与实际落库口径一致：dispatch 的 hubSetDeck 用 availablePlayerPool
      // （开放玩家池按「卡牌范围」收窄）。旧实现用 corePlayerPool（战役起始池），会把构筑界面
      // 里能选的卡（例如当前战役内容包之外的已开放循环卡）误报成
      // 「未获运行时许可 / 不在 playerPool 白名单内」，玩家保存自定义牌组被假阳性挡住。
      const inv = state.investigators[seat]
      const built = buildDeckFromList(ALL_INVESTIGATORS[inv.code], move.codes,
        { seat, seed: 1, xpBudget: campaignOpeningExperience(state.campaign), deferBasicWeakness: !state._legacyStartingDeckRules, investigatorBuild: inv.investigatorBuild,
          cardCopyLimit: code => customizationEffect(state, seat, code, 'deckLimit'),
          creationRewards: state.setup?.creationRewards?.[state.laneRuntime?.roomSeats?.[seat] ?? seat],
          playerPool: availablePlayerPool(state), basicWeaknessPool: basicWeaknessPool(state, inv.code) })
      return built.errors?.length ? `自定义卡组无效：${built.errors.join('；')}` : null
    }
    return hubLegalMoves(state, seat).some(legal => Object.entries(legal)
      .filter(([key]) => !['label', 'explanation', 'disabled'].includes(key)).every(([key, value]) => move[key] === value)
      && (move.action !== 'hubPurchase' || Boolean(legal.keepLower) === Boolean(move.keepLower))) ? null : '当前不可执行该局外操作'
  }

  function autoHubMove(state, seat, includeHuman = false) {
    if (!inHub(state) || !actingSeats(state).includes(seat) || (seat === 0 && !includeHuman) || state.pendingChoice) return null
    const moves = hubLegalMoves(state, seat)
    // A failed model step may leave a valid staged purchase to finish.
    const confirm = moves.find(move => move.action === 'hubConfirmUpgrades')
    if (confirm) return confirm
    for (const action of ['hubGoSetup', 'hubContinue', 'hubBeginScenario', 'hubSelectScenario']) {
      const move = moves.find(move => move.action === action)
      if (move) return move
    }
    if (state.deckMode === 'draft') {
      const pick = moves.find(move => move.action === 'hubDraftRefill') || moves.find(move => move.action === 'hubDraftPick') || moves.find(move => move.action === 'hubDraftBuy')
      if (pick) return pick
    }
    const priority = state.hubSeatSelected?.[seat] ? ['hubConfirmDeck', 'hubAutoDeck', 'hubAutoUpgrade', 'hubDoneSeat', 'hubSelectInvestigator']
      : ['hubConfirmDeck', 'hubSelectInvestigator', 'hubAutoDeck', 'hubAutoUpgrade', 'hubDoneSeat']
    for (const action of priority) {
      if (action === 'hubAutoUpgrade' && state.hubUpgradedSeats?.[seat]) continue
      const move = moves.find(item => item.action === action)
      if (move) return move
    }
    return null
  }

  function decisionSeed(session, seat, step) {
    const state = session && session.state
    if (!state) return null
    return [state.rngState, state.revision, seat, step, state.round, state.phase].join(':')
  }

  function moveCost(state, seat, move) {
    if (!move || typeof move !== 'object') return 1
    if (state.pendingChoice || inHub(state)) return 0
    if (move.action === 'endTurn' || move.action === 'resign') return 0
    return actionCost(state, state.investigators[seat], move)
  }

  function cardPlayBlockedReason(state, inv, def) {
    if (hiddenParityBlocks(state, inv, def, 'play')) return '隐私牌禁止你打出这张卡牌'
    // Phase 2（C1）：capability:play —— 声明式「不能打出卡牌」。
    if (capabilityBlocked(state, inv, 'play')) return '当前效果禁止你打出卡牌'
    // Phase 5（5c-20）：条目的同名字段优先（迁移后可删旧 DSL 条目），读点只有一个。
    const entry = def?.code ? registeredEntry(def.code) : null
    // 2026-11-13 P1-16（09766）：不能离开手牌的牌也不能被打出（打出会离开手牌）。
    if (entry?.cannotLeaveHand === true) return `「${def.name || def.code}」不能离开你的手牌`
    const restriction = entry?.playRestriction
    if (restriction === 'noReadyEnemy'
      && state.enemies.some(enemy => enemy.location === inv.location && !enemy.exhausted && !enemy.defeated)) {
      return '你所在地点有处于重整状态的敌人'
    }
    // 「团队仅限 N 张」的支援（04031 保护咒语）：场上所有调查员的副本合计不能超过 N。
    const teamLimit = entry?.teamLimit
    if (teamLimit) {
      const inPlay = state.investigators.reduce((sum, owner) =>
        sum + owner.assets.filter(asset => asset.code === def.code).length, 0)
      if (inPlay >= teamLimit) return `团队中已有 ${teamLimit} 张「${def.name || def.code}」在场`
    }
    return null
  }

  function jakeSkipsOpportunityAttack(state, inv, kind, consume = true) {
    if (!inv.assets.some(asset => assetPassiveData(asset.code)?.noOpportunityFirstAction)) return false
    if (!['move', 'investigate'].includes(kind)) return false
    if (inv.jakeFree?.round === state.round && inv.jakeFree.used) return false
    if (consume) {
      if (inv.jakeFree?.round !== state.round) inv.jakeFree = { round: state.round, used: false }
      inv.jakeFree.used = true
    }
    return true
  }

  function canUseExtraEvade(state, inv) {
    if (!investigatorRule(inv.code)?.extraEvadeAction) return false
    if (investigatorTextBlanked(state, inv)) return false
    if (state.currentSeat !== inv.seat && state.phase === 'investigation') return false
    return inv.extraEvadeUsed !== state.turnSerial
  }

  function abilityOfMove(state, inv, move) {
    if (move.action === 'entityAbility') {
      const entity = actionEntityById(state, move.entityId)
      const descriptor = entityActionDescriptors(entity)[move.abilityIndex]
      return descriptor ? { descriptor, source: entity, cost: { ...descriptor.cost, ...(descriptor.kind === 'free' ? { action: false } : {}) } } : null
    }
    if (move.action !== 'ability') return null
    let card = controlledAbilityCard(inv, move.assetId)
    // 2026-10-25 第七轮修复 05196：团队激活时资产属于同地点队友（与 moves/validate/doAbility 同一口径）。
    if (!card && Number.isInteger(move.ownerSeat)) {
      const owner = state.investigators[move.ownerSeat]
      const candidate = owner && controlledAbilityCard(owner, move.assetId)
      if (teamCanActivate(state, inv, owner, candidate)) {
        card = candidate
      }
    }
    const ability = assetEffect(inv, card)?.abilities?.[move.abilityIndex]
    return ability ? { ...ability, source: card } : null
  }

  // 第 5 步 P6：「这个行动是不是『打出法术卡牌 / 激活法术能力』」——法术专用额外行动（玛丽·朗博）
  // 的唯一判据。特性判定走卡面数据，复制事件（彩绘世界）按被复制的那张看。
  function isSpellAction(state, inv, move) {
    if (!move || move.action == null || !inv) return false
    const hasSpell = code => (cardDef(code)?.traits || [])
      .some(trait => String(trait).toLowerCase() === 'spell')
    if (move.action === 'play') return hasSpell(move.copyCode || move.cardId)
    if (move.action === 'ability') {
      const card = controlledAbilityCard(inv, move.assetId)
      return Boolean(card) && hasSpell(card.code)
    }
    return false
  }

  function actionKind(state, inv, move) {
    if (move.action === 'scenarioAction' || move.action === 'encounterAction') {
      const declared = move.actionKind || scenarioBehavior(state).actionKind?.(state, inv, move)
      if (declared) return declared
    }
    if (move.action === 'scenarioAction' && ['castFormula', 'concoctionAttack'].includes(move.rule)) return 'fight'
    if (move.action === 'scenarioAction' && move.rule === 'resignBeyond') return 'resign'
    if (move.action === 'scenarioAction' && ['parleyJazz', 'parleyPassenger'].includes(move.rule)) return 'parley'
    // 剧本自己的「探索」行动（探索牌库）与基础探索一样吃 04148 的探索专用行动。
    if (move.action === 'scenarioAction' && /explore/i.test(String(move.rule))) return 'explore'
    // 芬恩·爱德华兹的额外躲避行动按躲避结算（不引发借机攻击）。
    if (move.action === 'extraEvade') return 'evade'
    // 第 126 轮：旧 DSL（EFFECTS）通道已删；支援/威胁区的「不引发借机攻击」仍走 assetEffect。
    const source = move.action === 'ability' ? assetEffect(inv, controlledAbilityCard(inv, move.assetId)) : null
    if (source?.noOpportunityAttack) return 'evade'
    if (move.action === 'play') {
      const code = move.copyCode || move.cardId
      const played = (registeredEntry(code)?.abilities || [])
        .find(descriptor => descriptor.kind === 'played' && (descriptor.actionKind || descriptor.countsAs))
      if (played) return played.actionKind || played.countsAs
      if (cardPlayFlag(code, 'noOpportunityAttack')) return 'evade'
    }
    // Phase 5：描述子用 resolve 实现时没有 effect 数据体，「按哪种行动结算」写在 countsAs 上
    // （旧式能力写在 effect.kind 上，见「意志闪避」）。
    const ability = move.action === 'ability' ? abilityOfMove(state, inv, move) : null
    const actionEffect = move.action === 'play' ? playedEffect(move.copyCode || move.cardId) : ability?.effect
    if (actionEffect?.noOpportunityAttack) return 'evade'
    // 第 2 步 P2.7：描述子可以直接声明自己按哪种行动结算（谈判 / 阵法 …），优先于旧的 countsAs。
    if (ability?.descriptor?.actionKind) return ability.descriptor.actionKind
    if (ability?.descriptor?.countsAs) return ability.descriptor.countsAs
    // 非玩家实体上的通用行动（谈判等）在 move 上带 actionKind，这里直接返回。
    if (move.action === 'entityAbility' && move.actionKind) return move.actionKind
    // 失落时代的卡牌能力在 effect.kind 里声明自己属于攻击/躲避，避免被当成普通行动引发借机攻击。
    return actionEffect?.kind || actionEffect?.type || move.action
  }

  // P6（食梦者调查员）：这次行动可以花哪一种「受限额外行动」的额度。
  //   返回 'spell'（玛丽·朗博）、'bounty'（托尼·摩尔根）或 null。
  // 读点只有三处（validateMove / dispatch 扣费 / engine.spendAction），与法术专用行动同源；
  // 判定口径见 restricted-actions.js，条目层只声明 `investigator.restrictedAction`。
  function restrictedKindOfMove(state, inv, move) {
    if (!inv || !move) return null
    const kind = actionKind(state, inv, move)
    const kinds = performedActionKinds(move, kind, registeredEntry)
    if (kinds.includes('engage') && inv.assets.some(asset => registeredEntry(asset.code)?.assetRule?.restrictedAction === 'engage' && !asset.restrictedActionSpent)) return 'engage'
    if (kind === 'parley' && inv.parleyOnlyActions > 0) return 'parley'
    if (kind === 'fight' && inv.fightOnlyActions > 0) return 'fight'
    // 批次 3（12007 特里希）：额外行动只能用于躲避（比 fightEvade 更严格）。
    if (kind === 'evade' && inv.evadeOnlyActions > 0) return 'evade'
    // 批次 3（60551）：额外行动只能用于打出事件。
    if (move.action === 'play' && inv.assets.some(asset => registeredEntry(asset.code)?.assetRule?.restrictedAction === 'handAssetPlay'
      && !asset.restrictedActionSpent) && cardDef(move.copyCode || move.cardId)?.slots?.some(slot => /^hand(?:\s*x\s*2)?$/i.test(slot))) {
      return 'handAssetPlay'
    }
    if (move.action === 'play' && inv.eventPlayOnlyActions > 0
      && cardDef(move.cardId || move.copyCode)?.type === 'event') return 'eventPlay'
    if (isSpellAction(state, inv, move)) return 'spell'
    // 地球边缘 P5（08014a 陈丽丽）：免费战斗/躲避额度（grantFreeActions 发放）。
    if ((inv.fightEvadeOnlyActions || 0) > 0 && ['fight', 'evade'].includes(kind)) return 'fightEvade'
    const rule = investigatorRule(inv.code)?.restrictedAction
    // 地球边缘 P5（08016 鲍勃）：受限额外行动只能用于代打同地点队友手牌中的 [[道具]] 支援。
    if (rule?.kind === 'itemPlay' && move.action === 'play' && move.fromOtherHand === true) return 'itemPlay'
    if (!rule || rule.kind !== 'bounty') return null
    if (kind !== 'fight' && kind !== 'engage') return null
    const enemyId = move.enemyId ?? move.targetId
    const enemy = state.enemies.find(item => item.id === enemyId)
    if (!enemy) return null
    return cardCounterOf(enemy, 'bounty') > 0 ? 'bounty' : null
  }

  // 预览与结算共享借机攻击豁免。只有结算会消耗当轮的免攻击额度。
  function opportunityAttackEnemies(state, inv, move, kind, totalCost, { consumeExemption = false } = {}) {
    if (!totalCost) return []
    if (move.action === 'freeAction' && investigatorRule(inv.code)?.freeAction?.noOpportunityAttack) return []
    if (move.action === 'play') {
      const code = move.copyCode || move.cardId
      if (state._prePlayAttempt?.noOpportunityAttack || cardPlayFlag(code, 'noOpportunityAttack')
        || cardKeyword(state, inv, code, 'noOpportunityAttack')) return []
    }
    const ability = abilityOfMove(state, inv, move)
    if (ability?.descriptor?.noOpportunityAttack === true || ability?.noOpportunityAttack === true
      || attachmentIgnoresOpportunityAttack(state, inv, move) || isParleyDescriptor(ability?.descriptor)) return []
    if (kind === 'engage' && inv.assets.some(item => registeredEntry(item.code)?.engageNoOpportunityAttack === true)) return []
    if (move.action === 'scenarioAction' && move.noOpportunityAttack === true) return []
    if (ruleIgnored(state, inv, 'opportunityAttack') || firstActionExemptsOpportunityAttack(state, inv, kind, registeredEntry)
      || jakeSkipsOpportunityAttack(state, inv, kind, consumeExemption)) return []
    if (['fight', 'evade', 'resign', 'parley', 'parleyCultist', 'parleyLita'].includes(kind)
      || ['fightConcealed', 'evadeConcealed'].includes(move.action)) return []

    const exemptions = move.action === 'ability' ? ability?.descriptor?.noOpportunityAttackFrom : move.noOpportunityAttackFrom
    const exemptCodes = Array.isArray(exemptions) ? exemptions.map(String) : []
    return enemiesEngagedWith(state, inv).filter(enemy => !enemy.exhausted && enemyCanOpportunityAttack(state, enemy)
      && !exemptCodes.includes(String(enemy.originalCode || enemy.code)) && !exemptCodes.includes(String(enemy.code)))
  }

  function actionPreview(state, seat, move) {
    const inv = state.investigators[seat]
    if (!inv || state.pendingChoice || inHub(state)) return { actions: 0 }
    const ability = abilityOfMove(state, inv, move)
    const kind = actionKind(state, inv, move)
    const attacks = opportunityAttackEnemies(state, inv, move, kind, actionCost(state, inv, move, false))
      .filter(enemy => !(inv.onTheLam && !enemy.elite))
    const enemy = state.enemies.find(e => e.id === move.enemyId)
    // 进入地点的强制效果是移动的真实代价之一；只在已揭示时给出，未揭示的背面不进预览。
    const destination = move.action === 'move' ? state.locations.find(l => l.id === move.locationId) : null
    const entryNotice = destination?.revealed ? locationEntryNotice(state, destination) : null
    const extraCost = move.action === 'parleyCultist' ? enemyDef(enemy?.code)?.parley?.cost || {}
      : move.action === 'freeAction' ? investigatorRule(inv.code)?.freeAction?.cost || {}
      : move.action === 'locationAbility' ? state.locations.find(l => l.id === move.locationId)?.ability?.cost || {}
      : move.action === 'parley' ? { resources: enemy?.parleyCost || 0 }
      : move.action === 'payDebt' ? { resources: 1 } : {}
    return { actions: actionCost(state, inv, move), resources: move.action === 'play' ? playCost(state, inv, cardDef(move.copyCode || move.cardId)) : extraCost.resources || ability?.cost?.resources || 0,
      clues: extraCost.clues || 0, discardHand: extraCost.discardHand || 0,
      groupClues: move.action === 'drawCultist' ? 2 * state.numInvestigators : move.action === 'advanceAct' ? (state.acts[state.actIndex]?.objective?.perInvestigator || 0) * state.numInvestigators : 0,
      uses: ability?.cost?.uses || 0, exhaust: !!ability?.cost?.exhaust,
      opportunityAttacks: attacks.map(e => ({
        id: e.id, name: e.name, damage: e.damage + enemyAttackingDamageBonus(state, e, inv), horror: e.horror,
      })),
      entryNotice: entryNotice || undefined,
      note: attacks.length ? '借机攻击发生在行动效果之前；伤害数值为当前基础值，反应或强制效果可能改变结果。' : undefined }
  }

  function consumeStartingAdjustments(state, inv, events = null) {
    const previous = state.campaign.startingAdjustments?.[inv.seat]
    const scheduled = takeStartingAdjustments(state, inv)
    const adjustment = previous && scheduled ? {
      resources: (previous.resources || 0) + scheduled.resources,
      clues: (previous.clues || 0) + scheduled.clues,
    } : previous || scheduled
    const reason = scheduled ? '战役结转' : '幕间结算'
    if (!adjustment) return null
    if (adjustment.resources) {
      inv.resources = Math.max(0, inv.resources + adjustment.resources)
      if (events !== null) info(state, events, `${inv.name} 因${reason}以 ${inv.resources} 点资源开始本关（${adjustment.resources}）。`)
    }
    if (adjustment.clues) {
      inv.clues = Math.max(0, inv.clues + adjustment.clues)
      if (events !== null) info(state, events, `${inv.name} 因${reason}额外获得 ${adjustment.clues} 个线索。`)
    }
    if (previous) delete state.campaign.startingAdjustments[inv.seat]
    return adjustment
  }

  function consumeMulliganBlock(state) {
    const blocked = state.campaign.ruleFlags?.cannotMulliganOnce === true
    if (blocked) delete state.campaign.ruleFlags.cannotMulliganOnce
    return blocked
  }

  function runMulligans(state, events) {
    // 幕间可能禁止下一场冒险换起始手牌（例如没有汽油 / 没有粉笔）。
    const noMulligan = consumeMulliganBlock(state)
    for (const inv of state.investigators) {
      if (inv.surveyOpening) {
        delete inv.surveyOpening
        continue
      }
      // 第 2 步 P2.6：无牌组故事调查员没有起始手牌，直接跳过换牌。
      if (inv.storyInvestigator) continue
      if ((noMulligan || inv.cannotMulligan) && !investigatorRule(inv.code)?.openingHandSize) {
        info(state, events, `${inv.name} 必须保留起始手牌（幕间效果禁止换牌）。`)
        delete inv.cannotMulligan
        continue
      }
      delete inv.cannotMulligan
      if (investigatorRule(inv.code)?.openingHandSize) {
        inv.beneath ||= []
        while (inv.beneath.length < 5) {
          const eligible = inv.hand.map((code, index) => ({ code, index })).filter(item =>
            !registeredEntry(item.code)?.copiesBeneathEvents && cardDef(item.code)?.type === 'event')
          if (!eligible.length) break
          const answer = requestChoice(state, { kind: 'openingHand', source: 'sefinaBeneath', seat: inv.seat, canSkip: true,
            prompt: '选择至多5张非「彩绘世界」事件放在赛菲娜下方，或完成选择。',
            options: [{ id: 'done', label: '完成下方事件选择' },
              ...eligible.map(item => ({ id: String(item.index), cardCode: item.code, label: cardName(item.code) }))] })
          if (answer === 'done') break
          inv.beneath.push(spliceHand(inv, Number(answer), 1)[0])
        }
        const returned = []
        while (inv.hand.length > 8) {
          const answer = requestChoice(state, { kind: 'openingHand', source: 'sefinaKeepEight', seat: inv.seat,
            prompt: `选择返回牌库的牌（还需返回 ${inv.hand.length - 8} 张）。`,
            options: inv.hand.map((code, index) => ({ id: String(index), cardCode: code, label: cardName(code) })) })
          returned.push(spliceHand(inv, Number(answer), 1)[0])
        }
        // 卡面：弃掉其余卡牌（不是洗回牌库）。
        discardPlayerCards(state, inv, ...returned)
        info(state, events, `${inv.name} 将 ${inv.beneath.length} 张事件放在下方并保留8张起始手牌；不能调度。`)
        continue
      }
      const held = []
      while (true) {
        // 第 2 步 P2.9：cannotMulliganAway 的卡（高塔）不在换牌候选里。
        const options = [{ id: 'done', label: held.length ? '确认换牌' : '保留起始手牌' },
          ...mulliganCandidates(inv, registeredEntry).map(({ code, index }) => ({ id: String(index), label: '换掉：' + cardName(code) }))]
        const answer = requestChoice(state, { kind: 'mulligan', source: 'opening-hand', seat: inv.seat, prompt: '选择要更换的起始手牌，完成后确认。', options, canSkip: true })
        if (answer === 'done') break
        held.push(spliceHand(inv, Number(answer), 1)[0])
      }
      drawOpeningHand(state, inv)
      inv.deck = replacePlayerZoneCards(state, inv, shuffle([...inv.deck, ...held], () => randomValue(state)), 'shuffle')
      info(state, events, `${inv.name} 完成起始换牌（更换 ${held.length} 张）。`)
      if (investigatorRule(inv.code)?.deckbuildingRoles && !inv.role) {
        chooseLolaRole(state, inv, 'lolaOpeningRole', '选择罗拉·海斯的初始角色。', true)
        info(state, events, `${inv.name} 选择了${CLASS_NAMES[inv.role] || inv.role}角色。`)
      }
    }
    scenarioBehavior(state).afterMulligan?.(state, events, { discardRandomFromHand, info })
    state.currentSeat = chooseTurn(state)
    state.turnSeat = state.currentSeat
    phaseBeginningWindow(state, events)
    if (aliveInvestigators(state).some(inv => investigatorRule(inv.code)?.investigationStart)) {
      reactionWindow(state, 'investigationPhaseStarts', { when: 'investigationPhaseStarts', phase: 'investigation', initial: true }, events)
    }
    turnBeginningWindow(state, events)
  }

  function useGoldPocketWatch(state, timing, phase, events) {
    // Phase 5（5a-32）：「黄金怀表」这类「移除自身来跳过/重复阶段」的支援由条目级 skipOrRepeatPhase 声明。
    const holder = aliveInvestigators(state).find(inv => inv.assets.some(asset => registeredEntry(asset.code)?.skipOrRepeatPhase))
    if (!holder) return false
    const asset = holder.assets.find(item => registeredEntry(item.code)?.skipOrRepeatPhase)
    const verb = timing === 'begin' ? '跳过' : '重复'
    const answer = requestChoice(state, { kind: 'reaction', source: asset.id, seat: holder.seat, canSkip: true,
      prompt: `黄金怀表：是否从游戏中移除它，${verb}${phase === 'investigation' ? '调查' : phase === 'enemy' ? '敌人' : phase === 'upkeep' ? '重整' : '神话'}阶段？`,
      options: [{ id: 'skip', label: '保留黄金怀表' }, { id: 'trigger', label: `${verb}该阶段` }] })
    if (answer !== 'trigger') return false
    leaveAsset(state, holder, asset, events)
    asset.removedFromGame = true
    state.removedFromGame ||= []
    state.removedFromGame.push(asset.code)
    info(state, events, `${holder.name} 从游戏中移除「黄金怀表」，${verb}本阶段。`)
    return true
  }

  function resolveCallOfTheUnknown(state, inv, events) {
    for (const threat of inv.threat.filter(item => getThreatEffect(item)?.turnForced === 'callOfTheUnknown').slice()) {
      // 本回合开始之后才入场的弱点没有指定地点，不在当回合结算。
      if (!threat.callTarget) continue
      const finished = inv.investigatedTurnRound === state.round
        && (inv.investigatedThisTurn || []).includes(threat.callTarget)
      if (finished) continue
      removeOne(inv.threat, threat)
      inv.deck = replacePlayerZoneCards(state, inv, shuffle([...inv.deck, threat.code], () => randomValue(state)), 'shuffle')
      info(state, events, `「${cardName(threat.code)}」：${inv.name} 未能调查所选地点，受到 2 点恐惧并洗回牌库。`)
      applyHorror(state, inv, 2, events)
      if (inv.defeated || state.status !== 'playing') return
    }
  }

  return { decisionSeat, actingSeats, seatLocalMove, hubActingSeats, initialHubScenarioMoves, hubInvestigatorChoices, initialHubPreparation, hubStartingDeckReady, validateHubMove, autoHubMove, decisionSeed, moveCost, cardPlayBlockedReason, jakeSkipsOpportunityAttack, canUseExtraEvade, abilityOfMove, actionKind, isSpellAction, restrictedKindOfMove, opportunityAttackEnemies, actionPreview, consumeStartingAdjustments, consumeMulliganBlock, runMulligans, useGoldPocketWatch, resolveCallOfTheUnknown }
}
