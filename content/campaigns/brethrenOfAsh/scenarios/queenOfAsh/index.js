// 《灰烬同袍会》· 第三章《灰烬女王》（queenOfAsh · 12168）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, SETUP_LOCATION_IDS, SEWER_TUNNEL_IDS,
  ELOKOSS_FAINT_CODE, ELOKOSS_MOTHER_CODE, QUEENS_KNIGHT_CODE, HERALD_OF_FLAME_CODE,
  SERVANT_OF_FLAME_CODE, COLLECTOR_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary, flipElokossToMother } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export const implementedEncounterCodes = Object.freeze(['12181'])
export const behaviorEntryCodes = Object.freeze(['12181'])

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
    'servantOfElokoss',
    'investigatorsDiscoveredTheCultsWhereabouts',
    'investigatorsFailedInTheirSearch',
    'investigatorsKilledTheServantOfFlame',
    'investigatorsScouredArkhamForAnswers',
    'investigatorsStirredUpTrouble',
    'theServantOfFlameEscaped',
  ],
  recordWrites: [
    'elokossWasReborn',
    'investigatorsDefeatedElokossAndTheBrethrenOfAsh',
    'investigatorsStoppedElokosssGloriousRebirth',
    'investigatorsFloodedTheBrethrenOfAshsSummoningRitual',
    'collectorEarned',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = '12168'

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, SETUP_LOCATION_IDS, SEWER_TUNNEL_IDS,
  ELOKOSS_FAINT_CODE, ELOKOSS_MOTHER_CODE, QUEENS_KNIGHT_CODE, HERALD_OF_FLAME_CODE,
  SERVANT_OF_FLAME_CODE, COLLECTOR_CODE,
  flipElokossToMother, scenarioSummary,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
