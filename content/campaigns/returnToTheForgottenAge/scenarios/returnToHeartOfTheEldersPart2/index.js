// 重返久远腹地（下）（returnToHeartOfTheEldersPart2）· 章节装配与注册期清单。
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
    'knyan', 'sharedHeartOfTheElders', 'agentsOfYig', 'ruins', 'traps', 'poison',
    'returnToKnyan', 'venomousHate',
  ],
  requiredMechanicIds: ['tfaExploration', 'tfaSupplies', 'tfaPoisoned', 'tfaVengeance'],
  setAsideAliases: ['04227', '53018', '04102', '04102', '04102', '04102'],
  recordReads: [
    'theJungleWatches', 'yigsFury', 'theHarbingerIsStillAlive', 'theInvestigatorsRescuedAlejandro',
  ],
  recordWrites: ['yigsFury', 'theHarbingerIsStillAlive'],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
