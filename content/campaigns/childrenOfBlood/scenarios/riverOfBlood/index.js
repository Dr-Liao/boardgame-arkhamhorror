// 第一章：血河（River of Blood · 13001）· 章节装配导出。
import { CAMPAIGN_ID, PACK_ID, cobScenarioManifest } from '../../shared.js'
import {
  scenario, identities, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK, ENCOUNTER_DECK_CODES,
  SET_ASIDE_CODES, DAWN_DUSK_PAIRS, JULIA_STERN_FORMS, LAIR_LOCATION_IDS,
  START_LOCATION, LOCATIONS, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS, TOKEN_MEANINGS,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, switchDawnDusk } from './behavior.js'

export const manifest = cobScenarioManifest(scenario, identities, {
  campaignId: CAMPAIGN_ID,
  status: 'playable',
  layout,
  requiredPackIds: ['core', PACK_ID],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_CODES],
  recordReads: [],
  recordWrites: [
    'investigatorsFailedToStopJuliaStern',
    'investigatorsSparedJuliaStern',
    'investigatorsKilledJuliaStern',
    'bloodTokensInBag',
    'bloodBlightBearers',
  ],
  behaviorIds: [behavior.id],
})
manifest.referenceCode = '13001'

export {
  scenario, identities, layout, behavior, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK,
  ENCOUNTER_DECK_CODES, SET_ASIDE_CODES, DAWN_DUSK_PAIRS, JULIA_STERN_FORMS,
  LAIR_LOCATION_IDS, START_LOCATION, LOCATIONS, ACTS, AGENDAS, STAGE_CARDS,
  RESOLUTION_KEYS, TOKEN_MEANINGS, CONNECTIONS, switchDawnDusk,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
