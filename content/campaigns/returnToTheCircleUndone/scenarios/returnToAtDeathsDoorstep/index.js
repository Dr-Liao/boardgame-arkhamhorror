// 重返死亡门前（returnToAtDeathsDoorstep · 54024）· 章节装配。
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
    'atDeathsDoorstep',
    'silverTwilightLodge',
    'spectralPredators',
    'theWatcher',
    'bloodthirstySpirits',
    'unspeakableFate',
    'chillingMists',
    'unstableRealm',
    'returnToAtDeathsDoorstep',
  ],
  requiredMechanicIds: ['tcuHaunted', 'tcuSpectral', 'tcuWatcher', 'tcuChaos'],
  setAsideAliases: [
    '05085', '05086', '05087', '05087',
    '54068', '54068', '54069', '54069',
    '05078', '05079', '05080', '05081', '05082', '05083', '05084', '54028',
  ],
  inPlayAliases: ['54025'],
  recordReads: ['missingPersons', 'piecesOfEvidenceWereLeftBehind'],
  recordWrites: [
    'theInvestigatorsAreOnGavriellasTrail', 'theInvestigatorsAreOnJeromesTrail',
    'theInvestigatorsAreOnPennysTrail', 'theInvestigatorsAreOnValentinosTrail',
    'theInvestigatorsEscapedTheSpectralRealm', 'theInvestigatorsLearnedNothingOfTheLodgesSchemes',
    'theInvestigatorsAreNeverSeenOrHeardFromAgain',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
