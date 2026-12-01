// 重返隐秘之名（returnToTheSecretName · 54029）· 章节装配。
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
    'theSecretName',
    'rats',
    'cityOfTheDamned',
    'unspeakableFate',
    'unstableRealm',
    'hexcraft',
    'returnToTheSecretName',
  ],
  requiredMechanicIds: [
    'tcuChaos', 'tcuHaunted', 'tcuSpectral', 'tcuMemento', 'tcuCampaignAssets', 'tcuCosmos',
  ],
  setAsideAliases: ['05149', '05150', '05144', '05144'],
  recordReads: [
    'theInvestigatorsAreMembersOfTheLodge', 'theInvestigatorsAreEnemiesOfTheLodge',
    'theInvestigatorsLearnedNothingOfTheLodgesSchemes', 'theInvestigatorsAreNeverSeenOrHeardFromAgain',
  ],
  recordWrites: [
    'theInvestigatorsToldTheLodgeAboutTheCoven', 'theInvestigatorsHidTheirKnowledgeOfTheCoven',
    'mementosDiscovered', 'meddledWithThePast',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
