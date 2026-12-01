// 重返时间倒流（returnToTurnBackTime）· 章节装配与注册期清单。
import { scenario, identities, CARD_DATA } from './definition.js'
import { layout } from './layout.js'
import { behavior } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export { scenario, identities, layout, behavior, CARD_DATA }
export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'returnToTheForgottenAge',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'tfaCampaign', 'rttfaCampaign'],
  requiredEncounterGroupIds: [
    'turnBackTime', 'theDoomOfEztli', 'agentsOfYig', 'traps', 'ruins',
    'poison', 'chillingCold', 'serpents',
    'returnToTurnBackTime', 'returnToTheDoomOfEztli', 'venomousHate', 'temporalHunters',
  ],
  requiredMechanicIds: [
    'tfaExploration', 'tfaSupplies', 'tfaVengeance', 'tfaPoisoned', 'tfaRelicOfAges',
    'tfaYigsFury',
  ],
  setAsideLocations: ['chamberOfTime'],
  setAsideAliases: ['04303', '53018', '04296', '04078', '04078', '04078', '04102', '04102', '04102', '04102'],
  recordReads: [
    'theInvestigatorsWereForcedToWaitForAdditionalSupplies',
    'theInvestigatorsClearedAPathToTheEztliRuins',
    'theInvestigatorsRecruitedTheHelpOfAnotherExpedition',
    'theInvestigatorsTurnedBackTime',
    'theInvestigatorsFellIntoTheDepths',
    'theNexusIsNear',
    'theBraziersAreLit',
    'theBraziersRemainUnlit',
    'yigsFury',
  ],
  recordWrites: [
    'theFabricOfTimeIsUnwoven',
    'theInvestigatorsSealedTheRelicOfAgesForever',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
