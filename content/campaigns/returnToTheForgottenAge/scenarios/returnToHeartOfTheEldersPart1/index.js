// 重返久远腹地（上）（returnToHeartOfTheEldersPart1）· 章节装配与注册期清单。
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
    'heartOfTheEldersPart1', 'pillarsOfJudgment', 'sharedHeartOfTheElders',
    'rainforest', 'serpents', 'poison',
    'returnToPillarsOfJudgment', 'returnToTheRainforest', 'doomedExpedition',
  ],
  requiredMechanicIds: ['tfaExploration', 'tfaSupplies', 'tfaPoisoned', 'tfaVengeance'],
  setAsideAliases: ['04102', '04102', '04102', '04102', '53046b', '53018'],
  recordReads: [
    'pathsAreKnownToYou', 'theInvestigatorsMappedOutTheWayForward',
  ],
  recordWrites: [
    'pathsAreKnownToYou', 'theJungleWatches', 'yigsFury',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
