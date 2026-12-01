// 重返崇高利益（returnToForTheGreaterGood · 54042）· 章节装配。
import { scenario, identities, CARD_DATA } from './definition.js'
import { layout } from './layout.js'
import { behavior } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export { scenario, identities, layout, behavior, CARD_DATA }
export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'returnToTheCircleUndone',
  status: 'playable',
  layout,
  requiredPackIds: ['core', 'tcuCampaign', 'rttcuCampaign'],
  requiredEncounterGroupIds: [
    'forTheGreaterGood',
    'silverTwilightLodge',
    'pentagram',
    'lockedDoors',
    'cityOfTheDamned',
    'impendingEvils',
    'returnToForTheGreaterGood',
  ],
  requiredMechanicIds: ['tcuCampaignAssets', 'tcuChaos'],
  setAsideAliases: ['05217', '05217b', '05220', '05227', '05228'],
  recordReads: ['theInvestigatorsAreMembersOfTheLodge'],
  recordWrites: [
    'theGuardianOfTheTrapEmerged',
    'theGuardianOfTheTrapEmergedAndWasDefeated',
    'theInvestigatorsDiscoveredHowToOpenThePuzzleBox',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
