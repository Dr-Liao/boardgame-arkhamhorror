// 「重返万象无终」九章的共享数据与行为派生助手。
//
// 设计口径（参照 content/campaigns/returnToThePathToCarcosa/scenario-utils.js）：
//   · 重返盒是基础《万象无终》的差异补丁，章节数据直接从基础章节派生，只声明重返差异；
//   · 遭遇组替换按参考实现 `orWhenReturnTo` / `whenReturnTo` 生成，所有组 ID 严格采用
//     `content/packs/returnCampaign/manifests.js` 同一套 camelCase 算法；
//   · 行为层用 `withReturnToBehavior` 复用基础章节的完整规则，并统一接入通用塔罗占卜钩子
//     与重返差异提示（序章与巫异时刻保留原剧情塔罗并做无冲突衔接，其余 7 章自动关前占卜）。
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { nonPlayerEntryFor } from '../../../src/cards/encounter-abilities.js'
import { bindScenarioIdentities } from '../../identities.js'
import {
  printed, location, spectralLocation, stages, encounterCards, encounterDefinitions,
  encounterDeck, storyCards, identitiesFor, linkSymbolLocations, camelToSnake,
} from '../theCircleUndone/card-data.js'
import { TCU_STORY_TEXT } from '../theCircleUndone/story-text.js'
import {
  performUniversalTarotReading,
  applyUniversalTarotSetupEffects,
  tarotSkillModifier,
  tarotAfterTest,
  tarotResolutionBonus,
  describeUniversalTarot,
} from './tarot-reading.js'

export {
  printed, location, spectralLocation, stages, encounterCards, encounterDefinitions,
  encounterDeck, storyCards, identitiesFor, linkSymbolLocations, camelToSnake,
}

// 与 `content/packs/returnCampaign/manifests.js#encounterGroupId` 完全一致的 camelCase 算法。
export function camelGroup(encounterCode) {
  const ascii = String(encounterCode || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const parts = ascii.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (!parts.length) throw new Error(`无法从遭遇组编码生成 ID：${encounterCode}`)
  return parts[0].toLowerCase() + parts.slice(1).map(part => part[0].toUpperCase() + part.slice(1)).join('')
}

// 基础遭遇组 → 重返遭遇组（均用 camelCase，方便直接写入 manifest.requiredEncounterGroupIds）。
export function returnToGroups(baseGroups, { replace = {}, add = [] } = {}) {
  return [...new Set([...baseGroups.map(group => replace[group] || group), ...add])]
}

// 从遭遇组（camelCase 或 snake_case 均可）收集可进入遭遇牌库的敌人/诡计卡。
// 部分重返章组（如 return_to_disappearance_at_the_twilight_estate）只含 scenario 参考卡，
// 校验组存在性时需把 `scenario` 纳入合法卡型，再只返回 enemy/treachery。
export function gather(groups) {
  const normalized = groups.map(group => camelToSnake(group))
  const validTypes = new Set(['scenario', 'enemy', 'treachery', 'act', 'agenda', 'location', 'asset', 'story'])
  const missing = normalized.filter(group => !Object.values(ALL_CARDS).some(card =>
    card.encounterCode === group && validTypes.has(card.type)))
  if (missing.length) throw new Error(`缺少重返万象无终遭遇组：${missing.join(', ')}`)
  return Object.values(ALL_CARDS).filter(card =>
    normalized.includes(card.encounterCode) && ['enemy', 'treachery'].includes(card.type))
}

// 按卡号列表取出印刷卡面对象。
export function cardsByCode(codes) {
  return codes.map(code => {
    const value = ALL_CARDS[code]
    if (!value) throw new RangeError(`重返万象无终：未知卡号 ${code}`)
    return value
  })
}

export function card(code) {
  const value = ALL_CARDS[code]
  if (!value) throw new RangeError(`重返万象无终：未知卡号 ${code}`)
  return value
}

// 合并基础章节与重返新卡的敌人/诡计定义。
export function mergeDefinitions(baseScenario, cards, extraRules = {}) {
  const added = encounterDefinitions(cards, extraRules)
  return {
    enemies: { ...(baseScenario.enemies || {}), ...added.enemies },
    treacheries: { ...(baseScenario.treacheries || {}), ...added.treacheries },
  }
}

export function deriveScenario(baseScenario, overrides = {}, cards = [], extraRules = {}) {
  const definitions = mergeDefinitions(baseScenario, cards, extraRules)
  const scenario = {
    ...baseScenario,
    ...overrides,
    locations: { ...baseScenario.locations, ...(overrides.locations || {}) },
    locationVariants: { ...(baseScenario.locationVariants || {}), ...(overrides.locationVariants || {}) },
    storyAssets: { ...(baseScenario.storyAssets || {}), ...(overrides.storyAssets || {}) },
    ...definitions,
  }
  if (overrides.enemies) scenario.enemies = { ...definitions.enemies, ...overrides.enemies }
  if (overrides.treacheries) scenario.treacheries = { ...definitions.treacheries, ...overrides.treacheries }
  return scenario
}

export function finishScenario(scenario) {
  const missingTreacheryCards = [...new Set(scenario.encounterDeck || [])].flatMap(code => {
    if (scenario.treacheries[code] || ALL_CARDS[code]?.type !== 'treachery') return []
    const entry = nonPlayerEntryFor(code)
    return entry?.encounterResolve || entry?.treacheryRule?.test ? [ALL_CARDS[code]] : []
  })
  const { treacheries } = encounterDefinitions(missingTreacheryCards)
  for (const [code, definition] of Object.entries(treacheries)) {
    scenario.treacheries[code] = { ...definition, entryRevelation: true }
  }
  const identities = identitiesFor(scenario)
  bindScenarioIdentities(scenario, identities)
  return { scenario, identities }
}

// 从基础《万象无终》story-text.js 构造重返章节的导入故事（复用唯一叙事事实源）。
export function returnToTcuIntroduction(baseId, referenceCode) {
  return function introduction(sc) {
    const source = baseId === 'disappearanceAtTheTwilightEstate'
      ? TCU_STORY_TEXT.prologue
      : TCU_STORY_TEXT.introductions?.[baseId]
    const paragraphs = []
    if (source?.sections) {
      for (const block of Object.values(source.sections)) {
        if (Array.isArray(block)) paragraphs.push(...block)
      }
    }
    if (!paragraphs.length && sc?.intro) paragraphs.push(sc.intro)
    return {
      version: 3,
      title: sc?.name || source?.title || baseId,
      sections: [{ title: sc?.name || source?.title || baseId, paragraphs }],
      paragraphs,
      code: referenceCode || sc?.acts?.[0]?.originalCode || sc?.originalCode,
    }
  }
}

// 统一封装重返章节行为：复用基础行为 + 挂载通用塔罗占卜钩子（绝不破坏序章/巫异时刻剧情塔罗）。
export function withReturnToTarot(baseBehavior, {
  id,
  baseId,
  referenceCode,
  storyTarotRole = 'standard',
  watchersGraspNoExhaust = false,
  overrides = {},
} = {}) {
  return {
    ...baseBehavior,
    ...overrides,
    id,
    introduction: overrides.introduction || returnToTcuIntroduction(baseId, referenceCode),

    preScenarioSetup(state, events, api) {
      if (overrides.preScenarioSetup) {
        overrides.preScenarioSetup.call(this, state, events, api)
      } else {
        baseBehavior.preScenarioSetup?.(state, events, api)
      }
      state.scenarioFlags ||= {}
      state.scenarioFlags.isReturnTo = true
      state.scenarioFlags.returnReferenceCode = referenceCode
      if (watchersGraspNoExhaust) state.scenarioFlags.watchersGraspNoExhaust = true
      // 在基础剧情塔罗之后（序章/巫异时刻）或关前（其余 7 章）结算通用塔罗占卜。
      performUniversalTarotReading(state, api, { scenarioId: id, storyTarotRole })
    },

    afterChaosBagSetup(state, events, api) {
      if (overrides.afterChaosBagSetup) {
        overrides.afterChaosBagSetup.call(this, state, events, api)
      } else {
        baseBehavior.afterChaosBagSetup?.(state, events, api)
      }
      state.scenarioFlags ||= {}
      state.scenarioFlags.isReturnTo = true
      state.scenarioFlags.returnReferenceCode = referenceCode
      if (watchersGraspNoExhaust) state.scenarioFlags.watchersGraspNoExhaust = true
      // 兜底：若某些独立/测试启动路径未走 preScenarioSetup，这里仍确保通用塔罗已占卜。
      if (!state.scenarioFlags.universalTarotReading?.performed) {
        performUniversalTarotReading(state, api, { scenarioId: id, storyTarotRole })
      }
      applyUniversalTarotSetupEffects(state, api)
    },

    statModifier(state, inv, skill) {
      const baseMod = overrides.statModifier
        ? overrides.statModifier.call(this, state, inv, skill)
        : (baseBehavior.statModifier?.(state, inv, skill) || 0)
      return baseMod + tarotSkillModifier(state, inv, skill)
    },

    afterTest(state, inv, result, api) {
      if (overrides.afterTest) overrides.afterTest.call(this, state, inv, result, api)
      else baseBehavior.afterTest?.(state, inv, result, api)
      tarotAfterTest(state, inv, result, api)
    },

    resolution(state, key, events, api) {
      const result = overrides.resolution
        ? overrides.resolution.call(this, state, key, events, api)
        : baseBehavior.resolution?.(state, key, events, api)
      return tarotResolutionBonus(state, result)
    },

    describe(state) {
      const lines = overrides.describe
        ? overrides.describe.call(this, state)
        : (baseBehavior.describe?.(state) || [])
      return [...lines, ...describeUniversalTarot(state)]
    },
  }
}
