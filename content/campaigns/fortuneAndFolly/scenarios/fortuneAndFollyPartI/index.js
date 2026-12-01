// 独立支线《时运与愚行》第一部分：踩点筹备（fortuneAndFollyPartI · 88001）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, PUBLIC_LOCATION_IDS, RESTRICTED_LOCATION_IDS, SETUP_LOCATION_IDS,
  PART1_TASK_KEYS, ROLE_UNPRACTICED_CODES, ROLE_PRACTICED_CODES,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary, assignRoles } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export const implementedEncounterCodes = Object.freeze(['88043', '88044', '88045'])
export const behaviorEntryCodes = Object.freeze(['88043', '88044', '88045'])

export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'fortuneAndFolly',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'fofCampaign'],
  requiredEncounterGroupIds: [...ENCOUNTER_GROUPS],
  requiredInvestigatorIds: [],
  requiredMechanicIds: [],
  setAsideAliases: [...SET_ASIDE_ALIASES],
  recordReads: [],
  recordWrites: [
    'alarmLevel', 'alarmLevelsBySeat', 'checkpointAlarmReduction',
    'completedTasks', 'inspectedRooms', 'assignedRoles', 'assignedRolesBySeat',
    'practicedRoles', 'stashedCards', 'wellspringClues', 'stakeoutClues',
    'investigatorsNeedTimeToRest', 'skippedPartI', 'partICompleted', 'casinoAlarmRaised',
    'foundAVent', 'impersonatedAHighRoller', 'convincedIsamaraToParticipateInTheHeist',
    'obtainedAnEmployeeUniform', 'stoleAbarransKeys', 'cleanedOutTheHouse',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = '88001'

export {
  scenario, identities, layout, behavior, CARD_DATA, SCENARIO_TEXT,
  LOCATIONS, LOCATION_COORDINATES, CONNECTIONS,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, PUBLIC_LOCATION_IDS, RESTRICTED_LOCATION_IDS, SETUP_LOCATION_IDS,
  PART1_TASK_KEYS, ROLE_UNPRACTICED_CODES, ROLE_PRACTICED_CODES,
  scenarioSummary, assignRoles,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
