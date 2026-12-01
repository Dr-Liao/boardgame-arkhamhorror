// 重返黑色王座（returnToBeforeTheBlackThrone · 54056）· 章节装配。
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
    'beforeTheBlackThrone',
    'agentsOfAzathoth',
    'pentagram',
    'unspeakableFate',
    'impendingEvils',
    'returnToBeforeTheBlackThrone',
  ],
  requiredMechanicIds: ['tcuCosmos', 'tcuChaos', 'tcuHaunted'],
  setAsideAliases: ['05088', '54061', '54061', '54061', '54061'],
  inPlayAliases: [CARD_DATA.AZATHOTH],
  recordReads: [
    'thePathWindsBeforeYou', 'youHaveAcceptedYourFate', 'youHaveRejectedYourFate', 'mementosDiscovered',
  ],
  recordWrites: [
    'azathothDevouredTheUniverse', 'theLeadInvestigatorHasJoinedThePipersOfAzathoth',
    'azathothSlumbersForNow', 'theInvestigatorsSignedTheBlackBookOfAzathoth',
    'theInvestigatorsReversedTheIncantation',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
