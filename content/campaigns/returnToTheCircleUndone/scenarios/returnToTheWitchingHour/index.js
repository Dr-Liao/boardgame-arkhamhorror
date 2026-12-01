// 重返巫异时刻（returnToTheWitchingHour · 54017）· 章节装配。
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
    'theWitchingHour',
    'anettesCoven',
    'strikingFear',
    'cityOfTheDamned',
    'hexcraft',
    'impendingEvils',
    'returnToTheWitchingHour',
  ],
  requiredMechanicIds: ['tcuChaos', 'tcuTarot'],
  setAsideAliases: ['05057'],
  recordReads: [],
  recordWrites: [
    'youHaveAcceptedYourFate', 'youHaveRejectedYourFate', 'theWitchesSpellWasBroken',
    'theWitchesSpellWasCast', 'erynnWantsToMeet', 'mementosDiscovered',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
