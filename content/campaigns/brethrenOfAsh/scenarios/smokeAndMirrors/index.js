// 《灰烬同袍会》· 第二章《迷烟重重》（smokeAndMirrors · 12133）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, DOWNTOWN_IDS, UPTOWN_IDS, MISKATONIC_IDS, FIXED_ARKHAM_IDS,
  SERVANT_OF_FLAME_CODE, MARK_OF_ELOKOSS_CODE, PEOPLE_OF_ARKHAM_CODES,
  WHIPPOORWILL_CODE, EAGER_FOR_DEATH_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export const implementedEncounterCodes = Object.freeze([])
export const behaviorEntryCodes = Object.freeze([])

export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'brethrenOfAsh',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'boaCampaign'],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  recordReads: [
    'miskatonicUniversityBurned',
    'investigatorsSavedMiskatonicUniversity',
    'drHenryArmitageBearer',
  ],
  recordWrites: [
    'servantOfElokoss',
    'investigatorsDiscoveredTheCultsWhereabouts',
    'investigatorsFailedInTheirSearch',
    'investigatorsKilledTheServantOfFlame',
    'investigatorsScouredArkhamForAnswers',
    'investigatorsStirredUpTrouble',
    'theServantOfFlameEscaped',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = '12133'

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, DOWNTOWN_IDS, UPTOWN_IDS, MISKATONIC_IDS, FIXED_ARKHAM_IDS,
  SERVANT_OF_FLAME_CODE, MARK_OF_ELOKOSS_CODE, PEOPLE_OF_ARKHAM_CODES,
  WHIPPOORWILL_CODE, EAGER_FOR_DEATH_CODE,
  scenarioSummary,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
