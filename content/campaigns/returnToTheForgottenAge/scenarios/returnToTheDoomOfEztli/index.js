// 重返埃兹特里的覆灭（returnToTheDoomOfEztli）· 章节装配与注册期清单。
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
    'theDoomOfEztli', 'agentsOfYig', 'traps', 'ruins', 'poison', 'chillingCold', 'serpents',
    'returnToTheDoomOfEztli', 'venomousHate', 'temporalHunters',
  ],
  requiredMechanicIds: ['tfaExploration', 'tfaSupplies', 'tfaVengeance', 'tfaPoisoned', 'tfaRelicOfAges'],
  setAsideLocations: ['chamberOfTime'],
  setAsideAliases: ['04061', '53018', '04078', '04078', '04078', '04102', '04102', '04102', '04102'],
  recordReads: [
    'theInvestigatorsWereForcedToWaitForAdditionalSupplies', 'theInvestigatorsRecoveredTheRelicOfAges',
    'alejandroRecoveredTheRelicOfAges', 'yigsFury',
  ],
  recordWrites: [
    'theInvestigatorsRecoveredTheRelicOfAges', 'alejandroRecoveredTheRelicOfAges',
    'theHarbingerIsStillAlive', 'yigsFury',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
