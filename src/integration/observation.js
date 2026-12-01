import { draftDeckStatus } from '../deck/draft-mode.js'
import { agendaDoom, totalDoom } from '../engine/rules-state.js'
import { registeredEntry } from '../engine/ability.js'
import { effectiveTraits } from '../engine/engine.js'
import { ALL_CARDS } from '../cards/cards-data.js'
import { campaignView, replacementBlockers, upgradeRecord } from '../campaign/campaign.js'
import { cardPoolContext } from '../deck/card-pool.js'
import { actingSeats, allCardDefs, decisionSeat, embeddedCardDefs, enemyEvadeValue, enemyFightValue, enemyHealth, getMaxHealth, getMaxSanity, getStat, handSize, legalMoves, scriptActionHints, abilityUsage, validateMove } from '../engine/engine.js'
import { contentRegistry } from '../../content/registered.js'
import { projectTableState, locationEntryErrors, maskHiddenLocations, publicAttachments, attachLocationCards, attachCardAttachments, publicControlledAsset } from './presentation-state.js'
import { campaignStory } from '../campaign/story.js'
import { campaignPartsManifest } from '../campaign/campaign-modes.js'
import { traitLabels } from '../cards/trait-labels.js'
import { grantedTraitsOf } from '../engine/location-traits.js'
import { timedCardViewRule } from '../engine/timed-card-view.js'
import { choiceOptionsFor, choiceSeats } from '../engine/resolution.js'
// Phase 6（战役插件化第二批）：战役专属状态的公开投影收进内容层
// （探索牌库 / 古代遗物 / 领队 / 复仇 / 伊格之怒 / 两个剧本的公开标记）。
import { campaignProjection } from '../cards/campaign-view.js'
import { scenarioInteractionsView } from './scenario-interactions.js'
import { scenarioSetupNote, scenarioSetupText } from '../../content/scenario-guides.js'
import { mechanicView } from './mechanic-view.js'
// 八循环 P2：隐匿迷你卡的观察投影（未翻面/未合法获知时不泄露真身或诱饵身份）。
import { concealedProjection } from '../engine/tsk-concealed.js'
// TIC 捕获/押送：被俘是**公开信息**（桌面上把迷你卡侧放），观察投影按座位派生后下发，
// 不写入 inv（见 src/engine/capture.js 的存储说明）。
import { capturedLocation, isCaptured } from '../engine/capture.js'
import { assetTextBlanked, assetTextBlankedExceptForced } from '../engine/card-text.js'
import { reactionChoices } from '../../web/reaction-preferences.js'

const PUBLIC_STATE_FIELDS = [
  'schemaVersion', 'rulesVersion', 'resourceVersion', 'rulesMode', 'revision',
  'status', 'winnerSeat', 'currentSeat', 'turnSeat', 'moveCount', 'round', 'phase',
  'hubFlow', 'uiState', 'hubSelectedScenarioId', 'hubReady', 'hubSeatSelected', 'hubSeatDone',
  'outcome', 'resolution', 'difficulty', 'numInvestigators', 'actIndex', 'agendaIndex',
  'doom', 'clues', 'victory', 'actClues', 'fogMod', 'locations', 'enemies', 'agendaAside',
  'encounterDiscard', 'cultistsInVictory', 'chaosBag', 'sealedTokens', 'exiled',
  'cards', 'investigatorDefs', 'classNames', 'classColors', 'skillNames',
  'acts', 'agendas', 'tokenLabels', 'storyAssets', 'victoryDisplay', 'log',
  // P7 并行幕（07316–07318）：额外的活动幕是公开信息（卡面/目标/合法行动都要展示）。
  'parallelActs',
  'turnsTaken', 'timingWindow', 'humanSeats', 'aiTurnOrder', 'aiTurnOrderRound',
  // 开局「游戏高级设置」：卡牌范围与回档开关是公开的对局规则，前端据此收窄卡池、
  // 在关卡纪要里隐藏/说明回档入口。
  'cardPoolScope', 'allowRollback', 'deckMode',
]

// 剧本标记里可以公开给所有座位的键（深度、石柱）。其余标记属于剧本内部状态，
// 直接全量下发会泄露尚未揭示的内容。
const PUBLIC_SCENARIO_FLAGS = Object.freeze(['depthLevel', 'pillars'])
// 2026-11-13 P1-12：战役清单可以声明自己的公开子键（点路径），如 TSK 的
// `sanguineShadows.referenceTargets` / `withoutATrace.shadows`。声明即投影，未声明不投影。
function readFlagPath (flags, path) {
  if (!flags || typeof path !== 'string' || !path) return undefined
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), flags)
}
function projectPublicScenarioFlags (state) {
  if (!state?.scenarioFlags) return {}
  const campaignId = state?.campaign?.id || state?.campaignId || null
  const declared = campaignId ? contentRegistry.getCampaign(campaignId)?.publicScenarioFlags : null
  const out = {}
  for (const key of PUBLIC_SCENARIO_FLAGS) {
    if (state.scenarioFlags[key] != null) out[key] = structuredClone(state.scenarioFlags[key])
  }
  for (const entry of Array.isArray(declared) ? declared : []) {
    const path = typeof entry === 'string' ? entry : entry?.path
    const value = readFlagPath(state.scenarioFlags, path)
    if (value == null) continue
    out[path] = structuredClone(value)
  }
  return out
}

// P1.4：两张公共静态表由大厅的会话级缓存单独下发（mod.staticTables），精简视图里不出现。
const STATIC_STATE_FIELDS = Object.freeze(['cards', 'investigatorDefs'])
const PUBLIC_STATE_FIELDS_SLIM = Object.freeze(PUBLIC_STATE_FIELDS.filter(key => !STATIC_STATE_FIELDS.includes(key)))

const PUBLIC_INVESTIGATOR_FIELDS = [
  'seat', 'code', 'name', 'nameEn', 'klass', 'willpower', 'intellect', 'combat', 'agility',
  'baseHealth', 'baseSanity', 'health', 'sanity', 'maxHealth', 'maxSanity',
  'damage', 'horror', 'resources', 'clues', 'markers', 'doom', 'actionsLeft', 'exploreOnlyActions', 'discard', 'assets', 'threat',
  // 05006 法术专用额外行动额度：额度是公开信息（决定 UI 是否显示「额外行动」入口）。
  'spellOnlyActions',
  'location', 'engaged', 'defeated', 'resigned', 'defeatCause', 'testBonus',
  'handSlotsPenalty', 'handPenaltyActive',
  'phaseStatBonus', 'onTheLam', 'fearExtraPaid', 'usedReactions', 'autoBuilt', 'deckName',
  'campaignId', 'tomeActionUsed', 'investigatorBuild',
  'role', 'lolaDiscount',
]

// A1′（P3.2）：大厅声明 stateIsolated=true 时，传给 viewState 的 state 是「每 revision 只
// structuredClone 一次、多个席位共用」的隔离副本。这份副本不会被权威状态改动，Mod 也承诺不写它，
// 因此视图字段只需浅拷贝（数组/对象各复制一层），无需逐字段深拷大字段。
function copyViewValue(value) {
  if (Array.isArray(value)) return value.slice()
  if (value && typeof value === 'object') return { ...value }
  return value
}

function pick(object, fields, copy = structuredClone) {
  return Object.fromEntries(fields.filter(key => Object.hasOwn(object, key)).map(key => [key, copy(object[key])]))
}

// 战役记录里的数组/字符串可能是卡号（被献祭的角色、遇害的贵宾……）。规则继续用卡号判断，
// 但界面必须显示卡名。这里只收集当前记录与每关结算快照里出现过的卡号，投影成一张很小的
// 公开映射表（`campaign.recordCardNames`），避免前端各自维护一份卡号→卡名。
function recordCardNames(campaign) {
  const codes = new Set()
  const add = value => {
    if (Array.isArray(value)) value.forEach(code => typeof code === 'string' && codes.add(code))
    else if (typeof value === 'string') codes.add(value)
  }
  for (const value of Object.values(campaign?.records || {})) add(value)
  for (const result of campaign?.scenarioResults || []) {
    for (const snapshot of [result.recordsBefore, result.recordsAfter]) {
      for (const value of Object.values(snapshot || {})) add(value)
    }
  }
  const names = {}
  for (const code of codes) {
    const name = ALL_CARDS[code]?.nameZh || ALL_CARDS[code]?.name
    if (name) names[code] = name
  }
  return names
}

function publicSetAsideCards(state) {
  if (!state.scenario?.id) return []
  const tracked = state.scenarioZones?.setAside
  const counts = new Map()
  const add = (reference, amount = 1) => {
    const code = typeof reference === 'string' ? reference : reference?.originalCode || reference?.code
    if (code && amount > 0) counts.set(code, (counts.get(code) || 0) + amount)
  }
  if (Array.isArray(tracked)) {
    for (const reference of tracked) add(reference)
  } else {
    const manifest = contentRegistry.getScenario(state.scenario.id)
    for (const entry of manifest.zones.setAside || []) add(entry.cardCode, entry.count)
    const consume = reference => {
      const code = typeof reference === 'string' ? reference : reference?.originalCode || reference?.code
      if (code && counts.has(code)) counts.set(code, Math.max(0, counts.get(code) - 1))
    }
    const visible = [
      ...(state.locations || []), ...(state.enemies || []), ...(state.storyAssets || []),
      ...(state.victoryDisplay || []), ...(state.encounterDiscard || []),
      ...(state.cultistsInVictory || []), ...(state.scenarioZones?.removed || []),
      ...(state.investigators || []).flatMap(inv => [...(inv.assets || []), ...(inv.threat || [])]),
    ]
    for (const reference of visible) consume(reference)
  }
  // 玩家卡「放到一边」（state.setAside）：例如天机之城设置阶段放到一边的独特道具支援
  // （门之匣、佐伊的十字架、古代遗物）。这些卡平放在桌面上，属于公开信息，与剧本区
  // 一起投影到「放到一边」面板，玩家能看到卡去了哪里（下一关按战役牌组重建时自动回收）。
  for (const card of state.setAside || []) add(card)
  return [...counts].filter(([, count]) => count > 0).map(([code, count]) => ({ code, count }))
}

// 时间线汇总：[[古代]] / [[现代]] 地点各有几张在场。只读已经公开的地点数据。
function timelineSummary(state) {
  let ancient = 0
  let modern = 0
  for (const location of state.locations || []) {
    const def = ALL_CARDS[location.originalCode || location.code]
    const traits = (def?.traits || location.traits || []).map(trait => String(trait).toLowerCase())
    if (traits.includes('ancient')) ancient += 1
    else if (traits.some(trait => trait === 'present-day' || trait === 'present day' || trait === 'presentday')) modern += 1
  }
  return { ancient, modern }
}

export function viewState(state, observerSeat = null, options = {}) {
  // P1.4：includeStatic=false 时跳过两张公共静态表（cards / investigatorDefs），也不再深拷它们；
  // 大厅会另行下发会话级静态表，并按 staticVersion 让浏览器 hydrate 回来。
  const slim = !!(options && options.includeStatic === false)
  // A1′（P3.2）：stateIsolated=true 表示入参 state 已被大厅深度隔离（同一 revision 的四席位共用
  // 同一份副本）。此时视图字段浅拷贝即可，但本函数绝不能写入入参（含嵌套对象）。
  const isolated = !!(options && options.stateIsolated === true)
  const copyField = isolated ? copyViewValue : structuredClone
  const observer = Number.isInteger(observerSeat) && state.investigators.some(inv => inv.seat === observerSeat)
    ? observerSeat : null
  // 收窄后，某个卡号出现在权威表里本身就可能暴露其他调查员的牌组。
  const catalogCards = state._scenarioCardTable && !options?.local
  const filterCards = state._scenarioCardTable && options?.local && (observer === null || state.investigators.length > 1)
  const view = pick(state, slim || catalogCards || filterCards ? PUBLIC_STATE_FIELDS_SLIM : PUBLIC_STATE_FIELDS, copyField)
  const creationRewards = state.setup?.creationRewards?.[state.laneRuntime?.roomSeats?.[observer] ?? observer]
  if (creationRewards?.length) view.creationRewardCodes = [...creationRewards]
  if (!slim && (catalogCards || filterCards)) {
    view.cards = catalogCards ? allCardDefs({ runtimeOnly: true, campaignId: state.campaign?.id })
      : copyField(embeddedCardDefs(state, state.campaign?.id, { observerSeat: observer }))
    view.investigatorDefs = copyField(state.investigatorDefs)
  }
  const attachments = publicAttachments(state)
  view.locations = maskHiddenLocations(attachLocationCards(view.locations || [], attachments.locations), state)
  // 投影有效帷幕：印刷值 + shroudMod（含「直到某张卡重整」的临时修正，如皮博迪先生的 -1）
  // + 迷雾 + 剧本常驻修正（04294 的「X=深度」等），否则前端会一直显示印刷的 0/负数。
  // 特性：`traits` 保留英文（规则判定读它），`traitsZh` 是逐位对应的中文写法（只用于显示，
  // 由 src/cards/trait-labels.js 的卡池译名表生成）；`grantedTraits` 是引擎地点特性原语
  // （src/engine/location-traits.js）记账的运行期授予特性（未揭示地点只显示这一份）。
  const observerInv = (state.investigators || []).find(inv => inv.seat === observerSeat)
  const shroudBehavior = state.scenario ? contentRegistry.getBehavior(state.scenario.id) : null
  view.locations = view.locations.map(location => {
    const source = (state.locations || []).find(entry => entry.id === location.id)
    const traits = Array.isArray(location.traits) ? location.traits : []
    // 运行期授予的特性由引擎原语记账（location.traitGrants，见 src/engine/location-traits.js）。
    const grantedTraits = grantedTraitsOf(source || location)
    const projected = {
      ...location,
      ...(state.scenarioFlags?.towerCompass?.[location.id] ? {compass:state.scenarioFlags.towerCompass[location.id]} : {}),
      damage: Math.max(location.damage || 0, state.infestedLocations?.includes(location.id) ? 1 : 0),
      horror: Math.max(location.horror || 0, state.scenarioFlags?.sealedRifts?.[location.id] ? 1 : 0),
      traitsZh: traitLabels(traits),
      grantedTraits: [...grantedTraits],
      grantedTraitsZh: traitLabels(grantedTraits),
    }
    if (!source || (source.hiddenIdentity && !source.revealed)) return projected
    const scenarioShroud = shroudBehavior?.locationShroudModifier?.(state, source, observerInv) || 0
    return {
      ...projected,
      shroud: (source.shroud || 0) + (source.shroudMod || 0)
        + (state.fogMod || 0) + scenarioShroud,
    }
  })
  view.scriptAttachments = { act: attachments.act, agenda: attachments.agenda }
  view.enemies = view.enemies.map((enemy, index) => {
    const { underlyingCard, ...publicEnemy } = enemy
    const viewingRule = timedCardViewRule(state, observer ?? 0, enemy.id)
    return {
    ...publicEnemy,
    ...(viewingRule ? { viewDurationMs: viewingRule.durationMs } : {}),
    // 蜂拥卡面朝下：观察投影只留 id 与来源，不给卡号。
    ...(Array.isArray(enemy.swarmCards) ? {
      swarmCards: enemy.swarmCards.filter(card => !card.defeated).map(card => ({ id: card.id, source: card.source || null })),
    } : {}),
    health: enemyHealth(state, state.enemies[index]),
    effectiveFight: enemyFightValue(state, state.enemies[index]),
    effectiveEvade: enemyEvadeValue(state, state.enemies[index]),
  }})
  view.locationEntryErrors = locationEntryErrors(state)
  view.campaign = campaignView(state.campaign, observer)
  // 双线战役在模式确定前没有 seatParts/parts 记录，非房主席位也必须有办法知道
  // 「这一步要先选模式」。只对声明 parts 的战役加这两个派生字段，其它循环字节不变。
  const campaignDef = state.campaign?.id ? contentRegistry.getCampaign(state.campaign.id) : null
  const partsDef = campaignDef ? campaignPartsManifest(campaignDef) : null
  if (partsDef) {
    view.campaign.requiresMode = true
    view.campaign.mode = state.campaign.mode ?? null
    // 并行出发准备页要左右各显示本线的关卡名与插图：按章对把两条线的章节投影出来。
    if (state.campaign.mode === 'parallel') {
      const pair = Math.floor((state.campaign.scenarioIndex ?? 0) / 2) + 1
      const lane = part => partsDef[part].chapters.find(chapter => chapter.pair === pair) || null
      view.campaign.partScenarios = {
        A: lane('A')?.scenarioId ?? null,
        B: lane('B')?.scenarioId ?? null,
      }
      view.campaign.partScenarioNames = {
        A: lane('A')?.name ?? '',
        B: lane('B')?.name ?? '',
      }
    }
  }
  // 记录值里的卡号→卡名只用于界面显示；规则读取的仍是 campaign.records 里的原值。
  view.campaign.recordCardNames = recordCardNames(view.campaign)
  // 补给品是公开信息（「检查你们的补给品」由全队共同核对），标签随观察投影下发，
  // 前端因此不需要另存一份中文名。选购界面还需要单价、卡面说明与两个时点的完整清单。
  const campaignManifest = contentRegistry.getCampaign(state.campaign.id)
  view.campaign.supplyLabels = { ...(campaignManifest?.supplyLabels || {}) }
  if (campaignManifest?.supplyCosts) view.campaign.supplyCosts = { ...campaignManifest.supplyCosts }
  if (campaignManifest?.supplyHints) view.campaign.supplyHints = { ...campaignManifest.supplyHints }
  if (campaignManifest?.supplyLists) view.campaign.supplyLists = structuredClone(campaignManifest.supplyLists)
  // 遗留记忆的中文名随观察投影下发（牌桌战役面板用）；P9 补齐 64 个记录键时沿用同一张表。
  view.campaign.mementoLabels = { ...(campaignManifest?.mementoLabels || {}) }
  view.campaignStory = campaignStory(state, contentRegistry, observer)
  view.agendaDoom = agendaDoom(state)
  view.totalDoom = totalDoom(state)
  // 失落的时代 / 命运之线 / 幽嘶深渊的公开状态由内容层投影（见 src/cards/campaign-view.js）。
  Object.assign(view, campaignProjection(state))
  const scenarioInteractions = scenarioInteractionsView(state, observer)
  if (scenarioInteractions) view.scenarioInteractions = scenarioInteractions
  const mechanics = mechanicView(state, observer)
  if (mechanics) view.mechanics = mechanics
  // 八循环 P2：隐匿迷你卡只投影位置与数量；真身/诱饵身份只有已翻面或合法获知的卡才下发。
  const concealed = concealedProjection(state, { observerSeat: observer })
  if (concealed.length) view.concealedMiniCards = concealed
  // 2026-11-13 P1-12：公开剧本标记按「硬编码两条 + 战役清单声明」投影（TSK 各章计数/位置）。
  view.scenarioFlagsPublic = projectPublicScenarioFlags(state)
  // 时间线（年代）：场上地点里有多少张是[[古代]]面、多少张是[[现代]]面。
  // 这两类特性都印在卡面上、地点也在桌面上，汇总不会泄露未揭示信息。
  view.timeline = timelineSummary(state)
  view.chaos = state.chaos ? { revealed: [...state.chaos.revealed], sealed: structuredClone(state.chaos.sealed), removed: [...state.chaos.removed] } : null
  const privateTest = state.skillTest && !state.skillTest.helpRequested && state.skillTest.seat !== observer
  if (state.skillTest && view.chaos) {
    const start = state.chaos?.frames?.at(-1) || 0
    const masked = privateTest ? state.chaos.revealed : state.chaos.revealed.slice(0, start)
    if (masked.length) view.chaosBag = [...view.chaosBag, ...masked].sort()
    view.chaos.revealed = privateTest ? [] : view.chaos.revealed.slice(start)
    if (privateTest || start > 0) view.chaos.removed = []
  }
  if (privateTest) { view.log = [...(state.skillTest.publicLog || [])]; view.timingWindow = null }
  view.skillTest = state.skillTest && !privateTest ? { ...structuredClone(state.skillTest) } : null
  view.scenario = state.scenario ? {
    ...pick(state.scenario, ['id', 'name', 'nameEn', 'intro', 'setup'], copyField),
    intro: view.campaignStory.entries.find(e => e.id === `current:${state.scenario.id}`)?.paragraphs.join('\n\n') || state.scenarioIntro?.paragraphs?.join('\n\n') || state.scenario.intro,
    setup: scenarioSetupText(state.scenario),
    setupNote: scenarioSetupNote(state.scenario),
    layout: structuredClone(contentRegistry.getScenario(state.scenario.id).layout),
  } : null
  view.setAsideCards = publicSetAsideCards(state)
  // 第 125 轮（第 8 批）：「翻面/变体」表现由条目声明（03009 → 03009b，伤害 ≥5 时）。
  const projectAsset = (asset, inv) => {
    const visible = publicControlledAsset(state, asset)
    if (asset.attachments?.some(attachment => registeredEntry(attachment.code)?.assetRule?.hostTrait)) visible.traits = effectiveTraits(state, inv, asset)
    // 展示槽位跟引擎同一口径：没有 slotsOverride 时用印刷槽位，
    // 这样卡面表缺 slots 时也不会把占着手槽的支援画进「其他资产」。
    if (!visible.slotsOverride) {
      const printed = ALL_CARDS[visible.code]?.slots || ALL_CARDS[asset.originalCode]?.slots
      if (Array.isArray(printed) && printed.length) visible.slots = [...printed]
    }
    const variant = registeredEntry(asset.code)?.observationVariant
    if (!variant || !(inv.damage >= (variant.minDamage ?? 0))) return visible
    return { ...visible, code: variant.code, linkedFromCode: asset.code }
  }
  view.investigators = state.investigators.map(inv => ({
    ...pick(inv, PUBLIC_INVESTIGATOR_FIELDS, copyField),
    // 被俘状态与其关押地点（拘禁室）：从 mechanicState.captured 现算，所有观察者可见。
    captured: isCaptured(state, inv.seat),
    capturedAt: capturedLocation(state, inv.seat),
    assets: inv.assets.map(asset => projectAsset(asset, inv)),
    threat: (inv.threat || []).map(card => projectAsset(card, inv)),
    maxSanity: getMaxSanity(inv),
    maxHealth: getMaxHealth(inv),
    effectiveStats: Object.fromEntries(['willpower', 'intellect', 'combat', 'agility'].map(skill => [skill, getStat(state, inv, skill)])),
    hand: inv.seat === observer ? [...inv.hand] : [],
    handSize: inv.hand.length,
    handLimit: handSize(state, inv),
    beneath: inv.seat === observer ? [...(inv.beneath || [])] : [],
    beneathCount: inv.beneath?.length || 0,
    deck: [],
    deckSize: inv.deck.length,
  }))
  // 剧本钩子声明的公开附属（如破碎永世：正面朝下附属在「古代遗物」下的地点）挂回宿主
  // 实例：牌桌角标与卡牌详情据此显示「附属 N 张」与清单。规则读取仍走剧本标记。
  if (Object.keys(attachments.assets || {}).length) {
    view.investigators = view.investigators.map(inv => ({
      ...inv,
      assets: attachCardAttachments(inv.assets, attachments.assets),
      threat: attachCardAttachments(inv.threat, attachments.assets),
    }))
    view.storyAssets = attachCardAttachments(view.storyAssets || [], attachments.assets)
  }
  // 展示表 cards 是开局/读档时的派生快照：幕间奖励、剧本效果中途加入的卡可能不在里面。
  // 只要场上或自己的手牌里有前端拿不到定义的卡，就补一份——否则前端读不到它的 slots，
  // 会把占着槽位的支援画进「其他资产」（典型：02040 亨利·阿米蒂奇博士占了盟友槽）。
  const visibleCodes = new Set()
  for (const inv of state.investigators || []) {
    for (const card of [...(inv.assets || []), ...(inv.threat || [])]) visibleCodes.add(card.code)
    if (inv.seat === observer) for (const code of inv.hand || []) visibleCodes.add(code)
  }
  for (const item of mechanicView(state, observer)?.beneath || []) for (const code of item.codes || []) visibleCodes.add(code)
  for (const card of [...(state.storyAssets || []), ...(state.victoryDisplay || [])]) visibleCodes.add(card.code)
  // 「放在密谋牌库旁」的卡（state.agendaAside）与剧情资产/胜利区一样公开在桌面上；
  // 卡面定义必须随视图下发，否则前端只能显示卡号，详情也加载不出规则文本。
  for (const card of state.agendaAside || []) if (card?.code) visibleCodes.add(card.code)
  for (const card of state.sharedPlayCards || []) visibleCodes.add(card.code)
  const choice = state.pendingChoice
  const scopedChoiceCards = state._scenarioCardTable
    ? choiceOptionsFor(choice, observer).map(option => option.cardCode).filter(Boolean) : []
  for (const code of scopedChoiceCards) visibleCodes.add(code)
  // P1.4：精简视图拿不到 view.cards，用大厅传入的公共表（publicCards，只读）判断缺哪些卡面。
  const publicCards = slim && options.publicCards && typeof options.publicCards === 'object' ? options.publicCards : null
  const publicCardCodes = slim && !publicCards && options.publicCardCodes instanceof Set ? options.publicCardCodes : null
  const missingVisible = [...visibleCodes].some(code => code && !(publicCards ? publicCards[code] : (publicCardCodes ? publicCardCodes.has(code) : view.cards?.[code])))
  if (missingVisible) {
    // 只补「公共可见 + 本人手牌」的卡面：别人的手牌/牌组卡面若被顺带补进来，
    // 等于泄露「他手里有这张牌」。观察者过滤在建局快照（不传 options）里保持全量。
    const defs = embeddedCardDefs(state, state.campaign?.id, { observerSeat: observer })
    if (!slim) {
      // cards 是派生展示表（见 replay.js 的 DERIVED_KEYS，不进重放指纹），旧存档与中途加入的卡
      // 在这里自愈。A1′：入参 state 可能是四席位共享的隔离副本，视图侧 copy-on-write 只更新
      // 本视图的 cards，绝不回写入参（视图生成期间权威 state 必须保持不变）。
      view.cards = { ...(view.cards || {}), ...structuredClone(defs) }
    } else {
      // 公共表只来自 mod.staticTables：公共新增进 cardsPatch（大厅合并后重发一次静态表），
      // 只有本人手牌/牌库/压牌里的卡面进 privateCards，只发给这个观察者。
      const privateZones = new Set(scopedChoiceCards)
      const own = (state.investigators || []).find(inv => inv.seat === observer)
      if (own) for (const code of [...(own.hand || []), ...(own.deck || []), ...(own.beneath || [])]) if (code) privateZones.add(code)
      if (own) for (const cards of Object.values(state.scenarioFlags?.mechanics?.beneath?.[own.seat] || {})) for (const code of cards) privateZones.add(code)
      const patch = {}
      const privateCards = {}
      for (const [code, def] of Object.entries(defs)) {
        const known = publicCards ? publicCards[code] : undefined
        // 与全量视图保持一致：全量会把 defs 整体覆盖进 view.cards，因此公共表里内容不同的也要更新。
        if (known && JSON.stringify(known) === JSON.stringify(def)) continue
        if (!known && privateZones.has(code)) privateCards[code] = def
        else patch[code] = def
      }
      if (Object.keys(patch).length) view.cardsPatch = patch
      if (Object.keys(privateCards).length) view.privateCards = privateCards
    }
  }
  // 旧存档的 cards 快照可能缺少后来新增的展示字段（例如 04006 的 allySlotsForNonUnique），
  // 前端据此画不出受限盟友槽。可见卡按当前条目补一次；A1′：只补本视图（copy-on-write），
  // 不回写共享副本或权威状态。2026-10-26 起该字段由 restrictedSlots（slot:ally, unique:false）派生，
  // 与 card-defs 的展示派生同一口径。
  for (const code of visibleCodes) {
    const nonUniqueSlots = code
      ? (registeredEntry(code)?.restrictedSlots || [])
        .filter(spec => spec && spec.slot === 'ally' && spec.unique === false)
        .reduce((sum, spec) => sum + Math.max(1, Number(spec.count) || 1), 0) || null
      : null
    if (!nonUniqueSlots) continue
    if (!slim) {
      if (!view.cards?.[code] || view.cards[code].allySlotsForNonUnique === nonUniqueSlots) continue
      view.cards[code] = { ...view.cards[code], allySlotsForNonUnique: nonUniqueSlots }
    } else {
      const known = publicCards ? publicCards[code] : null
      if (!known) continue
      const base = view.cardsPatch?.[code] || known
      if (base.allySlotsForNonUnique === nonUniqueSlots) continue
      ;(view.cardsPatch ||= {})[code] = { ...base, allySlotsForNonUnique: nonUniqueSlots }
    }
  }
  if (state.sharedPlayCards?.length) view.sharedPlayCards = state.sharedPlayCards.map(card => pick(card, ['id', 'code', 'ownerSeat']))
  view.encounterDeck = []
  view.encounterDeckSize = state.encounterDeck.length
  const encounterTop = state.encounterDeck.at(-1)
  if (encounterTop && state.investigators.some(inv => !inv.defeated && !inv.resigned
    && inv.assets.some(asset => !asset.facedown && registeredEntry(asset.code)?.assetRule?.revealEncounterTop
      && !assetTextBlanked(asset, inv) && !assetTextBlankedExceptForced(asset)))) {
    view.encounterTop = { ...(state.cards?.[encounterTop] || ALL_CARDS[encounterTop]), code: encounterTop }
  }
  view.cultistDeck = []
  view.cultistDeckSize = state.cultistDeck.length
  // A private test can still cause another investigator to take damage or
  // answer a mandatory effect. Keep that recipient's own decision visible.
  const responder = choiceSeats(choice).includes(observer)
  const privateTask = choice?.kind === 'mechanic' && choice.source?.operation === 'tdcTask'
  view.pendingChoice = choice && ((!privateTest && !privateTask) || responder) ? {
    ...pick(choice, ['id', 'kind', 'seat', 'seats', 'prompt', 'canSkip', 'min', 'max', 'payment', 'autoOptionId', 'autoTriggerOptionId', 'cardCode'], copyField),
    source: typeof choice.source === 'string' ? choice.source : pick(choice.source || {}, [
      'id', 'code', 'label', 'name', 'type',
      ...(choice.kind === 'mechanic' ? ['operation', 'stage', 'min', 'max', 'selectedCount'] : []),
      // 补给选购要区分序幕与补给点：两处的清单和点数不同，前端据此列出完整卡面。
      ...(choice.kind === 'pickSupplies' ? ['context'] : []),
    ], copyField),
    // cardCode 只下发给该选择的应答者（非应答者 options 为空），供界面显示候选卡面；
    // 它不包含牌库顺序等隐藏信息，且卡名此前已通过 label 公开给应答者。
    // uiKey：2026-10-27「如同手牌」通道统一原语给出的牌桌挂载键（hunch:/beneath:/asset:<id>），
    // 界面据此把选项挂回直觉区/下方/宿主支援，点牌即打出（与 legalMoves 的 move.uiKey 同协议）。
    options: responder ? choiceOptionsFor(choice, observer).map(option => pick(option, [
      'id', 'label', 'cardCode', 'uiKey', 'reactionSourceCode',
      ...(choice.kind === 'mechanic' ? ['token', 'keyColor', 'selected'] : []),
      // 序章故事调查员：额外放行公开印刷卡面身份（职业、职业名、副标题、四维、生命/理智），
      // 选人界面据此画出卡面。这些字段只放宽给 storyInvestigator 的应答座位，其他 kind
      // 仍只保留 id/label/cardCode/uiKey，避免把无关选择里的内部数据顺带带出。
      ...(choice.kind === 'storyInvestigator' ? ['klass', 'classLabel', 'subtitle', 'stats', 'health', 'sanity'] : []),
    ], copyField)) : [],
  } : null
  // state.legalMoves is cached for the primary seat; simultaneous seats compute their own list.
  view.legalMoves = observer == null || !actingSeats(state).includes(observer) ? []
    : observer === decisionSeat(state) ? structuredClone(state.legalMoves || []) : legalMoves(state, observer)
  if (observer != null) {
    const codes = new Set(reactionChoices(view).map(item => item.code).filter(Boolean))
    // Use already-visible faces so a switch never exposes a hidden location or another seat's cards.
    const visible = [view.acts?.[view.actIndex], view.agendas?.[view.agendaIndex], view.encounterTop,
      ...view.locations.filter(location => location.revealed), ...view.enemies, ...(view.storyAssets || []),
      ...view.investigators.flatMap(inv => inv.threat || []), ...attachments.act, ...attachments.agenda]
    for (const card of visible.flatMap(card => [card, ...(card?.attachments || [])])) {
      if (card?.facedown) continue
      const code = card?.originalCode || card?.code || (typeof card === 'string' ? card : null)
      if (!code) continue
      const entry = registeredEntry(code)
      // Scripted abilities may be implemented in chapter behavior rather than as descriptors.
      if (entry?.explicitReactionPrompt || entry?.abilities.some(ability => ['free', 'reaction'].includes(ability.kind))
          || (entry?.implemented && /(?:^|\n)\s*\[(?:fast|free|reaction)\]/i.test(ALL_CARDS[code]?.text || ''))) codes.add(code)
    }
    if (codes.size) view.reactionPromptCodes = [...codes]
  }
  if (view.mechanics?.tdc && state.investigators[observer]) {
    view.mechanics.tdc.targets = Object.fromEntries(state.enemies.filter(enemy => enemy.partOf).map(enemy => [
      enemy.id, Object.fromEntries(['fight', 'evade'].map(action => [action,
        validateMove(state, observer, { action, enemyId: enemy.id })])),
    ]))
  }
  if (state.deckMode === 'draft' && observer != null) {
    const own = view.campaign?.investigators?.[observer] || Object.values(view.campaign?.parts || {}).map(part => part.investigators?.[observer]).find(Boolean)
    if (own?.draftMode) view.draftDeckStatus = draftDeckStatus(own)
  }
  // 关间升级：牌组里换不掉的卡与原因，由服务端用同一套升级规则算好再投影给本人。
  // 升级界面据此把不可替换的卡置灰并显示原因；前端不复制升级判定（ARCHITECTURE §4 第 2 条）。
  const purchaseMoves = view.legalMoves.filter(move => move.action === 'hubPurchase')
  if (observer != null && purchaseMoves.length && state.campaign?.investigators?.[observer]) {
    const record = upgradeRecord(state.campaign.investigators[observer])
    const context = cardPoolContext(state)
    const legalByAdded = new Map()
    for (const move of purchaseMoves) {
      if (!legalByAdded.has(move.added)) legalByAdded.set(move.added, new Set())
      legalByAdded.get(move.added).add(move.removed)
    }
    const blocked = {}
    for (const [added, knownLegal] of legalByAdded) {
      const list = replacementBlockers(record, added, state.campaign.records, context, knownLegal)
      if (list.length) blocked[added] = list
    }
    if (Object.keys(blocked).length) view.upgradeBlocked = blocked
  }
  // 牌桌只显示场景/密谋区行动；敌人与地点绑定的条件行动只用于 AI 计划（describeState）。
  // 同一份提示同时供「剧本行动」与「已用行动」使用，避免重复枚举 behavior.actions。
  const actionHints = observer == null ? [] : scriptActionHints(state, observer)
  view.scriptActions = actionHints.filter(hint => ['act', 'agenda'].includes(hint.scriptCard))
  // 能力上限的公开投影：每张支援的每条「每回合/每场游戏…」能力是否已经用掉。
  // 场上支援对所有座位可见，因此上限账本也按座位全量下发；它只回答「还能不能用」，
  // 不重复 legalMoves 的费用/目标/时机判定。牌桌据此给卡面加「已用」角标。
  view.abilityUsage = Object.fromEntries(state.investigators
    .map(inv => [inv.seat, abilityUsage(state, inv)])
    .filter(([, list]) => list.length))
  // 已经用掉的「每场游戏一次」卡面行动：内容层在提示上打 used 标记（reason 给 AI 与牌桌共用）。
  // 这里只投影地点绑定的条目——挂在幕/密谋上的已用行动已经在 scriptActions 里带 reason 显示。
  view.usedActions = actionHints.filter(hint => hint.used && !hint.scriptCard)
    .map(hint => ({ label: hint.label, reason: hint.reason }))
  return view
}

export function viewEvents(events, observerSeat = null) {
  return events.filter(event => event.privateSeat == null || event.privateSeat === observerSeat).map(event => {
    const copy = structuredClone(event)
    if (copy.tableState) copy.tableState = projectTableState(copy.tableState, observerSeat)
    if (copy.presentation?.tableState) copy.presentation.tableState = projectTableState(copy.presentation.tableState, observerSeat)
    if (copy.type === 'move' && copy.seat !== observerSeat && copy.move?.action === 'choose') {
      return { ...pick(copy, ['seq', 'type', 'seat']), move: { action: 'choose' } }
    }
    return copy
  })
}

// P1.4：会话级公共静态表。只含公共卡面与调查员定义（与所有人本来就拿到的展示表内容一致），
// 不含任何席位的私有信息；返回独立副本，供大厅长期缓存、合并 cardsPatch，且不回写权威状态。
export function staticTables(state) {
  return {
    // 公共缓存的基础表由目录生成。途中读档或回档后，缓存也与私有卡区无关。
    cards: structuredClone(state._scenarioCardTable
      ? allCardDefs({ runtimeOnly: true, campaignId: state.campaign?.id }) : state.cards || {}),
    investigatorDefs: structuredClone(state.investigatorDefs || {}),
  }
}
