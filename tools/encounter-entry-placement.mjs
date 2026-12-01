// 非玩家条目的归属算法（扫描器 / scaffold / 守卫共用）。
//
// 归属不是永久标签：新关卡或新遭遇组开始使用某张卡后，它可能从「关卡专用」变成
// 「战役共用 / 跨战役通用」。改内容时重跑本算法并移动文件；守卫按当前 content/ 校验路径。
//
// 规则（docs/encounter-entry-split-plan.md §3）：
//   1. 用条目 code、cards-data.originalCode、scenarioReferences[].ruleId 在全部已注册关卡的
//      definition 与 manifest zones 里匹配；
//   2. 命中 1 个关卡 → <campaign>/<scenario>/；同一战役多个关卡 → <campaign>/_shared/；
//      跨战役 → shared/；
//   3. 组目录 = cards-data.encounterCode（snake_case，已统一）；没有组的放 story/；
//   4. 运行时别名条目跟随「同名印刷卡条目」（要求唯一），不合并内容。
//
// 纯函数部分（collectScenarioTokens / resolvePlacement / resolvePlacements）不读文件系统，
// 输入由 loadPlacementIndex() 从 content/registered.js 与 cards-data.js 组装。

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { ALL_CARDS } from '../src/cards/cards-data.js'
import { contentRegistry } from '../content/registered.js'

// 批次 2：新增战役（重返/支线/挑战）借用基础循环遭遇卡的归属例外（见 resolvePlacement）。
const BORROW_ONLY_CAMPAIGNS = new Set([
  'returnToNightOfTheZealot', 'returnToTheDunwichLegacy', 'returnToThePathToCarcosa',
  'curseOfTheRougarou', 'carnevaleOfHorrors', 'murderAtTheExcelsiorHotel',
  'readOrDie', 'allOrNothing', 'badBlood', 'byTheBook',
  // 批次 4：挑战 / Blob / Beta 支线借用基础循环与旧战役的非玩家卡。
  'redTideRising', 'laidToRest', 'relicsOfThePast', 'enthrallingEncore',
  'theBlobThatAteEverything', 'theLabyrinthsOfLunacy', 'guardiansOfTheAbyss',
  'warOfTheOuterGods', 'machinationsThroughTime',
  // 剩余独立支线
  'fortuneAndFolly', 'theMidwinterGala', 'filmFatale',
  // 剩余重返战役
  'returnToTheForgottenAge', 'returnToTheCircleUndone',
  // 新战役
  'brethrenOfAsh', 'childrenOfBlood',
])
// 本批新发行包：这些包里的卡只出现在新战役，按新战役归属。
const NEW_STORY_PACKS = new Set(['rtnotz', 'rtdwl', 'rtptc', 'cotr', 'coh', 'hotel', 'rod', 'aon', 'bad', 'btb',
  // 批次 4
  'rtr', 'ltr', 'rop', 'enc', 'blob', 'blbe', 'lol', 'guardians', 'wog', 'mtt',
  // 剩余独立支线
  'fof', 'tmg', 'film_fatale',
  // 剩余重返战役
  'rttfa', 'rttcu',
  // 新战役
  'core_2026', 'cob'])

// 'card'：战役专属的「玩家侧弱点牌库」条目（如忒咳哩-哩 16 张弱点）需要玩家 scope 的
// weakness 生命周期；它们仍按归属目录落盘，不进入常规非玩家实体枚举。
const SCOPES = Object.freeze(['enemy', 'location', 'act', 'agenda', 'treachery', 'storyAsset', 'threat', 'scenario', 'card'])
export const ENTRY_SCOPES = SCOPES

export const canonical = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

function addToken(tokens, value) {
  if (value == null) return
  const text = String(value).trim()
  if (text) tokens.add(text)
}

// 一个关卡的全部匹配 token：definition 的卡号 / 运行时 id，以及 manifest 的区域卡号。
export function collectScenarioTokens(scenario = {}, manifest = {}) {
  const tokens = new Set()
  // 关卡自己的卡号（referenceCode / originalCode / manifest.referenceCode）：剧本参考卡
  // 这类「只属于本关」的条目只带这个 token，不补的话八章 reference 会全部 unresolved。
  addToken(tokens, scenario.referenceCode)
  addToken(tokens, scenario.originalCode)
  addToken(tokens, manifest.referenceCode)
  for (const category of ['locations', 'locationVariants']) {
    const value = scenario[category]
    const groups = category === 'locationVariants' ? Object.values(value || {}) : [Object.values(value || {})]
    for (const group of groups) {
      for (const definition of Object.values(group || {})) {
        addToken(tokens, definition?.id)
        addToken(tokens, definition?.code)
        addToken(tokens, definition?.originalCode)
      }
    }
  }
  for (const category of ['acts', 'agendas']) {
    for (const definition of scenario[category] || []) {
      addToken(tokens, definition?.id)
      addToken(tokens, definition?.code)
      addToken(tokens, definition?.originalCode)
    }
  }
  for (const category of ['enemies', 'treacheries', 'storyAssets']) {
    for (const [key, definition] of Object.entries(scenario[category] || {})) {
      addToken(tokens, key)
      addToken(tokens, definition?.id)
      addToken(tokens, definition?.code)
      addToken(tokens, definition?.originalCode)
    }
  }
  for (const definition of Object.values(scenario.stageCards || {})) { addToken(tokens, definition.id); addToken(tokens, definition.originalCode || definition.code) }
  for (const zone of Object.values(manifest.zones || {})) {
    for (const entry of zone || []) addToken(tokens, entry?.cardCode)
  }
  for (const location of manifest.locations || []) {
    addToken(tokens, location?.frontCode)
    addToken(tokens, location?.backCode)
  }
  addToken(tokens, manifest.startLocationId)
  return tokens
}

// Node 侧组装：已注册关卡（content/registered.js 是唯一真值来源）+ 已落地但尚未注册的
// 开发态战役章节（P8：食梦者 8 章在 registered.js 里留到 P10 注册；归属算法必须以磁盘内容为准，
// 否则新条目会全部 unresolved）。
let cached = null
async function loadDevCampaignScenarios() {
  const { existsSync, readdirSync } = await import('node:fs')
  const { pathToFileURL } = await import('node:url')
  const campaignsDir = path.join(fileURLToPath(new URL('..', import.meta.url)), 'content/campaigns')
  const scenarios = []
  const campaigns = []
  if (!existsSync(campaignsDir)) return { scenarios, campaigns }
  const registeredCampaigns = new Set(contentRegistry.listCampaigns().map(campaign => campaign.id))
  for (const entry of readdirSync(campaignsDir, { withFileTypes: true }).filter(item => item.isDirectory())) {
    if (registeredCampaigns.has(entry.name)) continue
    const campaignRoot = path.join(campaignsDir, entry.name)
    const manifestFile = path.join(campaignRoot, 'manifest.js')
    const scenariosDir = path.join(campaignRoot, 'scenarios')
    if (!existsSync(manifestFile) || !existsSync(scenariosDir)) continue
    let manifest = null
    try {
      manifest = (await import(pathToFileURL(manifestFile).href)).manifest
    } catch {
      continue
    }
    campaigns.push({
      id: entry.name,
      name: manifest?.name || entry.name,
      sharedGroupIds: new Set((manifest?.sharedEncounterGroupIds || []).map(canonical)),
    })
    for (const directory of readdirSync(scenariosDir, { withFileTypes: true }).filter(item => item.isDirectory())) {
      const indexFile = path.join(scenariosDir, directory.name, 'index.js')
      if (!existsSync(indexFile)) continue
      try {
        const module = await import(pathToFileURL(indexFile).href)
        if (!module?.scenario || !module?.manifest) continue
        scenarios.push({
          id: module.scenario.id,
          campaignId: entry.name,
          campaignName: manifest?.name || entry.name,
          name: module.manifest.name || module.scenario.name || module.scenario.id,
          tokens: collectScenarioTokens(module.scenario, module.manifest),
          groupIds: new Set((module.manifest.requiredEncounterGroupIds || []).map(canonical)),
        })
      } catch {
        // 开发态章节可能暂时不可导入：跳过（注册期由其它门禁负责）。
      }
    }
  }
  return { scenarios, campaigns }
}
const DEV = await loadDevCampaignScenarios()
const DEV_SCENARIOS = DEV.scenarios

export function loadPlacementIndex({ registry = contentRegistry, cards = ALL_CARDS } = {}) {
  if (cached && registry === contentRegistry && cards === ALL_CARDS) return cached
  const campaigns = new Map()
  for (const campaign of registry.listCampaigns()) campaigns.set(campaign.id, campaign)
  for (const campaign of DEV.campaigns) if (!campaigns.has(campaign.id)) campaigns.set(campaign.id, campaign)
  // 战役声明的「跨章共享遭遇组」（P8）：单章命中该组时仍归 `_shared/<组>/`。
  const sharedGroups = new Map()
  for (const campaign of campaigns.values()) {
    if (Array.isArray(campaign.sharedEncounterGroupIds)) {
      sharedGroups.set(campaign.id, new Set(campaign.sharedEncounterGroupIds.map(canonical)))
    } else if (campaign.sharedGroupIds) {
      sharedGroups.set(campaign.id, campaign.sharedGroupIds)
    }
  }
  const scenarios = registry.listScenarios().map(manifest => {
    const data = registry.getScenarioData(manifest.id)
    const campaign = campaigns.get(manifest.campaignId) || {}
    return {
      id: manifest.id,
      campaignId: manifest.campaignId,
      campaignName: campaign.name || manifest.campaignId,
      name: manifest.name || manifest.id,
      tokens: collectScenarioTokens(data, manifest),
      groupIds: new Set((manifest.requiredEncounterGroupIds || []).map(canonical)),
    }
  })
  // 未注册但已落地的章节（P8 development 态）：追加进归属索引（不参与运行时）。
  const registeredIds = new Set(scenarios.map(scenario => scenario.id))
  for (const scenario of DEV_SCENARIOS) if (!registeredIds.has(scenario.id)) scenarios.push(scenario)
  // 战役声明的「共用剧情资产」（不带 encounterCode 的伙伴支援/纪念逝者）：
  // campaignId → (code → 组目录)。这些卡不属于任何单章，归属为战役 _shared/<组>/。
  const sharedStoryAssets = new Map()
  for (const campaign of campaigns.values()) {
    const groups = campaign.sharedStoryAssetGroups
    if (!groups || typeof groups !== 'object') continue
    sharedStoryAssets.set(campaign.id, new Map(Object.entries(groups)))
  }
  const index = { cards, scenarios, campaigns, sharedGroups, sharedStoryAssets }
  if (registry === contentRegistry && cards === ALL_CARDS) cached = index
  return index
}

function entryTokens(entry, card) {
  const tokens = new Set()
  addToken(tokens, entry.code)
  addToken(tokens, card?.originalCode)
  for (const reference of card?.scenarioReferences || []) addToken(tokens, reference?.ruleId)
  return tokens
}

function bucketOf(hits) {
  if (!hits.length) return null
  if (hits.length === 1) return 'scenario'
  const campaigns = new Set(hits.map(hit => hit.campaignId))
  return campaigns.size === 1 ? 'campaign' : 'shared'
}

function targetPathFor({ bucket, campaignId, scenarioId, group, code }) {
  const directory = group || 'story'
  if (bucket === 'scenario') return `${campaignId}/${scenarioId}/${code}.js`
  if (bucket === 'campaign') return `${campaignId}/_shared/${directory}/${code}.js`
  return `shared/${directory}/${code}.js`
}

function emptyPlacement(entry, reason) {
  return {
    code: entry.code, scope: entry.scope || null, name: entry.name || null,
    bucket: null, campaignId: null, scenarioId: null, scenarios: [], group: null,
    targetPath: null, unresolved: true, reason,
  }
}

// 单条目归属（不处理别名）。
export function resolvePlacement(entry, index = loadPlacementIndex()) {
  const card = index.cards[entry.code] || null
  // 战役声明的共用剧情资产（不带 encounterCode 的伙伴支援/纪念逝者）：不依赖章节 token，
  // 直接落到该战役的 _shared/<组>/；找不到时才走章节/遭遇组匹配。
  for (const [campaignId, groups] of index.sharedStoryAssets || []) {
    const group = groups.get(entry.code)
    if (!group) continue
    return {
      code: entry.code, scope: entry.scope || null, name: entry.name || null,
      bucket: 'campaign', campaignId, scenarioId: null, scenarios: [], group,
      campaignName: index.campaigns.get(campaignId)?.name || campaignId, scenarioName: null,
      targetPath: targetPathFor({ bucket: 'campaign', campaignId, scenarioId: null, group, code: entry.code }),
      unresolved: false, matchedBy: 'campaign-story-asset',
    }
  }
  const tokens = entryTokens(entry, card)
  let hits = index.scenarios.filter(scenario => [...tokens].some(token => scenario.tokens.has(token)))
  let matchedBy = 'tokens'
  if (!hits.length && card?.encounterCode) {
    const group = canonical(card.encounterCode)
    hits = index.scenarios.filter(scenario => scenario.groupIds.has(group))
    matchedBy = 'group'
  }
  // 批次 2：新增的「重返 / 支线 / 挑战」战役会借用基础循环的遭遇卡（同一张 02094 同时出现在
  // 基础敦威治与重返敦威治）。这些卡的实际文件仍放在基础战役目录，归属算法必须保持这一点：
  // 对基础包（非本批新包）的卡，忽略新战役的借用命中，只按基础战役的命中计算归属；
  // 新包（rtnotz/rtdwl/rtptc/cotr/coh/hotel/rod/aon/bad/btb）的卡仍按所属新战役定位。
  if (card && card.pack && !NEW_STORY_PACKS.has(card.pack)) {
    const baseHits = hits.filter(hit => !BORROW_ONLY_CAMPAIGNS.has(hit.campaignId))
    if (baseHits.length) hits = baseHits
  }
  if (!hits.length) return emptyPlacement(entry, 'no-scenario')
  let bucket = bucketOf(hits)
  const group = card?.encounterCode || null
  // P8：战役声明了「跨章共享遭遇组」时，即使当前只有 1 章使用该组，也归到 `_shared/<组>/`
  //（路线图 §1.2：20 组 = 8 章节组 + 12 共享组；不能因为另一章还没接线就把共享组降级成章节专用）。
  if (bucket === 'scenario' && group && hits[0].campaignId) {
    const shared = index.sharedGroups?.get(hits[0].campaignId)
    if (shared && shared.has(canonical(group))) bucket = 'campaign'
  }
  const scenarioId = bucket === 'scenario' ? hits[0].id : null
  const campaignId = bucket === 'scenario' ? hits[0].campaignId
    : bucket === 'campaign' ? hits[0].campaignId : null
  return {
    code: entry.code, scope: entry.scope || null, name: entry.name || null,
    bucket, campaignId, scenarioId, scenarios: hits.map(hit => hit.id), group,
    campaignName: hits[0].campaignName || null,
    scenarioName: bucket === 'scenario' ? hits[0].name : null,
    targetPath: targetPathFor({ bucket, campaignId, scenarioId, group, code: entry.code }),
    unresolved: false, matchedBy,
  }
}

// 全量归属：先逐条解析，再让运行时别名继承「同名印刷卡条目」。
export function resolvePlacements(entries, index = loadPlacementIndex()) {
  const placements = new Map(entries.map(entry => [entry.code, resolvePlacement(entry, index)]))
  const byName = new Map()
  for (const entry of entries) {
    if (!index.cards[entry.code]) continue
    const name = entry.name || index.cards[entry.code].nameZh || index.cards[entry.code].name
    if (!name) continue
    if (!byName.has(name)) byName.set(name, [])
    byName.get(name).push(entry.code)
  }
  for (const entry of entries) {
    if (index.cards[entry.code]) continue
    const name = entry.name || null
    const candidates = name ? byName.get(name) || [] : []
    if (candidates.length !== 1) continue
    const inherited = placements.get(candidates[0])
    if (!inherited || inherited.unresolved) continue
    const placement = placements.get(entry.code)
    placements.set(entry.code, {
      ...placement,
      bucket: inherited.bucket,
      campaignId: inherited.campaignId,
      scenarioId: inherited.scenarioId,
      scenarios: [...inherited.scenarios],
      group: inherited.group,
      campaignName: inherited.campaignName,
      scenarioName: inherited.scenarioName,
      targetPath: targetPathFor({ ...inherited, code: entry.code }),
      unresolved: false,
      matchedBy: 'alias',
      aliasOf: candidates[0],
    })
  }
  return [...placements.values()]
}

// 目录 → 归属档位，供注释/报告使用。
export function describePlacement(placement) {
  if (placement.unresolved) return '未归属'
  if (placement.bucket === 'scenario') return `关卡专用 · ${placement.scenarioId}`
  if (placement.bucket === 'campaign') return `战役共用 · ${placement.campaignId}`
  return '跨战役通用'
}

async function main() {
  const { NON_PLAYER_ABILITY_ENTRIES } = await import('../src/cards/encounter-abilities.js')
  const index = loadPlacementIndex()
  const placements = resolvePlacements(NON_PLAYER_ABILITY_ENTRIES, index)
  const unresolved = placements.filter(placement => placement.unresolved)
  const directories = new Map()
  for (const placement of placements) {
    const directory = placement.targetPath ? placement.targetPath.slice(0, placement.targetPath.lastIndexOf('/')) : '(unresolved)'
    directories.set(directory, (directories.get(directory) || 0) + 1)
  }
  const payload = {
    generatedAt: new Date().toISOString(),
    scenarios: index.scenarios.length,
    entries: placements.length,
    buckets: Object.fromEntries(['shared', 'campaign', 'scenario'].map(bucket =>
      [bucket, placements.filter(placement => placement.bucket === bucket).length])),
    directories: Object.fromEntries([...directories].sort(([a], [b]) => a.localeCompare(b))),
    unresolved: unresolved.map(placement => ({ code: placement.code, name: placement.name, reason: placement.reason })),
    placements,
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(payload, null, 2))
    return
  }
  console.log(JSON.stringify({
    scenarios: payload.scenarios,
    entries: payload.entries,
    buckets: payload.buckets,
    directories: Object.keys(payload.directories).length,
    unresolved: payload.unresolved,
  }, null, 2))
  if (unresolved.length) process.exit(1)
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
if (invokedDirectly) {
  await main().catch(error => {
    console.error(error?.stack || String(error))
    process.exit(1)
  })
}
