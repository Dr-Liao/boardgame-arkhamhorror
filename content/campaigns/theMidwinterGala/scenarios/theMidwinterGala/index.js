// 独立支线《仲冬晚会》（The Midwinter Gala · 71001）· 章节装配。
//
// 引擎钩子契约见 behavior.js 文件头；真实引擎读点：startLocation / preScenarioSetup / setupLocations /
// locationPlaced / afterDeckSetup / actions + performAction / actReveal / agendaReveal /
// checkObjectives / enemyDefeated / phaseBegan / resolveChaosToken / applyTokenEffect / tokenMeanings / resolution。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, GROUND_FLOOR_IDS, SECOND_FLOOR_IDS, PRIVATE_LOCATION_IDS,
  FACTIONS, FACTION_ORDER, BLOODLESS_SILENT_CODE, BLOODLESS_UNLEASHED_CODE,
  PALE_LANTERN_HYPNOTIC_CODE, PALE_LANTERN_BEGUILING_CODE, DECLAN_PEARCE_CODE, JEWEL_OF_SARNATH_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary, implementedEntryFlags, calculateScore, bonusXpForScore } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'
import { CAMPAIGN_ID, PACK_ID, REFERENCE_CODE } from '../../shared.js'

// 本关剧情资产条目（一卡一文件，位于 src/cards/encounter-entries/theMidwinterGala/theMidwinterGala/）。
export const implementedEncounterCodes = Object.freeze([
  '71016', '71022', '71028', '71034', '71040', '71046', '71052',
])
export const behaviorEntryCodes = implementedEncounterCodes

export const manifest = scenarioManifest(scenario, identities, {
  campaignId: CAMPAIGN_ID,
  status: 'playable',
  layout,
  requiredPackIds: ['core', PACK_ID],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  recordReads: ['alliedFaction', 'rivalFaction'],
  recordWrites: [
    'alliedFaction',
    'rivalFaction',
    'jewelOfSarnathOwner',
    'jewelOfSarnathEarned',
    'theInvestigatorsSurvivedTheMidwinterGala',
    'theInvestigatorsWereDefeatedAtTheMidwinterGala',
    'factionEnding',
    'factionRewardNote',
    'guestRewardsEarned',
    'midwinterScore',
    'midwinterBonusXp',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = REFERENCE_CODE

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, GROUND_FLOOR_IDS, SECOND_FLOOR_IDS, PRIVATE_LOCATION_IDS,
  FACTIONS, FACTION_ORDER, BLOODLESS_SILENT_CODE, BLOODLESS_UNLEASHED_CODE,
  PALE_LANTERN_HYPNOTIC_CODE, PALE_LANTERN_BEGUILING_CODE, DECLAN_PEARCE_CODE, JEWEL_OF_SARNATH_CODE,
  scenarioSummary, implementedEntryFlags, calculateScore, bonusXpForScore,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
