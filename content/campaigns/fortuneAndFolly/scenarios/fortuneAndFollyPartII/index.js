// 独立支线《时运与愚行》第二部分：正式劫案（fortuneAndFollyPartII · 88001）· 章节装配。
import {
  scenario, identities, CARD_DATA, SCENARIO_TEXT, LOCATIONS, LOCATION_COORDINATES,
  SET_ASIDE_LOCATION_IDS, SET_ASIDE_ALIASES, ENCOUNTER_DECK, ENCOUNTER_GROUPS,
  ACT_CODES, AGENDA_CODES, ACT_STAGES, AGENDA_STAGES, ACTS, AGENDAS, STAGE_CARDS, RESOLUTION_KEYS,
  START_LOCATION, PUBLIC_LOCATION_IDS, RESTRICTED_LOCATION_IDS, SETUP_LOCATION_IDS,
  PART2_TASK_KEYS, FORTUNES_CHOSEN_CODES, PLAN_IN_SHAMBLES_CODES, PLAN_IN_SHAMBLES_DECK_CODES,
  ABARRAN_UNLEASHED_CODE, DIMENSIONAL_SHAMBLER_CODE, WELLSPRING_STABLE_CODE,
} from './definition.js'
import { layout, CONNECTIONS } from './layout.js'
import { behavior, scenarioSummary, revealStaffAccessHallway } from './behavior.js'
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
  recordReads: [
    'partICompleted', 'alarmLevel', 'alarmLevelsBySeat', 'checkpointAlarmReduction',
    'completedTasks', 'inspectedRooms', 'assignedRolesBySeat', 'practicedRoles',
    'stashedCards', 'wellspringClues', 'investigatorsNeedTimeToRest',
    'foundAVent', 'impersonatedAHighRoller', 'convincedIsamaraToParticipateInTheHeist',
    'obtainedAnEmployeeUniform', 'stoleAbarransKeys', 'cleanedOutTheHouse',
  ],
  recordWrites: [
    'alarmLevel', 'alarmLevelsBySeat', 'completedTasks', 'assignedRolesBySeat',
    'theVentIsOpen', 'wonACultistMedallion', 'observedTheStaff', 'foundAbarransSigil',
    'obtainedASchematic', 'impersonatedAGuard', 'stayedOutOfSight', 'deliveredADecoyPackage',
    'isamaraMesmerizedTheGuardsWithHerSong', 'heistTasksCompleted', 'isamaraInPlayAtEnd',
    'theCellMeddledInAbarransAffairs', 'stoleTheWellspringOfFortune', 'escapedWithoutWellspring',
    'abarranRetainedTheWellspring', 'fortunesChosenBoundWithBadLuck', 'wellspringBearer',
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
  PART2_TASK_KEYS, FORTUNES_CHOSEN_CODES, PLAN_IN_SHAMBLES_CODES, PLAN_IN_SHAMBLES_DECK_CODES,
  ABARRAN_UNLEASHED_CODE, DIMENSIONAL_SHAMBLER_CODE, WELLSPRING_STABLE_CODE,
  scenarioSummary, revealStaffAccessHallway,
}

export default { scenario, identities, layout, behavior, manifest, CARD_DATA }
