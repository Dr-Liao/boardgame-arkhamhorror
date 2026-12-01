// 《血之子》（Children of Blood · 战役 13，参考 Alpha）· 共享常量、混乱袋、战役记录与血印记/昼夜/捕食者辅助。
//
// 参考：
//   参考资源/ArkhamHorror-main/backend/arkham-api/library/Arkham/Campaigns/ChildrenOfBlood/{ChaosBag,Key,Helpers}.hs
//   参考资源/ArkhamHorror-main/backend/arkham-api/library/Arkham/Campaign/Campaigns/ChildrenOfBlood.hs

import { changeChaosBag } from '../../../src/engine/chaos-bag.js'
import { campaignCardChange } from '../../../src/campaign/campaign.js'
import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import { COB_CARDS, COB_WEAKNESS_CODE, cobCard } from './card-data.js'

export const CAMPAIGN_ID = 'childrenOfBlood'
export const CAMPAIGN_NAME = '血之子'
export const CAMPAIGN_NAME_EN = 'Children of Blood'
export const PACK_ID = 'cobCampaign'
export const INTERLUDE_HANDLER_ID = 'cobInterludes'

export const SCENARIO_IDS = Object.freeze(['riverOfBlood', 'newHorizons', 'bloodMoney'])

export const BLOOD_TOKEN = 'blood'
export const MAX_BLOOD_TOKENS_TOTAL = 12
export const MAX_SEALED_BLOOD_PER_INVESTIGATOR = 3

// 四档混乱袋（严格镜像 Campaigns/ChildrenOfBlood/ChaosBag.hs）。
export const CHAOS_BAGS = Object.freeze({
  easy: Object.freeze([
    '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
    'skull', 'skull', 'tablet', 'elderthing', 'autofail', 'eldersign',
  ]),
  standard: Object.freeze([
    '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
    'skull', 'skull', 'tablet', 'elderthing', 'autofail', 'eldersign',
  ]),
  hard: Object.freeze([
    '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
    'skull', 'skull', 'tablet', 'elderthing', 'autofail', 'eldersign', 'blood',
  ]),
  expert: Object.freeze([
    '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
    'skull', 'skull', 'tablet', 'elderthing', 'autofail', 'eldersign', 'blood', 'blood',
  ]),
})

// 战役日志记录表（严格镜像 Campaigns/ChildrenOfBlood/Key.hs + 幕间/血印记流转键）。
export const RECORD_TYPES = Object.freeze({
  investigatorsFailedToStopJuliaStern: 'boolean',
  investigatorsSparedJuliaStern: 'boolean',
  investigatorsKilledJuliaStern: 'boolean',
  investigatorsDidNotCompleteTheirSearch: 'boolean',
  investigatorsCompletedTheirSearch: 'boolean',
  investigatorsLeftZburamoarteAlive: 'boolean',
  investigatorsDefeatedZburamoarte: 'boolean',
  investigatorsWereLeftToTheCultsMercy: 'boolean',
  investigatorsStoppedTheChildrenOfBlood: 'boolean',
  investigatorsFailedToStopTheChildrenOfBlood: 'boolean',
  searchAfterDark: 'boolean',
  bloodTokensInBag: 'number',
  bloodBlightBearers: 'string[]',
  charlieJoinedTheParty: 'boolean',
  earnedChosenOfZburamoarte: 'boolean',
})

export const RECORD_DEFAULTS = Object.freeze({
  investigatorsFailedToStopJuliaStern: false,
  investigatorsSparedJuliaStern: false,
  investigatorsKilledJuliaStern: false,
  investigatorsDidNotCompleteTheirSearch: false,
  investigatorsCompletedTheirSearch: false,
  investigatorsLeftZburamoarteAlive: false,
  investigatorsDefeatedZburamoarte: false,
  investigatorsWereLeftToTheCultsMercy: false,
  investigatorsStoppedTheChildrenOfBlood: false,
  investigatorsFailedToStopTheChildrenOfBlood: false,
  searchAfterDark: false,
  bloodTokensInBag: 0,
  bloodBlightBearers: Object.freeze([]),
  charlieJoinedTheParty: false,
  earnedChosenOfZburamoarte: false,
})

export const RECORD_LABELS = Object.freeze({
  investigatorsFailedToStopJuliaStern: '调查员未能阻止朱莉娅·斯特恩',
  investigatorsSparedJuliaStern: '调查员饶了朱莉娅·斯特恩一命',
  investigatorsKilledJuliaStern: '调查员杀死了朱莉娅·斯特恩',
  investigatorsDidNotCompleteTheirSearch: '调查员未能完成搜查',
  investigatorsCompletedTheirSearch: '调查员完成了搜查',
  investigatorsLeftZburamoarteAlive: '调查员放走了兹布拉莫尔特',
  investigatorsDefeatedZburamoarte: '调查员击败了兹布拉莫尔特',
  investigatorsWereLeftToTheCultsMercy: '调查员落入异教徒之手',
  investigatorsStoppedTheChildrenOfBlood: '调查员阻止了血之子',
  investigatorsFailedToStopTheChildrenOfBlood: '调查员未能阻止血之子',
  searchAfterDark: '调查员选择在夜幕降临后潜入新地平线',
  bloodTokensInBag: '混乱袋中的血印记数量',
  bloodBlightBearers: '携带“血疫”弱点的调查员',
  charlieJoinedTheParty: '查理·凯恩加入了晚宴行动',
  earnedChosenOfZburamoarte: '获得了“兹布拉莫尔特之选”战役奖励',
})

export function isHardExpert(state) {
  return ['hard', 'expert'].includes(String(state?.difficulty || state?.campaign?.difficulty || 'standard').toLowerCase())
}

export function difficultyOf(state) {
  return String(state?.difficulty || state?.campaign?.difficulty || 'standard').toLowerCase()
}

export function ensureRecords(state) {
  state.campaign ||= {}
  state.campaign.records ||= {}
  return state.campaign.records
}

export function ensureFlags(state) {
  state.scenarioFlags ||= {}
  state.scenarioFlags.sealedBloodBySeat ||= {}
  return state.scenarioFlags
}

export function syncBloodRecord(state) {
  const bag = Array.isArray(state?.chaosBag)
    ? state.chaosBag
    : (Array.isArray(state?.campaign?.chaosBag) ? state.campaign.chaosBag : [])
  const count = bag.filter(token => token === BLOOD_TOKEN).length
  if (state?.campaign) {
    state.campaign.records ||= {}
    state.campaign.records.bloodTokensInBag = count
  }
  return count
}

export function bloodTokensInBag(state) {
  const bag = Array.isArray(state?.chaosBag)
    ? state.chaosBag
    : (Array.isArray(state?.campaign?.chaosBag) ? state.campaign.chaosBag : [])
  return bag.filter(token => token === BLOOD_TOKEN).length
}

export function totalSealedBlood(state) {
  const sealed = Array.isArray(state?.chaos?.sealed) ? state.chaos.sealed : []
  const sealedInEngine = sealed.filter(entry => entry?.token === BLOOD_TOKEN).length
  const bySeat = state?.scenarioFlags?.sealedBloodBySeat || {}
  const seatSum = Object.values(bySeat).reduce((sum, count) => sum + (Number(count) || 0), 0)
  return Math.max(sealedInEngine, seatSum)
}

export function totalBloodTokens(state) {
  const bagCount = bloodTokensInBag(state)
  const revealedCount = (state?.chaos?.revealed || []).filter(token => token === BLOOD_TOKEN).length
  return bagCount + revealedCount + totalSealedBlood(state)
}

export function sealedBloodOnInvestigator(state, seat) {
  const sealed = Array.isArray(state?.chaos?.sealed) ? state.chaos.sealed : []
  const tag = `inv:${seat}`
  const inEngine = sealed.filter(entry => entry?.token === BLOOD_TOKEN && entry?.source === tag).length
  const tracked = Number(state?.scenarioFlags?.sealedBloodBySeat?.[seat] || 0)
  return Math.max(inEngine, tracked)
}

export function addBloodTokenToBag(state, count = 1, api = {}, { permanent = true } = {}) {
  let added = 0
  for (let i = 0; i < count; i += 1) {
    if (totalBloodTokens(state) >= MAX_BLOOD_TOKENS_TOTAL) break
    if (Array.isArray(state?.chaosBag)) {
      changeChaosBag(state, BLOOD_TOKEN, 1, { permanent })
    } else if (state?.campaign) {
      state.campaign.chaosBag = Array.isArray(state.campaign.chaosBag) ? [...state.campaign.chaosBag] : []
      state.campaign.chaosBag.push(BLOOD_TOKEN)
    }
    added += 1
  }
  syncBloodRecord(state)
  if (added > 0) api?.info?.(`🩸 往混乱袋加入了 ${added} 枚血印记（当前共 ${totalBloodTokens(state)}/${MAX_BLOOD_TOKENS_TOTAL}）。`)
  return added
}

export function removeBloodTokenFromBag(state, count = 1, api = {}, { permanent = true } = {}) {
  let removed = 0
  for (let i = 0; i < count; i += 1) {
    if (Array.isArray(state?.chaosBag) && state.chaosBag.includes(BLOOD_TOKEN)) {
      const canRemoveCampaign = !permanent || (state.campaign?.chaosBag || []).includes(BLOOD_TOKEN)
      changeChaosBag(state, BLOOD_TOKEN, -1, { permanent: permanent && canRemoveCampaign })
      removed += 1
    } else if (state?.campaign?.chaosBag?.includes(BLOOD_TOKEN)) {
      const idx = state.campaign.chaosBag.indexOf(BLOOD_TOKEN)
      if (idx >= 0) {
        state.campaign.chaosBag.splice(idx, 1)
        removed += 1
      }
    }
  }
  syncBloodRecord(state)
  if (removed > 0) api?.info?.(`🩸 从混乱袋移除了 ${removed} 枚血印记。`)
  return removed
}

export function sealBloodOnInvestigator(state, seat, api = {}, { fromRevealed = false } = {}) {
  const flags = ensureFlags(state)
  const current = sealedBloodOnInvestigator(state, seat)
  if (current >= MAX_SEALED_BLOOD_PER_INVESTIGATOR) return false
  state.chaos ||= { revealed: [], sealed: [], removed: [], frames: [] }
  state.chaos.sealed ||= []
  let acquired = false
  if (fromRevealed && Array.isArray(state.chaos.revealed)) {
    const revIdx = state.chaos.revealed.indexOf(BLOOD_TOKEN)
    if (revIdx >= 0) {
      state.chaos.revealed.splice(revIdx, 1)
      acquired = true
    }
  }
  if (!acquired && Array.isArray(state.chaosBag)) {
    const bagIdx = state.chaosBag.indexOf(BLOOD_TOKEN)
    if (bagIdx >= 0) {
      state.chaosBag.splice(bagIdx, 1)
      acquired = true
    }
  }
  if (!acquired) return false
  state.chaos.sealed.push({ token: BLOOD_TOKEN, source: `inv:${seat}`, seat })
  state.sealedTokens = state.chaos.sealed.map(entry => entry.token)
  flags.sealedBloodBySeat[seat] = current + 1
  syncBloodRecord(state)
  api?.info?.(`🩸 调查员 #${seat + 1} 在其调查员卡上封印了 1 枚血印记（${current + 1}/${MAX_SEALED_BLOOD_PER_INVESTIGATOR}）。`)
  return true
}

export function releaseBloodFromInvestigator(state, seat, count = 1, api = {}) {
  const flags = ensureFlags(state)
  state.chaos ||= { revealed: [], sealed: [], removed: [], frames: [] }
  state.chaos.sealed ||= []
  const tag = `inv:${seat}`
  let released = 0
  for (let i = 0; i < count; i += 1) {
    const idx = state.chaos.sealed.findIndex(entry => entry?.token === BLOOD_TOKEN && entry?.source === tag)
    if (idx >= 0) {
      state.chaos.sealed.splice(idx, 1)
      state.chaosBag ||= []
      state.chaosBag.push(BLOOD_TOKEN)
      released += 1
    } else if (Number(flags.sealedBloodBySeat[seat] || 0) > 0) {
      state.chaosBag ||= []
      state.chaosBag.push(BLOOD_TOKEN)
      released += 1
    } else {
      break
    }
    flags.sealedBloodBySeat[seat] = Math.max(0, (Number(flags.sealedBloodBySeat[seat]) || 0) - 1)
  }
  state.sealedTokens = state.chaos.sealed.map(entry => entry.token)
  syncBloodRecord(state)
  if (released > 0) api?.info?.(`🩸 调查员 #${seat + 1} 释放了 ${released} 枚血印记并返回混乱袋。`)
  return released
}

export function releaseAllSealedBlood(state, api = {}) {
  let total = 0
  for (const inv of state?.investigators || []) {
    const count = sealedBloodOnInvestigator(state, inv.seat)
    if (count > 0) total += releaseBloodFromInvestigator(state, inv.seat, count, api)
  }
  return total
}

// 血印记混乱标记统一结算（Blood Token 故事卡 13119）：
//   第 1 枚血印记：-1，额外揭示 1 枚标记；若本次检定失败，将 1 枚揭示的血印记封印在执行检定的调查员卡上（上限 3）。
//   后续血印记：-1，额外揭示 1 枚标记。
export function resolveBloodChaosToken(state, inv) {
  const revealedThisTest = (state?.chaos?.revealed || []).slice(state?.chaos?.frames?.at(-1) || 0)
  const bloodCount = revealedThisTest.filter(face => face === BLOOD_TOKEN).length
  const isFirst = bloodCount <= 1
  return {
    delta: -1,
    drawAnother: true,
    onDraw: [],
    onFail: isFirst && sealedBloodOnInvestigator(state, inv.seat) < MAX_SEALED_BLOOD_PER_INVESTIGATOR
      ? [{ kind: 'cobSealBlood', seat: inv.seat }]
      : [],
  }
}

export function applyBloodTokenEffect(state, inv, effect = {}, api = {}) {
  if (effect?.kind === 'cobSealBlood') {
    const seat = Number.isInteger(effect.seat) ? effect.seat : inv.seat
    sealBloodOnInvestigator(state, seat, api, { fromRevealed: true })
    return true
  }
  return false
}

// 捕食者（Predator）关键字：敌人阶段猎手移动后、攻击前，每个准备且未交战的捕食者对同地点战斗值低于自身的非精英敌人造成 1 点伤害（优先剩余生命值最低者）。
export function runPredatorPhase(state, api = {}) {
  const aliveEnemies = (state?.enemies || []).filter(enemy => !enemy.defeated)
  const predators = aliveEnemies.filter(enemy => enemy.predator && !enemy.exhausted && enemy.engagedWith == null)
  let strikes = 0
  for (const predator of predators) {
    const predatorFight = Number(predator.fight ?? 0)
    const preyList = (state?.enemies || [])
      .filter(candidate => !candidate.defeated
        && candidate.id !== predator.id
        && candidate.location === predator.location
        && !candidate.elite
        && Number(candidate.fight ?? 0) < predatorFight)
      .sort((a, b) => ((a.health - (a.damage || 0)) - (b.health - (b.damage || 0))))
    const prey = preyList[0]
    if (!prey) continue
    if (typeof api?.damageEnemy === 'function') {
      api.damageEnemy(prey, 1, null, predator.code)
    } else {
      prey.damage = (prey.damage || 0) + 1
      if (prey.damage >= prey.health) prey.defeated = true
    }
    strikes += 1
    api?.info?.(`🩸 捕食者「${predator.name}」袭击了同地点的「${prey.name}」，造成 1 点伤害。`)
  }
  return strikes
}

// 昼夜 / 双面地点切换助手（支持 River of Blood 黎明↔黄昏、New Horizons 白昼↔黑夜、Blood Money 门厅翻面）。
export function switchLocationFace(state, locationId, nextCode, api = {}) {
  const loc = (state?.locations || []).find(item => item.id === locationId)
  if (!loc) return null
  const card = cobCard(nextCode)
  loc.code = card.code
  loc.originalCode = card.code
  loc.name = card.nameZh || card.name
  loc.nameEn = card.name
  loc.subname = card.subnameZh || card.subname || ''
  loc.subnameEn = card.subname || ''
  loc.text = card.textZh || card.text || ''
  loc.textEn = card.text || ''
  loc.traits = [...(card.traits || [])]
  if (card.shroud != null) loc.shroud = card.shroud
  if (card.victory != null) loc.victory = card.victory
  api?.info?.(`🔄 地点「${loc.name}${loc.subname ? `（${loc.subname}）` : ''}」已切换至卡面 ${card.code}。`)
  return loc
}

export function switchTimeOfDayLocations(state, pairs, targetSide, api = {}) {
  const switched = []
  for (const [locationId, sideMap] of Object.entries(pairs || {})) {
    const code = sideMap?.[targetSide]
    if (!code) continue
    const updated = switchLocationFace(state, locationId, code, api)
    if (updated) switched.push(updated.id)
  }
  ensureFlags(state).timeOfDay = targetSide
  return switched
}

export function investigatorHasBloodBlight(state, seat) {
  const record = state?.campaign?.investigators?.[seat]
  if (Array.isArray(record?.deck) && record.deck.includes(COB_WEAKNESS_CODE)) return true
  const inv = state?.investigators?.[seat]
  if (inv && [...(inv.deck || []), ...(inv.hand || []), ...(inv.discard || [])].includes(COB_WEAKNESS_CODE)) return true
  if (inv && (inv.threat || []).some(card => card?.code === COB_WEAKNESS_CODE)) return true
  return false
}

export function grantCampaignCard(state, seat, code, reason, api = {}) {
  const campaign = state?.campaign
  const record = campaign?.investigators?.[seat]
  if (!record) return false
  record.deck ||= []
  if (record.deck.includes(code)) return false
  try {
    campaignCardChange(campaign, seat, code, 'add', reason)
  } catch {
    record.deck.push(code)
  }
  if (code === COB_WEAKNESS_CODE) {
    const records = ensureRecords(state)
    const tag = String(record.id || record.code || `seat${seat}`)
    const list = Array.isArray(records.bloodBlightBearers) ? records.bloodBlightBearers : []
    if (!list.includes(tag)) records.bloodBlightBearers = [...list, tag]
  }
  api?.info?.(`🃏 调查员 #${seat + 1} 获得了战役卡牌「${cobCard(code).nameZh}」（${code}）。`)
  return true
}

export function cobStandardTreacheryResolve(state, inv, card, api = {}) {
  const code = String(card?.originalCode || card?.code || '')
  const sealed = sealedBloodOnInvestigator(state, inv.seat)
  switch (code) {
    case '13028': { // Burning Daylight
      if ((inv.actionsLeft || 0) > 0) {
        api.loseAction?.(inv.seat, 1)
        addBloodTokenToBag(state, 1, api)
      } else {
        api.addDoom?.(1)
      }
      return true
    }
    case '13065': { // Echoing in Darkness
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) {
            api.horror?.(inv.seat, 1)
            sealBloodOnInvestigator(state, inv.seat, api)
          }
        },
      })
      return true
    }
    case '13092': { // Sanguine Rebirth
      addBloodTokenToBag(state, 1, api)
      const monster = (state.enemies || []).find(enemy => !enemy.defeated && enemy.exhausted && (enemy.traits || []).includes('Monster'))
      if (monster) monster.exhausted = false
      return true
    }
    case '13094': { // Frenzied Hunger
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) {
            api.damage?.(inv.seat, 1)
            api.horror?.(inv.seat, sealed > 0 ? 2 : 1)
          }
        },
      })
      return true
    }
    case '13095': { // Torturous Transformation
      api.test?.(inv.seat, 'combat', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) api.damage?.(inv.seat, Math.max(1, Number(result.failBy) || 1))
        },
      })
      return true
    }
    case '13096': { // Rotting Remains
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) api.horror?.(inv.seat, Math.max(1, Number(result.failBy) || 1))
        },
      })
      return true
    }
    case '13098': { // Unnatural Strength
      const monster = (state.enemies || []).find(enemy => !enemy.defeated && (enemy.traits || []).includes('Monster'))
      if (monster) {
        monster.exhausted = false
      } else {
        api.drawEncounter?.(inv.seat)
      }
      return true
    }
    case '13099': { // Blighted Blood
      if (!sealBloodOnInvestigator(state, inv.seat, api)) {
        addBloodTokenToBag(state, 1, api)
        api.damage?.(inv.seat, 1)
      }
      return true
    }
    case '13100': { // Grisly Compulsion
      api.test?.(inv.seat, 'willpower', 2 + sealed, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.horror?.(inv.seat, 2) },
      })
      return true
    }
    case '13101': { // Blood Moon (Peril)
      addBloodTokenToBag(state, 1, api)
      return true
    }
    case '13102': { // Bloodthirst
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.damage?.(inv.seat, 1) },
      })
      return true
    }
    case '13104': { // Grasping Hands
      api.test?.(inv.seat, 'agility', 3, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.damage?.(inv.seat, Math.max(1, Number(result.failBy) || 1)) },
      })
      return true
    }
    case '13106': { // Of the Night
      api.test?.(inv.seat, 'agility', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) {
            const monster = (state.enemies || []).find(enemy => !enemy.defeated && (enemy.traits || []).includes('Monster'))
            if (monster && monster.location !== inv.location) monster.location = inv.location
          }
        },
      })
      return true
    }
    case '13107': { // Nowhere to Hide
      api.test?.(inv.seat, 'intellect', 3, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.horror?.(inv.seat, 1) },
      })
      return true
    }
    case '13108': { // Misinformation
      api.test?.(inv.seat, 'intellect', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success && (inv.clues || 0) > 0) api.placeClueOnLocation?.(inv.seat, inv.location, 1)
        },
      })
      return true
    }
    case '13111': { // Feeding Grounds
      api.test?.(inv.seat, 'agility', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) {
            api.damage?.(inv.seat, 1)
            addBloodTokenToBag(state, 1, api)
          }
        },
      })
      return true
    }
    case '13114': { // Morbid Rituals
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => {
          if (!result.success) {
            addBloodTokenToBag(state, 1, api)
            api.horror?.(inv.seat, 1)
          }
        },
      })
      return true
    }
    case '13115': { // In the Shadows
      api.test?.(inv.seat, 'intellect', 3, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.discardRandomHand?.(inv.seat, 1) },
      })
      return true
    }
    case '13116': { // Voices in the Night
      api.test?.(inv.seat, 'willpower', 3, {
        source: { type: 'encounter', code },
        resolve: result => { if (!result.success) api.horror?.(inv.seat, Math.max(1, sealed)) },
      })
      return true
    }
    case '13118': { // The Blood Blight
      api.threat?.(inv.seat, '13118')
      return true
    }
    default:
      return false
  }
}

export function spawnAt(api, code, location) {
  if (typeof api?.spawn === 'function') return api.spawn(code, location)
  if (typeof api?.spawnEnemy === 'function') return api.spawnEnemy(code, location)
  return null
}

export function cobCountZone(scenario, aliases = []) {
  const byCode = new Map()
  for (const alias of aliases) {
    const definitions = [scenario.enemies?.[alias], scenario.treacheries?.[alias], scenario.storyAssets?.[alias]]
      .filter(Boolean)
    const originals = new Set(definitions.map(def => def.originalCode || def.code || alias))
    const code = [...originals][0] || (Object.hasOwn(COB_CARDS, alias) || Object.hasOwn(ALL_CARDS, alias) ? alias : null)
    if (!code || (!Object.hasOwn(COB_CARDS, code) && !Object.hasOwn(ALL_CARDS, code))) {
      throw new Error(`${scenario.id}: 身份别名 ${alias} 缺少目录原卡`)
    }
    byCode.set(code, (byCode.get(code) || 0) + 1)
  }
  return [...byCode]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cardCode, count]) => ({ cardCode, count }))
}

export function cobScenarioManifest(scenario, identities, {
  campaignId = CAMPAIGN_ID,
  status = 'playable',
  layout,
  requiredPackIds = ['core', PACK_ID],
  requiredEncounterGroupIds = [],
  requiredInvestigatorIds = [],
  requiredMechanicIds = [],
  setAsideAliases = [],
  inPlayAliases = [],
  removedAliases = [],
  recordReads = [],
  recordWrites = [],
  behaviorIds = [],
} = {}) {
  const locations = Object.values(scenario.locations).map(location => {
    const identity = identities.locations?.[location.id]
    if (!identity?.originalCode) throw new Error(`${scenario.id}: 地点 ${location.id} 缺少原卡身份`)
    return {
      id: location.id,
      frontCode: identity.originalCode,
      backCode: identity.linkedOriginalCode || identity.originalCode,
      connections: [...location.connections],
    }
  })
  const setAsideLocations = (scenario.setAsideLocations || []).map(id => {
    const code = identities.locations?.[id]?.originalCode
    if (!code) throw new Error(`${scenario.id}: 放在一边的地点 ${id} 缺少身份`)
    return code
  })
  const zones = {
    encounterDeck: cobCountZone(scenario, scenario.encounterDeck),
    setAside: cobCountZone(scenario, setAsideLocations.concat(setAsideAliases)),
    removed: cobCountZone(scenario, removedAliases),
    victory: [],
    ...(inPlayAliases.length ? { inPlay: cobCountZone(scenario, inPlayAliases) } : {}),
  }
  return {
    schemaVersion: CONTENT_SCHEMA_VERSION,
    id: scenario.id,
    campaignId,
    name: scenario.name,
    contentVersion: '1.0.0',
    minRulesVersion: 'n6.0',
    status,
    requiredPackIds,
    requiredEncounterGroupIds,
    requiredInvestigatorIds,
    requiredMechanicIds,
    locations,
    startLocationId: scenario.startLocation,
    zones,
    acts: scenario.acts.map(act => ({ id: act.id })),
    agendas: scenario.agendas.map(agenda => ({ id: agenda.id })),
    resolutionIds: Object.keys(scenario.resolutions),
    recordReads,
    recordWrites,
    behaviorIds,
    layout,
  }
}
