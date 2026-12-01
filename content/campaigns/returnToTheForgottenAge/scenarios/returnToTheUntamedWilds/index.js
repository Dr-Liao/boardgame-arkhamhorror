// 重返荒莽密林（returnToTheUntamedWilds）· 章节装配与注册期清单。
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
    'theUntamedWilds', 'wilds', 'rainforest', 'serpents',
    'guardiansOfTime', 'agentsOfYig', 'poison', 'ancientEvils',
    'returnToTheUntamedWilds', 'returnToTheRainforest', 'doomedExpedition',
  ],
  requiredMechanicIds: ['tfaExploration', 'tfaSupplies', 'tfaVengeance', 'tfaPoisoned'],
  setAsideLocations: ['ruinsOfEztli', 'templeOfTheFang', 'overgrownRuins'],
  setAsideAliases: ['04051', '04052', '04102', '04102', '04102', '04102'],
  recordReads: [
    'theInvestigatorsWereForcedToWaitForAdditionalSupplies', 'ichtacaObservedYourProgressWithKeenInterest',
    'alejandroFollowedTheInvestigatorsIntoTheRuins', 'ichtacaIsWaryOfTheInvestigators',
    'theInvestigatorsHaveEarnedIchtacasTrust', 'alejandroChoseToRemainAtCamp',
    'theInvestigatorsClearedAPathToTheEztliRuins',
  ],
  recordWrites: [
    'theInvestigatorsWereForcedToWaitForAdditionalSupplies', 'ichtacaObservedYourProgressWithKeenInterest',
    'alejandroFollowedTheInvestigatorsIntoTheRuins', 'ichtacaIsWaryOfTheInvestigators',
    'theInvestigatorsHaveEarnedIchtacasTrust', 'alejandroChoseToRemainAtCamp',
    'theInvestigatorsClearedAPathToTheEztliRuins',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
