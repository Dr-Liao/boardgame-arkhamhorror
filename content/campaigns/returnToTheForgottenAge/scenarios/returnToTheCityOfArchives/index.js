// 重返天机之城（returnToTheCityOfArchives）· 章节装配与注册期清单。
import { scenario, identities, CARD_DATA, SET_ASIDE_LOCATIONS } from './definition.js'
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
    'theCityOfArchives', 'agentsOfYogSothoth', 'lockedDoors', 'chillingCold', 'strikingFear',
    'returnToTheCityOfArchives',
  ],
  requiredMechanicIds: ['tfaSupplies'],
  setAsideLocations: [...SET_ASIDE_LOCATIONS],
  setAsideAliases: ['04256', '04264', '04264', '04264', '04264'],
  recordReads: [
    'theInvestigatorsCooperatedWithTheYithians', 'theInvestigatorsResistedCaptivity',
  ],
  recordWrites: [
    'theInvestigatorsCooperatedWithTheYithians', 'theInvestigatorsResistedCaptivity',
    'theInvestigatorsHadTheirMemoriesExpunged', 'theProcessWasPerfected',
    'theProcessWasSuccessful', 'theProcessBackfired', 'theProcessBackfiredSpectacularly',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
