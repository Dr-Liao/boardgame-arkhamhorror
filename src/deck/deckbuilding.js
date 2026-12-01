import { TDC_INVESTIGATOR_CODES } from '../../content/packs/tdcInvestigators/manifest.js'
import { TDC_PLAYER_BUILDABLE_CODES, TDC_PLAYER_RESEARCHED_CODES } from '../../content/packs/tdcPlayer/manifest.js'
import { deckRules, matchesCardRule, matchesFixedDeckOption, deckCardLimit, validateDeckRules, optionExcluded } from './deck-rules.js'
import { TSK_BONUS_XP } from '../../content/campaigns/theScarletKeys/investigator-data.js'
import { starterPlayerCards } from './starter-packs.js'
import { CORE2026_PLAYER_CARD_CODES } from './core2026-packs.js'
import { COLLECTOR_CODE } from '../../content/campaigns/brethrenOfAsh/shared.js'

import { returnBuildableCards, returnResearchUpgrades } from './return-packs.js'
import { alternateBuildFor, alternateInvestigatorFamily, investigatorBackExperience, investigatorDeckDefinition } from './alternate-investigator-build.js'
// 诡镇奇谈：卡牌版（Arkham Horror LCG）· 牌组构筑引擎
//
// Phase 2 · 完整构筑规则：
//   - deck_options：职业 + 等级区间（含副职业 splash，见 cards-data.js 的 deckOptions 数组）；
//   - deck_requirements：牌库大小 30 + 专属签名卡/专属弱点 + 随机基础弱点；
//   - deck_limit：卡牌张数上限（非唯一卡默认 2，唯一/特例卡 1）。
//
// 卡牌数据来自 cards-data.js，效果编码来自 card-effects.js。
// 仅运行时白名单中的玩家卡可构筑；效果条目或技能图标不代表规则验收。
// 本引擎只读数据、可复现（种子随机），供 engine.js 调用。

import { PLAYER_CARDS, ALL_CARDS, INVESTIGATORS } from '../cards/cards-data.js'
import { traitLabel } from '../cards/trait-labels.js'
import { legacyEntry, implementation } from '../cards/card-implementation.js'
import { eoteInvestigatorBuildRules } from '../../content/campaigns/edgeOfTheEarth/investigator-data.js'
import { PHASE5_MIGRATED_CODES } from '../cards/card-abilities.js'
import { abilityShim, modifiersFor, registeredEntry } from '../engine/ability.js'
import { validateMyriadLimit } from '../engine/myriad.js'
import { playedEffect } from '../engine/lifecycle.js'
import { brandedSpellOptions } from './branded-spell.js'
import {
  CORE_INVESTIGATOR_CODES, SIMPLIFIED_PLAYER_CARD_CODES, PLAYER_CARD_CODES, CORE_UPGRADE_CODES,
  PLAYABLE_INVESTIGATOR_CODES,
  SELECTABLE_INVESTIGATOR_CODES,
  SIGNATURE_CARD_CODES_BY_INVESTIGATOR, BASIC_WEAKNESS_CODES, ALL_BASIC_WEAKNESS_CODES,
  TFA_PLAYER_BUILDABLE_CODES,
  TCU_PLAYER_BUILDABLE_CODES,
  TDE_PLAYER_BUILDABLE_CODES,
  TIC_PLAYER_BUILDABLE_CODES,
  EOTE_PLAYER_BUILDABLE_CODES,
  TSK_PLAYER_BUILDABLE_CODES,
  FHV_PLAYER_BUILDABLE_CODES,
  FHV_PLAYER_RESEARCHED_CODES,
  canSelectInvestigator, isCardAvailable,
} from './availability.js'

const DECK_SIZE_DEFAULT = 30
const PLAYER_TYPES = new Set(['asset', 'event', 'skill'])
const PLAYER_CODE_SET = new Set(PLAYER_CARD_CODES)
// P10（M5 全量开放）：05 循环已验收的玩家卡进入开放玩家池（默认池 + 83 张可入牌组的 05 卡）。
// 05314/05317 是绑定卡的场外副本（deckLimit=0，不在牌组里），只作为已验收目录卡存在，不进构筑池。
// 默认池 PLAYER_CARD_CODES 保持原语义（核心 + 可选扩展包），00–04 循环的自动牌组产出不变；
// 「开放玩家池」只用于已开放战役的起始牌组与调查员的构筑界面。
const TCU_DECK_CARD_CODES = Object.freeze(TCU_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
// P7（M2 食梦者）：06 段 83 张可构筑玩家卡进入开放玩家池（基础弱点与绑定副本不进）。
// 默认池 PLAYER_CARD_CODES 不变：00–04 循环的自动牌组产出保持基线。
const TDE_DECK_CARD_CODES = Object.freeze(TDE_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
// M2（失落的时代）：四循环玩家卡早已逐卡验收，但此前只接进「04 记录的关间升级池」，
// 漏了开放玩家池——构筑界面的扩展包筛选项因此看不到 04 卡，04 战役的起始牌组
// （corePlayerPool 的 campaignDeckbuildingCodes 与 expandedPlayablePool 取交集）也拿不到。
// 这里与 TCU/TDE/TIC/EOTE/TSK 同一口径补齐：默认池 PLAYER_CARD_CODES 仍不变。
const TFA_DECK_CARD_CODES = Object.freeze(TFA_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
// P6（M2 地球边缘）：111 张可构筑玩家卡进入开放玩家池（4 张基础弱点不进）。
// 默认池 PLAYER_CARD_CODES 不变：既有循环自动牌组产出保持基线。
const EOTE_DECK_CARD_CODES = Object.freeze(EOTE_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
// P6（M2 绯红密钥）：103 张可构筑玩家卡进入开放玩家池（5 张基础弱点不进）。
// 默认池 PLAYER_CARD_CODES 不变：既有循环自动牌组产出保持基线。
const TSK_DECK_CARD_CODES = Object.freeze(TSK_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
// P6（M2 铁杉谷盛宴）：102 张可构筑玩家卡进入开放玩家池（4 张基础弱点/11 张绑定依赖/3 张 Research 不进）。
// 默认池 PLAYER_CARD_CODES 不变：既有循环自动牌组产出保持基线。
const FHV_DECK_CARD_CODES = Object.freeze(FHV_PLAYER_BUILDABLE_CODES.filter(code => {
  const card = ALL_CARDS[code]
  return Boolean(card) && cardLimit(card) > 0
}))
export const EXPANDED_PLAYER_CARD_CODES = Object.freeze([
  ...PLAYER_CARD_CODES, ...TFA_DECK_CARD_CODES, ...TCU_DECK_CARD_CODES, ...TDE_DECK_CARD_CODES,
  ...TIC_PLAYER_BUILDABLE_CODES, ...EOTE_DECK_CARD_CODES, ...TSK_DECK_CARD_CODES, ...FHV_DECK_CARD_CODES,
  ...TDC_PLAYER_BUILDABLE_CODES, ...starterPlayerCards, ...CORE2026_PLAYER_CARD_CODES, ...returnBuildableCards,
])
// 关间升级候选/普通卡判定 = 全部已开放玩家卡 + 核心包仅升级卡（`CORE_UPGRADE_CODES`）。
// 与 `web/deck-rules.js` 的 `cardPoolScope` 口径一致：跨循环可见性由开局设置
// （全部 / 渐进式）在 `filterCardCodes(context)` 一层统一收窄，不再按调查员所属循环硬编码。
export const UPGRADE_PLAYER_CARD_CODES = Object.freeze([...new Set([
  ...EXPANDED_PLAYER_CARD_CODES, ...CORE_UPGRADE_CODES, ...FHV_PLAYER_RESEARCHED_CODES, ...TDC_PLAYER_RESEARCHED_CODES,
  ...returnResearchUpgrades,
])])
export const DRAFT_PLAYER_CARD_CODES = UPGRADE_PLAYER_CARD_CODES
const EXPANDED_PLAYER_CODE_SET = new Set(EXPANDED_PLAYER_CARD_CODES)
// Phase 5 机械迁移的卡号：评分口径对这些卡改用能力层读点（其余卡保持旧口径）。
const PHASE5_MIGRATED = PHASE5_MIGRATED_CODES

export { CORE_INVESTIGATOR_CODES, PLAYABLE_INVESTIGATOR_CODES }

// ---------------------------------------------------------------------------
// 可用性判定
// ---------------------------------------------------------------------------

// 该卡是否满足调查员的 deck_options（阵营 + 等级区间）。
// 「额外限制：无等级 1-5 的[[武器]]卡牌」这类排除项先否决，再看是否命中某个允许项。
export function matchesDeckOptions(invDef, card, codes = []) {
  if (optionExcluded(invDef, card)) return false
  return deckRules(invDef, codes, ALL_CARDS).options.some(rule => rule.not !== true && matchesCardRule(card, rule, invDef))
}

// 仅简化模式许可且有明确效果条目的卡牌；不使用技能图标隐式放行。
// 「有行为实现」的判定收敛到 src/cards/card-implementation.js（描述子 / 旧 DSL / 卡面数据三条通道）。
export function isPlayable(card) {
  return !!card && card.dataStatus !== 'quarantined' && isCardAvailable(card.code)
    && implementation(card.code).implemented
}

// 无效的张数元数据不能使构筑绕过数量限制。
export function cardLimit(card) {
  return deckCardLimit(card)
}

function validateInvestigator(invDef) {
  if (!canSelectInvestigator(invDef?.code) || !INVESTIGATORS[invDef.code] || invDef.type !== 'investigator'
    || invDef.dataStatus === 'quarantined' || INVESTIGATORS[invDef.code].dataStatus === 'quarantined') {
    throw new Error('调查员未获运行时许可、已隔离或定义缺失：' + (invDef?.code ?? '未知'))
  }
  const req = invDef.deckRequirements
  const signatures = SIGNATURE_CARD_CODES_BY_INVESTIGATOR[invDef.code]
  if (!req || (!Number.isSafeInteger(req.size) || req.size < 1 || req.size !== INVESTIGATORS[invDef.code].deckRequirements.size) || !Array.isArray(req.signatureCards)
    || req.signatureCards.length !== signatures.length
    || signatures.some((code) => !req.signatureCards.includes(code))
    || !Array.isArray(req.random) || ![1, 2].includes(req.random.length)
    || req.random.some(rule => rule?.target !== 'subtype' || rule?.value !== 'basicweakness')
    || !Array.isArray(invDef.deckOptions) || !invDef.deckOptions.length
    || JSON.stringify(invDef.deckOptions) !== JSON.stringify(INVESTIGATORS[invDef.code].deckOptions)) {
    throw new Error('调查员构筑依赖不完整或不受支持：' + invDef.code)
  }
}

function xpBudget(options) {
  const budget = options.xpBudget ?? 0
  if (!Number.isSafeInteger(budget) || budget < 0) throw new Error('XP 预算必须为非负整数')
  return budget
}

function cardDefinitionIn(set, code) {
  const card = ALL_CARDS[code]
  if (!set.has(code) || !Object.hasOwn(PLAYER_CARDS, code) || !card || card.code !== code) {
    throw new Error('玩家卡依赖缺失或未获许可：' + code)
  }
  if (!PLAYER_TYPES.has(card.type) || card.subtype === 'weakness' || card.subtype === 'basicweakness' || card.signatureFor) {
    throw new Error('玩家卡类型或签名归属不合法：' + code)
  }
  if (!isPlayable(card)) throw new Error('玩家卡效果依赖缺失：' + code)
  if (!Number.isSafeInteger(card.xp ?? 0) || (card.xp ?? 0) < 0 || cardLimit(card) === 0) {
    throw new Error('玩家卡等级或张数定义不合法：' + code)
  }
  return card
}

function playerCardDefinition(code) {
  return cardDefinitionIn(PLAYER_CODE_SET, code)
}

function expandedPlayerCardDefinition(code) {
  return cardDefinitionIn(EXPANDED_PLAYER_CODE_SET, code)
}

// 本次构筑实际放行的卡号集合：显式传 playerPool 时是开放玩家池（含 05 循环等已验收卡），
// 否则是默认池。许可判定必须与「本局实际允许的池」一致——如果拿默认池的 PLAYER_CODE_SET
// 判许可，TCU 战役里自动牌组能用的 05 卡会在手动牌组里被误报「未获运行时许可」。
function allowedPlayerCodeSet(options) {
  return options.playerPool !== undefined ? EXPANDED_PLAYER_CODE_SET : PLAYER_CODE_SET
}

function allowedPlayerPool(options) {
  const provided = options.playerPool !== undefined
  const source = provided ? options.playerPool : PLAYER_CARD_CODES
  const allowed = allowedPlayerCodeSet(options)
  if (!Array.isArray(source)) throw new Error('playerPool 必须为玩家卡数组')
  const codes = source.map((card) => typeof card === 'string' ? card : card?.code)
  if (codes.some((code) => typeof code !== 'string')) throw new Error('playerPool 包含无效卡牌编号')
  return [...new Set(codes)].filter((code) => allowed.has(code)).map((code) => cardDefinitionIn(allowed, code))
}

function emptyDeck(errors) {
  return { deck: [], playerCards: [], signatureCards: [], signatureWeaknesses: [], basicWeaknesses: [], errors }
}

// ---------------------------------------------------------------------------
// 打分（与调查员属性契合度，沿用 Phase 0/1 的定向构筑思路）
// ---------------------------------------------------------------------------

function skillRank(invDef) {
  const top = ['willpower', 'intellect', 'combat', 'agility']
    .slice()
    .sort((a, b) => (invDef[b] || 0) - (invDef[a] || 0))
  return (sk) => top.indexOf(sk)
}

// 单条效果的「技能权重」：{ skills: {combat:1.5, ...}, flat: 1.2 }
function effectWeights(effect) {
  const w = { skills: {}, flat: 0 }
  if (!effect) return w
  const boost = (sk, v) => { w.skills[sk] = (w.skills[sk] || 0) + v }
  switch (effect.type) {
    case 'fight': boost(effect.skill || 'combat', 2); break
    case 'investigate': boost('intellect', 2); break
    case 'evade': boost('agility', 1.5); break
    case 'dealDamage': boost('combat', 1.2); break
    case 'discoverClue': boost('intellect', 1.2); break
    case 'gainResource': w.flat += 1.4; break
    case 'draw': w.flat += 1.4; break
    case 'heal': w.flat += 1.2; break
    case 'gainAction': w.flat += 2.0; break
    case 'skillTest': boost(effect.skill, 1.5); break
    case 'chooseOne':
      for (const opt of (effect.options || [])) {
        const sub = effectWeights(opt.effect)
        for (const [sk, v] of Object.entries(sub.skills)) boost(sk, v)
        w.flat += sub.flat
      }
      break
    default: break
  }
  return w
}

export function scoreCard(card, invDef) {
  let s = 0
  const rank = skillRank(invDef)
  const boost = (sk, v) => { s += v * (4 - rank(sk)) }

  const eff = legacyEntry(card.code)
  // Phase 5：自动构筑的评分口径必须与迁移前一致（牌组会被写进对局存档）。
  // 因此只对「Phase 5 机械迁移」的卡改用新读点——把搬走的数据原样计回分数；
  // 更早手写描述子的卡保持历史口径（它们的 abilities/played 数据历来不参与评分）。
  const migrated = PHASE5_MIGRATED.has(card.code)

  // Phase 5（5b-6d）：被动数据体可能已在能力层条目上（过渡方案），评分口径不变。
  const passive = eff?.passive || registeredEntry(card.code)?.passive || null
  if (passive) {
    const p = passive
    if (p.stats) for (const [sk, v] of Object.entries(p.stats)) boost(sk, v * 2.5)
    if (p.fightDamage) boost('combat', p.fightDamage * 1.5)
    if (p.healthBonus) s += 2.0
    if (p.sanityBonus) s += 1.5
    if (p.handSizeBonus) s += 1.2
  } else if (migrated) {
    // 迁移后 passive.stats 写成声明式修正；按同一折算系数计分。
    for (const modifier of modifiersFor(card.code)) {
      if (modifier.condition || typeof modifier.amount !== 'number') continue
      if (typeof modifier.target !== 'string' || !modifier.target.startsWith('skill:')) continue
      const skill = modifier.target === 'skill:*' ? 'wild' : modifier.target.slice('skill:'.length)
      boost(skill, modifier.amount * 2.5)
    }
  }

  // 主动能力：旧 DSL 的 abilities，加上迁移后从描述子折叠回来的同一份形状。
  const abilities = [...(eff?.abilities || []), ...(migrated ? abilityShim(card.code) : [])]
  if (abilities.length) {
    for (const ab of abilities) {
      const w = effectWeights(ab.effect)
      for (const [sk, v] of Object.entries(w.skills)) boost(sk, v)
      s += w.flat
    }
  }

  // 事件卡打出效果：迁移后改由 lifecycle 读点提供（数据原样）。
  const played = migrated ? playedEffect(card.code) : (eff ? eff.event : null)
  if (played) {
    const w = effectWeights(played)
    for (const [sk, v] of Object.entries(w.skills)) boost(sk, v)
    s += w.flat
  }

  // Phase 5（5b-7）：天赋档位搬到能力层后评分口径不变（旧 DSL 优先、条目回落）。
  const freeTriggers = eff?.freeTriggers || registeredEntry(card.code)?.freeTriggers || []
  if (freeTriggers.length) {
    for (const ft of freeTriggers) boost(ft.skill, 1.2)
  }

  if (card.icons) {
    for (const [sk, v] of Object.entries(card.icons)) {
      if (sk === 'wild') s += v * 1.5
      else boost(sk, v)
    }
  }
  return s
}

// ---------------------------------------------------------------------------
// 牌组构筑
// ---------------------------------------------------------------------------

// options: { seat, seed, playerPool?, basicWeaknessPool?, xpBudget? }
// playerPool 只能收窄许可池（卡定义或编号数组）；XP 预算默认 0。
// deck 为洗好的 30 张玩家卡 + 签名卡 + 专属弱点 + 随机基础弱点。
// 第 5 步 P6：直觉牌库（乔·戴蒙德）要求牌组至少含 N 张[[洞察]]事件——自动构筑会先放够配额。
function hunchRequirement(invDef) {
  const rule = registeredEntry(invDef?.code)?.investigator?.hunchDeck || null
  if (!rule || typeof rule.trait !== 'string' || !Number.isSafeInteger(rule.size)) return null
  const required = Array.isArray(rule.requiredCodes) ? rule.requiredCodes.length : 0
  return { trait: rule.trait, size: rule.size, required: Math.max(0, rule.size - required) }
}

function isTraitCard(card, trait) {
  return (card?.traits || []).some(item => String(item).toLowerCase() === String(trait).toLowerCase())
}


// P5：副职阶选择的自动构筑口径——同一 `faction_select` 选项组按卡池份数选出前 N 个职阶，
// 之后只允许命中该组选项的卡来自这些职阶；手动牌组合法性由 web/deck-rules.js 校验。
export function factionSelectPlan(invDef, pool) {
  const plan = {}
  const groups = new Map()
  for (const rule of deckRules(invDef).options) {
    const allowed = rule.faction_select
    if (!Array.isArray(allowed) || !allowed.length || rule.not === true) continue
    const key = [...allowed].map(value => String(value).toLowerCase()).sort().join('|')
    if (!groups.has(key)) groups.set(key, { key, allowed: [...new Set(allowed.map(value => String(value).toLowerCase()))], rules: [] })
    groups.get(key).rules.push(rule)
  }
  for (const group of groups.values()) {
    const counts = new Map(group.allowed.map(faction => [faction, 0]))
    for (const card of pool) {
      if (!group.rules.some(rule => matchesCardRule(card, rule, invDef))) continue
      for (const faction of new Set([...(card.factions || []), card.klass, card.klass2, card.klass3]
        .filter(Boolean).map(value => String(value).toLowerCase()))) {
        if (counts.has(faction)) counts.set(faction, counts.get(faction) + 1)
      }
    }
    plan[group.key] = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, group.rules.length).map(([faction]) => faction)
  }
  return plan
}
function classChoiceBlocked(invDef, card, plan) {
  const groups = new Map()
  for (const rule of deckRules(invDef).options) {
    const allowed = rule.faction_select
    if (!Array.isArray(allowed) || !allowed.length || rule.not === true) continue
    const key = [...allowed].map(value => String(value).toLowerCase()).sort().join('|')
    if (!groups.has(key)) groups.set(key, { key, allowed: allowed.map(value => String(value).toLowerCase()), rules: [] })
    groups.get(key).rules.push(rule)
  }
  for (const group of groups.values()) {
    if (!group.rules.some(rule => matchesCardRule(card, rule, invDef))) continue
    if (matchesFixedDeckOption(card, invDef)) continue
    const chosen = plan[group.key] || []
    const factions = [...new Set([...(card.factions || []), card.klass, card.klass2, card.klass3]
      .filter(Boolean).map(value => String(value).toLowerCase()))]
    if (!factions.some(faction => group.allowed.includes(faction) && chosen.includes(faction))) return true
  }
  return false
}
// 批次 4：Subject 5U-21 的特殊构筑（50 张；五职业各≥7；中立任意等级；其余 0 级）。
// 通用自动构筑按评分填充，无法保证职业下限，故单独构造合法清单。
function buildSubjectPlayerCards(scored, size) {
  const deck = []
  const used = new Map()
  const uniqueUsed = new Set()
  const canAdd = card => {
    const count = used.get(card.code) || 0
    if (count >= cardLimit(card)) return false
    if (card.unique && uniqueUsed.has(card.code)) return false
    return true
  }
  const add = card => {
    used.set(card.code, (used.get(card.code) || 0) + 1)
    if (card.unique) uniqueUsed.add(card.code)
    deck.push(card.code)
  }
  const classes = ['guardian', 'seeker', 'rogue', 'mystic', 'survivor']
  for (const klass of classes) {
    let needed = 7
    for (const { card } of scored) {
      if (needed <= 0 || deck.length >= size) break
      if (String(card.klass || '').toLowerCase() !== klass) continue
      if ((card.xp || 0) !== 0 || !canAdd(card)) continue
      add(card)
      needed -= 1
    }
    if (needed > 0) throw new Error(`Subject 5U-21 牌池不足：${klass} 至少需要 7 张 0 级卡`)
  }
  // 余下 15 张：优先中立 0 级，再任意职业 0 级；等级上限仍为 0。
  for (const { card } of scored) {
    if (deck.length >= size) break
    if ((card.xp || 0) !== 0 || !canAdd(card)) continue
    add(card)
  }
  return deck
}

export function buildDeck(invDef, options = {}) {
  validateInvestigator(invDef)
  const build = alternateBuildFor(invDef.code, options.investigatorBuild)
  const backXp = investigatorBackExperience({ code: invDef.code, investigatorBuild: build })
  invDef = investigatorDeckDefinition(invDef, build)
  const size = deckRules(invDef).size
  const budget = xpBudget(options) + (Number(TSK_BONUS_XP[invDef?.code]) || 0) + backXp
  const rng = mulberry32(hashSeed((options.seed || 'deck') + ':' + invDef.code + ':' + (options.seat ?? 0)))
  // 批次 4：Subject 5U-21 的 deckOptions 含 atleast（五职业各≥7）规则，通用 matchesDeckOptions
  // 只认普通 faction 规则，会把职业卡全部滤掉；这里按卡面口径单独筛池。
  if (registeredEntry(invDef.code)?.investigator?.specialDeckbuilding === 'subject5u21') {
    const classes = new Set(['guardian', 'seeker', 'rogue', 'mystic', 'survivor'])
    const licensed = allowedPlayerPool(options)
    const subjectPool = licensed.filter(card => {
      if (card.permanent) return false
      if ((card.xp ?? 0) > budget) return false
      return (card.factions || [card.klass, card.klass2, card.klass3].filter(Boolean))
        .some(faction => String(faction).toLowerCase() === 'neutral')
        || classes.has(String(card.klass || '').toLowerCase())
    })
    const scored = subjectPool.map(card => ({ card, score: scoreCard(card, invDef) + (rng() * 0.6 - 0.3) }))
    scored.sort((a, b) => b.score - a.score)
    const subjectDeck = buildSubjectPlayerCards(scored, size)
    const sig = signatureAndWeaknesses(invDef, rng, options)
    const full = [...subjectDeck, ...sig.signatureCards, ...sig.signatureWeaknesses, ...sig.basicWeaknesses]
    return {
      deck: shuffle(full, rng),
      playerCards: subjectDeck,
      ...(budget ? { startingExperienceSpent: 0 } : {}),
      ...sig,
    }
  }
  const basePool = allowedPlayerPool(options).filter((c) => matchesDeckOptions(invDef, c))
  const classPlan = factionSelectPlan(invDef, basePool)
  const pool = basePool.filter(card => !classChoiceBlocked(invDef, card, classPlan))
  const scored = pool.map((c) => ({ card: c, score: scoreCard(c, invDef) + (rng() * 0.6 - 0.3) }))
  scored.sort((a, b) => b.score - a.score)

  const hunch = hunchRequirement(invDef)
  const deck = []
  let spentXp = 0
  // 直觉牌库的定额先放：只要洞察事件，避免自动构筑把配额定缺。
  // 0 XP 开局只能放等级 0 的卡（升级后才可能换成更高等级的洞察事件）。
  if (hunch) {
    let added = 0
    for (const { card } of scored) {
      if (added >= hunch.required) break
      if (card.type !== 'event' || !isTraitCard(card, hunch.trait)) continue
      const xpCost = (card.xp ?? 0) * (card.exceptional ? 2 : 1)
      if (xpCost && xpCost > budget - spentXp) continue
      const add = Math.min(cardLimit(card), hunch.required - added, size - deck.length)
      for (let k = 0; k < add; k++) {
        if (validateDeckRules(invDef, [...deck, card.code], ALL_CARDS, { partial: true }).errors.length) break
        deck.push(card.code)
        added++
        spentXp += xpCost
      }
    }
  }
  for (const { card } of scored) {
    if (deck.length >= size) break
    const cost = (card.xp ?? 0) * (card.exceptional ? 2 : 1)
    const affordable = cost ? Math.floor((budget - spentXp) / cost) : size
    const add = Math.min(cardLimit(card), size - deck.length, affordable)
    for (let k = 0; k < add; k++) {
      if (validateDeckRules(invDef, [...deck, card.code], ALL_CARDS, { partial: true }).errors.length) break
      deck.push(card.code); spentXp += cost
    }
  }
  if (deck.length !== size) throw new Error('许可卡池与 XP 预算不足以构筑 ' + size + ' 张玩家卡，当前 ' + deck.length + ' 张')
  if (hunch) {
    const insights = deck.filter(code => isTraitCard(ALL_CARDS[code], hunch.trait) && ALL_CARDS[code]?.type === 'event')
    if (insights.length < hunch.required) {
      throw new Error(`许可卡池不足以构筑直觉牌库：需要 ${hunch.required} 张[[${traitLabel(hunch.trait)}]]事件，当前 ${insights.length} 张`)
    }
  }

  if (options.deferBasicWeakness) {
    const { errors } = validateDeckRules(invDef, deck, ALL_CARDS)
    if (errors.length) throw new Error(errors.join('；'))
  }
  const sig = signatureAndWeaknesses(invDef, rng, options)
  const full = [...deck, ...sig.signatureCards, ...sig.signatureWeaknesses, ...sig.basicWeaknesses]
  return {
    deck: shuffle(full, rng),
    playerCards: deck,
    ...(Object.keys(classPlan).length ? { classChoices: classPlan } : {}),
    ...(backXp || options.xpBudget ? { startingExperienceSpent: spentXp } : {}),
    ...sig,
  }
}

// 抽取专属签名卡 / 专属弱点 / 随机基础弱点（自动构筑与手动构筑共用）。
function signaturePrinting(invDef, primary) {
  if (!TDC_INVESTIGATOR_CODES.includes(invDef.code)) return primary
  const alternatives = Object.keys(invDef.deckRequirements.card?.[primary] || {})
  return alternatives.find(code => ALL_CARDS[code]?.pack === invDef.pack) || primary
}

export function signatureAndWeaknesses(invDef, rng, options = {}) {
  const signatureCards = []
  const signatureWeaknesses = []
  const alternate = alternateBuildFor(invDef.code, options.investigatorBuild)
  const family = alternateInvestigatorFamily(invDef.code)
  // 地球边缘 P5：陈丽丽的演武不是「印刷签名主卡」，而是构筑期选择的双面永久资产；
  // 每张演武强制配 1 张命运重担（08015 印刷 4 份，数量随已选演武数变化）。
  const eoteBuild = eoteInvestigatorBuildRules(invDef?.code)
  if (eoteBuild) {
    const chosen = options.disciplines === undefined ? [eoteBuild.startingDiscipline] : options.disciplines
    if (!Array.isArray(chosen) || !chosen.length || chosen.length > eoteBuild.disciplineSets.length) {
      throw new Error('演武选择必须是 1–' + eoteBuild.disciplineSets.length + ' 张卡号数组')
    }
    const earnedXp = Math.max(0, Number.isSafeInteger(options.xp) ? options.xp : 0)
    const allowedDisciplines = Math.min(eoteBuild.disciplineSets.length, 1 + Math.floor(earnedXp / (eoteBuild.xpPerDiscipline || 15)))
    if (chosen.length > allowedDisciplines) throw new Error('演武数量超过经验允许：最多 ' + allowedDisciplines + ' 张')
    if (new Set(chosen).size !== chosen.length) throw new Error('演武选择不能重复')
    for (const code of chosen) {
      if (!eoteBuild.disciplineCodes.includes(code)) throw new Error('非法演武卡号：' + code)
      if (!implementation(code).implemented) throw new Error('演武尚未实现：' + code)
      signatureCards.push(code)
    }
    const burden = eoteBuild.burdenCode
    const burdenDef = ALL_CARDS[burden]
    const burdenCount = chosen.length
    if (burdenDef.quantity != null && burdenCount > burdenDef.quantity) throw new Error('命运重担数量超过印刷份数')
    signatureWeaknesses.push(...Array(burdenCount).fill(burden))
  }
  const normal = deckRules(invDef).signatureCards.map(primary => signaturePrinting(invDef, primary))
  // 批次 4：always = 该调查员必带附加签名；仅当正面是平行版本或背面选择平行版本时生效。
  // 核心原版正面（未选平行构筑）仍走原签名套件，避免把平行专属必带卡塞进核心牌组。
  const alternatePrint = Boolean(family
    && (family.alternates.includes(invDef.code) || family.alternates.includes(alternate?.back)))
  const always = alternatePrint ? (family?.always || []) : []
  const backCode = alternate?.back ?? invDef.code
  const advancedPrintings = family
    ? (family.alternates?.includes(backCode) ? family.advancedFor(backCode) : [...(family.advanced || [])])
    : []
  const printings = alternate?.signatures === 'advanced' ? [...new Set([...always, ...advancedPrintings])]
    : alternate?.signatures === 'both' ? [...new Set([...normal, ...always, ...advancedPrintings])]
    : [...new Set([...normal, ...always])]
  for (const code of [...printings, ...(alternate?.directives || [])]) {
    if (eoteBuild && code === eoteBuild.burdenCode) continue
    const def = ALL_CARDS[code]
    if (!def || def.code !== code
      || !implementation(code).implemented
      || !Array.isArray(def.signatureFor)
      || !def.signatureFor.some(owner => [family?.original, ...(family?.alternates || []), invDef.code]
        .filter(Boolean).includes(owner))) {
      throw new Error('签名卡或专属弱点依赖缺失/不合法：' + code)
    }
    const quantity = Number.isSafeInteger(def.quantity) && def.quantity > 0 ? def.quantity : 1
    if (def.subtype === 'weakness') signatureWeaknesses.push(...Array(quantity).fill(code))
    else if (PLAYER_TYPES.has(def.type) && !def.subtype) signatureCards.push(...Array(quantity).fill(code))
    else throw new Error('签名卡或专属弱点类型不合法：' + code)
  }


  const basicWeaknesses = options.deferBasicWeakness ? [] : drawBasicWeaknesses(invDef, rng, options.basicWeaknessPool)
  return { signatureCards, signatureWeaknesses, basicWeaknesses }
}

export function drawBasicWeaknesses(invDef, rng, basicPool = BASIC_WEAKNESS_CODES) {
  if (!Array.isArray(basicPool) || !basicPool.length) throw new Error('基础弱点依赖缺失：候选池不能为空')
  for (const code of basicPool) {
    const def = ALL_CARDS[code]
    // P8：TCU 的 05042《高塔·XVI》是**资产**型基础弱点（占塔罗槽），构筑规则允许它作为
    // 随机基础弱点候选；旧校验只认 treachery/enemy，会把整包合法候选判成非法。
    const weaknessTypeOk = ['treachery', 'enemy'].includes(def?.type) || PLAYER_TYPES.has(def?.type)
    // P8：战役清单显式列入 basicWeaknessCodes 的卡（如 TSK 09124–09128）即获许可，
    // 即便它们因 dependencyOnly 不是构筑可选卡；候选池本身只由 core + 战役清单产生。
    const licensedByCampaignPool = implementation(code)?.implemented === true
    if (!ALL_BASIC_WEAKNESS_CODES.includes(code) || !def || def.code !== code || def.subtype !== 'basicweakness'
      || def.dataStatus === 'quarantined' || def.signatureFor || !weaknessTypeOk
      || (def.type !== 'enemy' && !isPlayable(def) && !licensedByCampaignPool)) {
      throw new Error('基础弱点依赖缺失或未获许可：' + code)
    }
  }
  const candidates = [...new Set(basicPool)]
  const requests = deckRules(invDef).random || []
  if (requests.some(rule => rule.target !== 'subtype' || rule.value !== 'basicweakness' || !Number.isSafeInteger(rule.count ?? 1) || (rule.count ?? 1) < 0)) throw new Error('未支持的随机构筑依赖')
  return requests.flatMap(rule => Array.from({ length: rule.count ?? 1 }, () => candidates[Math.floor(rng() * candidates.length)]))
}

// ---------------------------------------------------------------------------
// Phase 6 · 手动构筑（D5 选 B：玩家可选调查员 + 手动组卡，AI 自动）
// ---------------------------------------------------------------------------

// 用显式卡牌清单构筑牌库，并做完整校验。返回与 buildDeck 同形的结果，外加 errors 数组。
// cardCodes：30 张玩家卡（不含签名卡/弱点，这些会自动加入）。
export function buildDeckFromList(invDef, cardCodes, options = {}) {
  const errors = []
  let pool, budget, licensed, backXp
  try {
    validateInvestigator(invDef)
    const build = alternateBuildFor(invDef.code, options.investigatorBuild)
    backXp = investigatorBackExperience({ code: invDef.code, investigatorBuild: build })
    invDef = investigatorDeckDefinition(invDef, build)
    budget = xpBudget(options) + backXp
    pool = new Set(allowedPlayerPool(options).map((card) => card.code))
    licensed = allowedPlayerCodeSet(options)
  } catch (error) {
    return emptyDeck([error.message])
  }
  if (!Array.isArray(cardCodes)) return emptyDeck(['玩家卡清单必须为编号数组'])
  const codes = cardCodes.slice()
  const size = deckRules(invDef).size
  const rng = mulberry32(hashSeed((options.seed || 'deck') + ':' + invDef.code + ':' + (options.seat ?? 0)))
  const seen = new Map()
  for (const code of codes) {
    if (typeof code !== 'string') { errors.push('卡牌编号必须为字符串'); continue }
    seen.set(code, (seen.get(code) || 0) + 1)
  }

  const startingExperience = [...seen.keys()].reduce((total, code) =>
    total + (registeredEntry(code)?.campaignDeck?.startingExperience || 0), 0)
  budget += startingExperience

  let spentXp = 0
  for (const [code, n] of seen) {
    if (!Object.hasOwn(ALL_CARDS, code)) { errors.push('未知卡牌：' + code); continue }
    const card = ALL_CARDS[code]
    const name = card.nameZh || card.name || code
    if (card.signatureFor) { errors.push(name + ' 是签名卡或专属弱点，会自动加入'); continue }
    if (!PLAYER_TYPES.has(card.type) || card.subtype === 'weakness' || card.subtype === 'basicweakness') {
      errors.push(name + ' 不是可手动加入的普通玩家卡'); continue
    }
    const creationReward = registeredEntry(code)?.flags?.purchaseAtCreationOnly === true
    if (creationReward && !options.creationRewards?.includes(code)) {
      errors.push(name + ' 尚未在本玩家收藏中解锁')
      continue
    }
    if (!creationReward && (!licensed.has(code) || !isPlayable(card))) { errors.push(name + ' 未获运行时许可'); continue }
    if (!creationReward && !pool.has(code)) { errors.push(name + ' 不在 playerPool 白名单内'); continue }
    if (!matchesDeckOptions(invDef, card, codes)) { errors.push(name + ' 不符合构筑限制'); continue }
    const limit = options.cardCopyLimit?.(code) ?? cardLimit(card)
    if (n > limit) errors.push(name + ' 超过张数上限（' + limit + '）')
    spentXp += n * (card.xp ?? 0) * (card.exceptional ? 2 : 1)
  }
  errors.push(...validateDeckRules(invDef, codes, ALL_CARDS, { cardCopyLimit: options.cardCopyLimit }).errors)
  if (codes.some(code => registeredEntry(code)?.campaignDeck?.brandSpellOnPurchase) && !brandedSpellOptions(codes).length) {
    errors.push('牌组必须有一张可烙印的单张非签名法术支援')
  }
  // P5：陈丽丽的演武由 options.disciplines 选择并作为专属依赖自动加入，不进入 30 张玩家卡清单。
  // P7（食梦者 M2）：「多重」同名至多 3 张，走 P3 原语 deck.myriadLimit。
  // 浏览器侧 validateDeckRules 的同一口径也拦，这里保证 Node 侧（存档/导入/服务端）不可绕过。
  const myriad = validateMyriadLimit(codes, code => ALL_CARDS[code])
  for (const violation of myriad.violations) {
    errors.push(`「${violation.title}」超过多重同名上限：${violation.count} 张（最多 3 张）`)
  }
  // 第 5 步 P6：直觉牌库的定额（手动构筑同样要满足）。
  const hunch = hunchRequirement(invDef)
  if (hunch) {
    const insights = codes.filter(code => isTraitCard(ALL_CARDS[code], hunch.trait) && ALL_CARDS[code]?.type === 'event')
    if (insights.length < hunch.required) {
      errors.push(`牌组需要至少 ${hunch.required} 张[[${traitLabel(hunch.trait)}]]事件作为直觉牌库，当前 ${insights.length} 张`)
    }
  }
  if (spentXp > budget) errors.push('牌组需要 ' + spentXp + ' XP，超过预算 ' + budget + ' XP')


  let sig
  try {
    sig = signatureAndWeaknesses(invDef, rng, options)
  } catch (error) {
    errors.push(error.message)
  }
  if (errors.length) return emptyDeck(errors)
  const full = [...codes, ...sig.signatureCards, ...sig.signatureWeaknesses, ...sig.basicWeaknesses]
  return { deck: shuffle(full, rng), playerCards: codes, ...sig, errors,
    ...(startingExperience ? { startingExperience } : {}),
    ...(startingExperience || backXp || options.xpBudget ? { startingExperienceSpent: spentXp } : {}) }
}

// 固定的 Core 58 张简化模式玩家卡；缺少定义或效果时明确报错，不静默缩小。
export function corePlayablePool() {
  return SIMPLIFIED_PLAYER_CARD_CODES.map(playerCardDefinition)
}
export function playablePool() { return PLAYER_CARD_CODES.map(playerCardDefinition) }
// P10：开放玩家池 = 默认池 + 83 张 05 可入牌组的卡。自动构筑默认仍用 playablePool（旧循环产出不变），
// 只有 TCU 战役的起始牌组（engine corePlayerPool）与构筑界面（deckBuilderData）、'all' 范围手动提交用它。
export function expandedPlayablePool() { return EXPANDED_PLAYER_CARD_CODES.map(expandedPlayerCardDefinition) }

// 给前端「卡组构筑界面」的静态元数据（纯 JSON，经 catalog 下发）。
export function deckBuilderData() {
  const pool = expandedPlayablePool()
  const investigators = SELECTABLE_INVESTIGATOR_CODES.map((code) => {
    const inv = INVESTIGATORS[code]
    validateInvestigator(inv)
    const req = { ...inv.deckRequirements, ...deckRules(inv) }
    const variant = alternateInvestigatorFamily(code)
    const alternatePrint = Boolean(variant && variant.alternates.includes(code))
    const sigCodes = [...new Set([
      ...req.signatureCards.map(primary => signaturePrinting(inv, primary)),
      ...(alternatePrint ? variant.always : []),
    ])]
    const sigs = sigCodes.map((c) => {
      const d = ALL_CARDS[c]
      return {
        code: c,
        name: d ? (d.nameZh || d.name) : c,
        nameEn: d ? d.name : c,
        type: d ? d.type : null,
        subtype: d ? d.subtype : null,
      }
    })
    return {
      code: inv.code, name: inv.nameZh, nameEn: inv.name, klass: inv.klass,
      willpower: inv.willpower, intellect: inv.intellect, combat: inv.combat, agility: inv.agility,
      health: inv.health, sanity: inv.sanity,
      subname: inv.subnameZh || inv.subname || '',
      traits: inv.traitsZh || inv.traits || [],
      pack: inv.pack || 'core', packName: inv.packName || '',
      ...(variant ? { alternateBuild: {
        original: variant.original, alternate: variant.alternate, startingXp: code === variant.alternate ? variant.startingXp || 0 : 0,
        ...(code === variant.alternate && variant.startingXp ? {
          startingCards: pool.filter(card => card.xp > 0 && card.xp * (card.exceptional ? 2 : 1) <= variant.startingXp
            && matchesDeckOptions(inv, card)).map(card => card.code),
        } : {}),
        advanced: variant.advanced.map(id => ({ code: id, name: ALL_CARDS[id].nameZh || ALL_CARDS[id].name,
          subtype: ALL_CARDS[id].subtype || null })),
        directives: (code === variant.alternate ? variant.directives || [] : []).map(id =>
          ({ code: id, name: ALL_CARDS[id].subnameZh || ALL_CARDS[id].subname || ALL_CARDS[id].name })),
      } } : {}),
      abilityText: inv.textZh || inv.text || '',
      deckSize: deckRules(inv).size,
      rules: deckRules(inv),
      deckOptions: deckRules(inv).options,
      allowedCards: pool.filter(card => matchesDeckOptions(inv, card) && (card.xp || 0) === 0).map(card => card.code),
      signatureCards: sigs.filter((s) => !s.subtype || (s.subtype !== 'weakness' && s.subtype !== 'basicweakness')),
      signatureWeaknesses: sigs.filter((s) => s.subtype === 'weakness' || s.subtype === 'basicweakness'),
    }
  })

  // 这张卡表同时服务「起始牌组构筑」与「关间升级」两个界面：零经验构筑池里没有核心包升级卡
  // （`CORE_UPGRADE_CODES` 只能升级购入），但升级候选里会出现它们。元数据缺了 name/pack 时，
  // 前端 `card-filters.js` 只能把卡归到「未标注来源」，还会顶掉扩展包下拉的空白选项，
  // 所以元数据表 = 关间升级可用的全部玩家卡（`UPGRADE_PLAYER_CARD_CODES`）。
  const describeCard = c => ({
    code: c.code, name: c.nameZh, nameEn: c.name, klass: c.klass, type: c.type,
    pack: c.pack || null, campaignCode: c.campaignCode || null,
    cost: c.cost, xp: c.xp ?? 0, icons: c.icons || {}, slot: c.slot || null, slots: c.slots || [],
    traits: c.traits || [], traitsZh: c.traitsZh || [],
    ...(c.restrictions?.trait?.length ? { restrictions: { trait: [...c.restrictions.trait] } } : {}),
    ...(c.deckTags?.length ? { deckTags: [...c.deckTags] } : {}),
    textEn: c.text || '',
    text: c.textZh || c.text || '', flavor: c.flavorZh || c.flavor || '',
    subname: c.subnameZh || c.subname || '',
    permanent: !!c.permanent, ignoreDeckLimit: !!c.ignoreDeckLimit, factions: c.factions || [c.klass, c.klass2, c.klass3].filter(Boolean),
    deckLimit: cardLimit(c), unique: !!c.unique, exceptional: !!c.exceptional,
    // P7（食梦者 M2）：多重卡在构筑界面显示「同名 n/3」（见 web/hub.js 的 cardMeta）。
    myriad: c.myriad === true,
    ...(registeredEntry(c.code)?.deckConstruction ? { deckConstruction: registeredEntry(c.code).deckConstruction } : {}),
    ...(registeredEntry(c.code)?.campaignDeck?.startingExperience
      ? { startingExperience: registeredEntry(c.code).campaignDeck.startingExperience } : {}),
    ...(registeredEntry(c.code)?.flags?.purchaseAtCreationOnly
      ? { creationReward: true }
      : !EXPANDED_PLAYER_CODE_SET.has(c.code) ? { upgradeOnly: true } : {}),
    doubleSided: !!c.doubleSided, subtype: c.subtype || null,
  })

  const cardPool = UPGRADE_PLAYER_CARD_CODES.map(code => ALL_CARDS[code]).filter(Boolean).map(describeCard)
  const creationRewards = [describeCard(ALL_CARDS[COLLECTOR_CODE])]
  return { investigators, cardPool, creationRewards, size: DECK_SIZE_DEFAULT }
}

// ---------------------------------------------------------------------------
// 随机 / 洗牌（与 engine.js 保持同一实现，可复现）
// ---------------------------------------------------------------------------

export function hashSeed(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle(arr, rng) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
