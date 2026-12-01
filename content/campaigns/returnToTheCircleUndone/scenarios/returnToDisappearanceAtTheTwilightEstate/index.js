// 重返暮色庄园失踪事件（returnToDisappearanceAtTheTwilightEstate · 54016）· 章节装配。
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
    'disappearanceAtTheTwilightEstate',
    'spectralPredators',
    'theWatcher',
    'unspeakableFate',
    'unstableRealm',
    'bloodthirstySpirits',
    'chillingMists',
    'returnToDisappearanceAtTheTwilightEstate',
  ],
  requiredMechanicIds: ['tcuPrologue', 'tcuTarot', 'tcuSpectral', 'tcuHaunted', 'tcuWatcher'],
  setAsideAliases: ['05086'],
  recordReads: [
    'missingPersons', 'wasTakenByTheWatcher', 'wasClaimedBySpecters',
    'disappearedIntoTheMist', 'wasPulledIntoTheSpectralRealm', 'piecesOfEvidenceWereLeftBehind',
  ],
  recordWrites: [
    'missingPersons', 'wasTakenByTheWatcher', 'wasClaimedBySpecters',
    'disappearedIntoTheMist', 'wasPulledIntoTheSpectralRealm', 'piecesOfEvidenceWereLeftBehind',
    'youAreBeingHunted',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
