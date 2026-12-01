// 重返幽嘶深渊（returnToTheDepthsOfYoth）· 章节装配与注册期清单。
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
    'theDepthsOfYoth', 'agentsOfYig', 'ruins', 'poison',
    'returnToTheDepthsOfYoth', 'venomousHate', 'doomedExpedition',
  ],
  requiredMechanicIds: [
    'tfaExploration', 'tfaSupplies', 'tfaVengeance', 'tfaYigsFury', 'tfaPoisoned', 'tfaRelicOfAges',
  ],
  setAsideLocations: [],
  setAsideAliases: [
    '53018', '53060', '04296', '04303', '04102', '04102', '04102', '04102',
  ],
  recordReads: [
    'yigsFury', 'theHarbingerIsStillAlive', 'youAreForgingYourOwnWay', 'ichtacasFaithIsRestored',
    'ichtacaIsSetAgainstYou', 'theRelicIsMissing', 'theInvestigatorsFoundTheMissingRelic',
  ],
  recordWrites: [
    'yigsFury', 'theHarbingerIsStillAlive', 'ichtacaIsSetAgainstYou',
    'theInvestigatorsFoundTheMissingRelic', 'theRelicIsMissing',
    'theInvestigatorsFellIntoTheDepths', 'theNexusIsNear',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
