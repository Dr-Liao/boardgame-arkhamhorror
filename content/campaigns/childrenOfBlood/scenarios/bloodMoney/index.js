// 第三章：血钱（Blood Money · 13068）· 章节装配导出。
import { CAMPAIGN_ID, PACK_ID, cobScenarioManifest } from '../../shared.js'
import {
  scenario, identities, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK, ENCOUNTER_DECK_CODES,
  SET_ASIDE_CODES, FOYER_FACES, HOWARD_WILKES_FORMS, JULIA_BLOOD_MONEY_FORMS,
  START_LOCATION, LOCATIONS, ACTS, AGENDAS, ALT_AGENDA2, STAGE_CARDS, RESOLUTION_KEYS, TOKEN_MEANINGS,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, flipFoyerFace } from './behavior.js'

export const manifest = cobScenarioManifest(scenario, identities, {
  campaignId: CAMPAIGN_ID,
  status: 'playable',
  layout,
  requiredPackIds: ['core', PACK_ID],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_CODES],
  recordReads: [
    'investigatorsDefeatedZburamoarte',
    'investigatorsKilledJuliaStern',
    'bloodBlightBearers',
  ],
  recordWrites: [
    'investigatorsStoppedTheChildrenOfBlood',
    'investigatorsFailedToStopTheChildrenOfBlood',
    'earnedChosenOfZburamoarte',
    'bloodTokensInBag',
    'bloodBlightBearers',
  ],
  behaviorIds: [behavior.id],
})
manifest.referenceCode = '13068'

export {
  scenario, identities, layout, behavior, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK,
  ENCOUNTER_DECK_CODES, SET_ASIDE_CODES, FOYER_FACES, HOWARD_WILKES_FORMS,
  JULIA_BLOOD_MONEY_FORMS, START_LOCATION, LOCATIONS, ACTS, AGENDAS, ALT_AGENDA2,
  STAGE_CARDS, RESOLUTION_KEYS, TOKEN_MEANINGS, CONNECTIONS, flipFoyerFace,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
