import { filterHand, spliceHand } from './hand-icons.js'
import { ALL_CARDS } from '../cards/cards-data.js'
import { cardTitle } from './card-lookup.js'
import { exhaustEnemy } from './enemy-exhaustion.js'
import { offerEncounterLook } from './encounter-look.js'
import { applyPhysicalFace } from './physical-faces.js'
import { enemyIsBody, enemyIsPart, enemyParts, linkEnemyParts } from './enemy-parts.js'
import { enemyAttackStyle } from '../integration/enemy-attack-presentation.js'
import { requestCurrentAgendaRevert } from './agenda-advance-frame.js'
import { nearestEnemies,isEnemyUnengaged } from './enemy-query.js'
import { putInHand } from './hand-entry.js'
import { canDiscardEntireHand, discardPlayerCards, replacePlayerZoneCards, splicePlayerDiscard } from './player-zones.js'
import { createMechanicsApi } from './api-mechanics.js'
import { emitCardAudio, emitPresentation } from './presentation-events.js'
import { noteCardOutcomeSound, withCardOutcomeAudio } from './card-outcome-audio.js'
import { defensePreventsReady } from './location-defenses.js'
import { sinkLocation } from './location-face.js'
import { locationLookCandidates } from './location-look.js'
import { canDiscardControlledAsset, canLeaveControlledAsset, discardControlledAsset } from './asset-departure.js'
// 剧本运行时（scenarioRuntime）从 engine.js 拆出的模块（Phase 6 · 6d-13）。
//
// 剧本内容（遭遇卡、地点、密谋、议程）拿不到引擎内部，只能拿到这个窄接口：
// 放置地点、生成敌人、造成伤害、抽遭遇、推进密谋…… 它本质是「内容层 ↔ 引擎」的边界对象。
// 拆成独立模块后，这个边界从 90 个依赖一眼可见，也方便后续战役插件化时按战役切分。
//
// 依赖注入同前几批；被多个 api 依赖表引用的 doPlay / performTest 用惰性 thunk。

import { linkLocationBySymbols } from './locations.js'
import { removeDoomFromCard } from './act-agenda.js'
import { attachLocationCard, addLocationShroud, setLocationShroudMod, canAttachToLocation, applyLocationAttachmentSurge } from './location-attachments.js'
import { discardEncounterAttachment, encounterCardCannotLeavePlay, rememberScenarioDeckAttachment } from './scenario-decks.js'
import { scenarioRuntimeExtras } from './scenario-runtime-extras.js'
import {
  buildScenarioLocationDeck, chooseScenarioLocationDeck, discardScenarioLocation,
  drawScenarioLocationDeck, scenarioLocationDeckInfo, shuffleScenarioLocationIntoDeck,
} from './alt-decks.js'
import { LOCATION_FLAGS as LOCATION_FLAG_KEYS,
  addBreach, breachOf, breachTotal, locationFlagOf, locationSkullValue, removeBreach, setLocationFlag,
} from './location-state.js'
import { loseResources as applyResourceLoss } from './resource-loss.js'
import { clearCluesOnEnemy, moveClueToEnemy } from './enemy-clues.js'
import { ignoreLimitForRound } from './limits.js'
// 2026-10-28 P2-6：地点交换 / 移出游戏原语（05125 收口；实现与依赖注入见 location-swap.js）。
import { removeLocationFromGame, swapLocationInPlay } from './location-swap.js'
import { afterHandDiscard, afterHandDiscardBatch, afterHandEmptied } from './hand-discard-window.js'
import { discardPlayerCardWithWindow } from './player-discard.js'
import { swarmCardsOf, swarmGroup, returnSwarmCard } from './swarm.js'
import { afterThreatEntered } from './threat-entry.js'
import { ignoreLocationTrigger } from './location-effect-scope.js'
import { beginEncounterEffectScope, endEncounterEffectScope } from './resolution-scope.js'
import { reactionSource } from './reaction-source.js'
import { wrapInvestigatorEffects } from './effect-recipient.js'
import { enemyPlayerEffectBlocked } from './effect-provenance.js'
import { attackHiddenEnemyFromHand } from './hidden-enemy.js'
import { enemyCanEnterLocation } from './enemy-entry.js'
import { enemyCannotBeExhausted } from './enemy-restrictions.js'
import { changeLocationSeals, restoreEnemyLocation, turnLocationIntoEnemy } from './enemy-location.js'
import { setEnemyKeywords } from './enemy-keyword-movement.js'
import { applyInvestigatorForm, replaceLethalHarmWithForm, restoreInvestigatorForm } from './investigator-form.js'
import { grantPurchaseDiscount } from '../campaign/purchase-discount.js'
import { redirectAllyHarm } from './harm-assignment.js'
import { dispatchVehicleEvent, roadHazardOnce } from './road-hazards.js'
import { mechanicState } from './mechanic-state.js'
import { addCardCounter, cardCounterOf } from './card-counters.js'
import { addMarkerLabel, markerLabelsOf, removeMarkerLabel } from '../cards/card-marker-labels.js'
import { changeChaosBag, sealChaosToken } from './chaos-bag.js'
import { capturedAtLocation, capturedLocation, capturedSeats, isCaptured } from './capture.js'
import { removeVehicle } from './vehicles.js'
// P7《暗潮之下》第八章：并行幕（深海之城 v.I/II/III）的运行时入口。
import {
  actsInPlay as actsInPlayList, parallelActs as parallelActsList, appendParallelAct,
  removeParallelAct as removeParallelActInState, completeParallelAct as completeParallelActInState,
  addActToVictory, resolveActCompletion as resolveActCompletionRule,
} from './parallel-acts.js'

export function createScenarioRuntime(deps) {
  const {
    abilityApi,
    EFFECTS,
    addBasicWeakness,
    addDoom,
    addToExplorationDeck,
    // 2026-10-25 第五轮：剧情资产附属到敌人 / 地点当前帷幕读点。
    attachCardTo,
    entityModifierTotal,
    addTrauma,
    addYigsFury,
    advanceAct,
    advanceActDirectly,
    advanceAgenda,
    advanceAgendaTo,
    // P7 幕/议程牌库操作（Harper 07060 的「营救」、flashback 的替代幕）。
    setActDeckCards,
    setAgendaDeckCards,
    awardLocationVictory,
    aliveInvestigators,
    aloofPreventsAttack,
    applyDamage,
    applyHarm, autoEngageAt,
    applyHorror,
    // 2026-10-28 P1：声明式遭遇检定（treacheryRule.test）的失败分支复用引擎同一份 applyPenalty。
    applyPenalty,
    autoEngageAll,
    autoEvadeEnemy,
    doFight,
    beginChaosTest,
    basicWeaknessPool,
    buildExplorationDeck,
    buildTarotDeck,
    campaignCardChange,
    campaignState,
    chooseTarot,
    discardDrawnTarot,
    drawTarot,
    // TIC 捕获/押送：唯一写入口由 engine.js 的 createCapture 提供，这里只做窄接口转发。
    captureSeat,
    freeCapturedSeat,
    canDiscardFromHand,
    canDiscoverClueAt,
    cardDef,
    cardName,
    checkDefeated,
    checkSupplies,
    crossOffSupply,
    damageEnemy,
    defeatAll,
    defeatEnemy,
    checkAssetDefeated,
    discardEnemyCard,
    discardRandomFromHand,
    discardUntilEnemy,
    discardUntilEnemyTrait,
    discardUntilEnemyFromEncounter,
    // 第 2 步 P2.2：第二遭遇牌堆（幽灵界）的建堆/抽牌/洗回/弃牌与公开读数。
    addToExtraEncounterDeck,
    discardFromExtraEncounterDeck,
    discardTopOfExtraEncounterDeck,
    discoverClueAt,
    disengageEnemy,
    doExplore,
    doInvestigate,
    performImmediateAction,
    doPlay,
    searchDeck,
    resourceBank,
    doResign,
    doomCards,
    drawCards,
    drawSetAsideWeakness,
    drawChaosToken,
    drawEncounter,
    drawExtraEncounter,
    replayEncounterRevelation,
    drawMadnessWeakness,
    eliminateInvestigator,
    endChaosTest,
    enemyAttack, enemiesEngagedWith,
    enemyCanBeDefeated,
    enemyCannotAttack,
    enemyCannotBeAttacked,
    enemyFightValue,
    enemyHealth,
    enemyDef,
    engageEnemy,
    expeditionLeaderSeat,
    extraEncounterDeckInfo,
    extraEncounterDecksInfo,
    finishScenario,
    banishEnemyToVictory,
    enemyFace,
    flipEnemyFace,
    flipLocationFace,
    flipScenarioLocation,
    grantSupplies,
    groupPayment,
    // 2026-10-25 第四轮修复 05171b：把修改后的技能值暴露给内容层（区别于印刷基值）。
    getStat,
    getMaxHealth,
    getMaxSanity,
    // 第四循环P2.1：闹鬼结算（印刷 + 授予能力、顺序询问、可取消、可重复）。
    clearHauntedGrants,
    grantHaunted,
    hauntedAbilitiesAt,
    hasSupply,
    hunterStep, resolveHunterMove, resolveHunterMoves, enemyZoneApi, enemyOutcomePublicApi,
    resolveEnemyPhaseOf,
    runEnemyPatrol,
    info,
    investigateTest,
    isLocationHaunted,
    isSpectralLocation,
    isPoisoned,
    isWeaknessCode,
    leaveAsset,
    leadDecisionSeat,
    locName,
    // 2026-10-28：地点特性原语与地点帷幕临时修正（见 location-traits.js / locations.js）。
    locationTraits,
    setLocationShroudMod,
    moveRelicOfAges,
    // 2026-11-13 P1-13：内容层 api.moveCard 的原语依赖（引擎统一走 deck-ops 的规格归一）。
    moveCardTo,
    newCardInstance,
    notifyCluesRemoved,
    performTest,
    placeDoomOnCard,
    placeLocation,
    poisonInvestigator,
    preyTarget,
    privateInfo,
    randomValue,
    // 2026-10-25：05280 的按面向取消窗口（失去行动等）。
    reactionWindow,
    recordVengeance,
    registeredEntry,
    relicOfAges,
    relicOfAgesLocation,
    relocateEnemy, moveEnemyToward,
    relocateInvestigator,
    removeLocation,
    removeOne,
    requestChoice,
    resolveHaunted,
    revealLocation,
    ruleCodeForOriginal,
    scenarioAssetPlayError,
    scenarioBehavior,
    setExpeditionLeader,
    shuffleTarotIntoDeck,
    setExtraEncounterDeck,
    shuffle,
    shuffleIntoExtraEncounterDeck,
    spawnEnemy,
    spawnStoryAsset,
    spawnStoryEnemy,
    spendAction,
    spendClues,
    stepToward,
    suppliesAtLocation,
    suppliesFor,
    syncClues,
    tarotInfo,
    tarotOrientation,
    tarotRemaining,
    // Phase 7（第 116 轮）：条目写「揭示的混乱标记」日志时用的中文标记名（与引擎日志同源）。
    tokenLabel,
    vengeancePoints,
    yigsFury,
    // P8（M3 食梦者）：隐私手牌（Hidden 遭遇卡）读写（见下方 api.hiddenCards）。
    placeHiddenCard,
    discardHiddenCard,
    hasHiddenCard,
    removeHiddenMarker,
  } = deps

  // 沉睡敌人（enemyRule.slumbering）的读点依赖：按当前印刷面查条目；文本被抹除即失效。
  // 这里的守卫只拒绝**明确来自玩家卡**的效果，敌人阶段/剧本自动结算（无来源帧）照常。
  const slumberDeps = { entryOf: registeredEntry, isBlanked: deps.enemyTextBlanked }

function scenarioRuntime(state, events, testSource = null) {
  const peekLocation = (seat, id) => {
    const loc = state.locations.find(loc => loc.id === id)
    if (!loc) return false
    requestChoice(state, { kind: 'card', seat, source: 'peekLocation', prompt: '查看地点的已揭示面，然后继续（不改变地点的揭示状态）。',
      options: [{ id: 'done', cardCode: loc.originalCode || loc.code, label: loc.name }] })
    return true
  }
  const allyHarm = (owner, asset, amount, kind) => redirectAllyHarm(state, owner, asset, amount, kind, {
    cardDef, maxHealth: getMaxHealth, maxSanity: getMaxSanity, choose: options => requestChoice(state, options),
    place: (inv, count, type) => applyHarm(state, inv, type === 'damage' ? count : 0, type === 'horror' ? count : 0, events, true),
  })
  const api = wrapInvestigatorEffects(state, {
    // 2026-11-13 P1-13：`api.tsk` 别名——条目面（ctx.api 摊平 mechanics）与场景运行时看到同一份
    // 机制视图；09751 等按 `api.tsk.concealed` 读，此前只有 `api.mechanics.tsk` 导致崩溃。
    get tsk () { return this.mechanics?.tsk || null },
    lookEncounterTop: (seat, count, options = {}) => {
      const countToRead = Math.min(state.encounterDeck.length, Math.max(0, count))
      const inv = state.investigators[seat]
      const reacts = countToRead > 0 && registeredEntry(inv?.code)?.investigator?.encounterLook
      const cards = reacts
        ? state.encounterDeck.splice(-countToRead).reverse()
        : countToRead ? state.encounterDeck.slice(-countToRead).reverse() : []
      if (reacts) {
        const result = offerEncounterLook(state, seat, cards, events, { reactionWindow })
        state.encounterDeck.push(...result.cards.slice().reverse())
        if (result.putOnTop) state.encounterDeck.push(result.putOnTop)
      }
      if (cards.length) requestChoice(state,{kind:'look',source:options.source || 'lookEncounterTop',seat,
        prompt:'查看遭遇牌库顶的卡牌（从上到下），然后继续结算。',
        options:[{id:'continue',label:'继续',cardCodes:cards}]})
      return cards
    },
    /**
     * 2026-11-13 P1-13：查看牌库顶并取若干张（09590a/09583/维多利亚学院等章节点名的原语）。
     * options: { zone:'deck', count, choose, arrange, returnStrategy:'shuffle'|'top', source }
     * 返回选中的卡号数组（已放入手牌）。
     */
    lookAt: (seat, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv) throw new RangeError(`lookAt 座位无效：${JSON.stringify(seat)}`)
      if ((options.zone || 'deck') !== 'deck') throw new Error('lookAt 目前只支持牌库')
      const count = Math.max(0, Math.min(Number(options.count) || 1, inv.deck.length))
      if (!count) return []
      const top = inv.deck.splice(inv.deck.length - count, count)
      const choose = Math.max(0, Math.min(Number(options.choose ?? 0), top.length))
      const pool = [...top]
      const chosen = []
      while (chosen.length < choose && pool.length) {
        const answer = requestChoice(state, { kind: 'card', seat, source: options.source || 'lookAt',
          prompt: `查看牌库顶 ${count} 张，选择 ${choose} 张加入手牌（其余返回牌库）。`,
          options: pool.map((code, index) => ({ id: String(index), label: cardName(code), cardCode: code })) })
        const index = Number(answer)
        if (!Number.isInteger(index) || !pool[index]) break
        chosen.push(pool.splice(index, 1)[0])
      }
      for (const code of chosen) putInHand(state, inv, code)
      const rest = [...pool]
      if (options.returnStrategy === 'shuffle') {
        for (const code of rest) inv.deck.push(code)
        if (typeof shuffle === 'function') shuffle(inv.deck)
      } else {
        rest.reverse()
        for (const code of rest) inv.deck.push(code)
      }
      info(state, events, `🔎 ${inv.name} 查看牌库顶 ${count} 张，取走 ${chosen.length} 张。`)
      return chosen
    },
    /**
     * 2026-11-13 P1-13：内容层通用移卡入口（withoutATrace 空洞/放一边等）。
     * 规格与引擎 `moveCardTo` 相同；`ownerSeat`/`seat` 是选项（不属于规格），此前章节写进规格会触发严格校验。
     */
    moveCard: (rawSpec = {}) => {
      const { ownerSeat = null, seat = null, ...spec } = rawSpec
      const inv = state.investigators[ownerSeat ?? seat ?? state.currentSeat ?? 0]
      if (!inv) throw new RangeError('moveCard 座位无效')
      return moveCardTo(state, inv, spec, events)
    },
    /** 2026-11-13 P1-13：免费打出一张手牌（09683/珠宝匠之路等「按成功点数免费打出」）。 */
    playCardFromHandFree: (seat, code, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv || !inv.hand.includes(code)) return false
      doPlay(state, seat, code, events, false, true)
      info(state, events, `🎁 ${inv.name} 免费打出「${cardName(code)}」。`)
      return true
    },
    /** 2026-11-13 P1-13：在指定卡上放毁灭（09717 等）。 */
    placeDoomOnCard: (card, amount = 1) => placeDoomOnCard(state, card, amount, events, { silent: true }),
    enemyOutcomes:enemyOutcomePublicApi(state,events),
    enemyZones:enemyZoneApi(state,events),
    mechanics: createMechanicsApi(state, {
      abilityApi: () => abilityApi(state, events),
      disengageEnemy: enemy => disengageEnemy(state, enemy),
      resolveTekeliTop: (seat, options) => abilityApi(state, events).resolveTekeliTop(seat, options),
      enemyZones:enemyZoneApi(state,events),
      choice: spec => requestChoice(state, spec), cardName,
      drawCard: (seat, code, options) => {
        if (options?.scenarioDeckId) return drawEncounter(state, state.investigators[seat], events, { code, ...options })
        state.encounterDeck.push(code)
        return drawEncounter(state, state.investigators[seat], events)
      },
      cardsSeen: (deck, seat, cards) => scenarioBehavior(state).scenarioCardsSeen?.(state, deck, seat, cards, scenarioRuntime(state, events)),
      floodChanged: context => reactionWindow(state, 'floodChanged', { when: 'floodChanged', ...context }, events, { allowNested: true }),
      // 2026-11-13 P1-1：与 abilityApi 同一个派发口径（内容层经 api.mechanics.tsk 揭露/变换时开窗）。
      wouldExpose: (state, context) => deps.hasWindowListener(state, 'tskWouldExpose')
        ? reactionWindow(state, 'tskWouldExpose', { when: 'tskWouldExpose', ...context }, events, { allowNested: true }) : context,
      engageExposedEnemy: locationId => deps.autoEngageAt(state, locationId, events),
      exposed: (state, context) => reactionWindow(state, 'tskExposed', { when: 'tskExposed', ...context }, events, { allowNested: true }),
      // 2026-11-13 P1-11：与 abilityApi 同一放置重定向读点（09517）。
      redirectConcealedLocation: (state, locationId) =>
        scenarioBehavior(state).redirectConcealedLocation?.(state, locationId) ?? locationId,
      keyShifted: (state, context) => reactionWindow(state, 'tskKeyShifted', { when: 'tskKeyShifted', ...context }, events, { allowNested: true }),
      entryError: (seat, destination) => deps.mechanicsEntryError?.(state, seat, destination) || null,
      directDamage: (seat, amount) => applyDamage(state, state.investigators[seat], amount, events, true),
      moveInvestigator: (seat, destination) => relocateInvestigator(state, seat, destination, events, null, { reason: 'vehicle' }),
      // 道路危害的两个分发口：`vehicleLeft` 在移动前（乘客仍算在出发地）、`vehicleEntered` 在移动后。
      vehicleLeft: event => dispatchVehicleEvent(state, 'left', event, () => scenarioRuntime(state, events)),
      vehicleEntered: event => dispatchVehicleEvent(state, 'entered', event, () => scenarioRuntime(state, events)),
      placeLocation: id => { placeLocation(state, id, events); return state.locations.some(loc => loc.id === id) ? id : null },
      giveArtifact: (seat, code) => scenarioRuntime(state, events).giveAsset(seat, code),
    }),
    grantedBasicInvestigate: seat => performImmediateAction(state, seat, events, 'basicInvestigation', { actionKinds:['investigate'],basicOnly:true }),
    scoutEncounterTop: (seat, options = {}) => {
      const count = Math.min(state.encounterDeck.length, Math.max(0, options.count || 0))
      const cards = state.encounterDeck.splice(state.encounterDeck.length - count, count).reverse()
      const maximum = Math.min(cards.length, Math.max(0, options.discardUpTo ?? Math.floor(cards.length / 2)))
      const discarded = []
      while (discarded.length < maximum && cards.length) {
        const answer = requestChoice(state, { kind: 'card', source: options.source || 'scoutEncounterTop', seat,
          prompt: `查看的遭遇牌：可再弃掉至多 ${maximum - discarded.length} 张。`, canSkip: true,
          options: [{ id: 'done', label: '不再弃牌' }, ...cards.map((code,index) => ({id:String(index),cardCode:code,label:cardName(code)}))] })
        if (answer === 'done') break
        discarded.push(cards.splice(Number(answer), 1)[0])
      }
      state.encounterDiscard.push(...discarded)
      const ordered = []
      while (cards.length > 1 && options.arrange !== false) {
        const answer = requestChoice(state, { kind: 'card', source: options.source || 'scoutEncounterTop', seat,
          prompt: '选择下一张放回牌库顶的牌（由顶至底）。',
          options: cards.map((code,index) => ({id:String(index),cardCode:code,label:cardName(code)})) })
        ordered.push(cards.splice(Number(answer),1)[0])
      }
      ordered.push(...cards)
      state.encounterDeck.push(...ordered.reverse())
      return { count, discarded: discarded.length }
    },
    shuffleLocationPositions: (ids, options = {}) => {
      const locations = ids.map(id => state.locations.find(location => location.id === id)).filter(Boolean)
      const locationIds=new Set(locations.map(location=>location.id))
      for(const attachment of (state.playerLocationAttachments || []).slice()) {
        if(!locationIds.has(attachment.location)) continue
        state.playerLocationAttachments.splice(state.playerLocationAttachments.indexOf(attachment),1)
        const owner=state.investigators[attachment.ownerSeat]
        if(owner) discardPlayerCards(state,owner,attachment.code)
      }
      const positions = locations.map(location => Object.fromEntries(['id','x','y','position','connections'].filter(key => Object.hasOwn(location,key)).map(key => [key,structuredClone(location[key])])))
      const shuffled = shuffle(locations.map(location => structuredClone(location)), () => randomValue(state))
      for (const [index, old] of locations.entries()) {
        for (const card of old.attachments || []) {
          if (card.ownerSeat != null) discardPlayerCards(state,state.investigators[card.ownerSeat],card.code)
          else discardEncounterAttachment(state, card)
        }
        const next = { ...shuffled[index], ...positions[index], attachments: [], clues:0,doom:0,damage:0,horror:0,resources:0,veiledRevealed:false }
        for (const key of ['tokens','counters','useTokens','breaches','breach','fog','fogCode','shroudMod']) delete next[key]
        state.locations[state.locations.indexOf(old)] = next
      }
      return ids
    },
    placeEnemyCardUnderAsset: (enemy, asset, options = {}) => {
      if (!state.enemies.includes(enemy) || !asset) return false
      if (enemy.hostId) { returnSwarmCard(state, enemy); return true }
      else {
        for (const member of swarmGroup(state, enemy).slice(1)) returnSwarmCard(state, member)
        disengageEnemy(state, enemy)
        removeOne(state.enemies, enemy)
      }
      asset.attachments ||= []
      asset.attachments.push({ id: enemy.id, code: enemy.originalCode || enemy.code, facedown: options.facedown !== false, encounterAttached: true })
      return true
    },
    fight: (seat, enemyId, options = {}) => doFight(state, seat, { ...options, enemyId }, events, true),
    info: text => info(state, events, text),
    publicInfo: text => info(state, events, text, null, { public: true }),
    // 提前播放之后会统一写入日志的正文时，可以只发演出提示。
    present: (text, presentation, { log = true } = {}) => log
      ? info(state, events, text, presentation)
      : emitPresentation(state, events, { type: 'presentation', ...presentation, text }),
    cardName: code => cardName(code),
    cardTitle,
    cardType: code => cardDef(code)?.type || null,
    cardTraits: code => cardDef(code)?.traits || [],
    // 混乱标记的中文名：「旧印」「骷髅」…（条目写日志时用，不要复制标签表）。
    tokenLabel: token => tokenLabel(token),
    changeChaosBag: (token, amount, options) => changeChaosBag(state, token, amount, options),
    random: () => randomValue(state),
    // 剧本标记：内容层与卡条目共用同一个 API（卡文件不得直接写 state.scenarioFlags）。
    scenarioFlag: key => state.scenarioFlags?.[key] ?? null,
    remember: fact => {
      if (typeof fact !== 'string' || !fact.trim()) throw new TypeError('Invalid remembered fact')
      state.scenarioFlags.remembered ||= []
      if (!Array.isArray(state.scenarioFlags.remembered)) throw new TypeError('Invalid remembered facts store')
      if (state.scenarioFlags.remembered.includes(fact)) return false
      state.scenarioFlags.remembered.push(fact)
      return true
    },
    setScenarioFlag: (key, value = true) => {
      state.scenarioFlags ||= {}
      if (value === undefined || value === null) delete state.scenarioFlags[key]
      else state.scenarioFlags[key] = value
      return state.scenarioFlags[key] ?? null
    },
    shuffle: list => shuffle(list, () => randomValue(state)),
    defeatAll: () => defeatAll(state, events),
    discardUntilEnemyTrait: trait => discardUntilEnemyTrait(state, trait, events),
    decideSeat: () => leadDecisionSeat(state),
    preyTarget: (rule, seats) => preyTarget(state, rule, seats),
    // 2026-10-25 第四轮修复 05171b：读取「修改后」的技能值（含被动/效果修正，区别于印刷基值）。
    investigatorStat: (seat, skill) => {
      const inv = state.investigators[seat]
      return inv ? getStat(state, inv, skill) : 0
    },
    ruleCode: original => ruleCodeForOriginal(original),
    basicWeaknesses: trait => basicWeaknessPool().filter(code =>
      (cardDef(code)?.traits || []).some(value => String(value).toLowerCase() === String(trait).toLowerCase())),
    isWeaknessCode: code => isWeaknessCode(code),
    grantOpeningHandBonus: (seat, amount = 1) => {
      const inv = state.investigators[seat]
      inv.openingHandBonus = (inv.openingHandBonus || 0) + amount
    },
    searchStartingCards: (seat, filters = {}) => searchDeck(state, seat, {
      ...filters, choose: filters.choose || 1, optional: true, shuffle: true,
    }, events),
    searchAndPlayFromDeck: (seat, filters = {}) => {
      const found = searchDeck(state, seat, { ...filters, choose: 1, shuffle: true,
        optional: true, playFound: true }, events)
      for (const code of found) {
        const discount = filters.free ? deps.playCost(state, state.investigators[seat], cardDef(code)) : 0
        doPlay(state, seat, code, events, false, true, null, null, null, null, discount)
      }
      return found
    },
    replaceBasicWeaknessFromDeck: seat => {
      const inv = state.investigators[seat]
      const weaknesses = [...new Set(inv.deck.filter(code => cardDef(code)?.subtype === 'basicweakness'))]
      const pool = basicWeaknessPool(state)
      if (!weaknesses.length || !pool.length) return null
      const selected = requestChoice(state, { kind: 'search', source: 'replaceBasicWeakness', seat,
        prompt: '可以替换一张基础弱点，并承受 1 点创伤。',
        options: [{ id: 'skip', label: '不替换' }, ...weaknesses.map(code => ({ id: code, cardCode: code, label: cardName(code) }))] })
      if (selected === 'skip') return null
      const index = inv.deck.indexOf(selected)
      if (index < 0) return null
      const candidates = pool.filter(code => code !== selected)
      if (!candidates.length) return null
      const replacement = candidates[Math.floor(randomValue(state) * candidates.length)]
      const kind = requestChoice(state, { kind: 'trauma', source: 'replaceBasicWeakness', seat,
        prompt: '选择承受 1 点创伤。', options: [{ id: 'physical', label: '肉体创伤' }, { id: 'mental', label: '精神创伤' }] })
      inv.deck.splice(index, 1, replacement)
      inv.deck = replacePlayerZoneCards(state, inv, shuffle(inv.deck, () => randomValue(state)), 'shuffle')
      campaignCardChange(state.campaign, seat, selected, 'remove', '梦境')
      campaignCardChange(state.campaign, seat, replacement, 'add', '梦境')
      addTrauma(state, seat, kind, 1, events)
      if (kind === 'physical') inv.damage += 1
      else inv.horror += 1
      return replacement
    },
    spendAction: seat => spendAction(state, state.investigators[seat]),
    spendAdditionalAction: seat => {
      const inv = state.investigators[seat]
      if (!inv || inv.actionsLeft < 1) return false
      const previous = state._actionPaid
      try {
        delete state._actionPaid
        spendAction(state, inv)
        return true
      } catch (error) {
        if (error?.message?.startsWith('行动点不足')) return false
        throw error
      } finally {
        if (previous !== undefined) state._actionPaid = previous
      }
    },
    campaignCardChange: (...args) => campaignCardChange(...args),
    // 第 2 步 P2.10：战役资产加入某位调查员的战役牌组（不占 30 张，下一章带入）。
    campaignCard: (code, seat = 0, reason, options) => campaignCardChange(state.campaign, seat, code, 'add', reason || '剧情奖励', options),
    locName: id => locName(state, id),
    locationDistance: (from, targets) => {
      const queue = [[from, 0]]
      const seen = new Set([from])
      for (const [id, steps] of queue) {
        if (targets.includes(id)) return steps
        const location = state.locations.find(candidate => candidate.id === id)
        for (const next of location?.connections || []) {
          if (seen.has(next)) continue
          seen.add(next)
          queue.push([next, steps + 1])
        }
      }
      return -1
    },
    locationName: id => state.locations.find(location => location.id === id)?.name || id,
    // 2026-10-28：地点特性原语（location-traits.js）。内容层（章节 behavior / 地点条目）用它
    // 授予/撤销运行时特性；连接重算与投影的 grantedTraits 都由原语内部完成。
    addLocationTrait: (location, trait, options = {}) => locationTraits.add(state, location, trait, options),
    removeLocationTrait: (location, trait, options = {}) => locationTraits.remove(state, location, trait, options),
    grantedLocationTraits: location => locationTraits.granted(location),
    // 地点帷幕的临时修正（如「直到皮博迪先生重整，该地点 -1 帷幕」）；撤销时反向调用。
    setShroudMod: (location, amount) => setLocationShroudMod(location, amount),
    autoEngageAll: () => autoEngageAll(state, events),
    place: (id, seat) => placeLocation(state, id, events, seat),
    placePrintedLocation: (code, options = {}) => {
      const matches = Object.values(state.scenario.locations || {}).filter(loc => (loc.originalCode || loc.code) === code)
      if (matches.length !== 1) throw new Error(`Printed location placement requires one physical identity: ${code}`)
      const id = matches[0].id
      placeLocation(state, id, events, options.seat)
      if (options.reveal !== false) revealLocation(state, id, events, options.seat ?? null)
      return id
    },
    placeLocationVariant: (value, choices, options = {}) => {
      if (typeof value !== 'string' || !choices || typeof choices !== 'object' || Array.isArray(choices)
        || Object.values(choices).some(code => typeof code !== 'string' || !code)) throw new TypeError('无效地点变体')
      return Object.hasOwn(choices, value) ? api.placePrintedLocation(choices[value], options) : false
    },
    reveal: (id, seat = null) => revealLocation(state, id, events, seat),
    remove: id => removeLocation(state, id, events),
    turnLocationIntoEnemy: (id, face, options) => {
      const enemy = turnLocationIntoEnemy(state, id, face, options)
      if (enemy) emitCardAudio(state, events, { kind: 'cardOutcome', effects: [{ sound: 'hybridReveal' }] })
      return enemy
    },
    replaceLethalHarmWithForm: (seat, context, spec) => replaceLethalHarmWithForm(state, state.investigators[seat], context, spec),
    applyInvestigatorForm: (seat, spec) => applyInvestigatorForm(state, state.investigators[seat], spec),
    restoreInvestigatorForm: seat => restoreInvestigatorForm(state.investigators[seat]),
    grantPurchaseDiscount: (seat, spec) => grantPurchaseDiscount(state.campaign, seat, spec),
    setEnemyKeywords: (enemy, keywords, spec) => setEnemyKeywords(state, enemy, keywords, spec),
    restoreEnemyLocation: (id, options) => restoreEnemyLocation(state, id, options),
    changeLocationSeals: (id, delta) => changeLocationSeals(state, id, delta),
    // 2026-10-28 P2-6：地点交换 / 移出游戏（05125 探访巫宅）。旧地点上的线索/毁灭/地点附属/
    // 玩家地点附属/敌人/调查员迁移语义由原语统一处理，卡条目不再写 state.locations。
    swapLocation: (fromId, toId, options = {}) => {
      // P7 TDC obsidianCanyons 11648–11652：「不能被移动或离场」的地点声明（同一判定入口）。
      const from = state.locations.find(location => location.id === fromId)
      const rule = registeredEntry(from?.originalCode || from?.code)?.locationRule
      if ((rule?.cannotLeavePlay === true || rule?.cannotBeMoved === true) && options.force !== true) return null
      return swapLocationInPlay(state, events, fromId, toId, options, {
        placeLocation, removeLocation, relocateInvestigator, relocateEnemy,
      })
    },
    removeLocationFromGame: (id, options = {}) => {
      const location = state.locations.find(item => item.id === id)
      const rule = registeredEntry(location?.originalCode || location?.code)?.locationRule
      if ((rule?.cannotLeavePlay === true || rule?.cannotBeMoved === true) && options.force !== true) return null
      return removeLocationFromGame(state, events, id, options, {
        removeLocation, discardEnemyCard,
      })
    },
    // 「放进遭遇牌库并洗牌」：把牌洗回遭遇牌库（地点 / 诡计卡通用模板）。
    // 逐字等价于「encounterDeck.push(...codes) 后 api.shuffleEncounterDeck()」：只消耗一次洗牌随机。
    shuffleIntoEncounterDeck: (codes, options = {}) => {
      const list = Array.isArray(codes) ? codes.filter(Boolean) : [codes].filter(Boolean)
      if (!list.length) return (state.encounterDeck || []).length
      state.encounterDeck = [...(state.encounterDeck || []), ...list]
      if (options.shuffle !== false) state.encounterDeck = shuffle(state.encounterDeck, () => randomValue(state))
      return state.encounterDeck.length
    },
    // 场景区「放一边」取卡（地点入场 / 洗入遭遇牌库；同类写法散落在多张循环卡里）。
    takeFromSetAside: code => {
      const setAside = state.scenarioZones?.setAside
      if (!Array.isArray(setAside)) return false
      const index = setAside.indexOf(String(code))
      if (index < 0) return false
      setAside.splice(index, 1)
      return true
    },
    spawnSetAsideEnemy: (code, location) => {
      const pile = state.scenarioZones?.setAside
      const index = pile?.indexOf(code) ?? -1
      if (index < 0) return null
      pile.splice(index, 1)
      const enemy = spawnEnemy(state, code, location, null, true, false, null, { retainOnFailure: true })
      if (!enemy) pile.splice(index, 0, code)
      return enemy
    },
    transferAsideToPursuit: () => {
      const zones = state.scenarioZones
      if (!zones?.harbingerAside) return false
      zones.pursuit ||= []
      zones.pursuit.push(zones.harbingerAside)
      delete zones.harbingerAside
      return true
    },
    addPursuitReminder: code => {
      state.scenarioZones ||= {}
      const reminders = (state.scenarioZones.pursuitReminders ||= [])
      if (!reminders.includes(code)) reminders.push(code)
    },
    spawnPursuingEnemy: (entry, location, engageSeat = null) => {
      const pursuit = state.scenarioZones?.pursuit
      const index = pursuit?.indexOf(entry) ?? -1
      if (index < 0) return null
      pursuit.splice(index, 1)
      const enemy = spawnEnemy(state, entry.code, location, engageSeat, true, false, null, {
        retainOnFailure: true, forceEngage: engageSeat != null,
      })
      if (!enemy) {
        pursuit.splice(index, 0, entry)
        return null
      }
      enemy.damageTaken = entry.damageTaken || 0
      if (entry.resources) enemy.harbingerResources = entry.resources
      return enemy
    },
    // 搜索遭遇牌库 / 弃牌堆：取出**一张指定的物理卡**（07090「查找一个[[深潜者]]敌人」这类
    // 搜索效果的唯一写入口）。牌库按「顶到底」找（牌库是 push/pop 栈，顶部在末尾），
    // 弃牌堆同样从末尾找。找不到返回 null，调用方不需要直接写 state.encounterDeck。
    takeEncounterCard: (code, options = {}) => {
      if (!code) return null
      const wanted = String(code)
      const piles = options.pile ? [options.pile] : options.discardFirst
        ? ['encounterDiscard', 'encounterDeck'] : ['encounterDeck', 'encounterDiscard']
      for (const pile of piles) {
        const list = pile === 'encounterDeck' ? state.encounterDeck : state.encounterDiscard
        if (!Array.isArray(list)) continue
        const index = list.lastIndexOf(wanted)
        if (index < 0) continue
        list.splice(index, 1)
        return { pile }
      }
      return null
    },
    // 「这个敌人能不能进入某个地点」的权威只读读点（搜索/生成候选过滤，例如 07090）。
    // 与生成、猎人移动共用 enemyCanEnterLocation 的同一份实现，卡面不重写 enterOnlyTraits。
    isLocationMirageCleared: locationId => scenarioBehavior(state).isClearedOfMirages?.(state, locationId) === true,
    canEnemyEnterLocation: (enemyOrCode, locationId) => {
      if (!enemyOrCode || !locationId) return false
      const entity = typeof enemyOrCode === 'string'
        ? { code: enemyOrCode, originalCode: enemyOrCode } : enemyOrCode
      return enemyCanEnterLocation(state, entity, locationId)
    },
    putGlobalEnemy: code => {
      const def = enemyDef(code)
      if (!def) return null
      const existing = state.enemies.find(enemy => enemy.code === code && enemy.global)
      if (existing) return existing
      const enemy = newCardInstance(state, code, { originalCode:code, name:def.name,
        fight:def.fight,evade:def.evade,health:def.healthPerInvestigator ? def.healthPerInvestigator*state.numInvestigators : def.health,
        damage:def.damage,horror:def.horror,massive:!!def.massive,elite:!!def.elite,traits:[...(def.traits || [])],
        victory:def.victory || 0, damageTaken:0,doom:0,clues:0,attachments:[],exhausted:false,
        location:null,engagedSeat:null,global:true,face:'back',rotation:0 })
      state.enemies.push(enemy)
      return enemy
    },
    rotateGlobalEnemy: (enemy, degrees) => { if (enemy?.global) enemy.rotation=((enemy.rotation || 0)+degrees)%360 },
    placeGlobalEnemyAt: (enemy, locationId) => {
      if (!enemy?.global) return false
      enemy.global=false; enemy.face='front'
      relocateEnemy(state, enemy, locationId, events)
      autoEngageAll(state,events)
      return true
    },
    spawn: (code, location, options = {}) => spawnEnemy(state, code, location, null, true, false, null, options),
    linkEnemyParts: (bodyId, partIds) => linkEnemyParts(state, bodyId, partIds),
    spawnEngaged: (code, location, seat, options = {}) => spawnEnemy(state, code, location, seat, options.ignoreSpawn === true),
    // P7 TDC 11706/11707：「额外执行一次该敌人的巡逻关键词」——与敌人阶段同一个 patrolMove 实现，
    // 成功移动时记录 enemy.lastPatrolRound（内容层据此判断「本轮是否已巡逻」）。
    runEnemyPatrol: (enemy, options = {}) => {
      const actual = state.enemies.find(item => item.id === (typeof enemy === 'string' ? enemy : enemy?.id))
      if (!actual) return false
      return Boolean(runEnemyPatrol(state, actual, events))
    },
    // P7 TDC：章节 behavior 也需要「给任意卡放计数器 / 按指定标记封印 / 解除封印」的写入口。
    // 能力面（api.misc/api.card）与本处共用同一实现，避免 behavior 侧出现直写或无法闭合。
    addCardCounter: (card, id, amount = 1, options = {}) => addCardCounter(card, id, amount, options),
    cardCounterOf: (card, id) => cardCounterOf(card, id),
    sealChaosTokenFromBag: (token, card) => {
      if (!card?.id || token == null) return null
      sealChaosToken(state, token, card.id, Number.isInteger(state._resolvingSeat) ? state._resolvingSeat : null)
      return token
    },
    releaseSealedToken: (card, token = '0') => {
      const entry = (state.chaos?.sealed || []).find(item => item.source === card?.id && item.token === token)
      if (!entry) return null
      state.chaos.sealed = state.chaos.sealed.filter(item => item !== entry)
      state.sealedTokens = state.chaos.sealed.map(item => item.token)
      state.chaosBag.push(entry.token)
      return entry.token
    },
    // P7 TDC obsidianCanyons 11658：「搜索遭遇牌库和遭遇弃牌堆，找出一名[[怪物]]敌人，将其生成并与你交战」。
    // 读点：引擎唯一「按印刷数据搜索遭遇牌并生成」入口；伤害/生成/牌堆移除三件事在一处收口。
    searchEncounterCard: ({ traits = [], type = 'enemy', from = ['deck', 'discard'], spawn = null,
      seat = null, shuffleDeck = true } = {}) => {
      const wanted = traits.map(trait => String(trait).toLowerCase())
      const matches = code => {
        const def = cardDef(code)
        if (!def) return false
        if (type && def.type !== type) return false
        if (!wanted.length) return true
        return (def.traits || []).some(trait => wanted.includes(String(trait).toLowerCase()))
      }
      let found = null
      for (const pile of from) {
        if (pile === 'deck') {
          state.encounterDeck ||= []
          for (let index = state.encounterDeck.length - 1; index >= 0; index -= 1) {
            if (matches(state.encounterDeck[index])) { found = { pile, index, code: state.encounterDeck[index] }; break }
          }
        } else if (pile === 'discard') {
          state.encounterDiscard ||= []
          for (let index = state.encounterDiscard.length - 1; index >= 0; index -= 1) {
            if (matches(state.encounterDiscard[index])) { found = { pile, index, code: state.encounterDiscard[index] }; break }
          }
        }
        if (found) break
      }
      if (!found) return null
      const list = found.pile === 'deck' ? state.encounterDeck : state.encounterDiscard
      list.splice(found.index, 1)
      info(state, events, `🔎 从遭遇${found.pile === 'deck' ? '牌库' : '弃牌堆'}找到「${cardName(found.code)}」。`)
      if (found.pile === 'deck' && shuffleDeck !== false && state.encounterDeck.length) {
        state.encounterDeck = shuffle(state.encounterDeck, () => randomValue(state))
      }
      if (spawn === 'engaged' && Number.isInteger(seat)) {
        const inv = state.investigators[seat]
        if (inv) spawnEnemy(state, found.code, inv.location, seat)
      }
      return found.code
    },
    // 从玩家牌/无目录数据生成的敌人（04331 飞天水螅：把牌库顶的牌视为敌人）。
    spawnStoryEnemy: (code, location, stats = {}, extra = {}) => spawnStoryEnemy(state, code, location, stats, extra, events),
    attack: (enemy, inv) => enemyAttack(state, enemy, inv, events, '剧本效果', { kind: 'effect' }),
    // Presentation-only wrapper for attacks without an enemy entity. Resolution
    // keeps the original separate damage/horror calls and reaction semantics.
    presentAttack: (spec, resolve) => {
      const inv = state.investigators[spec.seat]
      if (!inv) return
      const origin = { ...enemyAttackStyle({code:spec.code}), code:spec.code, name:spec.name, sourceKind:'global' }
      info(state, events, spec.text, {kind:'attack',direction:'incoming',presentationStage:'threat',
        ...origin,seat:inv.seat,location:inv.location,damage:spec.damage||0,horror:spec.horror||0})
      return resolve({
        damage: (seat,n) => applyHarm(state,state.investigators[seat],n,0,events,undefined,null,false,null,origin),
        horror: (seat,n) => applyHarm(state,state.investigators[seat],0,n,events,undefined,null,false,null,origin),
      })
    },
    protectFromEnemyAttack: (enemy, seat) => {
      if (!enemy || !state.investigators[seat]) return false
      enemy.attackProtection ||= {}
      enemy.attackProtection[seat] = state.round
      return true
    },
    attackWithSwarm: (enemy, target) => {
      const inv = typeof target === 'number' ? state.investigators[target] : target
      if (!enemy || !inv) return false
      for (const member of swarmGroup(state, enemy)) {
        if (inv.defeated || inv.resigned) break
        if (!state.enemies.includes(member)) continue
        enemyAttack(state, member, inv, events, '蜂拥敌人攻击', { kind: 'effect' })
      }
      return true
    },
    defeatEnemy: (target, options = {}) => {
      const enemy = typeof target === 'string' ? state.enemies.find(item => item.id === target) : target
      if (!enemy || !state.enemies.includes(enemy) || !enemyCanBeDefeated(state, enemy, options.source, options.seat)) return false
      // 沉睡：玩家卡效果不能击败它（剧本/遭遇来源照常，例如翻面后的结算）。
      if (enemyPlayerEffectBlocked(state, enemy, slumberDeps)) return false
      if (options.seat != null) enemy.defeatedBy = options.seat
      return defeatEnemy(state, enemy, events,options)
    },
    attackFromHiddenEnemy: (seat, code, options = {}) => {
      return attackHiddenEnemyFromHand(state,state.investigators[seat],code,{cardDef,enemyAttack,events,source:options.source || code})
    },
    // 「无视卡牌效果」通用开关（失落时代 P2）：共享解析器与章节 behavior 在
    // 自己的攻击循环里也能用同一份判定。Phase 3（D1）起，敌人自己的卡面声明优先。
    cannotAttack: enemy => enemyCannotAttack(state, enemy),
    cannotBeAttacked: enemy => enemyCannotBeAttacked(state, enemy),
    // 冷漠（aloof）：剧本自己的攻击行动在列出目标和结算前要问这个读点，
    // 否则会绕过 doFight 的冷漠限制（如课外活动的炼金试剂攻击）。
    aloofPreventsAttack: (enemy, inv = state.investigators[state.currentSeat], options = {}) =>
      aloofPreventsAttack(state, inv, enemy, options),
    harm: (seat, { damage = 0, horror = 0, direct = false } = {}, presentation) =>
      applyHarm(state, state.investigators[seat], damage, horror, events, direct, null, false, null, presentation),
    damage: (seat, n, presentation) => applyDamage(state, state.investigators[seat], n, events, undefined, presentation),
    horror: (seat, n) => applyHorror(state, state.investigators[seat], n, events),
    healDamage: (seat, n) => deps.healDamageFrom(state, state.investigators[seat], n, events, { log: false }),
    removeInvestigatorHarm: (seat, kind, amount) => {
      const inv = state.investigators[seat]
      if (!inv || !['damage', 'horror'].includes(kind) || !Number.isSafeInteger(amount) || amount <= 0) return 0
      const removed = Math.min(inv[kind] || 0, amount)
      inv[kind] = (inv[kind] || 0) - removed
      return removed
    },
    healHorror: (seat, n) => {
      const inv = state.investigators[seat]
      inv.horror = Math.max(0, inv.horror - n)
    },
    directDamage: (seat, n, presentation) => applyDamage(state, state.investigators[seat], n, events, true, presentation),
    directHorror: (seat, n) => applyHorror(state, state.investigators[seat], n, events, true),
    assetsFirstDamage: (seat, n) => applyHarm(state, state.investigators[seat], n, 0, events, false, null, true),
    controlledAssetFirstDamage: (seat, n) => applyHarm(state, state.investigators[seat], n, 0, events, false, null, false, 'controlledAssetFirst'),
    canMoveTo: (seat, destination) => deps.canMoveTo(state, seat, destination),
    moveInvestigator: (seat, destination, options) => relocateInvestigator(state, seat, destination, events,null,options),
    moveEnemy: (enemy, destination, options) => enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      ? false : relocateEnemy(state, enemy, destination, events, options),
    moveEnemyToward: (enemy,destination,options) => moveEnemyToward(state,enemy,destination,events,options),
    resolveHunterMove: (enemy,options) => resolveHunterMove(state,enemy,events,options),
    resolveHunterMoves: options => resolveHunterMoves(state,events,options),
    stepToward: (from, to) => stepToward(state, from, to),
    nearestEnemies: (from,options) => nearestEnemies(state,from,options),
    isEnemyUnengaged: enemy => isEnemyUnengaged(state,enemy,enemiesEngagedWith),
    hunterStep: (enemy, options) => hunterStep(state, enemy, options),
    resolveEnemyPhaseOf: (enemy, options) => resolveEnemyPhaseOf(state, enemy, events, options),
    spawnRandomEnemyBeneath: enemy => {
      if (!state.enemies.includes(enemy) || !enemy.beneath?.length) return false
      const index = Math.floor(randomValue(state) * enemy.beneath.length)
      const [code] = enemy.beneath.splice(index, 1)
      if (Array.isArray(enemy.beneathFaceDown)) enemy.beneathFaceDown.splice(index, 1)
      return spawnEnemy(state, code, enemy.location)
    },
    gainAction: (seat, n) => abilityApi(state, events).gainAction(seat, n),
    scheduleActionLoss: (seat, n) => abilityApi(state, events).scheduleActionLoss(seat, n),
    resolveTekeliWeakness: (seat, code, options) => abilityApi(state, events).resolveTekeliWeakness(seat, code, options),
    resolveTekeliTop: (seat, options) => abilityApi(state, events).resolveTekeliTop(seat, options),
    returnTekeliFromDeck: (seat, count, options) => abilityApi(state, events).returnTekeliFromDeck(seat, count, options),
    loseActions: (seat, n) => {
      const inv = state.investigators[seat]
      if (!inv || !(n > 0)) return 0
      const context = reactionWindow(state, 'wouldLoseActions', {
        when: 'wouldLoseActions', seat, amount: n, what: 'actions', location: inv.location,
        // 来源判定统一走 reaction-source.js（遭遇卡/敌人攻击/其它）；「否定存在」按这个字段决定是否可打出。
        source: reactionSource(state),
        prompt: `${inv.name} 将要失去 ${n} 个行动`,
      }, events)
      if (context.cancelled) {
        info(state, events, `🛡️ ${inv.name} 忽略了失去行动的效果。`)
        return 0
      }
      if (state.phase === 'investigation') inv.actionsLeft = Math.max(0, inv.actionsLeft - n)
      else {
        inv.pendingActionLoss ||= {}
        inv.pendingActionLoss[state.round] = (inv.pendingActionLoss[state.round] || 0) + n
      }
      return n
    },
    removeAsset: (seat, assetId) => {
      const inv = state.investigators[seat], asset = inv.assets.find(item => item.id === assetId)
      if (!asset) return null
      leaveAsset(state, inv, asset, events)
      return asset.code
    },
    exhaust: card => abilityApi(state, events).exhaust(card),
    presentAssetDamage: (asset, amount, presentation) =>
      deps.presentCardDamage?.(state, state.investigators[asset.controllerSeat], asset, amount, events, presentation),
    damageUncontrolledStoryAsset: (assetId, amount = 1) => {
      const asset = (state.storyAssets || []).find(item => item.id === assetId && item.controllerSeat == null)
      const health = cardDef(asset?.originalCode || asset?.code)?.health
      if (!(health > 0 && amount > 0)) return false
      asset.damage = (asset.damage || 0) + amount
      if (asset.damage >= health && !scenarioBehavior(state).replaceStoryAssetDeparture?.(state, asset, scenarioRuntime(state, events))) {
        removeOne(state.storyAssets, asset)
        discardEncounterAttachment(state, asset, asset.originalCode || asset.code)
        scenarioBehavior(state).storyAssetLeftPlay?.(state, asset, scenarioRuntime(state, events))
      }
      return true
    },
    damageAsset: (seat, assetId, n, { direct = false, presentation } = {}) => {
      const inv = state.investigators[seat], asset = inv.assets.find(item => item.id === assetId)
      if (!asset) return
      if (!direct) n = allyHarm(inv, asset, n, 'damage')
      if (!n) return
      const themed = deps.presentCardDamage?.(state, inv, asset, n, events, presentation)
      asset.damage = (asset.damage || 0) + n
      if (!themed && n > 0) noteCardOutcomeSound(state, 'injury', {
        targets: [{ seat, damage: n, horror: 0, selfDamage: 0, selfHorror: 0 }],
      }, events)
      checkAssetDefeated(state, inv, asset, events)
    },
    horrorAsset: (seat, assetId, n, { direct = false } = {}) => {
      const inv = state.investigators[seat], asset = inv.assets.find(item => item.id === assetId)
      if (!asset) return
      if (!direct) n = allyHarm(inv, asset, n, 'horror')
      if (!n) return
      asset.horror = (asset.horror || 0) + n
      if (n > 0) noteCardOutcomeSound(state, 'fright', {
        targets: [{ seat, damage: 0, horror: n, selfDamage: 0, selfHorror: 0 }],
      }, events)
      checkAssetDefeated(state, inv, asset, events)
    },
    filterAssetDiscardOptions: () => state._resolution?.filterAssetDiscardOptions !== false,
    canDiscardAsset: (seat, assetId) => {
      const inv = state.investigators[seat], asset = inv?.assets.find(item => item.id === assetId)
      return canDiscardControlledAsset(state, inv, asset)
    },
    discardAsset: (seat, assetId) => {
      const inv = state.investigators[seat], asset = inv?.assets.find(item => item.id === assetId)
      return discardControlledAsset(state, inv, asset, events, leaveAsset, info) ? asset.code : null
    },
    gainResources: (seat, amount) => resourceBank.gainResource(state, state.investigators[seat], amount, events),
    // 04082 补给短缺：与玩家卡 api.loseResources 共用同一实现（含 wouldLoseResources 窗口）。
    loseResources: (seat, amount) => {
      const inv = state.investigators[seat]
      return applyResourceLoss(state, inv, amount, { reactionWindow, events, info })
    },
    shuffleAssetIntoDeck: (seat, assetId) => {
      const inv = state.investigators[seat], asset = inv.assets.find(item => item.id === assetId)
      if (!canLeaveControlledAsset(state, inv, asset)) return null
      if (leaveAsset(state, inv, asset, events) === false || inv.assets.includes(asset)) return null
      if (!asset.removedFromGame && !asset.returnedToHand) inv.deck.push(asset.code)
      inv.deck = replacePlayerZoneCards(state, inv, shuffle(inv.deck, () => randomValue(state)), 'shuffle')
      return asset.code
    },
    // 剧本 runtime 发起的技能检定默认视为「冒险卡牌上印刷能力」的检定：
    // 04153 参透真谛等「只能投入冒险卡能力检定」的卡以此为判据。调用方显式传
    // source.ability=false 时不覆盖（保留旧行为）。
    test: (seat, skill, difficulty, resolve, skillBonus = 0, source = null, options = {}) => {
      if (skillBonus && typeof skillBonus === 'object') { options = skillBonus; skillBonus = 0 }
      const merged = source && typeof source === 'object'
        ? { type: 'scenario', ability: true, ...source }
        : { type: 'scenario', ability: true, label: source || testSource || undefined }
      if (merged.ability === false) delete merged.ability
      return performTest(state, seat, skill, difficulty, { ...options, resolve, skillBonus, source: merged })
    },
    investigate: (seat, options = {}) => doInvestigate(state, seat, options, events, true),
    // 失败惩罚的唯一结算入口：效果种类与数值仍由 applyPenalty（treachery-tokens.js）实现，
    // 内容层只传 `{ kind, ... }` 与失败差值（声明式遭遇检定用）。
    applyPenalty: (seat, fail, failedBy, options) => applyPenalty(state, state.investigators[seat], fail, failedBy, events, options),
    investigateTest: (seat, options = {}) => investigateTest(state, seat, options, events),
    endTurn: seat => {
      const target = state.investigators[seat]
      if (!target) return
      target.actionsLeft = 0
      if (state.currentSeat === seat) target.turnEnded = true
    },
    discardUntilEnemy: (seat, predicate) => discardUntilEnemyFromEncounter(state, seat, predicate, events),
    discardAnyEnemy: () => discardUntilEnemy(state, events),
    clueRemoved: (loc, n) => notifyCluesRemoved(state, loc, n, events),
    // 敌人身上的线索（03098 / 03099 / 03100 / 03144 / 03145）：唯一写入口。
    // from: 'location'（默认，敌人所在地点）| 'investigator'（该座位的线索池）。
    // 「往事回声」议程的 clueToDoom 翻面由原语统一处理，条目不再 import 条目辅助函数。
    moveClueToEnemy: (enemy, options = {}) => moveClueToEnemy(state, enemy, options),
    clearCluesOnEnemy: enemy => clearCluesOnEnemy(enemy),
    // 「直到本轮结束，忽略某条能力的限制」（与玩家面同一实现，见 api-misc）。
    ignoreLimitForRound: descriptorId => ignoreLimitForRound(state, descriptorId),
    finish: key => finishScenario(state, key, events),
    // TIC 捕获/押送（07252/07252b/07253/07260/07233）：被俘状态的唯一写入口在
    // src/engine/capture.js；卡条目与内容层只经这两个入口改状态，读点三个查询函数。
    //   capture(seat, { location?, keysTo?, source?, batch?, readText? })
    //     · location：关押地点实例 id（缺省时引擎按剧情卡 07252 的 flags.captureLocation
    //       翻面入场拘禁室；内容层也可用 scenarioBehavior.captureLocation 覆盖）；
    //     · keysTo：'destination'（默认，放拘禁室）/ 'none' / `enemy:<id>` / `location:<id>` /
    //       `investigator:<seat>`；07253 用 `enemy:<马什 id>`；
    //     · batch：批量俘获（07233 背面全员被俘），抑制「被俘时」议程强制递归。
    //   freeCaptured(seat)：解救（07252b 的行动）。
    capture: (seat, options = {}) => captureSeat(state, seat, options, events),
    freeCaptured: (seat, options = {}) => freeCapturedSeat(state, seat, options, events),
    isCaptured: seat => isCaptured(state, seat),
    capturedLocation: seat => capturedLocation(state, seat),
    capturedSeats: () => capturedSeats(state),
    capturedAt: locationId => capturedAtLocation(state, locationId),
    resolveFlashback: (seat, id, options = {}) => {
      const handler = scenarioBehavior(state).resolveFlashback
      if (typeof handler !== 'function') throw new Error('Scenario has no flashback handler')
      return handler(state, seat, id, scenarioRuntime(state, events), options)
    },
    resolveScenarioEvent: (id, payload = {}) => {
      const handler = scenarioBehavior(state).events?.[id]
      if (typeof handler !== 'function') throw new Error(`Unknown scenario event: ${id}`)
      return handler(state, payload, scenarioRuntime(state, events))
    },
    peekLocation,
    lookAtLocation: (seat, options = {}) => {
      const candidates = locationLookCandidates(state, options)
      if (!candidates.length) return false
      const id = requestChoice(state, { kind: 'location', seat, source: options.source || 'lookAtLocation',
        prompt: '选择一个未揭示地点，查看其已揭示面。',
        options: candidates.map(loc => ({ id: loc.id, label: loc.unrevealedName || loc.name })) })
      if (!candidates.some(loc => loc.id === id)) return false
      return peekLocation(seat, id)
    },
    resign: seat => doResign(state, seat, events),
    // P7 魔鬼礁 07168：一次让多位调查员撤退（渔船上的每位乘客）。
    // 末位撤退可能触发「全员撤退/剧本结束」（ScenarioEnded）：先完成所有状态变更与清理，
    // 最后再抛出，调用方（事务/驱动）与单张 api.scenario.resign 一致地处理。
    resignMany: seats => {
      let pendingEnd = null
      for (const seat of seats) {
        try { doResign(state, seat, events) } catch (error) {
          if (error?.constructor?.name === 'ScenarioEnded') pendingEnd = error
          else throw error
        }
      }
      if (pendingEnd) throw pendingEnd
    },
    // P7 魔鬼礁 07168「将渔船从游戏中移除」：移除剧情资产实例（现有只有 spawnStoryAsset，没有反向入口）。
    removeStoryAsset: codeOrId => {
      const assets = state.storyAssets || []
      const asset = assets.find(item => item.id === codeOrId
        || String(item.originalCode || item.code) === String(codeOrId))
      if (!asset) return false
      if (scenarioBehavior(state).replaceStoryAssetDeparture?.(state, asset, scenarioRuntime(state, events))) return false
      const index = assets.indexOf(asset)
      if (index >= 0) assets.splice(index, 1)
      scenarioBehavior(state).storyAssetLeftPlay?.(state, asset, scenarioRuntime(state, events))
      info(state, events, `📜 剧情资产「${cardName(asset.originalCode || asset.code)}」被移出游戏。`)
      return asset
    },
    // P7：《深陷其中》07127 背面「每位没有撤退的调查员被击败并承受1点肉体创伤」。
    // 只做退场清理与标记；场景结束由调用方按印刷决定（resolveChapter 的 noResolution 重定向）。
    addTrauma: (seat, kind, amount = 1) => addTrauma(state, seat, kind, amount, events),
    defeatInvestigator: (seat, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv || inv.defeated || inv.resigned || state.scenario?.mechanics?.protectInvestigators) return false
      inv.defeated = true
      inv.defeatCause = options.cause || 'killed'
      eliminateInvestigator(state, inv, events)
      info(state, events, `💀 ${inv.name} 被击败。`)
      return true
    },
    advanceAct: () => advanceAct(state, events),
    // P7：跳过当前幕背面、直接把场景推进到下一张（07232b）。
    advanceActDirectly: () => advanceActDirectly(state, events),
    advanceAgenda: () => advanceAgenda(state, events),
    // P7：跳过当前密谋背面、直接推进到指定议程次序（07236b/07237b）。
    advanceAgendaTo: index => advanceAgendaTo(state, events, index),
    // P7：幕/议程牌库操作。把卡号数组放进牌库的 index 位置（从 index 起替换旧牌；
    // index === 当前长度时追加扩展）。不改变 actIndex / agendaIndex；卡定义来自
    // state.scenario.stageCards，与 setup 时的 state.acts/state.agendas 同形状。
    setActDeckCards: (index, codes, options) => setActDeckCards(state, events, index, codes, options),
    setAgendaDeckCards: (index, codes) => setAgendaDeckCards(state, events, index, codes),
    // P7《暗潮之下》第八章：并行幕（07316/07317/07318「深海之城」v.I/II/III）。
    // state.acts/actIndex 的线性语义不变；这些幕只是「额外的活动幕」，各自独立目标/独立完成。
    addParallelAct: code => {
      const actCode = String(code)
      const definition = state.scenario?.stageCards?.[actCode]
      if (!definition || definition.type !== 'act') return false
      const act = structuredClone(definition)
      act.scenarioId = state.scenario?.id ?? null
      act.victory = Number(cardDef(actCode)?.victory ?? act.victory ?? 0)
      if (!appendParallelAct(state, act)) return false
      info(state, events, `📜 新的场景目标：${act.stage}「${act.name}」—— ${act.text}`)
      return true
    },
    // 完成一张并行幕：加入胜利区（Victory X）并从活动槽移除。
    completeParallelAct: idOrCode => {
      const act = completeParallelActInState(state, idOrCode)
      if (!act) return false
      info(state, events, `💎 场景「${act.name}」加入胜利区（胜利 ${Number(act.victory) || 0}）。`)
      return true
    },
    removeParallelAct: idOrCode => Boolean(removeParallelActInState(state, idOrCode)),
    // 只读快照（卡/内容层不要直接改 state.parallelActs）。
    parallelActs: () => parallelActsList(state).map(act => ({ ...act })),
    actsInPlay: () => actsInPlayList(state).map(act => ({ ...act })),
    // 线性幕（07316）完成时加入胜利区；指针仍由 advanceAct 推进。
    addCurrentActToVictory: () => {
      const act = state.acts?.[state.actIndex]
      if (!act) return false
      return addActToVictory(state, act, Number(cardDef(act.originalCode || act.code)?.victory ?? act.victory ?? 0))
    },
    // 「深海之城」背面同文：无其他场景卡→立即进入结局；有另一张场景卡→队长选择继续/立即结局。
    resolveActCompletion: options => resolveActCompletionRule(state, {
      ...options,
      choose: request => requestChoice(state, request),
      decideSeat: () => leadDecisionSeat(state),
      finish: key => finishScenario(state, key, events),
    }),
    // P7：《暗潮之下》幕背面布置把「Victory X 且无线索」的地点加入胜利区。
    awardLocationVictory: id => {
      const location = state.locations.find(item => item.id === id)
      return location ? awardLocationVictory(state, location, events) : false
    },
    revertAgenda: () => requestCurrentAgendaRevert(state),
    // 2026-10-25 第四轮修复 05044（agenda-in-place-flip）：只翻当前议程的展示面并播报该面正文，
    // 不推进 agendaIndex、不清 state.doom、不触发议程推进阈值/离场钩子。
    flipAgendaInPlace: face => {
      const target = face === 'back' ? 'back' : 'front'
      state.agendaFace = target
      const agenda = state.agendas?.[state.agendaIndex]
      const text = target === 'back' ? (agenda?.backText || agenda?.text || '') : (agenda?.text || '')
      info(state, events, `🃏 密谋「${agenda?.name || ''}」翻至${target === 'back' ? '背面' : '正面'}。`, {
        kind: 'automatic', face: target, card: agenda?.code || null, text,
      })
      scenarioBehavior(state).agendaFlipped?.(state, target, scenarioRuntime(state, events))
      return target
    },
    clearDoom: () => {
      state.doom = 0
      for (const card of doomCards(state)) card.doom = 0
      scenarioBehavior(state).doomCleared?.(state, scenarioRuntime(state, events))
    },
    addDoom: n => addDoom(state, n, events),
    // 道路危害模板的两块公用原语：
    //   · roadHazardOnce：括号条款「每个载具每场游戏仅限一次」的记账（读点是 road-hazards.js）；
    //   · payGroupClues：地点上的调查员共同支付线索，allowShort 时能付多少付多少并返回差额。
    roadHazardOnce: (locationId, vehicleId) => roadHazardOnce(state, locationId, vehicleId),
    payGroupClues: (amount, options = {}) => groupPayment(state, amount, options.atLocation, events,
      { allowShort: options.allowShort === true, recordContributions: options.recordContributions === true }),
    // 「将该载具从游戏中移除」（07205a/b 崖边道路的翻车）：物理卡可以是剧情支援，也可以是
    // 挂在调查员身上的受控载具；两种都从场上移除（不进弃牌堆）并注销载具登记。
    removeVehicleFromGame: id => {
      const vehicles = mechanicState(state)?.vehicles || {}
      if (!vehicles[id]) return false
      const story = (state.storyAssets || []).find(item => item.id === id)
      if (story) {
        removeOne(state.storyAssets, story)
        scenarioBehavior(state).storyAssetLeftPlay?.(state, story, scenarioRuntime(state, events))
      }
      for (const inv of state.investigators) {
        const owned = (inv.assets || []).find(item => item.id === id)
        if (!owned) continue
        inv.assets = inv.assets.filter(item => item !== owned)
        if (owned.code) inv.removedFromGame = [...(inv.removedFromGame || []), owned.code]
      }
      removeVehicle(state, id)
      return true
    },
    discardEncounterUntilSpawn: ({ trait, location } = {}) => {
      if (!(state.locations || []).some(item => item.id === location)) return null
      const wanted = trait?.toLowerCase()
      const discarded = []
      while (state.encounterDeck.length) {
        const code = state.encounterDeck.pop()
        const def = cardDef(code)
        const isEnemy = def?.type === 'enemy'
        const matching = !wanted || (def?.traits || []).some(value => String(value).toLowerCase() === wanted)
        if (isEnemy && matching) {
          state.encounterDiscard.push(...discarded)
          spawnEnemy(state, code, location, null, true, false, null)
          return code
        }
        discarded.push(code)
      }
      state.encounterDiscard.push(...discarded)
      return null
    },
    // 移除当前密谋上的 N 点毁灭（05126 把议程毁灭转移到那赫卜）。
    removeDoom: (amount = 1) => {
      const removed = Math.min(Math.max(0, Number(amount) || 0), Number(state.doom) || 0)
      if (!removed) return 0
      state.doom = Math.max(0, (Number(state.doom) || 0) - removed)
      return removed
    },
    // 移除某张卡上的全部毁灭（05126 清零议程实例 .doom；05237 也可用 cancelDoomPlacement）。
    clearDoomOnCard: card => {
      if (!card) return 0
      const removed = Number(card.doom) || 0
      delete card.doom
      return removed
    },
    // 全局帷幕修正（03101 淤泥与污物：每个地点 +1）。
    addFog: (amount = 1) => {
      state.fogMod = (Number(state.fogMod) || 0) + Number(amount || 0)
      return state.fogMod
    },
    // 03256 堵塞通道：「本轮不能离开该地点」（读点 hidden-rules.js 的 cannotLeaveRound）。
    lockLocationThisRound: location => {
      if (!location) return false
      location.cannotLeaveRound = state.round
      return true
    },
    // 03183 疯人院暴食怪：记录「本阶段猎手移动过」（读点 attackModifier / hunterMovedRound）。
    markHunterMoved: enemy => {
      if (!enemy) return false
      enemy.hunterMovedRound = state.round
      return true
    },
    // 03086 迅捷的拜亚基：本阶段不攻击（读点 turn.js 的 skipAttackRound）。
    skipEnemyAttackThisRound: enemy => {
      if (!enemy) return false
      enemy.skipAttackRound = state.round
      return true
    },
    // P8（食梦者 06092 笨拙的古革巨人）：横置后在下一个补给阶段期间不重整。
    // 读点是 phases.js 的 `enemy.preventReady = { from, rounds }`（from + rounds > round 时跳过重整）。
    preventEnemyReadyNextUpkeep: enemy => {
      const actual = state.enemies.find(candidate => candidate.id === (typeof enemy === 'string' ? enemy : enemy?.id))
      if (!actual) return false
      actual.skipNextUpkeepReady = true
      return true
    },
    // P7 TDC 11688 黏土恐怖 [fast]：将受控剧情支援的印刷文本框视为空白直到本轮结束
    // （特性不受影响）。读点：card-text.js#assetTextBlanked；turn.js 轮次推进时清除 textBlankRound。
    blankStoryAssetText: (asset, { untilRoundEnd = true } = {}) => {
      const id = typeof asset === 'string' ? asset : asset?.id
      const all = [...(state.storyAssets || []),
        ...state.investigators.flatMap(inv => inv.assets || [])]
      const actual = all.find(card => card === asset || card?.id === id)
      if (!actual) return false
      actual.textBlank = true
      if (untilRoundEnd) actual.textBlankRound = state.round
      return true
    },
    preventEnemyReady: (enemy, rounds = 1) => {
      if (!enemy) return false
      enemy.preventReady = { from: state.round, rounds: Math.max(1, Number(rounds) || 1) }
      return true
    },
    // 05267 幽灵乌鸦：给敌人挂一个「持续到某轮」的数值增益标记（读点 encounter-rules 的 enemyStatModifier）。
    boostEnemyUntil: (enemy, key, round) => {
      if (!enemy || !key) return false
      enemy[key] = round
      return true
    },
    // 05100 冥府之雾：引擎 preyTarget 优先读实例上的 preySeat（null = 清掉）。
    setEnemyPreySeat: (enemy, seat) => {
      if (!enemy) return null
      if (seat == null) delete enemy.preySeat
      else enemy.preySeat = seat
      return enemy.preySeat ?? null
    },
    // 04055 暗起波澜：敌人资源计数（卡面初始化为 0）。
    setEnemyResources: (enemy, amount) => {
      if (!enemy) return null
      enemy.resources = Math.max(0, Number(amount) || 0)
      return enemy.resources
    },
    // 05103 怨灵：记录最近一次伤害来源与轮次，供击败时的「法术/遗物」判定读取。
    recordEnemyDamageSource: (enemy, source, round = state.round) => {
      if (!enemy) return null
      enemy.lastDamageSource = source ?? null
      enemy.lastDamagedRound = round
      return { source: enemy.lastDamageSource, round }
    },
    // 04146 鲜血阴谋：附属到当前密谋（唯一写点）并调整毁灭阈值。
    attachToAgenda: (code, extra = {}) => {
      const agenda = state.agendas?.[state.agendaIndex]
      if (!agenda || !code) return null
      return attachCardTo(state, null, code, agenda, extra)
    },
    attachToAct: (code, extra = {}) => {
      const act = state.acts?.[state.actIndex]
      return act && code ? attachCardTo(state, null, code, act, extra) : null
    },
    attachToAsset: (seat, assetId, code, extra = {}) => {
      const asset = state.investigators[seat]?.assets.find(item => item.id === assetId)
      return asset ? attachCardTo(state, null, code, asset, { encounterAttached: true, ...extra }) : null
    },
    detachEncounterAttachment: source => {
      if (!source || encounterCardCannotLeavePlay(source.originalCode || source.code)) return false
      const hosts = [...state.locations, ...state.acts, ...state.agendas, ...state.enemies, ...(state.storyAssets || []),
        ...state.investigators.flatMap(inv => inv.assets)]
      const host = hosts.find(item => item.attachments?.includes(source))
      if (!host) return false
      host.attachments.splice(host.attachments.indexOf(source), 1)
      discardEncounterAttachment(state, source)
      return true
    },
    // 按 id 摘除遭遇附属：供「检定成功后再弃掉本卡」这类异步回调使用——事务重放会替换
    // state 内容，回调里捕获的附属对象引用可能已经失效，而 id 跨克隆稳定（07099 机械故障）。
    detachEncounterAttachmentById: attachmentId => {
      if (attachmentId == null) return false
      const hosts = [...state.locations, ...state.acts, ...state.agendas, ...state.enemies, ...(state.storyAssets || []),
        ...state.investigators.flatMap(inv => inv.assets)]
      for (const host of hosts) {
        const attachment = (host.attachments || []).find(item => item.id === attachmentId)
        if (!attachment) continue
        if (encounterCardCannotLeavePlay(attachment.originalCode || attachment.code)) return false
        host.attachments.splice(host.attachments.indexOf(attachment), 1)
        discardEncounterAttachment(state, attachment)
        return true
      }
      return false
    },
    putNextToAgenda: (code, extra = {}) => {
      const card = newCardInstance(state, code, { originalCode: code, ...extra })
      state.agendaAside ||= []
      state.agendaAside.push(card)
      return card
    },
    removeAgendaAside: id => {
      const card = state.agendaAside?.find(item => item.id === id)
      if (!card) return false
      state.agendaAside.splice(state.agendaAside.indexOf(card), 1)
      state.removedFromGame ||= []
      state.removedFromGame.push(card.originalCode || card.code)
      return true
    },
    // 2026-11-09 P1-14：密谋牌库旁的公开读/弃入口（05089/05102/05107 不再直写 scenarioZones）。
    agendaAsideCards: () => (state.agendaAside || []).map(card => card.originalCode || card.code),
    discardAgendaAside: id => {
      const card = (state.agendaAside || []).find(item => item.id === id)
      if (!card) return null
      state.agendaAside.splice(state.agendaAside.indexOf(card), 1)
      return card.originalCode || card.code
    },
    addAgendaDoomThreshold: (delta = 1) => {
      const agenda = state.agendas?.[state.agendaIndex]
      if (!agenda) return null
      agenda.doomThreshold = Math.max(1, (agenda.doomThreshold || 0) + Number(delta || 0))
      return agenda.doomThreshold
    },
    // 02102/02089：地点计数器型障碍（引擎按地点字段读数量，卡只声明计数键）。
    markLocationCounter: (locationId, key, amount = 1) => {
      const location = (state.locations || []).find(entry => entry.id === locationId)
      if (!location || !key) return null
      location[key] = Math.max(0, (Number(location[key]) || 0) + Number(amount || 0))
      return location[key]
    },
    // 02180 蒸汽之爪：本轮不能移动离开本地点（movement.js 读 inv.steamImmobileRound）。
    lockMovementThisRound: seat => {
      const inv = state.investigators[seat]
      if (!inv) return false
      inv.steamImmobileRound = state.round
      return true
    },
    // 04079 蟒蛇：下一个补给阶段不能重整（phases 读 campaign-state 的 cannotReadyRound）。
    preventReadyNextUpkeep: seat => {
      const inv = state.investigators[seat]
      if (!inv) return false
      campaignState.setCannotReadyRound(inv, state.round)
      return true
    },
    // 04195 暴露弱点：本阶段下一次对该敌人的攻击攻击值视为 0（combat.js 读点）。
    exposeEnemyWeakness: enemy => {
      if (!enemy) return false
      enemy.exposeWeakness = { round: state.round, phase: state.phase }
      return true
    },
    // 03038 藏身地点：已在场的非精英敌人立即获得藏身地点提供的冷漠（敌人移动/入场时由引擎重算）。
    grantHidingSpotAloof: enemy => {
      if (!enemy || enemy.elite) return false
      enemy.hidingSpotAloof = true
      enemy.aloof = true
      return true
    },
    // 02063 四叶草俱乐部：剧本让特定敌人失去冷漠（章节规则读条目数据后统一调用）。
    clearEnemyAloof: enemy => {
      if (!enemy) return false
      enemy.aloof = false
      return true
    },
    // 05018 神秘乐曲：本阶段密谋不能因毁灭阈值推进（act-agenda.js 读点）。
    lockAgendaDoomThisPhase: () => {
      state.agendaDoomLock = { round: state.round, phase: state.phase }
      return true
    },
    // 05104 被困的灵魂：本次检定投入卡牌的额外费用（tests.js 的 beforeCommitCard 读点）。
    setHauntedCommitCost: locationId => {
      state.hauntedCommitCost = { locationId, paidSeats: [] }
      return state.hauntedCommitCost
    },
    clearHauntedCommitCost: () => {
      delete state.hauntedCommitCost
      return true
    },
    // 03203 第三夜：把当前幕指针移到指定幕（随后由卡片调用 advanceAct）。
    setActIndex: index => {
      const acts = state.acts || []
      if (!Number.isInteger(index) || index < 0 || index >= acts.length) return false
      state.actIndex = index
      return true
    },
    // 05136 古老者之城：让两个地点互相连接（连接是双向的，写点唯一）。
    connectLocations: (aId, bId) => {
      const a = (state.locations || []).find(location => location.id === aId)
      const b = (state.locations || []).find(location => location.id === bId)
      if (!a || !b) return false
      a.connections ||= []
      b.connections ||= []
      if (!a.connections.includes(bId)) a.connections.push(bId)
      if (!b.connections.includes(aId)) b.connections.push(aId)
      return true
    },
    // 02101 世外诡影：每位调查员弃掉手牌中指定类型的每张卡牌。
    discardHandOfTypes: (seat, types = []) => {
      const owner = state.investigators[seat]
      if (!owner) return 0
      const wanted = new Set(types)
      const discarded = owner.hand.filter(code => wanted.has(cardDef(code)?.type))
      if (!discarded.length) return 0
      filterHand(owner, code => !wanted.has(cardDef(code)?.type))
      discardPlayerCards(state, owner, ...discarded)
      return discarded.length
    },
    // 02296 哭嚎仪式：把弃牌堆里的弱点洗回牌库。
    shuffleDiscardWeaknessesIntoDeck: seat => {
      const owner = state.investigators[seat]
      if (!owner) return 0
      const weaknesses = owner.discard.filter(code =>
        ['weakness', 'basicweakness'].includes(cardDef(code)?.subtype))
      if (!weaknesses.length) return 0
      if (owner.deferredEventReturns) {
        for (let index = owner.discard.length - 1; index >= 0; index--) {
          if (weaknesses.includes(owner.discard[index])) splicePlayerDiscard(owner, index, 1)
        }
      } else owner.discard = owner.discard.filter(code => !weaknesses.includes(code))
      owner.deck.push(...weaknesses)
      owner.deck = replacePlayerZoneCards(state, owner, shuffle(owner.deck, () => randomValue(state)), 'shuffle')
      return weaknesses.length
    },
    // 幕上线索（03070 带着情报撤退）：读点 act-agenda.js 的 state.actClues。
    placeCluesOnAct: (amount = 1) => {
      state.actClues = (Number(state.actClues) || 0) + Number(amount || 0)
      return state.actClues
    },
    // 敌人治愈 N 点伤害（01179 坚韧的黑山羊幼崽「轮末治愈 2 点」）：写 damageTaken，读点同伤害。
    attachEnemyToControlledAsset: (enemy, seat, asset) => {
      const inv = state.investigators[seat]
      if (!state.enemies.includes(enemy) || !inv?.assets.includes(asset) || enemy.location !== inv.location
        || enemy.attachedToAssetId === asset.id) return false
      deps.clearEnemyAssetHost(state, enemy)
      disengageEnemy(state, enemy)
      enemy.attachedToAssetId = asset.id
      asset.attachedEnemyTextBlankId = enemy.id
      return true
    },
    enemyTextBlanked: enemy => deps.enemyTextBlanked(state, enemy),
    healEnemy: (enemy, amount = 1) => {
      if (!enemy) return 0
      const before = Number(enemy.damageTaken) || 0
      enemy.damageTaken = Math.max(0, before - Math.max(0, Number(amount) || 0))
      const healed = before - enemy.damageTaken
      // P7 TDC 11727：「有伤害时获得警戒/反击」需要在治疗/离场后重算关键词。
      if (healed > 0) scenarioBehavior(state).enemyHealed?.(state, enemy, healed, scenarioRuntime(state, events))
      return healed
    },
    // 05267/05087：敌人的横置/重整（敌人阶段与「如同敌军阶段」的结算共用读点）。
    readyEnemy: enemy => {
      if (!enemy) return false
      if (enemyPlayerEffectBlocked(state, enemy, slumberDeps)) return false
      const group=swarmGroup(state,enemy).filter(member => !defensePreventsReady(state, member)), exhausted=group.filter(member=>member.exhausted)
      if (!group.length) return false
      for (const member of group) member.exhausted=false
      for (const member of exhausted) {
        registeredEntry(member.originalCode || member.code)?.enemyScript?.onReadied?.(state, member, scenarioRuntime(state, events))
        reactionWindow(state, 'enemyReadied', { when: 'enemyReadied', enemy:member,
          seat: state.campaign.leadSeat, location: member.location }, events)
      }
      return true
    },
    exhaustEnemy: enemy => {
      if (!enemy) return false
      if (enemyPlayerEffectBlocked(state, enemy, slumberDeps)) return false
      // P7 TDC 11702–11704：非[[狂怒]]面「不能被横置」。
      if (enemyCannotBeExhausted(state, enemy, deps.enemyTextBlanked)) return false
      const seat = state._resolvingSeat ?? state.currentSeat ?? state.campaign?.leadSeat
      for (const member of swarmGroup(state, enemy)) exhaustEnemy(state, member, seat, events, reactionWindow)
      return true
    },
    // 剧本强制全员撤退（02198「怪兽的美餐」）：只写 resigned 标记，不走个人撤退日志/提前结算。
    markResigned: seat => {
      const inv = state.investigators[seat]
      if (!inv) return false
      inv.resigned = true
      return true
    },
    // 2026-10-25 第六轮修复 05237：撤销「刚放置的」毁灭（只作用于传入的卡实例）。
    cancelDoomPlacement: (card, amount = 1) => {
      // card=null 表示密谋/议程上的毁灭（05237 的神话阶段主用例）。
      if (!card) {
        const removed = Math.min(Math.max(0, amount), state.doom || 0)
        if (!removed) return 0
        state.doom = Math.max(0, (state.doom || 0) - removed)
        info(state, events, `🛡️ 取消了密谋上刚放置的 ${removed} 点毁灭（当前 ${state.doom}）。`)
        return removed
      }
      const removed = Math.min(Math.max(0, amount), card.doom || 0)
      if (!removed) return 0
      card.doom = Math.max(0, (card.doom || 0) - removed)
      info(state, events, `🛡️ 取消了「${card.name || cardName(card.code)}」刚放置的 ${removed} 点毁灭。`)
      scenarioBehavior(state).doomRemoved?.(state, { target: card, amount: removed }, scenarioRuntime(state, events))
      return removed
    },
    // 2026-10-25 第五轮修复（05321/05157）：敌人运行期数值修正（fight/evade/health，可带 floor；
    // until: 'endOfRound' | 'endOfTurn' | 'endOfPhase' | 'investigationEnd'）。
    // 'investigationEnd'（2026-10-28 P2-6，03096 哈斯塔的傀儡）：本轮调查阶段结束。
    // 在调查阶段内即当前轮；神话/敌人/维持阶段交战则顺延到下一轮的调查阶段。
    addEnemyStatModifier: (enemy, mods = {}, options = {}) => {
      if (!enemy) return null
      enemy.statMods ||= []
      const until = {}
      if (options.until === 'endOfRound') until.round = state.round
      else if (options.until === 'endOfTurn') until.turnSerial = state.turnSerial
      else if (options.until === 'endOfPhase') { until.round = state.round; until.phase = state.phase }
      else if (options.until === 'investigationEnd') {
        until.round = state.round + (['enemy', 'upkeep'].includes(state.phase) ? 1 : 0)
        until.phase = 'investigation'
      }
      const entry = { until }
      for (const key of ['fight', 'evade', 'health']) {
        if (Number.isFinite(mods[key])) entry[key] = mods[key]
      }
      if (Number.isFinite(mods.floor)) entry.floor = mods.floor
      enemy.statMods.push(entry)
      return entry
    },
    // 2026-10-25 第七轮修复 05286a/05288a：按幕搬运的「裂口」容器（state.acts[i].breaches）。
    actBreaches: (target = null) => {
      const act = target || state.acts?.[state.actIndex]
      return act?.breaches || 0
    },
    addActBreach: (target = null, amount = 1) => {
      const act = target || state.acts?.[state.actIndex]
      if (!act) return 0
      act.breaches = Math.max(0, (act.breaches || 0) + Math.max(0, Math.floor(amount) || 0))
      return act.breaches
    },
    removeActBreach: (target = null, amount = 1) => {
      const act = target || state.acts?.[state.actIndex]
      if (!act) return 0
      const removed = Math.min(act.breaches || 0, Math.max(0, Math.floor(amount) || 0))
      act.breaches = Math.max(0, (act.breaches || 0) - removed)
      return removed
    },
    // 2026-10-25 第七轮修复 05201：幕牌库旁的提醒实体（纯提醒载体，不影响规则状态）。
    addActReminder: (code, actIndex = null) => {
      if (!code) return null
      state.actReminders ||= []
      const reminder = { code, actIndex: Number.isInteger(actIndex) ? actIndex : (state.actIndex ?? 0) }
      state.actReminders.push(reminder)
      return reminder
    },
    actReminders: (actIndex = null) => {
      const list = state.actReminders || []
      if (!Number.isInteger(actIndex)) return [...list]
      return list.filter(item => item.actIndex === actIndex)
    },
    removeActReminder: (code, actIndex = null) => {
      const list = state.actReminders || []
      const index = list.findIndex(item => item.code === code
        && (!Number.isInteger(actIndex) || item.actIndex === actIndex))
      if (index < 0) return null
      return list.splice(index, 1)[0]
    },
    // 2026-10-25 第七轮修复 05222：把目标上的 1 个毁灭标记「翻至线索面」（语义等价载体）。
    flipMarker: (target, options = {}) => {
      const amount = Math.max(1, Math.floor(options.amount || 1))
      if (!target) return 0
      let flipped = 0
      for (let i = 0; i < amount; i++) {
        if ((target.doom || 0) <= 0) break
        target.doom -= 1
        target.clues = (target.clues || 0) + 1
        flipped += 1
      }
      if (flipped) {
        addMarkerLabel(target, `doomToClue:${flipped}`)
        info(state, events, `🔄 把「${target.name || cardName(target.code)}」上的 ${flipped} 个毁灭标记翻至线索面。`)
      }
      return flipped
    },
    // 在「某一张卡」上放毁灭的统一入口（敌人在内）：走 doomPlaced 钩子与 04265 手铐拦截。
    doomOn: (card, amount = 1) => placeDoomOnCard(state, card, amount, events, { silent: true }),
    removeDoomFromCard: (card, amount) => removeDoomFromCard(state, card, amount),
    // 2026-10-25 本循环修复 doom-placement-prevention：内容可先问「这张卡此刻能不能被放置毁灭」。
    canPlaceDoomOn: card => scenarioBehavior(state).canPlaceDoomOn?.(state, card) !== false,
    // 2026-10-25 第四轮修复 05307：地点遭遇附属的真实实例承载（显示/文本空白/关闭行动读同一份数据）。
    attachEncounterToLocation: (code, locationId, extra = {}) => {
      const location = state.locations.find(loc => loc.id === locationId)
      if (!canAttachToLocation(location)) return null
      location.attachments ||= []
      const attachment = { id: `locatt-${location.id}-${location.attachments.length + 1}-${code}`, code, ...extra }
      location.attachments.push(rememberScenarioDeckAttachment(attachment))
      applyLocationAttachmentSurge(state, location, code)
      return attachment
    },
    discardAttachment: source => {
      const hosts = [...state.locations, ...state.enemies, ...(state.storyAssets || []),
        ...state.investigators.flatMap(inv => inv.assets || [])]
      const host = hosts.find(card => card.attachments?.some(attachment => attachment.id === source?.id))
      const index = host?.attachments.findIndex(attachment => attachment.id === source?.id) ?? -1
      if (index < 0 || !discardEncounterAttachment(state, host.attachments[index])) return false
      host.attachments.splice(index, 1)
      return true
    },
    cardsInPlayTreacheries: () => abilityApi(state, events).cardsInPlayTreacheries(),
    discardCardInPlay: entry => abilityApi(state, events).discardCardInPlay(entry),
    moveClueToLocation: (from, to, amount) => abilityApi(state, events).moveClueToLocation(from, to, amount),
    detachLocationAttachment: (locationId, attachmentId) => {
      const location = state.locations.find(loc => loc.id === locationId)
      if (!location?.attachments) return null
      const index = location.attachments.findIndex(item => item.id === attachmentId)
      if (index < 0) return null
      return location.attachments.splice(index, 1)[0]
    },
    locationAttachments: locationId => {
      const location = state.locations.find(loc => loc.id === locationId)
      return location?.attachments ? [...location.attachments] : []
    },
    payClues: (n, location) => groupPayment(state, n, location, events),
    availableResources: seat => deps.resourceBank.availableResources(state.investigators[seat]),
    spendResources: (seat, amount) => deps.resourceBank.spendFromPool(state.investigators[seat], amount, state),
    canSpendClues: seat => deps.canSpendClues(state, state.investigators[seat]),
    spendClues: (seat, n) => spendClues(state, state.investigators[seat], n, events),
    loseClues: (seat, n) => { const inv = state.investigators[seat]; const lost = Math.min(inv.clues, Math.max(0, n)); inv.clues -= lost; syncClues(state); return lost },
    driveInsane: seat => {
      const inv = state.investigators[seat]
      const record = state.campaign.investigators?.[seat]
      if (!inv || !record || state.scenario?.mechanics?.protectInvestigators) return false
      const trauma = state.campaign.trauma[seat]
      const sanity = Number(state.cards?.[inv.code]?.sanity || inv.sanity || 1)
      addTrauma(state, seat, 'mental', Math.max(0, sanity - trauma.mental), events)
      record.status = 'insane'
      inv.drivenInsane = true
      inv.defeated = true
      const records = state.campaign.records
      const list = records.drivenInsaneInvestigators ||= []
      if (!list.includes(inv.code)) list.push(inv.code)
      eliminateInvestigator(state, inv, events)
      return true
    },
    trauma: (seat, kind, n) => addTrauma(state, seat, kind, n, events),
    storyAsset: (code, location) => spawnStoryAsset(state, code, location, events),
    // 「将这张剧情支援从游戏中移除」（07168 急涡水域：「将渔船从游戏中移除」）。
    // 只从场上移除并通知离场清理，**不进弃牌堆**：它不回到任何牌库，也不再是场面的一部分。
    removeStoryAsset: id => {
      const asset = (state.storyAssets || []).find(item => item.id === id || item.code === id)
      if (!asset) return false
      if (scenarioBehavior(state).replaceStoryAssetDeparture?.(state, asset, scenarioRuntime(state, events))) return false
      removeOne(state.storyAssets, asset)
      scenarioBehavior(state).storyAssetLeftPlay?.(state, asset, scenarioRuntime(state, events))
      return true
    },
    // 失落的时代机制（M3-A）
    supplies: seat => suppliesFor(state, seat),
    hasSupply: (seat, name) => hasSupply(state, seat, name),
    grantSupplies: (seat, names) => grantSupplies(state, seat, names, events),
    crossOffSupply: (seat, name) => crossOffSupply(state, seat, name, events),
    checkSupplies: (seat, name) => checkSupplies(state, state.investigators[seat], name),
    suppliesAt: location => suppliesAtLocation(state, location),
    vengeance: () => vengeancePoints(state),
    recordVengeance: (amount, card) => recordVengeance(state, amount, card),
    isPoisoned: seat => isPoisoned(state.investigators[seat]),
    poison: seat => poisonInvestigator(state, seat, events),
    yigsFury: () => yigsFury(state),
    addYigsFury: amount => addYigsFury(state, amount, events),
    relicOfAges: () => relicOfAges(state),
    relicOfAgesLocation: () => relicOfAgesLocation(state),
    moveRelicOfAges: payload => moveRelicOfAges(state, payload, events),
    expeditionLeader: () => expeditionLeaderSeat(state),
    setExpeditionLeader: seat => setExpeditionLeader(state, seat, events),
    buildExplorationDeck: codes => buildExplorationDeck(state, codes, events),
    addToExplorationDeck: (codes, options) => addToExplorationDeck(state, codes, options),
    explorationDeck: () => [...(state.explorationDeck || [])],
    takeExplorationCard: code => {
      const deck = state.explorationDeck || []
      const index = deck.indexOf(code)
      return index < 0 ? null : deck.splice(index, 1)[0]
    },
    shuffleExploration: () => { state.explorationDeck = shuffle(state.explorationDeck || [], () => randomValue(state)) },
    // 04060 检查补给品：查看/取走探索牌库顶、弃掉诡计、其余洗回。
    takeExplorationTop: (count = 1) => {
      const deck = state.explorationDeck || []
      const n = Math.min(Math.max(0, Math.floor(count)), deck.length)
      return n ? deck.splice(deck.length - n, n) : []
    },
    addExplorationTop: code => {
      state.explorationDeck ||= []
      state.explorationDeck.push(code)
      return state.explorationDeck.length
    },
    discardExploration: code => {
      state.explorationDiscard ||= []
      state.explorationDiscard.push(code)
      return code
    },
    // 战役记录：卡文件不直写 state.campaign.records（05134 沉湎过去）。
    campaignRecord: key => state.campaign?.records?.[key] ?? null,
    setCampaignRecord: (key, value) => {
      state.campaign ||= {}
      state.campaign.records ||= {}
      if (value == null) delete state.campaign.records[key]
      else state.campaign.records[key] = value
      return state.campaign.records[key] ?? null
    },
    // 第 2 步 P2.2：第二遭遇牌堆（幽灵界）。建堆/加牌/抽牌/洗回/弃牌 + 公开读数；
    // 抽牌走与普通遭遇牌同一条显现管线；牌堆顺序不进入观察投影，只公开张数与弃牌堆。
    extraDeck: (id, codes) => setExtraEncounterDeck(state, id, codes, { shuffle: list => shuffle(list, () => randomValue(state)) }),
    extraDeckInfo: id => extraEncounterDeckInfo(state, id),
    // 2026-11-09 P1-14：额外遭遇牌堆（幽灵/异界）的取回入口，条目不再直写 piles.discard/deck。
    takeExtraDiscard: (id, code) => {
      const piles = state.extraEncounterDecks?.[id]
      const target = String(code)
      if (!piles || !Array.isArray(piles.discard)) return null
      const index = piles.discard.lastIndexOf(target)
      if (index < 0) return null
      return piles.discard.splice(index, 1)[0] ?? null
    },
    extraDecks: () => extraEncounterDecksInfo(state),
    addExtra: (id, codes, options) => addToExtraEncounterDeck(state, id, codes, options),
    shuffleExtra: (id, codes) => shuffleIntoExtraEncounterDeck(state, id, codes, { shuffle: list => shuffle(list, () => randomValue(state)) }),
    drawExtra: (seat, id, options = {}) => drawExtraEncounter(state, state.investigators[seat], events, id, options),
    // 2026-10-25 本循环修复 05294/05312：遭遇弃牌堆就地结算显现（不经过抽牌/取消/涌动窗口）。
    replayEncounterRevelation: (seat, code) => replayEncounterRevelation(state, state.investigators[seat], events, code),
    discardExtra: (id, count) => discardTopOfExtraEncounterDeck(state, id, count),
    discardExtraCards: (id, codes) => discardFromExtraEncounterDeck(state, id, codes),
    explore: seat => doExplore(state, seat, events),
    // 04289 岌岌可危的悬崖：探索前的多检定链结算完后，继续同一次探索
    // （行动已支付、beforeExplore 已执行，不再重复扣费/重复拦截）。
    resumeExplore: seat => doExplore(state, seat, events, { resumed: true }),
    // 第 2 步 P2.4：塔罗牌组（22 张大阿卡纳，剧本级牌组，不是 05 卡）。
    // 随机只走 randomValue；正逆位、抽牌、N 选 1、洗回、弃置都在这里，状态是纯 JSON。
    // 第 2 步 P2.13：地点牌库（Cosmos / 未知地点）。面朝下抽 X 选 1 → 放置入场 →
    // 原地点上的调查员与敌人一起搬过去；未选中的放回牌库底；Void 地点可洗回。
    cosmos: (options = {}) => {
      const id = options.id || 'cosmos'
      if (options.build) return buildScenarioLocationDeck(state, id, options.build, { shuffle })
      if (options.shuffle) return shuffleScenarioLocationIntoDeck(state, id, options.shuffle, { shuffle: list => shuffle(list, () => randomValue(state)) })
      if (options.discard) return discardScenarioLocation(state, id, options.discard)
      if (options.draw) return drawScenarioLocationDeck(state, id, options.draw)
      if (options.take) {
        const placeId = chooseScenarioLocationDeck(state, id, options.take, {
          requestChoice, seat: options.seat ?? state.currentSeat, source: 'cosmos', prompt: options.prompt,
        })
        if (!placeId) return null
        const from = options.from || null
        const placed = placeLocation(state, placeId, events)
        if (placed && from) {
          for (const inv of aliveInvestigators(state).filter(item => item.location === from)) relocateInvestigator(state, inv.seat, placeId, events)
          for (const enemy of state.enemies.filter(item => item.location === from)) relocateEnemy(state, enemy, placeId, events)
        }
        return placeId
      }
      return scenarioLocationDeckInfo(state, id)
    },
    locationDeck: id => scenarioLocationDeckInfo(state, id || 'cosmos'),
    tarot: {
      build: (options = {}) => buildTarotDeck(state, { ...options, shuffle: list => shuffle(list, () => randomValue(state)) }),
      draw: (seat, options = {}) => drawTarot(state, { ...options, random: () => randomValue(state) }),
      choose: (seat, options = {}) => chooseTarot(state, { ...options, seat, requestChoice, random: () => randomValue(state) }),
      shuffleInto: (options = {}) => shuffleTarotIntoDeck(state, { ...options, shuffle: list => shuffle(list, () => randomValue(state)) }),
      discard: arcana => discardDrawnTarot(state, arcana),
      remaining: () => tarotRemaining(state),
      info: () => tarotInfo(state),
    },
    tarotRemaining: () => tarotRemaining(state),
    tarotInfo: () => tarotInfo(state),
    tarotOrientation: raw => tarotOrientation(raw),
    drawCards: (seat, n) => drawCards(state, state.investigators[seat], n, events),
    drawSetAsideWeakness: (seat, code) => drawSetAsideWeakness(state, seat, code, events),
    // 2026-10-25 本循环修复 testOtherInvestigatorTrigger（05246/05248）：剧本钩子在检定中
    // 替非检定者降难度（与 api-test.js 同一份状态字段口径）。
    reduceTestDifficulty: (amount = 1) => {
      if (!state.skillTest) return 0
      state.skillTest.difficultyReduction = (state.skillTest.difficultyReduction || 0) + amount
      state.skillTest.difficulty = Math.max(0, (state.skillTest.difficulty || 0) - amount)
      return state.skillTest.difficulty
    },
    drawMadnessWeakness: seat => drawMadnessWeakness(state, state.investigators[seat], events),
    // 04165 穿越界限：从收藏里随机获得一张基础[[疯狂]]或[[损伤]]弱点并洗入牌库。
    addBasicWeakness: (seat, traits = ['madness', 'injury']) =>
      addBasicWeakness(state, state.investigators[seat], events, traits),
    // 2026-10-25 第五轮修复（05200/05201）：剧情资产附属到敌人（复用 attachCardTo 的实例结构）。
    attachStoryAssetToEnemy: (code, enemyId, extra = {}) => {
      const enemy = state.enemies.find(item => item.id === enemyId)
      if (!enemy || !code) return null
      return attachCardTo(state, null, code, enemy, extra)
    },
    // 07099 机械故障：「显现 - 附属到最近的[[载具]]剧情支援」——剧情支援实例也可以当宿主。
    attachEncounterToStoryAsset: (code, storyAssetId, extra = {}) => {
      const host = (state.storyAssets || []).find(item => item.id === storyAssetId)
      if (!host || !code) return null
      return attachCardTo(state, null, code, host, { encounterAttached: true, ...extra })
    },
    // 07259 尽腥尽力：「显现 - 附属到奥赛罗思·马什，即便他在胜利区」——
    // host 同时搜索在场敌人与胜利区的物理卡。
    attachEncounterToEnemy: (code, enemyId, extra = {}) => {
      const host = [...(state.enemies || []), ...(state.victoryDisplay || [])].find(item => item.id === enemyId)
      if (!host || !code) return null
      return attachCardTo(state, null, code, host, { encounterAttached: true, ...extra })
    },
    // 07299 石障：「[action] 检定成功后横置石障」——横置地点附属的唯一写入口。
    exhaustLocationAttachment: attachment => {
      if (!attachment || typeof attachment !== 'object') return false
      attachment.exhausted = true
      return true
    },
    // 2026-10-28 P1：剧本/遭遇卡附属到地点（疯狂生长 04076 / 屋中无人 04145 / 怨灵作祟 03094 …）。
    // 走 location-attachments.js 的唯一写入口（location.attachments），卡文件不再直接 push。
    attachToLocation: (locationId, fields = {}) => attachLocationCard(state, locationId, { scope: 'location', ...fields }),
    // P7 TDC 11516：遭遇牌（或剧情牌）附属到敌人；读点：combat/enemyDamaged 等既有 enemy.attachments 消费者。
    attachToEnemy: (enemy, code, extra = {}) => (enemy && code ? attachCardTo(state, null, code, enemy, extra) : null),
    // 「附属到地点，帷幕 +N」的雾/阴影诡计（01168 朦胧之雾）：与 api-clue 的同一实现。
    attachShroud: (locationId, amount = 2, code = null) => addLocationShroud(state, locationId, amount, code),
    // 地点帷幕临时修正（03262 地下深坑「附属地点隐藏值 +1」）：与 api-misc 的同一实现。
    setShroudMod: (location, amount) => setLocationShroudMod(location, amount),
    // 调查员获得特性（04085 伊格的诅咒）：与 api-misc 的同一实现。
    addInvestigatorTrait: (seat, trait) => {
      const owner = state.investigators[seat]
      if (!owner || !trait) return false
      owner.traits = [...new Set([...(owner.traits || []), String(trait)])]
      return true
    },
    detachEnemyAttachment: (enemyId, attachmentId) => {
      const enemy = state.enemies.find(item => item.id === enemyId)
      if (!enemy?.attachments) return null
      const index = enemy.attachments.findIndex(item => item.id === attachmentId)
      if (index < 0) return null
      return enemy.attachments.splice(index, 1)[0]
    },
    // 2026-10-25 第五轮修复（05239/05241/05242）：通用「资源标记」载体（记在敌人/地点/卡实例上）。
    addMarker: (target, label = 'resource') => target ? addMarkerLabel(target, label) : null,
    removeMarker: (target, label = 'resource') => removeMarkerLabel(target, label),
    markers: target => [...markerLabelsOf(target)],
    // 2026-10-25 第五轮修复（05110）：地点当前帷幕的完整读点（含剧本/地点修正与雾）。
    locationShroud: (locationId, seat = state.currentSeat, { includeLocationState = false } = {}) => {
      const location = state.locations.find(loc => loc.id === locationId)
      if (!location) return null
      const inv = state.investigators[seat]
      const scenarioShroud = (scenarioBehavior(state).locationShroudModifier?.(state, location, inv) || 0)
        + entityModifierTotal(state, location, 'locationShroud')
      let modifier = 0
      if (includeLocationState) {
        if ((location.attachments || []).some(entry => entry.shroudAsOne === true)) return 1
        const rule = registeredEntry(location.originalCode || location.code)?.locationRule
        modifier += campaignState.turnShroudModifier(location, state) + (rule?.shroudModifier?.(state, location, inv) || 0)
        const turn = location.turnShroudMod
        if (turn?.round === state.round && turn.turnSeat === state.currentSeat) modifier += turn.amount || 0
      }
      return location.shroud + (location.shroudMod || 0)
        + (state.fogMod || 0) + scenarioShroud + modifier
    },
    takeEnemyClues: (enemy, seat, count = 1, { victoryWhenEmpty = false } = {}) => {
      const actual = state.enemies.find(candidate => candidate.id === (typeof enemy === 'string' ? enemy : enemy?.id))
      const inv = state.investigators[seat]
      if (!actual || !inv || inv.defeated || inv.resigned || !Number.isSafeInteger(count) || count < 0) return 0
      const amount = Math.min(count, actual.clues || 0)
      actual.clues = (actual.clues || 0) - amount
      inv.clues += amount
      syncClues(state)
      if (amount) scenarioBehavior(state).cluesGained?.(state, inv, amount, scenarioRuntime(state, events))
      if (victoryWhenEmpty && actual.clues === 0) banishEnemyToVictory(state, actual, { info, events })
      return amount
    },
    cityKeyControlled: (seat, location) => reactionWindow(state, 'cityKeyControlled', {
      when: 'cityKeyControlled', seat, location,
    }, events, { allowNested: true }),
    takeControlOfClues: (seat, amount, location) => {
      const inv = state.investigators[seat]
      if (!inv || !(amount > 0)) return 0
      inv.clues += amount
      syncClues(state)
      scenarioBehavior(state).cluesGained?.(state, inv, amount, scenarioRuntime(state, events))
      reactionWindow(state, 'clueControlTaken', {
        when: 'clueControlTaken', seat, amount, location: location ?? inv.location,
      }, events, { allowNested: true })
      return amount
    },
    gainClues: (seat, n) => { const inv = state.investigators[seat]; inv.clues += n; syncClues(state); scenarioBehavior(state).cluesGained?.(state, inv, n, scenarioRuntime(state, events)) },
    // 02224「发现任意地点的 1 个线索」：按目标地点走 canDiscoverClues（02213 学校只能靠调查）。
    discoverClue: (seat, amount = 1, locationId = null) =>
      discoverClueAt(state, state.investigators[seat], amount, events, { locationId: locationId ?? undefined }),
    canDiscoverClueAt: (seat, locationId, opts) =>
      canDiscoverClueAt(state, state.investigators[seat], state.locations.find(loc => loc.id === locationId), opts),
    damageEnemy: (enemyId, amount, seat, source = null, presentation) => {
      const enemy = state.enemies.find(item => item.id === enemyId)
      return damageEnemy(state, enemy, amount, seat, events, source, presentation)
    },
    canDamageEnemy: (enemy, seat, source) => abilityApi(state, events).canDamageEnemy(enemy, seat, source),
    enemyFight: (enemy, seat) => enemyFightValue(state, enemy, state.investigators[seat]),
    disengage: enemy => {if(!state.enemies.includes(enemy))return false;disengageEnemy(state,enemy);return true},
    engage: (enemy, seat) => engageEnemy(state, enemy, seat, events),
    reengageEnemy: (enemy,seat) => {
      const inv=state.investigators[seat]
      if(!state.enemies.includes(enemy)||!inv||inv.defeated||inv.resigned||enemy.location!==inv.location)return false
      disengageEnemy(state,enemy)
      engageEnemy(state,enemy,seat,events)
      return enemy.engagedSeat===seat
    },
    engageAtInvestigator: (enemy,seat) => {
      const inv=state.investigators[seat]
      if(!state.enemies.includes(enemy)||!inv||inv.defeated||inv.resigned)return false
      if(enemy.location!==inv.location)relocateEnemy(state,enemy,inv.location,events,{cause:'effect',skipAutoEngage:true,seat})
      if(!state.enemies.includes(enemy)||enemy.location!==inv.location)return false
      disengageEnemy(state,enemy)
      engageEnemy(state,enemy,seat,events)
      return enemy.engagedSeat===seat
    },
    evadeEnemy: (enemy,options) => enemyPlayerEffectBlocked(state, enemy, slumberDeps)
      ? false : autoEvadeEnemy(state, enemy, events, options),
    revealToken: (seat = state.currentSeat) => {
      beginChaosTest(state)
      const token = drawChaosToken(state)
      endChaosTest(state, [token])
      const inv = state.investigators[seat]
      const replacement = scenarioBehavior(state).chaosTokenRevealed?.(state, inv, token, scenarioRuntime(state, events))
      return replacement ?? token
    },
    choose: request => requestChoice(state, request),
    ignoreLocationTrigger: (locationId, label) => ignoreLocationTrigger(state, locationId, requestChoice, label),
    // 兼容别名（2026-10-28 收口）：与 `choose` 同一个 requestChoice；canonical 是 `choice`
    // （玩家侧一直用这个名），遭遇侧旧代码继续用 `choose`，新代码只用 `choice`。
    choice: request => requestChoice(state, request),
    // 第四循环P2.1：闹鬼。`haunted(seat, { locationId, times, kind })` 结算一次（可重复）；
    // `hauntedAt(id)` 读「这个地点是否闹鬼」；`grantHaunted/grantHauntedClear` 管理授予的能力
    // （05102「每个地点获得：闹鬼 - 受到 1 点恐惧」这类）。参数形状由 haunted.js 在登记期校验。
    haunted: (seat, options = {}) => resolveHaunted(state, seat, options, scenarioRuntime(state, events), events),
    hauntedAt: id => hauntedAbilitiesAt(state, id),
    hauntedIs: id => isLocationHaunted(state, id),
    grantHaunted: grant => grantHaunted(state, grant),
    clearHauntedGrants: predicate => clearHauntedGrants(state, predicate),
    privateInfo: (seat, text) => privateInfo(state, events, seat, text),
    // 揭示/翻面是把卡牌正面朝上摆到桌上给全桌看：即使发生在某人的个人检定结算内
    // （如「最后的王者」AI 完成会谈触发翻面），演出也不能按 privateSeat 只发给执行者，
    // 否则其他玩家看不到翻开的卡面。
    cardReveal: (code, title = '卡牌结算') => {
      const card = cardDef(code)
      const name = card?.nameZh || card?.name || cardName(code)
      const text = [
        card?.flavorZh || card?.flavor,
        card?.textZh || card?.text,
      ].filter(Boolean).join('\n\n') || '揭示卡牌并结算其效果。'
      info(state, events, `揭示「${name}」并结算其效果。`, {
        kind: 'story', title, code, face: 'front', name, text, flip: true,
      }, { public: true })
    },
    cardFlip: (code, title = '卡牌翻面') => {
      const front = cardDef(code)
      const reverseCode = front?.linkedCardCode || front?.linkedToCode
      const reverse = cardDef(reverseCode)
      const reverseName = reverse?.nameZh || reverse?.name || cardName(reverseCode || code)
      const reverseText = [
        reverse?.flavorZh || reverse?.flavor,
        reverse?.textZh || reverse?.text,
      ].filter(Boolean).join('\n\n') || '翻开卡牌并结算背面的效果。'
      info(state, events, `翻开「${cardName(code)}」并结算「${reverseName}」。`, {
        kind: 'story', title, code, face: 'back', name: reverseName, text: reverseText, flip: true,
      }, { public: true })
    },
    flipLocation: (id, seat) => flipScenarioLocation(state, id, seat, events),
    sinkLocation: (id, face, threshold) => sinkLocation(state, id, face, {
      threshold, discardPlayer: (seat, code) => discardPlayerCards(state, state.investigators[seat], code),
    }),
    // 第 2 步 P2.12：异端者多面与放逐（面的代码/属性来自关卡数据与卡面定义）。
    flipAsset: (asset,nextCode) => applyPhysicalFace(state,asset,nextCode,{definitionFor:code=>cardDef(code)}),
    flipAssetToStoryVictory: (asset, storyCode) => {
      const owner = state.investigators.find(inv => inv.assets.includes(asset))
      const front = cardDef(asset?.code)
      if (!owner || (front?.linkedCardCode || front?.linkedToCode) !== storyCode || ALL_CARDS[storyCode]?.type !== 'story') return false
      const runtime = scenarioRuntime(state, events)
      runtime.cardFlip(asset.code)
      if (leaveAsset(state, owner, asset, events, { reason: 'storyFlip' }) === false) return false
      return runtime.addStoryToVictory(storyCode, { sourceId: asset.id })
    },
    flipEnemy: (enemy, nextCode) => {
      if (enemyPlayerEffectBlocked(state, enemy, slumberDeps)) return null
      const fromCode = enemy?.code || null
      const flipped = flipEnemyFace(state, enemy, nextCode, { defOf: code => enemyDef(code), newCardInstance, info, events, reactionWindow,
        afterApplied:entity=>{if(!entity.exhausted)autoEngageAt(state,entity.location,events)} })
      // P7 TDC 11702–11704：翻至[[狂怒]]面后的「强制 - 你将本敌人翻至本面后」由章节 behavior 结算一次。
      if (flipped?.changed) {
        scenarioBehavior(state).enemyFaceFlipped?.(state, enemy, fromCode, nextCode, scenarioRuntime(state, events))
      }
      return flipped
    },
    enemyFace: enemy => enemyFace(enemy),
    addStoryToVictory: (code, options = {}) => {
      state.victoryDisplay ||= []
      const id = options.sourceId || code
      if (state.victoryDisplay.some(card => card.id === id)) return false
      const definition = cardDef(code)
      const entry = { id, code, originalCode: code, name: cardName(code), victory: Number(definition?.victory || 0) }
      const vengeance = Number(options.vengeance ?? definition?.vengeance) || 0
      if (vengeance) entry.vengeance = vengeance
      state.victoryDisplay.push(entry)
      return true
    },
    addEnemyToVictory: (enemy, options = {}) => banishEnemyToVictory(state, enemy, { info, events, forceVictory: true, ...options }),
    banish: enemy => banishEnemyToVictory(state, enemy, { info, events }),
    // 第 2 步 P2.11：裂口与地点布尔状态（火盆）。
    breach: (id, amount = 1, options) => addBreach(state, id, amount, options),
    removeBreach: (id, amount = 1) => removeBreach(state, id, amount),
    breachOf: id => breachOf((state.locations || []).find(location => location.id === id)),
    breachTotal: () => breachTotal(state),
    // 2026-11-09 P1-16：地点/诡计条目化的通用动作原语。
    discardOneFromHand: (seat, options = {}) => {
      const inv = state.investigators?.[seat]
      if (!inv || !(inv.hand || []).length) return null
      let index = 0
      const answer = requestChoice(state, {
        kind: 'card', source: options.source || 'discardOneFromHand', seat,
        prompt: options.prompt || '选择并弃掉 1 张手牌。',
        options: inv.hand.map((code, position) => ({ id: String(position), label: cardName(code) })),
      })
      const parsed = Number(answer)
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < inv.hand.length) index = parsed
      const [code] = spliceHand(inv, index, 1)
      discardPlayerCards(state, inv, code)
      return code
    },
    discardOneAsset: (seat, options = {}) => {
      const inv = state.investigators?.[seat]
      const assets = [...(inv?.assets || [])]
      if (!assets.length) return null
      let index = 0
      const answer = requestChoice(state, {
        kind: 'asset', source: options.source || 'discardOneAsset', seat,
        prompt: options.prompt || '选择并弃掉 1 个支援。',
        options: assets.map((asset, position) => ({ id: String(position), label: cardName(asset.code) })),
      })
      const parsed = Number(answer)
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < assets.length) index = parsed
      const asset = assets[index]
      // 走引擎统一离场入口（leaveAsset：处理附属/离场替代/不能离场）。
      if (leaveAsset(state, inv, asset, events) === false || inv.assets.includes(asset)) return null
      if (!asset.removedFromGame && !asset.returnedToHand) inv.discard.push(asset.code)
      return asset.code
    },
    randomLocationIds: (count = 1, options = {}) => {
      const pool = (state.locations || []).map(location => location.id)
      const total = Math.min(Math.max(0, Math.floor(Number(count) || 0)), pool.length)
      if (total <= 0) return []
      const shuffledPool = options.shuffle
        ? options.shuffle(pool, () => randomValue(state))
        : shuffle(pool, () => randomValue(state))
      return shuffledPool.slice(0, total)
    },
    // 「查找遭遇牌库/弃牌堆的某特性敌人并抽取」：候选由队长选择；取牌→置于遭遇牌库顶→走抽牌管线。
    drawEncounterByTrait: (trait, seat, options = {}) => {
      const wanted = String(trait || '').toLowerCase()
      const isCandidate = code => {
        const def = cardDef(code)
        return def?.type === 'enemy'
          && (def.traits || []).some(value => String(value).toLowerCase() === wanted)
      }
      const collect = (list, pile) => list
        .map((code, index) => ({ pile, index, code }))
        .filter(item => isCandidate(item.code))
      const candidates = [
        ...collect([...(state.encounterDeck || [])], 'encounterDeck'),
        ...collect([...(state.encounterDiscard || [])], 'encounterDiscard'),
      ]
      if (!candidates.length) return null
      let chosen = candidates[0]
      if (candidates.length > 1) {
        const answer = requestChoice(state, {
          kind: 'card', source: options.source || 'drawEncounterByTrait', seat,
          prompt: `查找遭遇牌库和弃牌堆，选择要抽取的[[${trait}]]敌人。`,
          options: candidates.map((entry, index) => ({
            id: String(index),
            label: `${cardName(entry.code)}（${entry.pile === 'encounterDeck' ? '遭遇牌库' : '遭遇弃牌堆'}）`,
          })),
        })
        const picked = Number(answer)
        if (Number.isInteger(picked) && picked >= 0 && picked < candidates.length) chosen = candidates[picked]
      }
      const pile = chosen.pile === 'encounterDeck' ? (state.encounterDeck ||= []) : (state.encounterDiscard ||= [])
      const index = pile.indexOf(chosen.code)
      if (index < 0) return null
      pile.splice(index, 1)
      state.encounterDeck ||= []
      state.encounterDeck.push(chosen.code)
      drawEncounter(state, state.investigators[seat], events)
      return chosen.code
    },
    moveBreachesToAct: (locationId, amount = 1) => {
      const location = (state.locations || []).find(item => item.id === locationId)
      if (!location) return 0
      const pile = state.acts?.[state.actIndex ?? 0]
      if (!pile) return 0
      const want = Math.max(0, Math.floor(Number(amount) || 0))
      const have = Number(breachOf(location) || 0)
      const moved = Math.min(want, have)
      if (moved <= 0) return 0
      removeBreach(state, locationId, moved)
      pile.breaches = Math.max(0, (Number(pile.breaches) || 0) + moved)
      return moved
    },
    skullValue: id => locationSkullValue(state, id),
    locationFlag: id => {
      const location = (state.locations || []).find(item => item.id === id)
      return LOCATION_FLAG_KEYS.reduce((out, flag) => { out[flag] = locationFlagOf(location, flag); return out }, {})
    },
    setLocationFlag: (id, flag, value = true) => setLocationFlag(state, id, flag, value),
    hasLocationFlag: (id, flag) => locationFlagOf((state.locations || []).find(location => location.id === id), flag),
    // 第 2 步 P2.3：幽灵地点。flipSpectral 按 definition 里声明的 back 面翻面（保留线索/毁灭），
    // isSpectral 是「这个地点是不是幽灵地点」的单一读点（幽灵敌人的目标限制读它）。
    flipSpectral: (id, seat, options) => flipLocationFace(state, id, seat, events, options),
    isSpectral: id => isSpectralLocation(state, id),
    spectralFace: id => spectralFaceOf((state.locations || []).find(location => location.id === id)),
    drawEncounter: (seat,options) => { const inv = state.investigators[seat]; if (!inv.defeated && !inv.resigned) drawEncounter(state, inv, events,options) },
    findAndDrawEncounterCard: (seat, options = {}) => {
      const inv = state.investigators[seat]
      if (!inv || inv.defeated || inv.resigned) return null
      const candidates = (options.from || ['encounterDeck', 'encounterDiscard']).flatMap(zone =>
        (state[zone] || []).map((code, index) => ({ zone, code, index, card: cardDef(code) })))
        .filter(item => (!options.type || item.card?.type === options.type)
          && (!options.trait || item.card?.traits?.some(t => t.toLowerCase() === options.trait.toLowerCase())))
      if (!candidates.length) return null
      const answer = requestChoice(state, { kind: 'card', source: options.source || 'findAndDrawEncounter', seat,
        prompt: '选择一张遭遇卡并抽取。', options: candidates.map((item, index) => ({
          id: String(index), label: cardName(item.code), cardCode: item.code })) })
      const picked = candidates[Number(answer)]
      if (!picked) return null
      state[picked.zone].splice(picked.index, 1)
      if (options.shuffleEncounterDeck) state.encounterDeck = shuffle(state.encounterDeck, () => randomValue(state))
      state.encounterDeck.push(picked.code)
      drawEncounter(state, inv, events)
      return picked.code
    },
    threat: (seat, code, extra = {}) => {
      const inv = state.investigators[seat]
      const card = newCardInstance(state, code, extra)
      inv.threat.push(card)
      return afterThreatEntered(state, inv, card, events, reactionWindow)
    },
    discardTop: (seat, n) => {
      const inv = state.investigators[seat]
      const discarded = []
      const cards = inv.deck.splice(Math.max(0, inv.deck.length - n)).reverse()
      for (const code of cards) {
        if (discardPlayerCardWithWindow(state, inv, code, 'deck', events, reactionWindow)) discarded.push(code)
      }
      scenarioBehavior(state).deckEmptied?.(state, inv, scenarioRuntime(state, events))
      return discarded
    },
    takeSetAsideToHand: (seat, code) => {
      const inv = state.investigators[seat], pile = state.scenarioZones?.setAside
      if (!inv || inv.defeated || inv.resigned || !Array.isArray(pile)) return false
      const index = pile.indexOf(String(code))
      if (index < 0) return false
      putInHand(state, inv, pile.splice(index, 1)[0])
      return true
    },
    transferAssetControl: (asset, seat) => abilityApi(state, events).transferAssetControl(asset, seat),
    healAsset: (asset, options) => abilityApi(state, events).healAsset(asset, options),
    discardFromHand: (seat, code) => abilityApi(state, events).discardFromHand(seat, code),
    discardableHandCards: seat => abilityApi(state, events).discardableHandCards(seat),
    discardHandCardsAsCost: (seat, cards) => abilityApi(state, events).discardHandCardsAsCost(seat, cards),
    // 内容层「把某张牌直接交给某席位」的写入口（蒂奇/哈珀章节 setup 等）。
    // 走 hand-entry 的唯一入手指令，避免内容模块直接 import 引擎牌堆实现——
    // 那条 import 会与 content/registered.js 形成 chapter-entry → companions-setup →
    // hand-entry → registered 的静态环，并在「先 import chapter-entry」时触发 TDZ。
    putInHand: (seat, code, options) => {
      const inv = state.investigators?.[seat]
      return inv ? putInHand(state, inv, code, options) : null
    },
    exemptAssetSlot: (asset, slot) => {
      const actual = state.investigators.flatMap(inv => inv.assets).find(candidate => candidate.id === (typeof asset === 'string' ? asset : asset?.id))
      if (!actual || !['ally','hand','arcane','body','accessory','tarot'].includes(slot)) return false
      actual.ignoredSlots ||= []
      if (!actual.ignoredSlots.includes(slot)) actual.ignoredSlots.push(slot)
      return true
    },
    claimUncontrolledStoryAsset: (seat, asset, fields = {}) => {
      const inv = state.investigators[seat]
      const assets = state.storyAssets || []
      if (!inv || inv.defeated || inv.resigned || !assets.includes(asset) || asset.controllerSeat != null
        || (!fields.ignoreLocation && asset.location !== inv.location)) return null
      removeOne(assets, asset)
      const { ignoreLocation, ...extras } = fields
      const controlled = { ...asset, controllerSeat: seat, ownerSeat: seat, ...extras }
      delete controlled.location
      inv.assets.push(controlled)
      return controlled
    },
    giveAsset: (seat, code, extra = {}) => {
      const inv = state.investigators[seat]
      if (scenarioBehavior(state).canPlaceAsset?.(state, inv, code) === false) {
        info(state, events, `⛔ 「${cardName(code)}」当前不能放置入场。`)
        return null
      }
      const asset = newCardInstance(state, code, { exhausted: false, ...extra })
      const healthBefore = getMaxHealth(inv)
      const sanityBefore = getMaxSanity(inv)
      inv.assets.push(asset); scenarioBehavior(state).assetEntered?.(state, inv, asset, scenarioRuntime(state, events))
      // 剧本直接放置的支援可能带负数生命/神智上限修正（如 03321b 神智 -2）：只有上限确实
      // 下调、且已经降到等于伤害/恐惧时才补判负（避免在嵌套结算里提前结束流程）。
      if ((getMaxHealth(inv) < healthBefore && inv.damage >= getMaxHealth(inv))
        || (getMaxSanity(inv) < sanityBefore && inv.horror >= getMaxSanity(inv))) {
        checkDefeated(state, inv.seat, events)
      }
      return asset
    },
    canPlayAsset: (seat, code) => !scenarioAssetPlayError(state, state.investigators[seat], code),
    playAsset: (seat, code) => {
      const inv = state.investigators[seat]
      const error = scenarioAssetPlayError(state, inv, code)
      if (error) throw new Error(error)
      inv.hand.push(code)
      doPlay(state, seat, code, events, false, true)
      return inv.assets.findLast(asset => asset.code === code)
    },
    // 击败/退场：`cause === 'killed'` 时把战役记录同步标记为 killed（「被击败后结算」的
    // 卡——如 04289 坠崖——只声明结果，账本字段由引擎统一写，卡条目不再直写 campaign 记录）。
    defeat: (inv, cause = null) => {
      if (!inv || state.scenario?.mechanics?.protectInvestigators) return
      inv.defeated = true
      inv.defeatCause = cause
      eliminateInvestigator(state, inv, events)
      if (cause === 'killed') {
        const record = state.campaign?.investigators?.[inv.seat]
        if (record) record.status = 'killed'
      }
    },
    drawEncounterLocation: seat => {
      if (!scenarioBehavior(state).drawEncounterLocation) throw new Error('当前剧本没有遭遇地点处理器')
      return withCardOutcomeAudio(state, events, true, () =>
        scenarioBehavior(state).drawEncounterLocation(state, seat, scenarioRuntime(state, events)))
    },
    placeEncounterLocation: (code, { drawnBy = null } = {}) => {
      const def = Object.values(state.scenario.locations).find(l => l.originalCode === code)
      if (!def) throw new Error(`未知遭遇地点：${code}`)
      if (drawnBy != null) {
        const name = cardName(code)
        emitCardAudio(state, events, {
          kind: 'automatic', effect: 'encounter', phase: state.phase, round: state.round,
          seat: drawnBy, code, name, text: name, revealAudio: 'encounter-location',
        })
      }
      state.scenarioZones.locationSeq = (state.scenarioZones.locationSeq || 0) + 1
      const loc = { ...structuredClone(def), id: `${def.id}-${state.scenarioZones.locationSeq}`, revealed: true,
        clues: def.cluesFixed ?? def.cluesPerInvestigator * state.numInvestigators }
      state.locations.push(loc)
      // Refresh the symbol graph additively instead of rebuilding every list:
      // drop ids that no longer exist, then re-add the printed symbol edges for
      // all symbol locations. Keeps hand-made links (e.g. 02214 hidden chamber)
      // that the old overwrite used to wipe.
      for (const here of state.locations) {
        if (!here.symbols || !Array.isArray(here.connections)) continue
        here.connections = here.connections.filter(id => state.locations.some(other => other.id === id))
      }
      for (const here of state.locations) linkLocationBySymbols(state, here)
      return loc
    },
    discardEntireHand: seat => {
      const inv = state.investigators[seat]
      if (!canDiscardEntireHand(inv)) return false
      const cards = spliceHand(inv, 0)
      const discarded = cards.filter(code => discardPlayerCardWithWindow(state, inv, code, 'hand', events, reactionWindow))
      for (const code of discarded) afterHandDiscard(state, inv, code, events, reactionWindow, cardName, { deferBatch: true })
      afterHandDiscardBatch(state, inv, discarded, events, reactionWindow)
      return true
    },
    discardRandom: (seat, n) => discardRandomFromHand(state, state.investigators[seat], n, events),
    discardChosen: (seat, n, source = 'encounter') => {
      const inv = state.investigators[seat]
      if (!inv || !(n > 0) || !(inv.hand || []).length) return 0
      // 2026-11-11：「选择并弃掉 N 张手牌」与「随机弃手牌」共用同一个按面向取消窗口
      // （05032/05280「否定存在」）。来源判定统一走 reaction-source.js：剧本内容方法执行期间
      // 处于 encounterEffectResolving 帧内，窗口因此知道这是遭遇卡效果。
      const context = reactionWindow(state, 'wouldDiscardFromHand', {
        when: 'wouldDiscardFromHand', seat, amount: n, what: 'discard', location: inv.location,
        source: reactionSource(state),
        prompt: `${inv.name} 将要弃掉 ${n} 张手牌`,
      }, events)
      if (context.cancelled) {
        info(state, events, `🛡️ ${inv.name} 忽略了弃掉手牌的效果。`)
        return 0
      }
      const discarded = []
      for (let i = 0; i < n; i++) {
        const options = inv.hand.flatMap((code, index) => canDiscardFromHand(inv, code)
          ? [{ id: String(index), label: cardName(code) }] : [])
        if (!options.length) break
        const index = Number(requestChoice(state, {
          kind: 'discard', source, seat, prompt: `选择弃掉一张手牌（${i + 1}/${n}）。`, options,
        }))
        const code = spliceHand(inv, index, 1)[0]
        if (!discardPlayerCardWithWindow(state, inv, code, 'hand', events, reactionWindow)) {
          afterHandEmptied(state, inv, events, reactionWindow)
          continue
        }
        afterHandDiscard(state, inv, code, events, reactionWindow, cardName, { deferBatch: true })
        discarded.push(code)
      }
      afterHandDiscardBatch(state, inv, discarded, events, reactionWindow)
      return discarded.length
    },
    drawDiscard: (seat, index) => {
      const inv = state.investigators[seat], code = splicePlayerDiscard(inv, index, 1)[0]
      inv.deck.push(code); drawCards(state, inv, 1, events)
    },
    drawEncounterDiscard: (seat, index) => { state.encounterDeck.push(state.encounterDiscard.splice(index, 1)[0]); drawEncounter(state, state.investigators[seat], events) },
    shuffleDiscard: () => {
      state.encounterDeck = shuffle([...state.encounterDeck, ...state.encounterDiscard], () => randomValue(state))
      state.encounterDiscard = []
    },
    shuffleEncounterDeck: () => { state.encounterDeck = shuffle(state.encounterDeck, () => randomValue(state)) },
    // P8（M3）：遭遇牌库的通用读写。本循环章节卡大量出现「弃遭遇牌库顶 N 张」「把某张卡
    // 从遭遇牌库/弃牌堆取出」「牌库耗尽时洗回」；单卡条目受 R1 条目合规审计约束不得直写
    // state.encounterDeck / state.encounterDiscard，因此统一收口到这三个 API（不新增状态字段）。
    discardEncounterTop: (count = 1, options = {}) => {
      state.encounterDeck ||= []
      state.encounterDiscard ||= []
      const total = Math.max(0, Number(count) || 0)
      const discarded = []
      for (let index = 0; index < total; index += 1) {
        if (!state.encounterDeck.length && options.reshuffle !== false && state.encounterDiscard.length) {
          state.encounterDeck = shuffle([...state.encounterDiscard], () => randomValue(state))
          state.encounterDiscard = []
          info(state, events, '遭遇牌库耗尽：把遭遇弃牌堆洗回遭遇牌库。')
        }
        if (!state.encounterDeck.length) break
        const code = state.encounterDeck.pop()
        state.encounterDiscard.push(code)
        discarded.push(code)
        if (options.log !== false) info(state, events, `弃掉遭遇牌库顶的「${cardName(code)}」。`)
      }
      // P7 TDC 11624/11625/11627：弃掉遭遇牌库顶后的反应/强制窗口（地点条目 ability trigger
      // 或章节 behavior 均可监听）。窗口只在真的弃了牌时打开，旧对局无监听者时行为零变化。
      if (discarded.length) {
        reactionWindow(state, 'encounterCardsDiscardedFromTop', {
          when: 'encounterCardsDiscardedFromTop', count: discarded.length, codes: [...discarded],
          seat: Number.isInteger(options.seat) ? options.seat : null,
          prompt: `弃掉了遭遇牌库顶的 ${discarded.length} 张牌。`,
        }, events, { allowNested: true })
      }
      return discarded
    },
    discardEncounterCard: (code, options = {}) => {
      state.encounterDeck ||= []
      state.encounterDiscard ||= []
      const target = String(code)
      let index = -1
      for (let cursor = state.encounterDeck.length - 1; cursor >= 0; cursor -= 1) {
        if (state.encounterDeck[cursor] === target) { index = cursor; break }
      }
      if (index >= 0) {
        state.encounterDeck.splice(index, 1)
        state.encounterDiscard.push(target)
        return true
      }
      if (options.includeDiscard !== true) return false
      const discardIndex = state.encounterDiscard.lastIndexOf(target)
      if (discardIndex < 0) return false
      state.encounterDiscard.splice(discardIndex, 1)
      return true
    },
    takeEncounterDeckCard: code => {
      const index = state.encounterDeck.lastIndexOf(String(code))
      if (index < 0) return null
      return state.encounterDeck.splice(index, 1)[0]
    },
    takeEncounterDiscard: (code, options = {}) => {
      state.encounterDeck ||= []
      state.encounterDiscard ||= []
      const target = String(code)
      const index = state.encounterDiscard.lastIndexOf(target)
      if (index < 0) return false
      state.encounterDiscard.splice(index, 1)
      if (options.toDeck === true) state.encounterDeck.push(target)
      return true
    },
    // 2026-11-09 P1-14（R1 收口）：遭遇/玩家区域的通用读写原语。条目不得直写
    // state.encounterDeck / state.encounterDiscard / inv.hand / inv.discard / state.removedFromGame。
    encounterDeckCards: () => [...(state.encounterDeck || [])],
    encounterDiscardCards: () => [...(state.encounterDiscard || [])],
    discardEncounterCards: (codes, options = {}) => {
      state.encounterDiscard ||= []
      const list = (Array.isArray(codes) ? codes : [codes]).filter(code => typeof code === 'string' && code)
      for (const code of list) state.encounterDiscard.push(code)
      if (options.log !== false && list.length) info(state, events, `弃掉遭遇卡：${list.map(cardName).join('、')}。`)
      return list.length
    },
    // 放到遭遇牌库顶（默认，pop 读顶）或牌库底；shuffle=true 时与整叠混洗。
    putOnEncounterDeck: (codes, options = {}) => {
      state.encounterDeck ||= []
      const list = (Array.isArray(codes) ? codes : [codes]).filter(code => typeof code === 'string' && code)
      if (options.shuffle === true) state.encounterDeck = shuffle([...state.encounterDeck, ...list], () => randomValue(state))
      else if (options.bottom === true) state.encounterDeck.unshift(...list)
      else state.encounterDeck.push(...list)
      return list.length
    },
    rebuildEncounterDeckFromDiscard: (options = {}) => {
      const pool = [...(state.encounterDiscard || [])]
      if (!pool.length) return 0
      state.encounterDiscard = []
      state.encounterDeck = options.shuffle === false ? pool : shuffle(pool, () => randomValue(state))
      info(state, events, `遭遇弃牌堆的 ${pool.length} 张卡洗回遭遇牌库。`)
      return pool.length
    },
    // 玩家区域：手牌/弃牌堆/牌库顶/移除区。`putInDiscard` 默认只补进弃牌堆；
    // fromHand=true 时同时从手牌移出（等价 discardFromHand 但不触发弃牌窗口之外的副作用）。
    putInDiscard: (seat, code, options = {}) => {
      const inv = state.investigators?.[seat]
      if (!inv || typeof code !== 'string' || !code) return false
      if (options.fromHand === true) {
        const handIndex = (inv.hand || []).lastIndexOf(code)
        if (handIndex >= 0) spliceHand(inv, handIndex, 1)
      }
      inv.discard ||= []
      inv.discard.push(code)
      return true
    },
    takeDiscardCard: (seat, code) => {
      const inv = state.investigators?.[seat]
      const index = inv?.discard?.lastIndexOf(String(code)) ?? -1
      if (!inv || index < 0) return null
      return splicePlayerDiscard(inv, index, 1)[0]
    },
    putOnTopOfDeck: (seat, code) => {
      const inv = state.investigators?.[seat]
      if (!inv || typeof code !== 'string' || !code) return false
      inv.deck ||= []
      inv.deck.push(code)
      return true
    },
    shuffleDeck: seat => {
      const inv = state.investigators[seat]
      if (!inv) return 0
      inv.deck = replacePlayerZoneCards(state, inv, shuffle(inv.deck, () => randomValue(state)), 'shuffle')
      return inv.deck.length
    },
    putOnDeckBottom: (seat, code) => {
      const inv = state.investigators?.[seat]
      if (!inv || typeof code !== 'string' || !code) return false
      inv.deck ||= []
      inv.deck.unshift(code)
      return true
    },
    takeDeckBottom: seat => {
      const inv = state.investigators?.[seat]
      if (!inv || !(inv.deck || []).length) return null
      return inv.deck.shift()
    },
    takeEncounterDeckBottom: () => {
      state.encounterDeck ||= []
      if (!state.encounterDeck.length) return null
      return state.encounterDeck.shift()
    },
    takeDeckCard: (seat, code) => {
      const inv = state.investigators?.[seat]
      const index = inv?.deck?.lastIndexOf(String(code)) ?? -1
      if (!inv || index < 0) return null
      return inv.deck.splice(index, 1)[0]
    },
    removeFromGameCards: (codes, options = {}) => {
      state.removedFromGame ||= []
      const list = (Array.isArray(codes) ? codes : [codes]).filter(code => typeof code === 'string' && code)
      for (const code of list) if (!state.removedFromGame.includes(code)) state.removedFromGame.push(code)
      if (options.log !== false && list.length) info(state, events, `把 ${list.map(cardName).join('、')} 移出游戏。`)
      return list.length
    },
    // 2026-11-09 P1-14：压在某张宿主卡/调查员「底下」的卡（黛安娜·史丹利的 beneath 区）。
    beneathCards: seat => [...(state.investigators?.[seat]?.beneath || [])],
    takeBeneathCard: (seat, code, options = {}) => {
      const owner = state.investigators?.[seat]
      if (!owner) return null
      const index = (owner.beneath || []).lastIndexOf(String(code))
      if (index < 0) return null
      const [taken] = owner.beneath.splice(index, 1)
      if (options.to === 'hand') {
        owner.hand ||= []
        owner.hand.push(taken)
      } else if (options.to === 'discard') {
        owner.discard ||= []
        owner.discard.push(taken)
      }
      return taken
    },
    // 敌人实例字段的通用写点（P1-14：05086/05091/05097/05123 等不再直写 enemy.*）。
    setEnemyDamageTaken: (enemy, amount = 0) => {
      if (!enemy) return null
      const value = Math.max(0, Number(amount) || 0)
      enemy.damageTaken = value
      if (enemy.health != null && value >= enemy.health) return enemy
      return value
    },
    putEnemyInPlay: enemy => {
      if (!enemy) return false
      if (!state.enemies.includes(enemy)) state.enemies.push(enemy)
      return state.enemies.includes(enemy)
    },
    setEnemyRoundFightEvadeBonus: (enemy, amount = 2, options = {}) => {
      if (!enemy) return null
      enemy.roundFightEvadeBonus = { round: options.round ?? state.round, amount: Number(amount) || 2 }
      return enemy.roundFightEvadeBonus
    },
    // 地点线索的通用增减（调查/效果共用唯一写入口；同步组线索池）。
    addCluesToLocation: (locationId, amount = 1) => {
      const location = state.locations.find(item => item.id === locationId)
      if (!location) return 0
      location.clues = (location.clues || 0) + Math.max(0, Number(amount) || 0)
      syncClues(state)
      return location.clues
    },
    removeLocationClues: (locationId, amount = 1) => {
      const location = state.locations.find(item => item.id === locationId)
      if (!location) return 0
      const removed = Math.min(Math.max(0, Number(amount) || 0), location.clues || 0)
      location.clues = (location.clues || 0) - removed
      syncClues(state)
      return removed
    },
    // P8（M3）：直接把 N 个线索放到敌人身上（B3《无归之地》背面故事：生成敌人并「带 1×人数 个线索」）。
    addCluesToEnemy: (enemy, amount = 1) => {
      if (!enemy) return 0
      enemy.clues = (Number(enemy.clues) || 0) + Math.max(0, Number(amount) || 0)
      return enemy.clues
    },
    // P8（M3）：从胜利区取回一张卡（B3「从胜利区取回滑行的巨噬蠕虫并生成」）。
    // 返回取回的卡实例；调用方负责生成/移动与胜利点重算。
    takeFromVictory: code => {
      state.victoryDisplay ||= []
      const target = String(code)
      const index = state.victoryDisplay.findIndex(card => String(card?.originalCode || card?.code || card) === target)
      if (index < 0) return null
      return state.victoryDisplay.splice(index, 1)[0]
    },
    // P8（M3 食梦者）：隐私手牌（Hidden 遭遇卡）。`whereTheGodsDwell` 的奈亚拉托提普 5 形态
    // 抽到后秘密进手牌、塔/议程/行动再揭示；条目与章节 behavior 只能经这里读写 inv.hiddenCards
    //（enemyEncounter 的旧条目曾直写，P8 新增内容禁止直写状态）。
    hiddenCards: {
      list: seat => [...((state.investigators || [])[seat]?.hiddenCards || [])],
      has: (seat, code = null) => hasHiddenCard(state.investigators[seat], code),
      // 秘密加入手牌（definition 取卡池数据；带 privateInfo 日志）。
      place: (seat, code) => {
        const inv = state.investigators[seat]
        const definition = cardDef(code)
        if (!inv || !definition) return false
        placeHiddenCard(state, inv, definition, events)
        return true
      },
      // 从手牌弃掉隐私牌 → 遭遇弃牌堆。
      discard: (seat, code) => {
        const inv = state.investigators[seat]
        if (!inv) return false
        return discardHiddenCard(state, inv, code, events)
      },
      // 只移除「隐私」标记、不弃牌（揭示后仍留在手牌/转为普通卡）。
      removeMarker: (seat, code) => {
        const inv = state.investigators[seat]
        if (!inv) return false
        removeHiddenMarker(inv, code)
        return true
      },
      // 「揭示手牌中的隐藏卡」：先离开手牌（手牌 + hiddenCards 标记同时清除），
      // 调用方再决定去向（胜利区 / 遭遇牌库 / 弃牌堆）。
      take: (seat, code) => {
        const inv = state.investigators[seat]
        if (!inv) return false
        const index = (inv.hand || []).indexOf(code)
        if (index < 0 || !hasHiddenCard(inv, code)) return false
        spliceHand(inv, index, 1)
        removeHiddenMarker(inv, code)
        return true
      },
      // 把一张隐藏牌交给另一位调查员（大礼堂 06299 的 [action]）：两边手牌与 hiddenCards 同步。
      transfer: (seat, targetSeat, code) => {
        const from = state.investigators[seat]
        const to = state.investigators[targetSeat]
        if (!from || !to || !Array.isArray(to.hand)) return false
        const index = (from.hand || []).indexOf(code)
        if (index < 0 || !hasHiddenCard(from, code)) return false
        spliceHand(from, index, 1)
        removeHiddenMarker(from, code)
        putInHand(state, to, code)
        to.hiddenCards ||= []
        to.hiddenCards.push(code)
        return true
      },
      // 当前生效的 hiddenRule 列表（章节 behavior 查「隐私牌禁止…」用）。
      activeRules: seat => (state.investigators[seat]?.hiddenCards || []).map(code => ({
        code,
        rule: state.scenario?.treacheries?.[code]?.hiddenRule || null,
      })).filter(item => item.rule),
    },
    discardEnemy: enemy => discardEnemyCard(state, enemy),
    setEnemyAside: (enemy, { untilRoundEnd = false } = {}) => {
      if (!state.enemies.includes(enemy) || enemyIsBody(enemy) || enemyIsPart(enemy)) return null
      if (deps.replaceEnemyLeaveDestination(state, enemy, events)) {
        discardEnemyCard(state, enemy, events, { destinationReplaced: true })
        return enemy.id
      }
      deps.returnBondedEnemyAttachments(state, enemy)
      if (untilRoundEnd) enemy.asideUntilRoundEnd = { round: state.round, location: enemy.location }
      disengageEnemy(state, enemy)
      removeOne(state.enemies, enemy)
      scenarioBehavior(state).enemyLeftPlay?.(state, enemy, 'setAside', scenarioRuntime(state, events))
      // P7 TDC 11549：「将要离场时翻面并移动到连接地点」的章节钩子可以在敌人已被移出场景后
      // 决定不再进入「放一边」区（返回 true = 内容已接管去向，跳过默认 push）。
      if (scenarioBehavior(state).enemyWouldBeSetAside?.(state, enemy, scenarioRuntime(state, events)) === true) {
        return enemy.id
      }
      state.setAsideEnemies ||= []
      state.setAsideEnemies.push(enemy)
      return enemy.id
    },
    restoreEnemyFromAside: (id, locationId, { exhausted = false } = {}) => {
      const enemy = state.setAsideEnemies?.find(enemy => enemy.id === id)
      if (!enemy || !state.locations.some(location => location.id === locationId)) return null
      removeOne(state.setAsideEnemies, enemy)
      enemy.location = locationId
      if (exhausted) enemy.exhausted = true
      delete enemy.asideUntilRoundEnd
      state.enemies.push(enemy)
      autoEngageAt(state, locationId, events)
      return enemy
    },
    removeEnemyFromGame: enemy => {
      if (!state.enemies.includes(enemy)) return false
      if (deps.replaceEnemyLeaveDestination(state, enemy, events)) {
        discardEnemyCard(state, enemy, events, { destinationReplaced: true })
        return true
      }
      deps.returnBondedEnemyAttachments(state, enemy)
      if (enemy.hostId) return returnSwarmCard(state, enemy)
      for (const member of swarmGroup(state, enemy).slice(1)) returnSwarmCard(state, member)
      state.removedFromGame ||= []
      for (const item of [...enemyParts(state, enemy), enemy]) {
        disengageEnemy(state, item)
        removeOne(state.enemies, item)
        state.removedFromGame.push(item.originalCode || item.code)
        scenarioBehavior(state).enemyLeftPlay?.(state, item, 'removed', scenarioRuntime(state, events))
      }
      if (enemy.enemyLocation) removeLocation(state, enemy.id, events)
      return true
    },
    checkEnemyDefeat: (enemy, source = null, seat = null) => {
      if (state.enemies.includes(enemy) && enemyHealth(state, enemy) != null && enemy.damageTaken >= enemyHealth(state, enemy)
        && enemyCanBeDefeated(state, enemy, source, seat)) {
        defeatEnemy(state, enemy, events)
        return true
      }
      return false
    },
    attackFromDiscard: (code, seat) => {
      if (!state.encounterDiscard.includes(code)) return false
      const inv = state.investigators[seat]
      const enemy = spawnEnemy(state, code, inv.location, seat, true, true)
      if (!enemy) return false
      enemyAttack(state, enemy, inv, events, `「${enemy.name}」从弃牌堆发动攻击。`, { kind: 'effect' })
      return true
    },
    devourLocation: id => {
      for (const inv of aliveInvestigators(state).filter(i => i.location === id)) {
        api.defeat(inv)
      }
      for (const enemy of state.enemies.filter(e => e.location === id)) discardEnemyCard(state, enemy)
      const lost = (state.storyAssets || []).filter(a => a.location === id)
      for (const asset of lost) removeOne(state.storyAssets, asset)
      // "Place it in the victory display instead if it has Victory X and no clues."
      const devoured = state.locations.find(loc => loc.id === id)
      if (devoured && devoured.victory && (devoured.clues || 0) === 0
        && !state.victoryDisplay.some(card => card.id === devoured.id)) {
        state.victoryDisplay.push({ id: devoured.id, code: devoured.originalCode || devoured.code,
          originalCode: devoured.originalCode || devoured.code, victory: devoured.victory })
        info(state, events, `💎 「${devoured.name}」无线索且带胜利点，被放入胜利展示区。`)
      }
      removeLocation(state, id, events)
      for (const asset of lost) scenarioBehavior(state).storyAssetLeftPlay?.(state, asset, scenarioRuntime(state, events))
    },
    // P3 批次 2：6 个纯数据原语（counters / swarming / swarm / veiled / tokenBag / verticalChain）。
    // 只读函数不建字段，既有循环不会因这行扩展产生行为或字节变化。
    ...scenarioRuntimeExtras(state, context => {
      if (context.counterId === 'alarmLevel' && context.delta > 0)
        reactionWindow(state, 'afterAlarmRaised', { ...context,
          location: state.investigators[context.seat]?.location }, events, { allowNested: true })
    }),
  })
  return withEncounterEffectScope(api)
}

  return scenarioRuntime
}

// 剧本内容 api 的「遭遇卡效果作用域」包装（2026-11-11）。
// 规则书 FAQ 把幕/密谋/地点/敌人/诡计/弱点/场景卡都算遭遇卡；「否定存在」这类只对
// 「遭遇卡或敌人攻击」生效的取消效果，需要窗口 context.source 能区分来源。剧本内容
// （地点规则、幕/密谋翻开、敌人脚本、遭遇条目）全部通过本模块的 api 结算，因此在每个
// 方法执行期间压一个进程内帧即可，不需要每个调用点各传一次来源。
// 帧只影响窗口 context 的来源标记，不写 state（存档/重放指纹不变）；嵌套调用按计数器恢复。
function withEncounterEffectScope(api) {
  const wrapped = {}
  for (const [key, value] of Object.entries(api)) {
    wrapped[key] = typeof value === 'function'
      ? (...args) => {
          beginEncounterEffectScope()
          try { return value(...args) } finally { endEncounterEffectScope() }
        }
      : value
  }
  return wrapped
}
