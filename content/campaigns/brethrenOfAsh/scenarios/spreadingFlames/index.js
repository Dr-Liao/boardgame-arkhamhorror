// 《灰烬同袍会》· 第一章《烈火渐起》（spreadingFlames · 12105）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, SETUP_LOCATION_IDS, SERVANT_OF_FLAME_CODE, BYSTANDER_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export const implementedEncounterCodes = Object.freeze(['12115'])
export const behaviorEntryCodes = Object.freeze(['12115'])

export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'brethrenOfAsh',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'boaCampaign'],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  recordReads: [],
  recordWrites: [
    'investigatorsDefeatedTheirMaskedPursuer',
    'investigatorsSavedMiskatonicUniversity',
    'miskatonicUniversityBurned',
    'drHenryArmitageBearer',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = '12105'

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, SETUP_LOCATION_IDS, SERVANT_OF_FLAME_CODE, BYSTANDER_CODE,
  scenarioSummary,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
