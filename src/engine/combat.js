import { ignoreTestKeyword } from './location-effect-scope.js'
import { spliceHand } from './hand-icons.js'
import { discardPlayerCards } from './player-zones.js'
import { exhaustEnemy } from './enemy-exhaustion.js'
import { fightTargetById, isStoryFightTarget } from './fight-targets.js'
import { recordRegulatedAction, trackTestAssetSource } from './action-history.js'
import { enemyBody, enemyInEngagement, enemyIsBody } from './enemy-parts.js'
import { sourceCardDef } from './card-lookup.js'
import { availableResources } from './resource-bank.js'
import { actionTestSkill } from './skill-substitution.js'
import { afterUsesSpent } from './uses.js'
import { hasWindowListener } from './window-listeners.js'
import { eventWindowContext } from './event-window.js'
import { directDamageSource } from '../integration/direct-damage.js'
import { currentEffectSource, damageSourceMatches } from './effect-provenance.js'
import { consumeHarmBonus } from './effect-state.js'
import { enemyHasAttackKeyword, enemyIsMassive, resolveElusiveAfterAttack } from './enemy-keyword-movement.js'
import { enemyProtectionBlocks } from './enemy-entry.js'
import { enemyCannotBeDamaged, enemyCannotBeExhausted } from './enemy-restrictions.js'
import { adjustEnemyDamage, enemyAttackDamageCap, enemyDamagePlaced, enemyDamageRedirectTarget } from './enemy-damage.js'
// 战斗与躲避（进战斗 / 躲敌人）从 engine.js 拆出的第三个模块（Phase 6 · 6d-3）。
//
// 这一对动作是「按域拆分」的第一个示例：roadmap 里规划的 combat/ 域。
// 两个函数都会写 state（伤害、交战、击败、移动），所以依赖清单比 describe 长得多；
// 全部通过依赖注入传入，模块本身不 import engine，保证单向依赖。
//
// 依赖清单就是契约：少一个名字会在首次进入战斗/躲避时抛 ReferenceError，
// 因此拆分的验收标准是「重放逐条一致 + 战斗/躲避相关用例全绿」。

export function createCombat(deps) {
  const {
    baseStatValue,
    campaignState, prepareEnemyOutcome,
    afterEvade,
    aliveInvestigators,
    aloofPreventsAttack,
    applyDamage,
    applyHarm,
    applyHorror,
    assetEffect,
    attackStyle,
    autoEvadeEnemy,
    canDisengage,
    canDamageEnemy,
    capabilityBlocked,
    captureTableState,
    cardDef,
    cardName,
    commitProfile,
    damageEnemy,
    defeatEnemy,
    drawCards,
    disengageEnemy,
    enemiesEngagedWith,
    enemyAttack,
    enemyCanBeDefeated,
    enemyCannotBeAttacked,
    enemyDef,
    enemyEvadeValue,
    enemyFightValue,
    enemyHealth,
    enemyRuleFlags,
    enemyStatMods,
    enemyTextBlanked,
    entityRuleActive,
    getMaxSanity,
    getStat,
    hiddenFightBlocked,
    info,
    investigatorMoveDestinations,
    leaveAsset,
    litaAuraAt,
    locName,
    locationExists,
    moveInvestigatorTo,
    payActionCost,
    performTest,
    reactionWindow,
    registeredEntry,
    relocateEnemy,
    relocateInvestigator,
    requestChoice,
    resourceBank,
    ruleIgnored,
    scenarioBehavior,
    scenarioRuntime,
    SKILL_NAMES,
    sealRevealedChaosToken,
    tokenLabel,
    triggerReaction,
  } = deps

function distributeAttackDamage(state, inv, amount, opts, weaponCode, attackFx, events) {
  const seat = inv.seat
  const source = opts.assetId || opts.sourceCode || weaponCode
  const targets = state.enemies.filter(enemy => enemy.location === inv.location && canDamageEnemy(state, enemy, seat, source))
  const assignments = new Map()
  for (let remaining = amount; remaining > 0 && targets.length; remaining--) {
    const id = targets.length === 1 ? targets[0].id : requestChoice(state, {
      kind: 'assign-damage', source: weaponCode, seat, prompt: `分配 1 点攻击伤害（剩余 ${remaining}）。`,
      options: targets.map(enemy => ({ id: enemy.id, label: `${enemy.name}（已分配 ${assignments.get(enemy) || 0}）` })),
    })
    const target = targets.find(enemy => enemy.id === id)
    if (!target) break
    assignments.set(target, (assignments.get(target) || 0) + 1)
  }

  const damage = new Map()
  for (const [enemy, assigned] of assignments) {
    const before = enemy.damageTaken || 0
    if (!damageEnemy(state, enemy, assigned, seat, events, source, { deferDefeat: true, attack: true })) continue
    const dealt = Math.max(0, (enemy.damageTaken || 0) - before)
    damage.set(enemy, dealt)
    ;(state._resolution?.events || events).push({
      type: 'presentation', kind: 'attack', direction: 'outgoing', seat, enemyId: enemy.id, assetId: opts.assetId,
      ...attackFx, name: enemy.name, location: enemy.location, damage: dealt, success: true,
      defeated: enemyHealth(state, enemy) != null && enemy.damageTaken >= enemyHealth(state, enemy)
        && enemyCanBeDefeated(state, enemy, source, seat),
      tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }),
    })
  }

  const defeated = new Set()
  for (const enemy of damage.keys()) {
    const health = enemyHealth(state, enemy)
    if (!state.enemies.includes(enemy) || health == null || enemy.damageTaken < health
      || !enemyCanBeDefeated(state, enemy, source, seat)) continue
    if (defeatEnemy(state, enemy, events, { seat, source })) defeated.add(enemy)
  }
  return { damage, defeated }
}

function doFight(state, seat, opts, events, noSpend) {
  const configured = state._configuredAbilityFight
  if (configured?.seat === seat && opts.assetId === configured.sourceId) {
    opts = { ...opts, enemyId: configured.targetId ?? opts.enemyId, skill: configured.skill ?? opts.skill }
  }
  const areaDamage = opts.areaDamage
  if (areaDamage && (!Number.isSafeInteger(areaDamage.enemyAmount) || areaDamage.enemyAmount < 1
    || !Number.isSafeInteger(areaDamage.investigatorDamageOnSymbol) || areaDamage.investigatorDamageOnSymbol < 0)) {
    throw new TypeError('Invalid attack area damage')
  }
  const inv = state.investigators[seat]
  // Phase 2（C1）：capability:fight。
  if (capabilityBlocked(state, inv, 'fight')) {
    info(state, events, `⛔ ${inv.name} 受当前效果影响，不能进行攻击。`)
    return
  }
  // 目标可能在「枪法如神」窗口里被改成连接地点上的敌人，因此用 let。
  let enemy = fightTargetById(state, opts.enemyId)
  if (isStoryFightTarget(state, enemy) && scenarioBehavior(state).canFightEnemy?.(state, inv, enemy) === false) return
  if (enemyIsBody(enemy)) return
  if (hiddenFightBlocked(state, inv, enemy)) return
  // 「不能被攻击」（失落时代 P2 通用开关，04048 守卫者；D1 起也可由敌人卡面声明）。
  if (enemy && enemyCannotBeAttacked(state, enemy, seat)) {
    info(state, events, `⛔ 「${enemy.name}」不能被攻击。`)
    return
  }
  const invulnSource = enemyRuleFlags(enemy?.code).damageOnlyFrom
  if (invulnSource && opts.assetId !== invulnSource && !enemyTextBlanked(state, enemy)) return
  // 2026-11-13 P1-8（09124）：「只能用 [[武器]] 支援或 [[策略]] 事件攻击或造成伤害」。
  const sourceTraitRule = enemyRuleFlags(enemy?.code).damageOnlyFromSourceTraits
  if (sourceTraitRule && !enemyTextBlanked(state, enemy)) {
    const sourceDef = sourceCardDef(state, opts.assetId || opts.sourceCode || null)
    const traitAllowed = sourceDef && (sourceDef.traits || []).some(trait =>
      (sourceTraitRule.traits || []).some(wanted => String(wanted).toLowerCase() === String(trait).toLowerCase()))
    const typeAllowed = !sourceTraitRule.sourceTypes || sourceTraitRule.sourceTypes.includes(sourceDef?.type)
    if (!traitAllowed || !typeAllowed) {
      info(state, events, `⛔ 「${enemy.name}」只能用[[武器]]支援或[[策略]]事件攻击/造成伤害。`)
      return
    }
  }
  if (opts.requireNotEngagedTarget && enemyBody(state, enemy)?.engagedSeat === seat) { info(state, events, '该武器不能攻击与你交战的敌人。'); return }
  // 2026-10-25 第七轮修复 05230：hostCannotAttackEngaged 必须在扣行动点之前检查。
  {
    const weaponBefore = inv.assets.find(asset => asset.id === opts.assetId)
    if (weaponBefore && enemyBody(state, enemy)?.engagedSeat === seat
      && (weaponBefore.attachments || []).some(attachment => registeredEntry(attachment.code)?.hostCannotAttackEngaged)) {
      info(state, events, `⛔ 「${cardName(weaponBefore.code)}」上附属的卡牌禁止它攻击与 ${inv.name} 交战的敌人。`)
      return
    }
  }
  if (!noSpend) payActionCost(state, inv, 'fight', events)
  const alternateSource = state._revealedAbility?.seat === seat ? state._revealedAbility.source : null
  const weapon = inv.assets.find(asset => asset.id === opts.assetId)
    || (opts.assetId && alternateSource?.id === opts.assetId ? alternateSource : null)
  const conditionalSkill = () => (opts.conditionalBonus?.targetExhausted && enemyBody(state, enemy)?.exhausted ? opts.conditionalBonus.targetExhausted.skill || 0 : 0)
    + (opts.conditionalBonus?.sourceDoom ? weapon?.doom || 0 : 0)
  const conditionalDamage = () => (opts.conditionalBonus?.targetExhausted && enemyBody(state, enemy)?.exhausted ? opts.conditionalBonus.targetExhausted.damage || 0 : 0)
    + (opts.conditionalBonus?.sourceDoom ? weapon?.doom || 0 : 0)
  let enchantedBonus = 0
  if (weapon && (weapon.attachments || []).some(attachment => registeredEntry(attachment.code)?.assetRule?.hostExtraSlot)) {
    const context = { when: 'weaponFightInitiated', seat, assetId: weapon.id, enemy }
    reactionWindow(state, 'weaponFightInitiated', context, events, { allowNested: true })
    enchantedBonus = context.skillBonus || 0
    opts.damageBonus = (opts.damageBonus || 0) + (context.damageBonus || 0)
  }
  const here = state.locations.find(item => item.id === inv.location)
  const connectingIds = here?.connections || []
  // 「枪法如神」（04104）：激活枪械/远程支援的攻击时打开的窗口。事件在那里改写本次攻击：
  // 目标可换成连接地点上的敌人、忽略反击、未交战时 +1 伤害——沿用同一次攻击的战斗加值、
  // 伤害与弹药消耗，而不是另起一次通用攻击。
  // 没有同地点目标时也先开窗口：04104 让这次攻击可以只指向连接地点的敌人。
  if (weapon && (cardDef(weapon.code)?.traits || [])
    .some(trait => ['firearm', 'ranged'].includes(String(trait).toLowerCase()))) {
    const context = { when: 'activateFirearmFight', seat, location: inv.location, enemy: enemy || null, assetId: weapon.id, assetCode: weapon.code,
      prompt: `${inv.name} 启动了「${cardName(weapon.code)}」的攻击能力` }
    reactionWindow(state, 'activateFirearmFight', context, events)
    opts.extraChaosChoices = context.extraChaosChoices || 0
    if (context.allowConnecting) opts.atConnectingLocation = true
    if (context.ignoreRetaliate) opts.ignoreRetaliate = true
    if (context.marksmanship) opts.marksmanship = true
    // 04104 枪法如神：「忽略冷漠」跟随这次攻击（否则未交战的冷漠敌人不能被攻击）。
    if (context.ignoreAloof) opts.ignoreAloof = true
    if (context.fightConfiguration?.useAgility) {
      opts.skill = 'agility'
      opts.transferCombatModifiers = true
    }
    if (context.fightConfiguration?.enemyEvade) opts.useEnemyEvade = true
    if (context.redirectEnemyId) {
      const redirected = fightTargetById(state, context.redirectEnemyId)
      if (redirected && (redirected.location === inv.location
        || (opts.atConnectingLocation && connectingIds.includes(redirected.location)))) {
        enemy = redirected
        opts.atConnectingLocation ||= redirected.location !== inv.location
      }
    }
  }
  if (!enemy) { info(state, events, `${inv.name} 找不到可攻击的敌人。`); return }
  if (enemyIsBody(enemy)) return
  const body = enemyBody(state, enemy)
  const storyTarget = isStoryFightTarget(state, enemy)
  if (storyTarget && scenarioBehavior(state).canFightEnemy?.(state, inv, enemy) === false) return
  // 冷漠（aloof）：未与调查员交战的冷漠敌人不能被攻击。必须先主动交战（或使用
  // 写明「忽略冷漠」的攻击，例如 04104 枪法如神通过 opts.ignoreAloof 放行）。
  if (aloofPreventsAttack(state, inv, enemy, opts)) {
    info(state, events, `⛔ 「${enemy.name}」具有冷漠关键词且未与调查员交战；需要先主动交战，或使用忽略冷漠的攻击。`)
    return
  }
  // 「攻击此敌人时受到恐惧」（03184 阴魂不散的病人）：攻击宣言即触发，不要求命中。
  const attackedHorror = enemyRuleFlags(enemy.code).onAttackedHorror || 0
  if (attackedHorror && !enemyTextBlanked(state, enemy)) {
    info(state, events, `😱 ${inv.name} 攻击「${enemy.name}」时受到 ${attackedHorror} 点恐惧。`)
    applyHorror(state, inv, attackedHorror, events)
  }
  // 「攻击兄弟会异教徒时放置 1 毁灭」（04095）：攻击宣言即放置，因此本次战斗值已经 +1。
  const attackDoom = enemyRuleFlags(enemy.code).doomOnAttacked || 0
  if (attackDoom && state.enemies.includes(enemy) && !enemyTextBlanked(state, enemy)) {
    enemy.doom = (enemy.doom || 0) + attackDoom
    info(state, events, `🌑 攻击「${enemy.name}」时在其上放置 ${attackDoom} 点毁灭（当前 ${enemy.doom}）。`)
  }
  // 改指后的目标也要过「不能被攻击 / 只能被特定来源伤害」两道检查。
  if (enemyCannotBeAttacked(state, enemy, seat)) {
    info(state, events, `⛔ 「${enemy.name}」不能被攻击。`)
    return
  }
  const redirectedInvuln = enemyRuleFlags(enemy.code).damageOnlyFrom
  if (redirectedInvuln && opts.assetId !== redirectedInvuln && !enemyTextBlanked(state, enemy)) return
  if (opts.fireAxe) {
    // "Limit three times per attack" -> at most 3 resources, +2 combat each.
    const max = Math.min(availableResources(inv), 3)
    const spend = max ? Number(requestChoice(state, { kind: 'resource', source: opts.assetId || 'fireAxe', seat,
      prompt: '消防斧：选择为本次攻击花费的资源（每次攻击最多 3 点）。', options: Array.from({ length: max + 1 }, (_, i) => ({ id: String(i), label: `${i} 资源（战斗 +${i * 2}）` })) })) : 0
    resourceBank.spendFromPool(inv, spend, state); opts.combatBonus = (opts.combatBonus || 0) + spend * 2
    if (inv.resources === 0) opts.damageBonus = (opts.damageBonus || 0) + 1
  }
  if (opts.additionalActionCombatBonus) {
    const maximum = inv.actionsLeft
    const extra = maximum ? Number(requestChoice(state, { kind: 'action', source: opts.assetId, seat,
      prompt: '芝加哥打字机：选择额外花费的行动数。',
      options: Array.from({ length: maximum + 1 }, (_, amount) => ({ id: String(amount), label: `${amount} 个额外行动（战斗 +${(amount + 1) * opts.additionalActionCombatBonus}）` })) })) : 0
    inv.actionsLeft -= extra
    opts.combatBonus = (opts.combatBonus || 0) + (extra + 1) * opts.additionalActionCombatBonus
  }
  // 庞大敌人：与所在地点所有调查员交战，无需单独交战。
  // 「枪法如神」等允许攻击连接地点上的敌人。
  const atConnecting = connectingIds.includes(enemy.location)
  const canFight = opts.ignoreDistance === true || enemy.location === inv.location || (opts.atConnectingLocation && atConnecting)
  if (!canFight) { info(state, events, `${inv.name} 找不到可攻击的交战敌人。`); return }
  const mods = enemyStatMods(state)
  const skill = actionTestSkill(state, inv, 'combat', opts.skill || 'combat', requestChoice)
  const loc = state.locations.find(item => item.id === inv.location)
  const clueCombat = opts.ifCluesAtLocationCombatBonus && loc && loc.clues > 0 ? opts.ifCluesAtLocationCombatBonus : 0
  const fightAdjustment = scenarioBehavior(state).beforeFightTest?.(state, inv, enemy, scenarioRuntime(state, events)) || 0
  let difficulty = storyTarget ? enemy.fight + fightAdjustment
    : opts.useEnemyEvade ? enemyEvadeValue(state, enemy, inv) : enemyFightValue(state, enemy, inv) + fightAdjustment
  // 「临时武器」等：本次攻击把敌人攻击值降低。
  if (opts.enemyFightMod) difficulty = Math.max(0, difficulty + opts.enemyFightMod)
  // 「暴露弱点」：本阶段下次攻击把攻击值视为 0。
  if (enemy.exposeWeakness?.round === state.round && enemy.exposeWeakness.phase === state.phase) {
    difficulty = 0
    delete enemy.exposeWeakness
  }
  // Expose Weakness: the reduction applies to the next attack against it this phase.
  if (enemy.fightReduction && enemy.fightReduction.round === state.round && enemy.fightReduction.phase === state.phase) delete enemy.fightReduction
  if (opts.difficultyMode === 'sumAtLocation') {
    difficulty = (enemy.location === inv.location ? difficulty : 0) + state.enemies.reduce((total, other) => total + (other !== enemy && other.location === inv.location
      && !enemyIsBody(other) ? (enemyFightValue(state, other, inv) || 0) : 0), 0)
  }
  // Phase 5（5a-20）：敌人卡面的攻击难度修正来自 ENEMY_RULE_FLAGS。
  const rangedReduction = enemyRuleFlags(enemy.code).rangedAttackDifficultyReduction || 0
  if (rangedReduction && !enemyTextBlanked(state, enemy)
    && cardDef(weapon?.code)?.traits?.some(trait => ['Ranged', 'Firearm', 'Spell'].includes(trait))) difficulty = Math.max(0, difficulty - rangedReduction)
  // Events pass their printed code through effect.code/sourceCode rather than an asset instance.
  // Direct card API attacks may provide a presentation-only code without changing damage attribution.
  const weaponCode = weapon?.code || [opts.presentationCardCode, opts.assetId, opts.sourceCode, opts.code,
    currentEffectSource(state)?.code, state._resolvingCardCode].find(code => code && cardDef(code)) || null
  const attackFx = { weaponCode, attackStyle: attackStyle(weaponCode && cardDef(weaponCode)) }
  const affectedEnemyIds = opts.stormOfSpirits || areaDamage
    ? state.enemies.filter(item => item.location === enemy.location).map(item => item.id) : undefined
  // 「值得信赖」：结算宿主支援的触发能力时每项技能 +1。
  const trustedHost = inv.assets.find(item => item.id === opts.assetId)
  // Phase 5（5a-24）：同上（攻击流程里的那处）。
  const trustedBonus = (trustedHost?.attachments || [])
    .reduce((sum, entry) => sum + (registeredEntry(entry.code)?.attachedSkillBonus || 0), 0)
  // 04147 伊塔卡：攻击带胜利 X 的敌人时战斗 +2（基础 +1 已在被动里）。
  const victoryBonus = enemy.victory > 0
    ? inv.assets.reduce((sum, item) => sum + (registeredEntry(item.code)?.bonusVsVictoryCombat || 0), 0)
    : 0
  // P6 原语（08086「你发动一次攻击时，本次攻击 +1 伤害」）：给 testInitiated 窗口一个
  // 可写的本次攻击上下文；卡面反应往 damageBonus 累加，成功结算时并入本次攻击伤害。
  const initiatedContext = { damageBonus: 0 }
  const attachedEnemyCombatBonus = (enemy.attachments || []).reduce((total, attachment) =>
    total + (registeredEntry(attachment.code)?.assetRule?.attachedEnemyCombatBonus || 0), 0)
  const attachedBonus = () => [].concat(state.skillTest?.skill || skill).includes('combat') || opts.addSkill === 'combat' || opts.transferCombatModifiers
    ? attachedEnemyCombatBonus : 0
  recordRegulatedAction(state, inv, 'fight', registeredEntry)
  return performTest(state, seat, skill, difficulty, { source: { label: '攻击', enemyId: enemy.id, name: enemy.name, code: enemy.originalCode || enemyDef(enemy.code)?.originalCode || enemy.code,
    ...(opts.damageIfCommittedSkill || opts.trackAssetSource || weapon && inv.nextAssetAttackTokenTreatment
      || opts.assetId && trackTestAssetSource(state, inv, registeredEntry) ? { assetId: opts.assetId } : {}) }, baseValue: opts.baseValue,
    ...(opts.onToken ? { onToken: opts.onToken } : {}),
    ...(opts.transferCombatModifiers ? { modifierSkills: ['combat'] } : {}),
    ...(opts.autoSuccess ? { autoSuccess: true } : {}),
    basicAction: opts.basicAction,
      initiatedContext,
      testTarget: { kind: storyTarget ? 'asset' : 'enemy', id: enemy.id, actionKind: 'fight' },
      extraChaosChoices: opts.extraChaosChoices || 0,
    doubleNegative: registeredEntry(enemy.originalCode || enemy.code)?.enemyRule?.doubleNegativeOnFight === true
      && !enemyTextBlanked(state, enemy),
    autoFailOnTokens: opts.autoFailOnTokens,
    skillBonus: opts.conditionalBonus || attachedEnemyCombatBonus || opts.transferCombatModifiers
      ? () => (opts.combatBonus || 0) + clueCombat + (opts.addSkill ? getStat(state, inv, opts.addSkill) : 0)
        + trustedBonus + victoryBonus + enchantedBonus + conditionalSkill() + attachedBonus()
        + (opts.transferCombatModifiers ? getStat(state, inv, 'combat') - baseStatValue(state, inv, 'combat') : 0)
      : (opts.combatBonus || 0) + clueCombat + (opts.addSkill ? getStat(state, inv, opts.addSkill) : 0) + trustedBonus + victoryBonus + enchantedBonus, resolve: r => {
    // 「卡膛」（04273）：本次攻击揭示了指定标记就横置/卡住这张武器，攻击已经由 autoFailOnTokens 判失败。
    if (weapon && opts.jamOnTokens?.some(token => (r.drawn || []).includes(token))) {
      weapon.jammed = true
      info(state, events, `💥 「${cardName(weapon.code)}」卡膛了，本次攻击自动失败；必须先执行「清除卡膛」行动才能再次使用。`)
    }
    // Phase 5（5a-16）：敌人卡面的特殊攻击规则在 ENEMY_RULE_FLAGS 里。
    if (enemyRuleFlags(enemy.code).destroysMeleeWeapon && !enemyTextBlanked(state, enemy) && weapon && cardDef(weapon.code)?.traits?.includes('Melee')) {
      leaveAsset(state, inv, weapon, events); inv.discard.push(weapon.code)
    }
    if (opts.onChaosSymbolHorror && r.drawn.some(token => ['skull', 'cultist', 'tablet', 'elderthing', 'autofail'].includes(token))) {
      info(state, events, `😱 ${inv.name} 在攻击中揭示了负面符号，受到 ${opts.onChaosSymbolHorror} 点恐惧。`)
      applyHorror(state, inv, opts.onChaosSymbolHorror, events)
    }
    const backlash = areaDamage?.investigatorDamageOnSymbol ?? (opts.stormOfSpirits ? 1 : 0)
    if (backlash && r.drawn.some(token => ['skull', 'cultist', 'tablet', 'elderthing', 'autofail'].includes(token))) {
      for (const investigator of aliveInvestigators(state).filter(other => other.location === enemy.location)) {
        applyDamage(state, investigator, backlash, events)
      }
    }
    if (r.success) {
      // P5 地球边缘：攻击成功回调（08008 可靠的长鞭：成功后可改为自动躲避并横置）。
      // 与 doEvade 的 opts.onSuccess 同形；既有调用方不传 onSuccess，行为零变化。
      opts.onSuccess?.({ state, inv, enemy, result: r, events, opts })
      const movedDamage = storyTarget ? 0 : Math.min(inv.damage, r.homeFrontDamage || 0)
      if (movedDamage > 0) {
        inv.damage -= movedDamage
        info(state, events, `「${cardName(r.homeFrontCode)}」：从 ${inv.name} 身上移动 ${movedDamage} 点伤害到「${enemy.name}」。`)
        damageEnemy(state, enemy, movedDamage, inv.seat, events)
        if (!state.enemies.includes(enemy)) return
      }
      // 弯刀：检定成功后才可以选择额外花 1 行动换 +1 伤害；失败不扣行动。
      if (opts.maySpendActionForDamage && inv.actionsLeft > 0 && requestChoice(state, { kind: 'action', source: opts.assetId, seat,
        prompt: '是否额外花费 1 行动，使本次攻击伤害 +1？', options: [{ id: 'skip', label: '不花费' }, { id: 'spend', label: '花费 1 行动' }] }) === 'spend') {
        inv.actionsLeft--; opts.damageBonus = (opts.damageBonus || 0) + opts.maySpendActionForDamage
      }
      if (opts.damagePerClue) opts.damageBonus = Math.min(opts.maxDamageBonus || 3, inv.clues)
      if (opts.skullDamageBonus && r.drawn.includes('skull')) opts.damageBonus = (opts.damageBonus || 0) + opts.skullDamageBonus
      if (opts.damageBonusOnTokens?.tokens?.some(token => r.drawn.includes(token)))
        opts.damageBonus = (opts.damageBonus || 0) + (opts.damageBonusOnTokens.amount || 0)
      // 「枪法如神」：本次攻击的敌人未与你交战时，伤害 +1。
      if (opts.marksmanship && body.engagedSeat !== seat) opts.damageBonus = (opts.damageBonus || 0) + 1
      // P6 原语（08086）：攻击发起窗口里登记的本次攻击伤害加值（与 weaponFightInitiated 的
      // context.damageBonus 同形），在 weaponBonus 结算之前并入。
      if (initiatedContext.damageBonus) opts.damageBonus = (opts.damageBonus || 0) + initiatedContext.damageBonus
      if (state.skillTest?.attackDamageBonus) {
        opts.damageBonus = (opts.damageBonus || 0) + state.skillTest.attackDamageBonus
        info(state, events, `⚔️ 本次攻击伤害 +${state.skillTest.attackDamageBonus}。`)
      }
      // 「成功且超过难度至少 N 点 → 本次攻击 +1 伤害」必须在结算 weaponBonus 之前并入，
      // 否则 damageBonus 已经算完，这次 +1 永远不会进入实际伤害（03234 .41 短口手枪）。
      if (opts.damageOnSuccessBy != null && r.value - difficulty >= opts.damageOnSuccessBy) opts.damageBonus = (opts.damageBonus || 0) + 1
      const weaponBonus = (opts.successBy == null || r.value - difficulty >= opts.successBy ? opts.damageBonus || 0 : 0)
        + (opts.damageBonusForResult?.(r) || 0)
      if (opts.gainActionOnSuccessBy != null && r.value - difficulty >= opts.gainActionOnSuccessBy) {
        campaignState.grantActionGain(inv, state, opts.assetId)
      }
      const onlyEngaged = enemiesEngagedWith(state, inv)
      const conditional = opts.onlyEngagedDamage && onlyEngaged.length === 1 && onlyEngaged[0].id === enemy.id ? opts.onlyEngagedDamage : 0
      let dmg = opts.distributedDamage != null
        ? Math.max(0, opts.distributedDamage + weaponBonus + conditional + conditionalDamage() + (r.damageBonus || 0))
        : opts.damageOverride != null
        ? Math.max(0, opts.damageOverride + (r.damageBonus || 0))
        : opts.successDamage === 'overDifficulty'
        ? Math.max(opts.minDamage || 1, Math.min(opts.maxDamage || 5, r.value - difficulty))
        : (areaDamage?.enemyAmount ?? 1) + weaponBonus + conditional + conditionalDamage() + (r.damageBonus || 0)
      if (opts.damageIfCommittedSkill && state.skillTest.committed.some(item => item.seat === seat && cardDef(item.code)?.type === 'skill')) dmg += opts.damageIfCommittedSkill
      dmg *= r.rewardMultiplier || 1
      // 「虚空碎裂」：本次攻击每揭示一个「0」标记，把它封印在卡上并额外 +1 伤害。
      // Phase 5（5c-37）：「虚空碎裂」这类「攻击时封印揭示的 0 并加伤害」由内容层声明。
      if (opts.sealZerosTo) {
        let zeros = 0
        for (const face of r.drawn || []) {
          if (face !== '0') continue
          if (sealRevealedChaosToken(state, '0', opts.sealZerosTo)) zeros += 1
        }
        if (zeros) {
          dmg += zeros
          info(state, events, `「${opts.sealZerosLabel || '虚空碎裂'}」封印了 ${zeros} 个「0」标记，本次攻击额外造成 ${zeros} 点伤害。`)
        }
      }
      const isMonster = (enemy.traits || []).some((t) => t.toLowerCase() === 'monster')
      if (isMonster && litaAuraAt(state, inv)) {
        // 丽塔的 +1 伤害是 [reaction]（可选），由控制丽塔的调查员决定。
        const litaOwner = state.investigators.find(owner => owner.location === inv.location
          && (owner.assets || []).some(asset => registeredEntry(asset.code)?.auraWhileInPlay))
        const litaBonus = requestChoice(state, {
          kind: 'reaction', source: 'litaDamage', seat: litaOwner?.seat ?? seat, canSkip: true,
          prompt: '丽塔·钱德勒：是否让本次对怪物敌人的攻击 +1 伤害？',
          options: [{ id: 'trigger', label: '造成 +1 伤害' }, { id: 'skip', label: '不增加伤害' }],
        }) === 'trigger'
        if (litaBonus) {
          dmg += 1
          info(state, events, `✨ 丽塔·钱德勒的激励：对怪物敌人的攻击 +1 伤害。`)
        }
      }
      const allowedDamageSources = enemyRuleFlags(enemy.originalCode || enemy.code).allowedDamageSources
      if (areaDamage) {
        const source = opts.assetId || opts.sourceCode || null
        for (const other of state.enemies.filter(item => item !== enemy && item.location === enemy.location)) {
          damageEnemy(state, other, areaDamage.enemyAmount, seat, events, source,
            { attackDamageCap: enemyAttackDamageCap(state, other) })
        }
      }
      const protection = enemyProtectionBlocks(state, inv, enemy, 'damage')
      const blockedDamage = protection || enemyCannotBeDamaged(state, enemy, enemyTextBlanked) || allowedDamageSources && !enemyTextBlanked(state, enemy)
        && !damageSourceMatches(state, allowedDamageSources, opts.assetId || opts.sourceCode || null, sourceCardDef)
      if (opts.distributedDamage == null && (blockedDamage || (!enemyTextBlanked(state, enemy)
        && (entityRuleActive(state, enemy, 'cannot:beDamaged')
          || scenarioBehavior(state).enemyDamageAllowed?.(state, enemy, opts.assetId || null, seat) === false)))) {
        dmg = 0
        info(state, events, `⛔ 「${enemy.name}」免疫这次攻击造成的伤害。`)
      }
      // A zero-standard-damage area attack is presented by its actual blast
      // targets below. Keep misses and any separate bonus attack damage visible.
      const deferredFlame = opts.flamethrowerSpread && attackFx.attackStyle === 'flamethrower'
      const attackPresentation = { type: 'presentation', kind: 'attack', direction: 'outgoing', seat, enemyId: enemy.id,
        assetId: opts.assetId, ...attackFx, enemyIds: affectedEnemyIds, name: enemy.name, location: enemy.location, damage: dmg, success: true,
        defeated: enemyHealth(state, enemy) != null && enemy.damageTaken + dmg >= enemyHealth(state, enemy)
          && enemyCanBeDefeated(state, enemy, opts.assetId || null, seat),
        tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }) }
      if (opts.distributedDamage == null && !deferredFlame
        && !(dmg === 0 && directDamageSource(state, weaponCode)?.style === 'blast'))
        (state._resolution?.events || events).push(attackPresentation)
      // 「特制弹药」：附属的枪械攻击怪物时 +1 伤害。
      // Phase 5（5a-29）：「特制弹药」这类附属给宿主的攻击加成由条目字段 monsterAttackDamageBonus 声明。
      const monsterBonus = (inv.assets.find(item => item.id === opts.assetId)?.attachments || [])
        .reduce((sum, entry) => sum + (registeredEntry(entry.code)?.monsterAttackDamageBonus || 0), 0)
      if (monsterBonus && (enemy.traits || []).some(trait => String(trait).toLowerCase() === 'monster')) {
        dmg += monsterBonus
        info(state, events, `「特制弹药」：攻击怪物 +${monsterBonus} 伤害。`)
      }

      // 2026-10-25 第六轮修复 05192：「成功后可选花费充能/弹药强化本次攻击」。
      if (opts.maySpendUsesForDamage) {
        const spec = opts.maySpendUsesForDamage
        const sourceAsset = (inv.assets || []).find(asset => asset.id === opts.assetId)
        const useCost = Math.max(1, Number(spec.uses ?? 1))
        if (sourceAsset && (sourceAsset.uses || 0) >= useCost && Number(spec.damage) > 0) {
          const spend = requestChoice(state, {
            kind: 'reaction', source: sourceAsset.code, seat, canSkip: true,
            prompt: `${inv.name}：是否花费 ${useCost} 个${sourceAsset.usesType === 'ammo' ? '子弹' : '充能'}，使本次攻击 +${spec.damage} 伤害？`,
            options: [{ id: 'skip', label: '不花费' }, { id: 'spend', label: `花费 ${useCost} 个（+${spec.damage} 伤害）` }],
          }) === 'spend'
          if (spend) {
            sourceAsset.uses -= useCost
            afterUsesSpent(state,inv,sourceAsset,useCost,events,deps)
            sourceAsset.empowered = (sourceAsset.empowered || 0) + 1
            dmg += Number(spec.damage)
            info(state, events, `「${cardName(sourceAsset.code)}」花费 ${useCost} 个标记：本次攻击 +${spec.damage} 伤害。`)
          }
        }
      }

      // 03240 苍白面具 [cultist]：攻击期间揭示且检定成功时，本次攻击伤害 -1
      //（困难/专家为不造成伤害，token 结算时写入 999）。读点与 token 表同一个字段。
      const attackReduction = Number(state.skillTest?.attackDamageReduction || 0)
      if (attackReduction > 0) {
        const before = dmg
        dmg = Math.max(0, dmg - attackReduction)
        info(state, events, `🛡️ 混乱标记的效果使本次攻击伤害从 ${before} 减为 ${dmg}。`)
      }
      if (opts.distributedDamage != null) {
        const distribution = distributeAttackDamage(state, inv, Math.max(0, Math.trunc(dmg)), opts, weaponCode, attackFx, events)
        const dealt = distribution.damage.get(enemy) || 0
        const defeated = distribution.defeated.has(enemy)
        scenarioBehavior(state).enemyAttackedSuccessfully?.(state, inv, enemy, scenarioRuntime(state, events),
          { defeated, enemyId: enemy.id, damage: dealt, weaponCode })
        r.attackResult = { enemyId: enemy.id, damage: dealt, defeated, enemyCode: enemy.originalCode || enemy.code }
        const total = [...distribution.damage.values()].reduce((sum, value) => sum + value, 0)
        info(state, events, `⚔️ ${inv.name} 攻击成功，分配了 ${total} 点伤害。`)
        return
      }
      if (storyTarget) {
        const damage = opts.stormOfSpirits ? Math.max(2, dmg) : dmg
        if (opts.stormOfSpirits) for (const other of state.enemies.filter(item => item.location === enemy.location)) {
          damageEnemy(state, other, 2, seat, events, opts.assetId || opts.sourceCode || null,
            { attackDamageCap: enemyAttackDamageCap(state, other) })
        }
        const result = scenarioBehavior(state).damageStoryFightTarget?.(state, enemy, damage, scenarioRuntime(state, events))
        r.attackResult = { enemyId: enemy.id, enemyCode: enemy.originalCode || enemy.code,
          damage: result ? damage : 0, defeated: !state.storyAssets.includes(enemy) }
        info(state, events, `⚔️ ${inv.name} 攻击成功，对「${enemy.name}」造成 ${r.attackResult.damage} 点伤害。`)
        return
      }
      // 「横置时每次攻击伤害 -1」（03241b 死亡鬼灵）。
      const exhaustedReduction = !enemyTextBlanked(state, enemy)
        ? Number(enemyRuleFlags(enemy.code).damageReductionWhileExhausted || 0) : 0
      if (exhaustedReduction > 0 && body.exhausted) {
        const before = dmg
        dmg = Math.max(0, dmg - exhaustedReduction)
        info(state, events, `🛡️ 「${enemy.name}」处于横置状态，本次攻击伤害从 ${before} 减为 ${dmg}。`)
      }
      // 07094 长翼者：除[[远程]]/[[枪械]]/[[法术]]卡牌外，每次从攻击受到的伤害 -1（最低 1 点）。
      // 判定读攻击**来源卡**的特性：武器支援取 asset 的卡号，事件/技能等取 opts.sourceCode；
      // 空手攻击没有来源卡，按印刷同样减伤。
      const sourceTraitRule = enemyTextBlanked(state, enemy) ? null
        : registeredEntry(enemy.originalCode || enemy.code)?.enemyRule?.damageReductionExceptSourceTraits
      if (sourceTraitRule && dmg > 0) {
        const attackingCode = weapon?.code || opts.sourceCode || null
        const attackingTraits = (attackingCode ? cardDef(attackingCode)?.traits : []) || []
        const exempt = attackingTraits.some(trait =>
          sourceTraitRule.traits.some(wanted => String(wanted).toLowerCase() === String(trait).toLowerCase()))
        if (!exempt) {
          const before = dmg
          dmg = Math.max(sourceTraitRule.minimum ?? 1, dmg - sourceTraitRule.amount)
          if (dmg !== before) info(state, events, `🛡️ 「${enemy.name}」只受特定来源的完整伤害，本次攻击伤害从 ${before} 减为 ${dmg}。`)
        }
      }
      // 2026-11-13 P1-8（09124）：「从每个来源受到的伤害减 1」（武器/策略来源同样减）。
      const allSourcesReduction = enemyTextBlanked(state, enemy) ? 0
        : Number(enemyRuleFlags(enemy.code).damageReductionFromAllSources || 0)
      if (allSourcesReduction > 0 && dmg > 0) {
        const before = dmg
        dmg = Math.max(0, dmg - allSourcesReduction)
        if (dmg !== before) info(state, events, `➖ 「${enemy.name}」每次受到的伤害 -${allSourcesReduction}（${before} → ${dmg}）。`)
      }
      if (enemyRuleFlags(enemy.code).damageOnlyFrom && opts.assetId !== enemyRuleFlags(enemy.code).damageOnlyFrom && !enemyTextBlanked(state, enemy)) return
      // 「职业杀手」：本回合该敌人下次受到的攻击伤害 +1（一次性）。
      if (!protection) dmg += campaignState.consumeDamageBonus(enemy, state)
      // 04084 幽嘶蛇人：每次受到攻击少受 1 点伤害（只对攻击生效）。
      const attackDamageReduction = campaignState.damageReduction(enemy)
      if (attackDamageReduction > 0) {
        const before = dmg
        dmg = Math.max(0, dmg - attackDamageReduction)
        info(state, events, `🛡️ 「${enemy.name}」本次受到攻击的伤害从 ${before} 减为 ${dmg}。`)
      }
      if (blockedDamage) dmg = 0
      const damageSource = opts.assetId || opts.sourceCode || null
      const placeAttackDamage = () => {
        dmg = adjustEnemyDamage(state, enemy, dmg, seat, damageSource, events, deps)
        if (dmg > 0) dmg += consumeHarmBonus(state, enemy, 'damage')
        dmg = Math.min(dmg, enemyAttackDamageCap(state, enemy))
        const redirect = dmg > 0 && enemyDamageRedirectTarget(state, enemy)
        if (redirect && damageEnemy(state, redirect, dmg, seat, events, damageSource, { redirected: true })) {
          dmg = 0
          return
        }
        enemy.damageTaken += dmg
        enemyDamagePlaced(state, enemy, dmg, seat, damageSource, events, deps)
      }
      if (opts.stormOfSpirits) {
        for (const other of state.enemies.filter(item => item.location === enemy.location)) {
          damageEnemy(state, other, other.id === enemy.id ? Math.max(2, dmg) : 2, seat, events, opts.assetId || null,
            { attackDamageCap: enemyAttackDamageCap(state, other) })
        }
      } else if (opts.flamethrowerSpread) {
        // 火焰喷射器：可选择把 4 点伤害分配给所有交战敌人（简化：轮流分配）。
        const engaged = state.enemies.filter(item => item.engagedSeat === seat && !item.defeated)
        // 火焰喷射器（04305）：只要至少 1 个交战敌人就可选择「改为分配最多 4 点」，
        // 并且允许少分（每 1 点都可选择 done 停止）。
        const spread = engaged.length >= 1 && requestChoice(state, { kind: 'effect', source: opts.sourceCode || weaponCode, seat,
          prompt: `是否改为向 ${engaged.length} 个交战敌人分配最多 ${opts.flamethrowerSpread} 点伤害？`,
          options: [{ id: 'focus', label: `只对「${enemy.name}」造成 ${dmg} 点伤害` },
            { id: 'spread', label: `向所有交战敌人分配最多 ${opts.flamethrowerSpread} 点伤害` }] }) === 'spread'
        if (spread) {
          let remaining = opts.flamethrowerSpread + Math.max(0, dmg - 1)
          const assigned = new Map()
          while (remaining > 0) {
            const living = engaged.filter(target => state.enemies.includes(target) && !target.defeated
              && (assigned.get(target) || 0) < enemyAttackDamageCap(state, target))
            if (!living.length) break
            const chosen = requestChoice(state, {
              kind: 'assign-damage', source: opts.sourceCode || weaponCode, seat, canSkip: true,
              prompt: `火焰喷射器：分配 1 点伤害（剩余 ${remaining}，可选择停止）。`,
              options: [...living.map(target => ({ id: target.id, label: target.name })),
                { id: 'done', label: '停止分配' }],
            })
            if (chosen === 'done') break
            const target = living.find(item => item.id === chosen) || living[0]
            const damageTaken = target.damageTaken
            damageEnemy(state, target, 1, seat, events, opts.assetId || null,
              { ...(deferredFlame ? { code: weaponCode, assetId: opts.assetId, style: attackFx.attackStyle } : {}),
                attackDamageCap: enemyAttackDamageCap(state, target) - (assigned.get(target) || 0) })
            assigned.set(target, (assigned.get(target) || 0) + Math.max(0, target.damageTaken - damageTaken))
            remaining -= 1
          }
        } else if (state.enemies.includes(enemy)) {
          if (deferredFlame) (state._resolution?.events || events).push({ ...attackPresentation, damage: dmg,
            tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }) })
          placeAttackDamage()
        }
      } else placeAttackDamage()
      if (!opts.stormOfSpirits) {
        // 2026-10-25 修复：把「伤害来源」传给 enemyDamaged（此前普通战斗路径不传，
        // 导致 05180「除法术/遗物以外的伤害」这类按来源分支的规则失效）。
        scenarioBehavior(state).enemyDamaged?.(state, enemy, scenarioRuntime(state, events), seat, opts.assetId || opts.sourceCode || null)
        // P7：攻击伤害路径不经过 damageEnemy，条目级「敌人受到伤害后」窗口要在这里补一次，
        // 否则触发条件写成 trigger:'enemyDamaged' 的条目在普通战斗里永远不结算。
        reactionWindow(state, 'enemyDamaged', { when: 'enemyDamaged', enemy, seat,
          source: opts.assetId || opts.sourceCode || null, damage: dmg, amount: dmg,
          location: enemy.location }, events, { allowNested: true })
        enemy.defeatedBy = seat
        // 条目级「敌人受到伤害后」窗口（07330b/07331b 的镜像强制）。普通攻击路径直接写
        // damageTaken（不走 damageEnemy），因此这里要单独开一次；没有监听者时完全不开窗。
        if (hasWindowListener(state, 'enemyDamaged')) {
          reactionWindow(state, 'enemyDamaged', eventWindowContext(state, {
            when: 'enemyDamaged', seat, enemy, amount: dmg, source: opts.assetId || opts.sourceCode || null,
            location: enemy.location,
          }), events)
        }
      }
      // 「晕眩重击」：攻击成功时自动躲避被攻击敌人（「不能被横置」的敌人只解除交战）。
      for (const commitment of r.committed || []) {
        const code = typeof commitment === 'string' ? commitment : commitment.code
        if (!commitProfile(code)?.onSuccess?.autoEvadeAttackedEnemy) continue
        if (!state.enemies.includes(enemy)) continue
        if (!enemyCannotBeExhausted(state, body, enemyTextBlanked)) body.exhausted = true
        disengageEnemy(state, body)
        info(state, events, `「${cardName(code)}」：上次攻击命中后自动躲避了「${enemy.name}」。`)
      }
      info(state, events, `⚔️ ${inv.name} 攻击成功（${SKILL_NAMES[skill]} ${r.value} vs ${difficulty}），对「${enemy.name}」造成 ${dmg} 点伤害（${enemy.damageTaken}/${enemy.health}）。`)
      // 2026-10-25 本循环修复 attack-resolution-context（05009/05262b）：本次攻击是否击败目标
      // 必须在 defeatEnemy 之前判定（「被击败后回场」的敌人如 05086 也要记为击败），
      // 作为第 5 参传给章节钩子，并写进检定结果供卡面效果（api.fight 返回值）读取。
      if (opts.defeatNonEliteOnSuccess && !enemy.elite) enemy.damageTaken = enemyHealth(state, enemy)
      let attackDefeated = state.enemies.includes(enemy)
        && enemyHealth(state, enemy) != null && enemy.damageTaken >= enemyHealth(state, enemy)
        && enemyCanBeDefeated(state, enemy, opts.assetId || opts.sourceCode || null, seat)
      const prepared=attackDefeated?prepareEnemyOutcome(state,'defeat',enemy,events,{seat,source:opts.assetId||opts.sourceCode||null}):null
      if(prepared?.replaced||prepared?.cancelled)attackDefeated=false
      scenarioBehavior(state).enemyAttackedSuccessfully?.(state, inv, enemy, scenarioRuntime(state, events),
        { defeated: attackDefeated, enemyId: enemy.id, damage: dmg, weaponCode })
      if (attackDefeated) attackDefeated = defeatEnemy(state, enemy, events, {
        seat, source: opts.assetId || opts.sourceCode || null, prepared, victoryAttachment: opts.victoryAttachment,
      })
      const victoryAttached = Boolean(opts.victoryAttachment && attackDefeated
        && state.victoryDisplay.find(card => card.id === enemy.id)?.attachments?.some(card =>
          card.code === opts.victoryAttachment && card.ownerSeat === seat))
      r.attackResult = { enemyId: enemy.id, damage: dmg, defeated: attackDefeated,
        enemyCode: enemy.originalCode || enemy.code, ...(victoryAttached ? { victoryAttached } : {}) }
      if (opts.autoEvadeOnSuccessBy != null && state.enemies.includes(enemy)
        && r.value - difficulty >= opts.autoEvadeOnSuccessBy) {
        if (!enemyCannotBeExhausted(state, body, enemyTextBlanked)) body.exhausted = true
        disengageEnemy(state, body)
        afterEvade(state, inv, enemy, events, r)
        info(state, events, `💨 ${inv.name} 以 ${opts.autoEvadeOnSuccessBy} 点以上成功，自动躲避「${enemy.name}」。`)
      }
    } else {
      ;(state._resolution?.events || events).push({ type: 'presentation', kind: 'attack', direction: 'outgoing', seat, enemyId: enemy.id,
        assetId: opts.assetId, ...attackFx, enemyIds: affectedEnemyIds, name: enemy.name, location: enemy.location, damage: 0, success: false,
        tableState: captureTableState(state, getStat, getMaxSanity, { enemyHealth, enemyFightValue, enemyEvadeValue }) })
      info(state, events, `⚔️ ${inv.name} 攻击失败（${SKILL_NAMES[skill]} ${r.value} vs ${difficulty}，标记 ${tokenLabel(r.token)}）。`)
      const attackFail = reactionWindow(state, 'attackFail', { when: 'attackFail', seat, location: inv.location, enemy,
        failedBy: r.failedBy ?? Math.max(0, difficulty - r.value),
        // 「本次攻击的伤害」：按这次攻击的伤害公式计算，固定伤害类武器优先。
        attackDamage: opts.damageOverride != null
          ? Math.max(0, opts.damageOverride + (r.damageBonus || 0))
          : 1 + (opts.damageBonus || 0),
        redirected: false,
        prompt: `对「${enemy.name}」的攻击失败` }, events)
      // 参考 Investigator/Runner.hs：目标恰与一名其他调查员交战时，攻击者误伤该调查员 1 点。
      const engaged = state.investigators.filter(other => !other.defeated && !other.resigned
        && (other.engaged.includes(body.id) || (enemyIsMassive(state, body) && other.location === body.location)))
      if (!attackFail.redirected && !opts.noFriendlyFire && engaged.length === 1 && engaged[0].seat !== seat) {
        const missDamage = opts.failByAmountToEngaged
          ? Math.max(1, Math.min(opts.failMaxDamage || 5, r.failedBy ?? difficulty - r.value))
          : 1
        info(state, events, `${inv.name} 攻击落空，误伤 ${engaged[0].name} ${missDamage} 点。`)
        applyHarm(state, engaged[0], missDamage, 0, events)
      }
      // 反击：横置时通常不能反击，但 04062 瓦卢西亚的预示者等「横置时也能反击」的
      // 敌人（retaliateWhileExhausted）必须放行（失落时代 P2 钩子）。
      // Phase 2（C1）：ignore:retaliate 让攻击者的反击失效（卡面声明，引擎只问读点）。
      if (!storyTarget && !opts.ignoreRetaliate && !ruleIgnored(state, inv, 'retaliate')
        && enemyHasAttackKeyword(state, enemy, 'retaliate', enemy.retaliate || opts.grantRetaliate || r.grantedEnemyKeywords?.includes('retaliate')
          || entityRuleActive(state, enemy, 'gains:retaliate')
          || scenarioBehavior(state).enemyAttackKeyword?.(state, enemy, 'retaliate'), registeredEntry)
        && (!body.exhausted || enemy.retaliateWhileExhausted || opts.grantRetaliate)
        && !enemyTextBlanked(state, enemy) && !ignoreTestKeyword(state, inv, '反击', enemy, requestChoice)) {
        enemyAttack(state, enemy, inv, events, `⚡ 「${enemy.name}」反击 ${inv.name}：${enemy.damage} 点伤害、${enemy.horror} 点恐惧。`, { kind: 'retaliate' })
      }
    }
    if (opts.discardOnTokens?.some(token => r.drawn.includes(token)) && opts.assetId) {
      const asset = inv.assets.find(item => item.id === opts.assetId)
      if (asset) { leaveAsset(state, inv, asset); if (!asset.removedFromGame && !asset.returnedToHand) inv.discard.push(asset.code) }
    }
    resolveElusiveAfterAttack(state, enemy, registeredEntry, () => scenarioRuntime(state, events),
      item => enemyTextBlanked(state, item), () => ignoreTestKeyword(state, inv, '逃逸', enemy, requestChoice))
  } })
}

function doEvade(state, seat, opts, events, noSpend) {
  const inv = state.investigators[seat]
  // Phase 2（C1）：capability:evade。
  if (capabilityBlocked(state, inv, 'evade')) {
    info(state, events, `⛔ ${inv.name} 受当前效果影响，不能进行躲避。`)
    return
  }
  const enemy = state.enemies.find((e) => e.id === opts.enemyId)
  if (enemyIsBody(enemy)) return
  if (!noSpend) payActionCost(state, inv, 'evade', events)
  if (!enemy || enemy.attachedToAssetId) { info(state, events, `${inv.name} 找不到可躲避的敌人。`); return }
  // 2026-10-25 第六轮修复 05282：可躲避连接地点上未与任何调查员交战的敌人。
  const connectingLocation = state.locations.find(loc => loc.id === inv.location)?.connections?.includes(enemy.location)
  const body = enemyBody(state, enemy)
  const canEvade = enemyInEngagement(state, enemy, inv)
    || (opts.allowConnecting === true && connectingLocation)
    || (opts.ignoreEngagement === true && (opts.ignoreDistance === true || enemy.location === inv.location)
      && enemyEvadeValue(state, enemy, inv) != null)
  if (!canEvade) { info(state, events, `${inv.name} 找不到可躲避的交战敌人。`); return }
  const mods = enemyStatMods(state)
  if (opts.auto) {
    const canExhaust = !enemyCannotBeExhausted(state, body, enemyTextBlanked)
    if (canDisengage(state, inv, body)) disengageEnemy(state, body)
    else info(state, events, `${inv.name} 无法与「${enemy.name}」解除交战。`)
    if (canExhaust) exhaustEnemy(state, body, seat, events, reactionWindow)
    info(state, events, `💨 ${inv.name} 摆脱了「${enemy.name}」！`)
    afterEvade(state, inv, enemy, events, null)
    return
  }
  const evadeSkill = actionTestSkill(state, inv, 'agility', opts.skill || 'agility', requestChoice)
  const evadeBase = Math.max(0, enemyEvadeValue(state, enemy, inv) + (opts.evadeModifier || 0))
  // 「战壕大衣」等支援在躲避尝试期间提供敏捷加值。
  const evadeAssetBonus = (inv.assets || []).reduce((sum, item) =>
    sum + (assetEffect(inv, item)?.passive?.evadeBonus || 0), 0)
  // 「值得信赖」：结算宿主支援的触发能力时每项技能 +1。
  const trustedBonus = (inv.assets.find(item => item.id === opts.assetId)?.attachments || [])
    .reduce((sum, entry) => sum + (registeredEntry(entry.code)?.attachedSkillBonus || 0), 0)
  // 效果来源卡号：支援能力（assetId）或事件/卡面传入的 sourceCode（effects.js 透传 effect.code）。
  const evadeSourceCode = inv.assets.find(asset => asset.id === opts.assetId)?.code || opts.sourceCode || null
  // 04147 伊塔卡：躲避带复仇 X 的敌人时敏捷 +2（基础 +1 已在被动里）。
  const vengeanceBonus = enemy.vengeance > 0
    ? inv.assets.reduce((sum, item) => sum + (registeredEntry(item.code)?.bonusVsVengeanceAgility || 0), 0)
    : 0
  return performTest(state, seat, evadeSkill, evadeBase, { source: { label: '躲避', enemyId: enemy.id, name: enemy.name, code: enemy.originalCode || enemyDef(enemy.code)?.originalCode || enemy.code,
    ...(opts.extraEvadeIfCommittedSkill || opts.trackAssetSource || opts.assetId && trackTestAssetSource(state, inv, registeredEntry) ? { assetId: opts.assetId } : {}) }, baseValue: opts.baseValue,
    ...(opts.onToken ? { onToken: opts.onToken } : {}),
    basicAction: opts.basicAction,
      testTarget: { kind: 'enemy', id: enemy.id, actionKind: 'evade' },
      ...(hasWindowListener(state, 'testInitiated') ? { initiatedContext: {} } : {}),
      skillBonus: (opts.bonus || 0) + evadeAssetBonus + trustedBonus + vengeanceBonus + (opts.addSkill ? getStat(state, inv, opts.addSkill) : 0),
    doubleNegative: Boolean(enemyRuleFlags(enemy.code).doubleNegative || enemyRuleFlags(enemy.ruleId).doubleNegative) && !enemyTextBlanked(state, enemy), resolve: r => {
    const evadeTest = state.skillTest?.evadeTest
    if (opts.symbolActionLoss && r.drawn.some(token => ['skull', 'cultist', 'tablet', 'elderthing', 'autofail'].includes(token))) {
      inv.actionsLeft = Math.max(0, inv.actionsLeft - 1)
      info(state, events, `🌀 ${inv.name} 在躲避中揭示负面符号，本回合失去 1 个行动。`)
    }
    if (opts.onChaosSymbolHorror && r.drawn.some(token => ['skull', 'cultist', 'tablet', 'elderthing', 'autofail'].includes(token))) {
      info(state, events, `😱 ${inv.name} 受到 ${opts.onChaosSymbolHorror} 点恐惧。`)
      applyHorror(state, inv, opts.onChaosSymbolHorror, events)
    }
    if (opts.symbolDiscard && r.drawn.some(token => ['skull', 'cultist', 'tablet', 'elderthing', 'autofail'].includes(token))) {
      const hand = inv.hand.filter(code => !isWeaknessCode(code))
      if (hand.length) {
        const picked = hand.length === 1 ? hand[0] : requestChoice(state, {
          kind: 'discard', source: evadeSourceCode || 'evade', seat: inv.seat,
          prompt: '本次躲避揭示了负面符号：选择并弃掉 1 张手牌。',
          options: hand.map((code, index) => ({ id: String(index), label: cardName(code) })),
        })
        const code = hand[Number(picked)] || hand[0]
        const index = inv.hand.indexOf(code)
        if (index >= 0) spliceHand(inv, index, 1)
        discardPlayerCards(state, inv, code)
        info(state, events, `🃏 ${inv.name} 弃掉「${cardName(code)}」。`)
      }
    }
    if (opts.suggestionAssetId && r.value - evadeBase < 2) {
      const suggestion = inv.assets.find(item => item.id === opts.suggestionAssetId)
      if (suggestion) suggestion.uses = Math.max(0, (suggestion.uses || 0) - 1)
    }
    if (r.success) {
      const outcome=prepareEnemyOutcome(state,'evade',enemy,events,{seat,source:opts.assetId||opts.sourceCode||null})
      if(outcome?.replaced||outcome?.cancelled)return
      // 第 5 步 P6：「我不会再逃了！」——本回合内躲避成功时可以改为对敌人造成 1 点伤害，
      // 不横置该敌人也不与它解除交战（成功躲避的其它效果仍然结算）。
      const damageInstead = inv.evadeDamageInsteadRound === state.round && body.engagedSeat === seat
        && state.enemies.includes(enemy) && canDisengage(state, inv, body)
        && requestChoice(state, {
          kind: 'evade', source: 'imDoneRunnin', seat, canSkip: true,
          prompt: `躲避「${enemy.name}」成功：是否改为对它造成 1 点伤害（不横置、不解除交战）？`,
          options: [{ id: 'damage', label: '造成 1 点伤害' }, { id: 'skip', label: '照常横置并解除交战' }],
        }) === 'damage'
      if (damageInstead) {
        enemy.defeatedBy = seat
        damageEnemy(state, enemy, 1, seat, events, null, { code: 'imDoneRunnin', sourceSeat: seat })
        info(state, events, `💥 「${enemy.name}」被躲避后受到 1 点伤害（${enemy.damageTaken}/${enemy.health}），不横置、不解除交战。`)
      }
      if (!damageInstead) {
        if (opts.noExhaustOnSuccess) body.exhausted = false
        if (!evadeTest?.keepEngaged) {
          if (canDisengage(state, inv, body)) disengageEnemy(state, body)
          else info(state, events, `${inv.name} 无法与「${enemy.name}」解除交战。`)
        }
        if (!opts.noExhaustOnSuccess && !enemyCannotBeExhausted(state, body, enemyTextBlanked)) {
          exhaustEnemy(state, body, seat, events, reactionWindow)
        }
      }
      if (evadeTest?.drawOnSuccess) {
        for (const line of drawCards(state, inv, evadeTest.drawOnSuccess, events)) info(state, events, line)
      }
      // 「职业杀手」：躲避成功后该敌人本回合下次受伤 +1。
      for (const commitment of r.committed || []) {
        const code = typeof commitment === 'string' ? commitment : commitment.code
        const bonus = commitProfile(code)?.onEvadeSuccess?.damageBonusNext
        if (bonus && state.enemies.includes(enemy)) campaignState.setDamageBonus(enemy, state, bonus)
      }
      if (opts.preventEngageThisTurn) body.preventEngageSeat = { seat, round: state.round, turnSeat: state.currentSeat }
      if (opts.evadeOthersOnSuccess) for (const other of state.enemies.filter(item => item.engagedSeat === seat)) autoEvadeEnemy(state, other, events)
      // 「悄然遁去」等：该敌人在下个补给阶段不重整。
      if (opts.skipReadyRounds
        && (!opts.skipReadyRoundsIfSuccessBy || r.value - evadeBase >= opts.skipReadyRoundsIfSuccessBy)
        && (!opts.skipReadyRoundsNonElite || !enemy.elite)) {
        body.preventReady = { rounds: opts.skipReadyRounds, from: state.round }
      }
      // 「拉莱耶迷雾」等：躲避后可以移动到连接地点。
      if (opts.moveAfterEvade) {
        const destinations = investigatorMoveDestinations(state, seat, {})
        if (destinations.length) {
          const answer = requestChoice(state, { kind: 'move', source: evadeSourceCode, seat, canSkip: true,
            prompt: '是否移动到连接地点？',
            options: [{ id: 'skip', label: '留在原地' }, ...destinations.map(id => ({ id, label: locName(state, id) }))] })
          if (answer !== 'skip') relocateInvestigator(state, seat, answer, events)
        }
      }
      // 「潜行」等：成功但不横置敌人时，日志不能写成"被横置"。
      const exhaustText = opts.noExhaustOnSuccess ? '' : '被横置并'
      opts.beforeEvadeSuccess?.({ enemy, result: r })
      const outcomeText = evadeTest?.keepEngaged ? '保持交战。' : `${exhaustText}脱离交战。`
      info(state, events, `💨 ${inv.name} 躲避成功（${SKILL_NAMES[evadeSkill]} ${r.value} vs ${evadeBase}），「${enemy.name}」${outcomeText}`)
      triggerReaction(state, seat, 'evadeSuccess', events, { enemy, location: inv.location, successBy: r.value - evadeBase },{skipAbilityWindow:true})
      // P7 TDC 11702–11704：普通（非自动）躲避成功后的章节钩子；内容据此结算「躲至[[狂怒]]面」。
      scenarioBehavior(state).enemyEvadedSuccessfully?.(state, inv, enemy, scenarioRuntime(state, events))
      if (opts.extraEvadeIfCommittedSkill && state.skillTest.committed.some(item => item.seat === seat && cardDef(item.code)?.type === 'skill')) {
        const others = enemiesEngagedWith(state, inv).filter(other => other.id !== body.id)
        if (others.length) {
          const id = requestChoice(state, { kind: 'target', seat, canSkip: true, prompt: '可自动躲避另一个与你交战的敌人。',
            options: [{ id: 'skip', label: '不躲避' }, ...others.map(other => ({ id: other.id, label: other.name }))] })
          const other = others.find(other => other.id === id)
          if (other) autoEvadeEnemy(state, other, events)
        }
      }
      const frame = state._resolution
      const trackedEvade = frame && state.investigators.some(owner => owner.location === inv.location
        && owner.assets.some(asset => registeredEntry(asset.code)?.assetRule?.reactToAutomaticEvade))
      if (trackedEvade) frame.evadeSerial = (frame.evadeSerial || 0) + 1
      reactionWindow(state, 'evadeSuccess', {
        when: 'evadeSuccess', seat, location: inv.location, enemy, successBy: r.value - (r.difficulty ?? evadeBase),
        // P7：同回合内对同一敌人多次躲避是两个独立事件；窗口实例标识让条目级强制不被
        // openAbilityWindow 的「同一窗口实例只结算一次」去重键吞掉。
        windowInstance: trackedEvade ? `evade:${frame.id}:${frame.evadeSerial}`
          : `evade:${state.skillTest?.publicLog?.length ?? 0}:${enemy.id}`,
        prompt: `「${enemy.name}」被躲避后`,
      }, events)
      if (opts.damageOnSuccess && state.enemies.includes(enemy)) {
        enemy.defeatedBy = seat
        damageEnemy(state, enemy, opts.damageOnSuccess, seat, events, null, { code: evadeSourceCode })
        info(state, events, `💥 「${enemy.name}」被躲避后受到 ${opts.damageOnSuccess} 点伤害（${enemy.damageTaken}/${enemy.health}）。`)
      }
      afterEvade(state, inv, enemy, events, r)
      // 04265 手铐等：躲避成功后由调用方接管额外效果（例如把自身附属到该敌人）。
      opts.onSuccess?.({ state, inv, enemy, result: r, events })
      if (opts.moveEnemyOnSuccess && !enemy.elite) {
        const current = state.locations.find(loc => loc.id === enemy.location)
        const destinations = (current?.connections || []).filter(id => locationExists(state, id))
        if (destinations.length) {
          const id = destinations.length === 1 ? destinations[0] : requestChoice(state, { kind: 'move', source: evadeSourceCode, seat,
            prompt: '选择诱饵与换位将敌人移动到的连接地点。', options: destinations.map(id => ({ id, label: locName(state, id) })) })
          relocateEnemy(state, enemy, id, events)
        }
      }
      const disengage = r.evadeDisengage && inv.engaged.length && requestChoice(state, {
        kind: 'reaction', source: 'survivalInstinct', seat, canSkip: true, prompt: '是否与所有其他交战敌人解除交战？',
        options: [{ id: 'skip', label: '保持交战' }, { id: 'trigger', label: '解除与所有其他敌人的交战' }],
      }) === 'trigger'
      if (disengage) {
        for (const eid of inv.engaged.slice()) {
          const e = state.enemies.find((x) => x.id === eid)
          // 卡面只解除交战，不横置敌人：不能复用「自动躲避」。
          if (e) disengageEnemy(state, e)
        }
        info(state, events, `💨 ${inv.name} 的「求生本能」：与所有其他交战敌人解除交战（敌人保持直立）。`)
      }
      if (r.mayMoveAfterEvade && investigatorMoveDestinations(state, seat, {}).length && requestChoice(state, {
        kind: 'reaction', source: 'survivalInstinctMove', seat, canSkip: true, prompt: '是否移动到相连地点？',
        options: [{ id: 'skip', label: '留在此处' }, { id: 'trigger', label: '移动' }],
      }) === 'trigger') moveInvestigatorTo(state, seat, { source: 'survivalInstinct', keepEngaged: !disengage }, events)
    } else {
      info(state, events, `💨 ${inv.name} 躲避失败（${SKILL_NAMES[evadeSkill]} ${r.value} vs ${evadeBase}，标记 ${tokenLabel(r.token)}）。`)
      // 「狗屎运」：躲避失败且低于难度 2 点及以内时可以打出。
      reactionWindow(state, 'evadeFail', { when: 'evadeFail', seat, location: inv.location, enemy,
        failedBy: r.failedBy ?? Math.max(0, r.difficulty - r.value), prompt: `躲避「${enemy.name}」失败` }, events)
      // Phase 2（C1）：ignore:alert 让躲避失败时的警戒反击失效。
      if (!opts.ignoreAlert && state.enemies.includes(enemy)
        && enemyHasAttackKeyword(state, enemy, 'alert', enemy.alert || opts.grantAlert || evadeTest?.alert || r.grantedEnemyKeywords?.includes('alert'), registeredEntry)
        && !ruleIgnored(state, inv, 'alert') && !body.exhausted && (evadeTest?.alert || !enemyTextBlanked(state, enemy))
        && !ignoreTestKeyword(state, inv, '警戒', enemy, requestChoice)) {
        enemyAttack(state, enemy, inv, events, `⚡ 「${enemy.name}」警戒反击 ${inv.name}。`, { kind: 'alert' })
      }
      // 「你尝试躲避它时检定失败后：其攻击你」（03241b 死亡鬼灵）。
      if (!enemyTextBlanked(state, enemy) && enemyRuleFlags(enemy.code).attacksOnFailedEvade
        && state.enemies.includes(enemy)) {
        enemyAttack(state, enemy, inv, events, `⚡ 「${enemy.name}」在你躲避失败后攻击 ${inv.name}。`, { kind: 'enemy' })
      }
    }
    // 「临时路障」：从弃牌堆打出时，可以再自动躲避一个躲避值不超过成功点数的敌人。
    if (r.success && opts.evadeSecondUpTo != null) {
      const successBy = Math.max(0, r.value - evadeBase)
      const extra = state.enemies.filter(other => other.id !== enemy.id && other.location === inv.location
        && enemyEvadeValue(state, other, inv) <= Math.min(successBy, opts.evadeSecondUpTo))
      if (extra.length) {
        const chosen = extra.length === 1 ? extra[0].id : requestChoice(state, { kind: 'target', source: evadeSourceCode, seat,
          prompt: `再躲避一个躲避值不超过 ${successBy} 的敌人。`, options: extra.map(other => ({ id: other.id, label: other.name })) })
        const second = extra.find(item => item.id === chosen)
        if (second) {
          autoEvadeEnemy(state, second, events)
          info(state, events, `💨 「${cardName(opts.sourceCode || evadeSourceCode)}」额外躲避了「${second.name}」。`)
        }
      }
    }
  } })
}

// 躲避后的强制（露丝·特纳：躲避成功加入胜利区）。

  return { doFight, doEvade }
}
