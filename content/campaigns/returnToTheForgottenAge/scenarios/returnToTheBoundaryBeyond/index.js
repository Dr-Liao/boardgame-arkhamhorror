// 重返界限彼端（returnToTheBoundaryBeyond）· 章节装配与注册期清单。
import { scenario, identities, PRESENT_LOCATIONS, ANCIENT_LOCATIONS, CARD_DATA } from './definition.js'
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
    'theBoundaryBeyond', 'poison', 'pnakoticBrotherhood', 'guardiansOfTime',
    'returnToTheBoundaryBeyond', 'temporalHunters', 'cultOfPnakotus', 'venomousHate',
  ],
  requiredMechanicIds: ['tfaSupplies', 'tfaVengeance', 'tfaRelicOfAges'],
  setAsideAliases: ['04186', '04167', '04164', '04102', '04102', '04102', '04102', '53018'],
  recordReads: [
    'theInvestigatorsForgedABondWithIchtaca', 'theInvestigatorsFoundTheMissingRelic',
    'theInvestigatorsRescuedAlejandro', 'theHarbingerIsStillAlive', 'yigsFury',
    'pathsAreKnownToYou', 'ichtacaHasConfidenceInYou',
  ],
  recordWrites: [
    'pathsAreKnownToYou', 'ichtacaHasConfidenceInYou', 'yigsFury', 'theHarbingerIsStillAlive',
  ],
  behaviorIds: [behavior.id],
})
manifest.explorationLocations = Object.keys(ANCIENT_LOCATIONS)
manifest.presentDayLocations = Object.keys(PRESENT_LOCATIONS)
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
