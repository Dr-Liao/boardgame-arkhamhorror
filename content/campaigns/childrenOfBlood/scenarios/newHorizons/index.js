// 第二章：新地平线（New Horizons · 13031）· 章节装配导出。
import { CAMPAIGN_ID, PACK_ID, cobScenarioManifest } from '../../shared.js'
import {
  scenario, identities, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK, ENCOUNTER_DECK_CODES,
  SET_ASIDE_CODES, FACTORY_DAY_NIGHT_PAIRS, CAVE_DEPTH_PAIRS, ZBURAMOARTE_FORMS,
  START_LOCATION, LOCATIONS, ACTS, AGENDAS, ALT_AGENDAS, STAGE_CARDS, RESOLUTION_KEYS, TOKEN_MEANINGS,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, applyNewHorizonsMode } from './behavior.js'

export const manifest = cobScenarioManifest(scenario, identities, {
  campaignId: CAMPAIGN_ID,
  status: 'playable',
  layout,
  requiredPackIds: ['core', PACK_ID],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_CODES],
  recordReads: ['searchAfterDark'],
  recordWrites: [
    'searchAfterDark',
    'investigatorsDidNotCompleteTheirSearch',
    'investigatorsCompletedTheirSearch',
    'investigatorsLeftZburamoarteAlive',
    'investigatorsDefeatedZburamoarte',
    'investigatorsWereLeftToTheCultsMercy',
    'bloodTokensInBag',
    'bloodBlightBearers',
  ],
  behaviorIds: [behavior.id],
})
manifest.referenceCode = '13031'

export {
  scenario, identities, layout, behavior, CARD_DATA, ENCOUNTER_GROUPS, ENCOUNTER_DECK,
  ENCOUNTER_DECK_CODES, SET_ASIDE_CODES, FACTORY_DAY_NIGHT_PAIRS, CAVE_DEPTH_PAIRS,
  ZBURAMOARTE_FORMS, START_LOCATION, LOCATIONS, ACTS, AGENDAS, ALT_AGENDAS,
  STAGE_CARDS, RESOLUTION_KEYS, TOKEN_MEANINGS, CONNECTIONS, applyNewHorizonsMode,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
