// 独立支线《致命电影》（Film Fatale · 72001）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SETUP_LOCATION_IDS, SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES,
  COSMIC_LOCATION_IDS, JUNGLE_LOCATION_IDS, GOTHIC_LOCATION_IDS,
  ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ALL_ACT_CODES, INITIAL_ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES,
  ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS, START_LOCATION,
  FEATURE_FILMS, BRANCH_KEYS, PROP_CODES,
  HELIOS_TELESCOPE_CODE, STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE,
  ERIKA_STRAND_CODE, ANDRE_PATEL_CODE, REFERENCE_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary, implementedEntryFlags } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

// 本关核心奖励/剧情非玩家卡条目（一卡一文件，位于 src/cards/encounter-entries/filmFatale/filmFatale/）：
//   72005 赫利俄斯望远镜 / 72006 巨蛇之杖 / 72007 受诅咒的斗篷 / 72024 安德烈·帕特尔
export const implementedEncounterCodes = Object.freeze(['72005', '72006', '72007', '72024'])
export const behaviorEntryCodes = Object.freeze(['72005', '72006', '72007', '72024'])

export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'filmFatale',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'filmFataleCampaign'],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  recordReads: [
    'featureFilm',
    'theInvestigatorsMadeTheirCallTime',
    'andrePatelJoinedTheInvestigators',
  ],
  recordWrites: [
    'featureFilm',
    'theInvestigatorsMadeTheirCallTime',
    'andrePatelJoinedTheInvestigators',
    'andrePatelDisappearedOnLotC',
    'cosmicJourneyCompleted',
    'forgottenIslandCompleted',
    'abominableContessaCompleted',
    'lotCFellToMadness',
    'earnedRelicProps',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = REFERENCE_CODE

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SETUP_LOCATION_IDS, SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES,
  COSMIC_LOCATION_IDS, JUNGLE_LOCATION_IDS, GOTHIC_LOCATION_IDS,
  ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ALL_ACT_CODES, INITIAL_ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES,
  ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS, START_LOCATION,
  FEATURE_FILMS, BRANCH_KEYS, PROP_CODES,
  HELIOS_TELESCOPE_CODE, STAFF_OF_THE_SERPENT_CODE, ACCURSED_CAPE_CODE,
  ERIKA_STRAND_CODE, ANDRE_PATEL_CODE, REFERENCE_CODE,
  scenarioSummary, implementedEntryFlags,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
