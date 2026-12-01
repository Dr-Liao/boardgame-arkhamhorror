// Shared by initial construction and upgrades. Content supplies declarative
// rules; clients may supply only card codes, never rules or costs.
// 第 127 轮：敦威治调查员集合与黛西的「命运」限制改由 web/ui-cards.js 声明。
//
// 性能（2026-10-24 P1 热点修复）：构筑规则校验在 legalMoves / 升级界面里是热路径——
// 旧实现对每次 deckRules() 都 structuredClone，而 validateDeckRules 会在「每张牌 × 每个替换候选」
// 的循环里反复调用它；profile 显示一次升级枚举能把它调用上百万次（structuredClone 占 60%+ CPU）。
// 现在：
//   - deckRules 按调查员对象身份缓存（registerDeckRules 时 epoch 失效），返回冻结对象共享读取；
//   - 规则上的正则/未知键检查、卡面上的 text 特征与 printed uses、调查员特质小写表都用 WeakMap 缓存；
//   - validateDeckRules 一次取出排除式规则，避免每张牌重新构建。
// 语义不变：缓存键含调查员对象身份与 epoch，卡牌仍按传入 cards 映射逐次读取。
import { UI_CARDS } from './ui-cards.js'
import { t } from './i18n.js'

const extensions = new Map()
const cardExtensions = new Map()
export function registerDeckCardRule(code, rule) {
  if (rule?.singletonByName != null && typeof rule.singletonByName !== 'boolean') throw new TypeError('Invalid singleton deck restriction')
  if (rule?.minimumTypes && Object.entries(rule.minimumTypes).some(([type, count]) => !['asset', 'event', 'skill'].includes(type) || !Number.isSafeInteger(count) || count < 1)) throw new TypeError('Invalid minimum card-type count')
  if (rule) cardExtensions.set(code, freezeDeep(structuredClone(rule)))
  else cardExtensions.delete(code)
}
let rulesEpoch = 0
const rulesCache = new WeakMap() // investigator object -> { epoch, rules }
export function registerDeckRules(investigatorCode, rules) {
  if (!Number.isSafeInteger(rules.size) || rules.size < 1 || !Array.isArray(rules.options)) throw new Error(t('misc.deckRules.invalid'))
  for (const option of rules.options) {
    if (option.limit != null && (!Number.isSafeInteger(option.limit) || option.limit < 0)) throw new Error(t('misc.deckRules.limit'))
    if (option.level && (!Number.isSafeInteger(option.level.min ?? 0) || !Number.isSafeInteger(option.level.max ?? 5) || (option.level.min ?? 0) < 0 || (option.level.max ?? 5) < (option.level.min ?? 0))) throw new Error(t('misc.deckRules.levelRange'))
  }
  extensions.set(investigatorCode, structuredClone(rules))
  rulesEpoch++ // 新规则注册后让所有缓存失效（WeakMap 条目靠 epoch 比对淘汰）
}
function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value)) freezeDeep(value[key])
  }
  return value
}
export function deckRules(investigator, codes = [], cards = {}) {
  if (codes.length) {
    const additions = codes.map(code => cards[code]?.deckConstruction || cardExtensions.get(code)).filter(Boolean)
    if (additions.length) {
      const base = deckRules(investigator)
      return { ...base, size: base.size + additions.reduce((sum, rule) => sum + (rule.sizeBonus || 0), 0),
        singletonByName: base.singletonByName || additions.some(rule => rule.singletonByName === true),
        minimumTypes: Object.fromEntries([...new Set(additions.flatMap(rule => Object.keys(rule.minimumTypes || {})))].map(type => [type, Math.max(...additions.map(rule => rule.minimumTypes?.[type] || 0))])),
        options: [...base.options, ...additions.flatMap(rule => rule.options || [])] }
    }
  }
  const cached = rulesCache.get(investigator)
  if (cached && cached.epoch === rulesEpoch) return cached.rules
  const { dunwichInvestigators, noFortuneInvestigator } = UI_CARDS.deckRules
  const dunwich = dunwichInvestigators.includes(investigator.code)
  const options = dunwich ? [
    { factions: [investigator.klass, 'neutral'], level: { min: 0, max: 5 } },
    { level: { min: 0, max: 0 }, limit: 5,
      ...(investigator.code === noFortuneInvestigator ? { not: { traits: ['Fortune'] } } : {}) },
  ] : structuredClone(investigator.deckOptions || [])
  const rules = freezeDeep({
    size: investigator.deckRequirements?.size,
    options,
    signatureCards: structuredClone(investigator.deckRequirements?.signatureCards || []),
    random: structuredClone(investigator.deckRequirements?.random || []),
    ...(extensions.get(investigator.code) || {}),
  })
  rulesCache.set(investigator, { epoch: rulesEpoch, rules })
  return rules
}
const lower = value => String(value).toLowerCase().replace(/\.$/, '')
// 构筑标签：使用（充能）、治疗恐惧、法术，以及印刷的谈判行动。
// 卡表用 tag + text（正则）描述「带有『治愈……恐惧』字样的卡牌」这类构筑选项。
const KNOWN_DECK_TAGS = Object.freeze(['uc', 'hh', 'st', 'pa', 'fa'])
const HEALS_HORROR = /heals? .*horror|治愈[^。\n]*恐惧|治癒[^。\n]*恐懼/i
const SPELL_TEXT = /\[\[spell\]\]/i
const FIREARM_TEXT = /\[\[firearm\]\]/i
const PRINTED_PARLEY = /(?:^|\r?\n)\s*(?:\[[a-z]+\]\s*)*(?:<b>)?parley(?:<\/b>)?[.:]/i
const PRINTED_USES = /Uses\s*\([^)]*?\b([A-Za-z]+)\s*\)/gi

// 卡面派生信息缓存：构筑校验只读卡牌的 text/traits/uses，按卡牌对象身份缓存。
const cardInfoCache = new WeakMap()
function cardInfo(card) {
  const cached = cardInfoCache.get(card)
  if (cached) return cached
  const texts = [card.text, card.textZh, card.textEn].filter(Boolean).map(text => String(text))
  const traits = (card.traits || []).map(lower)
  const printedUses = [
    card.usesType,
    ...(Array.isArray(card.uses) ? card.uses : []),
    ...texts.flatMap(text => [...text.matchAll(PRINTED_USES)].map(match => match[1])),
  ].filter(Boolean).map(lower)
  const info = {
    texts,
    traits,
    printedUses,
    deckTags: Array.isArray(card.deckTags) ? card.deckTags.map(lower) : [],
    factions: card.factions || [card.klass, card.klass2, card.klass3].filter(Boolean),
    healsHorror: texts.some(text => HEALS_HORROR.test(text)),
    isSpell: traits.includes('spell') || texts.some(text => SPELL_TEXT.test(text)),
    firearmText: texts.some(text => FIREARM_TEXT.test(text)),
    parley: texts.some(text => PRINTED_PARLEY.test(text)),
  }
  cardInfoCache.set(card, info)
  return info
}

const investigatorInfoCache = new WeakMap()
function investigatorTraits(investigator) {
  const cached = investigatorInfoCache.get(investigator)
  if (cached) return cached
  const traits = (investigator.traits || []).map(lower)
  investigatorInfoCache.set(investigator, traits)
  return traits
}

const KNOWN_RULE_KEYS = new Set(['factions', 'faction', 'level', 'types', 'traits', 'trait', 'uses', 'tag',
  'atleast', 'error', 'limit', 'not', 'codes', 'investigatorTraits', 'text',
  // P6（食梦者）：第五循环的卡表用 `faction_select` 表示「副职业可选范围」、用 `type`
  // （单数）表示「只有事件/技能」。两者都翻成同一条允许项（factions + types），
  // 让 `limit` 的副职业配额（10 张）继续由 validateDeckRules 的容量分配统一执行；
  // `name` 是展示用标签，不参与匹配。`option_select` 由牌组容量校验统一选定一项。
  'faction_select', 'option_select', 'type', 'name', 'id'])
// 规则对象（来自冻结的构筑规则，或临时的优惠 match 对象）上的正则/未知键检查缓存。
const ruleInfoCache = new WeakMap()
function ruleInfo(rule) {
  const cached = ruleInfoCache.get(rule)
  if (cached) return cached
  const info = { known: Object.keys(rule).every(key => KNOWN_RULE_KEYS.has(key)), patterns: null, parleyHeading: false }
  if (rule.text?.length) {
    const sources = Array.isArray(rule.text) ? rule.text : [rule.text]
    info.parleyHeading = sources.includes('<b>Parley\\.<\\/b>')
    info.patterns = sources
      .map(source => { try { return new RegExp(source, 'i') } catch { return null } })
      .filter(Boolean)
  }
  ruleInfoCache.set(rule, info)
  return info
}

// 排除式规则（`not: true`）的匹配体：从冻结规则里预先拆出，validateDeckRules 每张牌直接复用。
const exclusionRulesCache = new WeakMap()
function exclusionRulesOf(rules) {
  const cached = exclusionRulesCache.get(rules)
  if (cached) return cached
  const rest = rules.options
    .filter(rule => rule.not === true)
    .map(rule => { const { not, ...body } = rule; return freezeDeep(body) })
  exclusionRulesCache.set(rules, rest)
  return rest
}
// 「额外限制：无等级 1-5 的[[武器]]卡牌」这类 `not: true` 规则是**排除项**，不是允许项：
// 其余字段命中即整张牌不能进牌组（与 `not: {…}` 的否定式允许项互不冲突）。
export function optionExcluded(investigator, card) {
  if (!meetsCardTraitRestriction(investigator, card)) return true
  for (const rest of exclusionRulesOf(deckRules(investigator))) {
    if (matchesCardRule(card, rest, investigator)) return true
  }
  return false
}

function meetsCardTraitRestriction(investigator, card) {
  const required = card.restrictions?.trait
  return !Array.isArray(required) || !required.length
    || required.some(trait => investigatorTraits(investigator).includes(lower(trait)))
}
export function matchesCardRule(card, rule, investigator) {
  if (investigator.code === UI_CARDS.deckRules.noFortuneInvestigator
    && (card.traits || []).some(trait => lower(trait) === 'fortune')) return false
  const info = ruleInfo(rule)
  if (!info.known) return false
  // 「牌组张数选择」这类选项不是卡牌许可：它在构筑时由 deckRules.size 表达，这里不匹配任何卡。
  if (rule.deck_size_select) return false
  if (rule.option_select) return rule.option_select.some(option => matchesCardRule(card, option, investigator))
  if (rule.not && typeof rule.not === 'object' && matchesCardRule(card, rule.not, investigator)) return false
  const cardValues = cardInfo(card)
  if (info.patterns) {
    const printedParley = info.parleyHeading && cardValues.parley && rule.tag?.map(lower).includes('pa')
    if (!printedParley && !info.patterns.some(pattern => cardValues.texts.some(text => pattern.test(text)))) return false
  }
  const allowed = [rule.factions, rule.faction, rule.faction_select].find(factions => factions?.length)
  if (allowed?.length && !allowed.some(faction => cardValues.factions.includes(faction))) return false
  const allowedTypes = rule.types || rule.type
  if (allowedTypes?.length && !allowedTypes.includes(card.type)) return false
  if (rule.types?.length && !rule.types.includes(card.type)) return false
  if (rule.codes?.length && !rule.codes.includes(card.code)) return false
  const requiredTraits = rule.traits || rule.trait
  if (requiredTraits?.length && !requiredTraits.some(trait => cardValues.traits.includes(lower(trait)))) return false
  if (rule.uses?.length && !rule.uses.map(lower).some(use => cardValues.printedUses.includes(use))) return false
  if (rule.tag?.length) {
    const tags = rule.tag.map(lower)
    if (tags.some(tag => !KNOWN_DECK_TAGS.includes(tag) && !cardValues.deckTags.includes(tag))) return false
    if (tags.includes('uc') && !cardValues.printedUses.some(use => ['charge', 'charges'].includes(use))) return false
    if (tags.includes('hh') && !cardValues.healsHorror) return false
    if (tags.includes('st') && !cardValues.isSpell) return false
    if (tags.includes('fa') && !cardValues.deckTags.includes('fa') && !cardValues.firearmText) return false
    if (tags.includes('pa') && !cardValues.parley) return false
  }
  if (rule.investigatorTraits?.length
    && !rule.investigatorTraits.some(trait => investigatorTraits(investigator).includes(lower(trait)))) return false
  const xp = card.xp || 0
  if (rule.level && (xp < (rule.level.min || 0) || xp > (rule.level.max ?? 5))) return false
  if (card.requiredInvestigatorTraits?.length
    && !card.requiredInvestigatorTraits.some(trait => investigatorTraits(investigator).includes(lower(trait)))) return false
  return true
}
export function draftCardLimit(card) {
  if (deckCardLimit(card) === 0) return 0
  return card.exceptional || card.deckLimit === 1 || /Limit 1 per investigator/i.test(card.text || '') || /\u6bcf\u4f4d\u8c03\u67e5\u5458.*[\u4e001]\u5f20/.test(card.textZh || '') ? 1 : Infinity
}

export function deckCardLimit(card) {
  let limit = card.deckLimit ?? (card.myriad ? 3 : 2)
  // Only an explicit deck limit overrides the printed deck-size metadata.
  // “Per investigator” applies to the play area.
  if (/Limit 1 per deck/i.test(card.textEn || card.text || '')) limit = Math.min(limit, 1)
  return Number.isSafeInteger(limit) && limit > 0 ? (card.exceptional ? Math.min(1, limit) : limit) : 0
}
// Myriad（多重）的同名上限：跨卡号共享 3 张额度（06020/06021/06199/06245…；
// 06241–06243 三张「增强自我」各自 deckLimit 1，合计最多 3 张）。
// 与 src/engine/myriad.js 的 MYRIAD_LIMIT 同一口径；浏览器侧不能 import src/，故这里单独声明常量。
export const MYRIAD_TITLE_LIMIT = 3
// Trait-wide limits count all titles/levels together, including partial construction and upgrades.
export const TRAIT_DECK_LIMITS = Object.freeze([{ trait: 'Covenant', limit: 1 }])
export function validateTraitLimits(codes, cards, limits = TRAIT_DECK_LIMITS) {
  return limits.flatMap(({ trait, limit }) => {
    if (typeof trait !== 'string' || !Number.isSafeInteger(limit) || limit < 0) throw new TypeError(t('misc.deckRules.traitLimit'))
    const count = codes.filter(code => (cards[code]?.traits || []).some(value => lower(value) === lower(trait))).length
    return count > limit ? [t('misc.deck.traitLimit', { trait, limit, count })] : []
  })
}
// 构筑界面「2/3」读数：按标题汇总牌组里的 Myriad 卡份数（无 Myriad 卡时返回空数组）。
export function myriadUsage(codes, cards) {
  const byTitle = new Map()
  for (const code of codes || []) {
    const card = typeof cards === 'function' ? cards(code) : cards?.[code]
    if (!card?.myriad) continue
    const title = card.name || card.code
    const entry = byTitle.get(title) || { name: title, count: 0, limit: MYRIAD_TITLE_LIMIT }
    entry.count += 1
    byTitle.set(title, entry)
  }
  return [...byTitle.values()]
}
// 地球边缘 P5：陈丽丽的演武选择在构筑校验里镜像（数据在 web/ui-cards.js#deckRules.eoteDisciplineSelection）。
const EOTE_DISCIPLINE_SELECTION = UI_CARDS.deckRules.eoteDisciplineSelection || {}

// 副职阶选择（Secondary Class / Class Choice）的通用判定：
// 卡面 deckOptions 用 `faction_select` 声明可选范围；相同范围的选项组代表「需要选定 N 个职阶」
// （卡森 N=1、查理 N=2）。牌组里命中该选项组的卡牌只能来自这 N 个职阶。
export function factionSelectGroups(investigator) {
  const groups = new Map()
  for (const rule of deckRules(investigator).options) {
    const allowed = rule.faction_select
    if (!Array.isArray(allowed) || !allowed.length || rule.not === true) continue
    const key = [...allowed].map(lower).sort().join('|')
    if (!groups.has(key)) groups.set(key, { key, allowed: [...new Set(allowed.map(lower))], rules: [] })
    groups.get(key).rules.push(rule)
  }
  return [...groups.values()]
}
function cardFactions(card) {
  return [...new Set([...(card.factions || []), card.klass, card.klass2, card.klass3]
    .filter(Boolean).map(lower))]
}
export function matchesFixedDeckOption(card, investigator) {
  return deckRules(investigator).options.some(rule => !rule.faction_select?.length && rule.not !== true
    && rule.limit == null && matchesCardRule(card, rule, investigator))
}

export function factionSelectErrors(investigator, cards) {
  const errors = []
  for (const group of factionSelectGroups(investigator)) {
    const required = cards
      .filter(card => group.rules.some(rule => matchesCardRule(card, rule, investigator)) && !matchesFixedDeckOption(card, investigator))
      .map(card => cardFactions(card).filter(faction => group.allowed.includes(faction)))
    function fits(choices) {
      const uncovered = required.find(factions => !factions.some(faction => choices.includes(faction)))
      if (!uncovered) return true
      return choices.length < group.rules.length && uncovered.some(faction => fits([...choices, faction]))
    }
    if (!fits([])) {
      errors.push(t('misc.deck.factionSelect', { count: group.rules.length }))
    }
  }
  return errors
}
export function validateDeckRules(investigator, codes, cards, { partial = false, disciplines = undefined, xp = 0, draftMode = false, cardCopyLimit } = {}) {
  const rules = deckRules(investigator, codes, cards)
  const errors = validateTraitLimits(codes, cards)
  {
    const selection = EOTE_DISCIPLINE_SELECTION[investigator?.code]
    if (selection && disciplines !== undefined) {
      const chosen = Array.isArray(disciplines) ? disciplines : []
      if (!chosen.length || chosen.length > selection.codes.length) errors.push(t('misc.deck.eoteDisciplineCount', { max: selection.codes.length }))
      if (new Set(chosen).size !== chosen.length) errors.push(t('misc.deck.eoteDisciplineDuplicate'))
      if (chosen.some(code => !selection.codes.includes(code))) errors.push(t('misc.deck.eoteDisciplineIllegal'))
      const earnedXp = Math.max(0, Number.isSafeInteger(xp) ? xp : 0)
      const allowed = Math.min(selection.codes.length, 1 + Math.floor(earnedXp / selection.perXp))
      if (chosen.length > allowed) errors.push(t('misc.deck.eoteDisciplineXp', { allowed }))
    }
  }
  if (!partial) for (const [type, minimum] of Object.entries(rules.minimumTypes || {})) {
    const label = { asset: t('misc.cardType.asset'), event: t('misc.cardType.event'), skill: t('misc.cardType.skill') }[type]
    if (codes.filter(code => cards[code]?.type === type && !cards[code]?.subtype).length < minimum) errors.push(t('misc.deck.minimumType', { minimum, type: label }))
  }
  const ordinary = codes.map(code => cards[code]).filter(card => card && !card.signatureFor && !card.subtype && !card.story)
  for (const code of codes) if (!cards[code]) errors.push(t('misc.deck.unknownCard', { code }))
  // 排除式构筑限制（`not: true`）：命中的卡不能进牌组，且不受其它允许项豁免。
  const exclusionRules = exclusionRulesOf(rules)
  for (const card of ordinary) {
    if (!meetsCardTraitRestriction(investigator, card) || exclusionRules.some(rest => matchesCardRule(card, rest, investigator))) {
      errors.push(t('misc.deck.excluded', { name: card.name || card.code }))
    }
  }
  const counted = ordinary.filter(card => !card.permanent && !card.ignoreDeckLimit)
  if ((!partial && counted.length !== rules.size) || counted.length > rules.size) errors.push(t('misc.deck.size', { size: rules.size, count: counted.length }))
  const copyLimit = card => cardCopyLimit?.(card.code) ?? (draftMode ? draftCardLimit(card) : deckCardLimit(card))
  // 每张卡各自的 deck_limit（例：06241–06243 三张「增强自我」各限 1 张）。
  const countsByCode = new Map()
  for (const card of ordinary) countsByCode.set(card.code, (countsByCode.get(card.code) || 0) + 1)
  for (const [code, count] of countsByCode) {
    const card = ordinary.find(item => item.code === code)
    const limit = copyLimit(card)
    if (count > limit) errors.push(t('misc.deck.overLimit', { name: card.name || code, limit }))
  }
  const names = new Map()
  for (const card of ordinary) {
    const group = names.get(card.name || card.code) || []
    group.push(card); names.set(card.name || card.code, group)
  }
  // 同名总张数：Myriad 卡按「同名至多 3 张」跨卡号共享额度；其余卡沿用组内最严 deck_limit。
  for (const [name, group] of names) {
    const myriad = group.some(card => card.myriad === true)
    const limit = rules.singletonByName ? 1
      : myriad && !draftMode ? MYRIAD_TITLE_LIMIT : Math.min(...group.map(copyLimit))
    if (group.length > limit) {
      errors.push(myriad
        ? t('misc.deck.myriadLimit', { name, limit })
        : t('misc.deck.overLimit', { name, limit }))
    }
  }
  const optionSets = rules.options.some(rule => rule.option_select?.length) ? rules.options.reduce((sets, rule) =>
    rule.option_select?.length ? sets.flatMap(options => rule.option_select.map(choice => [...options, choice]))
      : sets.map(options => [...options, rule]), [[]]) : [rules.options]
  const restrictions = optionSets.map(options => restrictedCards(ordinary, options, investigator))
    .reduce((best, next) => next.length < best.length ? next : best)
  for (const card of restrictions) errors.push(t('misc.deck.restriction', { name: card.name || card.code }))
  for (const rule of partial ? [] : rules.options.filter(option => option.atleast)) {
    const requiredFactions = rule.atleast.factions
    const minimum = rule.atleast.min
    if (!Number.isSafeInteger(requiredFactions) || requiredFactions < 1 || !Number.isSafeInteger(minimum) || minimum < 1) {
      errors.push(t('misc.deck.atleastInvalid'))
      continue
    }
    const allowedFactions = rule.factions || rule.faction || []
    const counts = new Map(allowedFactions.map(faction => [faction, 0]))
    for (const card of ordinary) {
      const factions = card.factions || [card.klass, card.klass2, card.klass3].filter(Boolean)
      for (const faction of new Set(factions)) if (counts.has(faction)) counts.set(faction, counts.get(faction) + 1)
    }
    if ([...counts.values()].filter(count => count >= minimum).length < requiredFactions) {
      errors.push(rule.error || t('misc.deck.atleast', { factions: requiredFactions, minimum }))
    }
  }
  if (!partial) errors.push(...factionSelectErrors(investigator, ordinary))
  return { errors, size: rules.size, count: counted.length, permanent: ordinary.length - counted.length }
}

function restrictedCards(ordinary, options, investigator) {
  // Capacity matching prevents one card from consuming both a primary option
  // and a limited splash allowance; augmentation makes this order independent.
  const limited = ordinary.filter(card => !options.some(rule => rule.limit == null && matchesCardRule(card, rule, investigator)))
  const slots = options.flatMap((rule, index) => rule.limit == null ? [] : Array.from({ length: Math.min(limited.length, rule.limit) }, () => index))
  const owners = slots.map(() => -1)
  function assign(cardIndex, seen) {
    for (let slot = 0; slot < slots.length; slot++) {
      if (seen.has(slot) || !matchesCardRule(limited[cardIndex], options[slots[slot]], investigator)) continue
      seen.add(slot)
      if (owners[slot] < 0 || assign(owners[slot], seen)) { owners[slot] = cardIndex; return true }
    }
    return false
  }
  return limited.filter((card, index) => !assign(index, new Set()))
}

// ---------------------------------------------------------------------------
// 卡牌范围（开局「游戏高级设置」的 cardPoolScope）
// ---------------------------------------------------------------------------
// 全部（all）：不限制卡牌来源。
// 渐进式（progressive）：只允许当前循环及更早循环的卡牌，超过当前循环的卡牌
// 不能选人、不能构筑、也不能在关间升级。循环按卡号前两位识别（01 核心包、
// 02 敦威治遗产、03 卡尔克萨之路、04 失落的时代……），与官方产品循环一致。
// 浏览器与服务器共用这份纯规则：新战役必须登记循环，否则渐进式视为不限制。
export const CARD_POOL_SCOPES = Object.freeze(['all', 'progressive'])
// 2026-10-26 临时取消卡牌范围限制：所有战役都按「全部」处理，渐进式不再按循环过滤卡牌，
// 界面也不显示「卡牌范围」选项。当前发布版手动牌组的许可校验还有误伤（见
// src/deck/deckbuilding.js 的开放池许可），先把卡牌来源限制整体放开；待那份修复
// 合入后，把本常量改回 true 即恢复限制——过滤逻辑、高级设置入口与
// tests/game-settings.test.mjs / tests/hall-setup.browser.mjs 的对应断言都会一起回来。
export const CARD_POOL_RESTRICTION_ENABLED = false
// getter：取到时按当前语言求值（不能在这里直接 t()，那会在导入时固定成 zh-CN）。
export const CARD_POOL_SCOPE_LABELS = Object.freeze({
  get all() { return t('misc.cardPool.all') },
  get progressive() { return t('misc.cardPool.progressive') },
})
export const CAMPAIGN_CYCLES = Object.freeze({
  nightOfTheZealot: 1,
  theDunwichLegacy: 2,
  thePathToCarcosa: 3,
  theForgottenAge: 4,
  theCircleUndone: 5,
  // P10（M5 发布）：食梦者 06 段是第六循环，已注册进生产组合根并在大厅可启动。
  theDreamEaters: 6,
  // P8（M5 发布）：印斯茅斯暗潮 07 段是第七循环，已注册进生产组合根并在大厅可启动。
  theInnsmouthConspiracy: 7,
  // P7（战役层）：地球边缘 08 段是第八循环，已注册进生产组合根并在大厅可启动。
  edgeOfTheEarth: 8,
  // P7（八循环 M3 战役）：绯红密钥 09 段是第九循环，已注册进生产组合根并在大厅可启动。
  theScarletKeys: 9,
  // P7（九循环 M3 战役）：铁杉谷盛宴 10 段是第十循环，已注册进生产组合根并在大厅可启动。
  theFeastOfHemlockVale: 10,
  theDrownedCity: 11,
  // 第二季：2026 核心盒战役《灰烬同袍会》（12）与《血之子》（13）。
  brethrenOfAsh: 12,
  childrenOfBlood: 13,
  // 批次 2：重返战役沿用被重返战役的循环编号（渐进牌池与基础战役同口径解锁；
  // 50xxx–52xxx 重返玩家卡段号超出 1–11，按「未知循环不限制」处理）。
  returnToNightOfTheZealot: 1,
  returnToTheDunwichLegacy: 2,
  returnToThePathToCarcosa: 3,
  // 批次 2：独立支线与调查员挑战没有循环归属，按最新循环开放全部已发布牌池。
  curseOfTheRougarou: 11,
  carnevaleOfHorrors: 11,
  murderAtTheExcelsiorHotel: 11,
  readOrDie: 11,
  allOrNothing: 11,
  badBlood: 11,
  byTheBook: 11,
  theBlobThatAteEverything: 11,
  theLabyrinthsOfLunacy: 11,
  guardiansOfTheAbyss: 11,
  warOfTheOuterGods: 11,
  laidToRest: 11,
  enthrallingEncore: 11,
  redTideRising: 11,
  relicsOfThePast: 11,
  machinationsThroughTime: 11,
})
export function normalizeCardPoolScope(scope) {
  return CARD_POOL_SCOPES.includes(scope) ? scope : 'all'
}
export function campaignCycle(campaignId) {
  return CAMPAIGN_CYCLES[campaignId] ?? null
}
export function cardCycle(code) {
  const match = /^(\d{2})\d{3}[a-z]?$/.exec(String(code ?? ''))
  const cycle = match ? Number(match[1]) : 0
  return cycle >= 1 && cycle <= 12 ? cycle : null
}
export function cardAllowedByScope(code, scope, currentCycle) {
  if (!CARD_POOL_RESTRICTION_ENABLED) return true
  if (normalizeCardPoolScope(scope) !== 'progressive' || !currentCycle) return true
  const cycle = cardCycle(code)
  return cycle == null || cycle <= currentCycle
}

export function upgradeQuote(added, removed, { discounts = [] } = {}) {
  const printed = (added.xp || 0) * (added.exceptional ? 2 : 1)
  const credit = removed && added.name === removed.name && (added.xp || 0) > (removed.xp || 0)
    ? (removed.xp || 0) * (removed.exceptional ? 2 : 1) : 0
  const base = Math.max(1, printed - credit)
  const discount = discounts.filter(rule => matchesCardRule(added, rule.match || {}, {})).reduce((sum, rule) => sum + rule.amount, 0)
  return { cost: Math.max(0, base - discount), printed, credit, discount,
    explanation: t('misc.upgrade.quote', { printed, credit }) + (discount ? t('misc.upgrade.discount', { discount }) : '') }
}
