// 重返聚合幻灭（returnToUnionAndDisillusion · 54046）· 章节装配。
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
    'unionAndDisillusion',
    'anettesCoven',
    'silverTwilightLodge',
    'spectralPredators',
    'theWatcher',
    'unspeakableFate',
    'unstableRealm',
    'impendingEvils',
    'chillingMists',
    'returnToUnionAndDisillusion',
  ],
  requiredMechanicIds: [
    'tcuCircle', 'tcuBraziers', 'tcuChaos', 'tcuSpectral', 'tcuWatcher',
    'tcuHaunted', 'tcuHeretics', 'tcuCampaignAssets',
  ],
  setAsideAliases: [
    '05272', '05086', '05087', '05087',
    '05090', '05090', '05090', '05091',
    '05095', '05095', '05095', '05096', '05097', '05097',
    '05258', '05259', '05260', '05261',
  ],
  recordReads: [
    'theInvestigatorsSidedWithTheLodge', 'theInvestigatorsSidedWithTheCoven',
    'missingPersons', 'wasTakenByTheWatcher', 'wasClaimedBySpecters', 'disappearedIntoTheMist',
    'theInvestigatorsAreOnGavriellasTrail', 'theInvestigatorsAreOnJeromesTrail',
    'theInvestigatorsAreOnPennysTrail', 'theInvestigatorsAreOnValentinosTrail',
    'theInvestigatorsAreDeceivingTheLodge', 'theInvestigatorsWereInductedIntoTheInnerCircle',
    'theInvestigatorsHidTheirKnowledgeOfTheCoven', 'theInvestigatorsKeptsTheirMementosHidden',
    'erynnJoinedTheInvestigators', 'josefIsAliveAndWell', 'josefDisappearedIntoTheMist',
    'theWitchesSpellWasCast', 'hereticsWereUnleashedUntoArkham',
    'gavriellaIsAlive', 'jeromeIsAlive', 'pennyIsAlive', 'valentinoIsAlive',
  ],
  recordWrites: [
    'theInvestigatorsSidedWithTheLodge', 'theInvestigatorsSidedWithTheCoven',
    'gavriellaIsAlive', 'jeromeIsAlive', 'pennyIsAlive', 'valentinoIsAlive',
    'gavriellaIsDead', 'jeromeIsDead', 'pennyIsDead', 'valentinoIsDead',
    'theTrueWorkOfTheSilverTwilightLodgeHasBegun', 'carlSanfordPossessesTheSecretsOfTheUniverse',
    'anetteMasonIsPossessedByEvil', 'theCovenOfKeziahHoldsTheWorldInItsGrasp',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
