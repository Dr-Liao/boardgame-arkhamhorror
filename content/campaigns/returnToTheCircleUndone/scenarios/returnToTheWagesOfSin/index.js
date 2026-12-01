// 重返恶罪报应（returnToTheWagesOfSin · 54034）· 章节装配。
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
    'theWagesOfSin',
    'anettesCoven',
    'theWatcher',
    'cityOfTheDamned',
    'unspeakableFate',
    'unstableRealm',
    'bloodthirstySpirits',
    'hexcraft',
    'returnToTheWagesOfSin',
  ],
  requiredMechanicIds: ['tcuSpectral', 'tcuHaunted', 'tcuHeretics', 'tcuWatcher', 'tcuChaos', 'tcuMemento'],
  setAsideAliases: [
    '05178a', '05178c', '05178e', '05178g', '05178i', '05178k', '54038', '54039',
    '05177', '05177', '05177', '05177',
    '05086', '05087', '05087',
    '54041',
  ],
  recordReads: ['mementosDiscovered', 'erynnWantsToMeet'],
  recordWrites: [
    'hereticsWereUnleashedUntoArkham', 'theInvestigatorsSurvivedTheWatchersEmbrace',
    'erynnJoinedTheInvestigators', 'mementosDiscovered',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
