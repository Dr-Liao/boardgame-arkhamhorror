// 重返混沌魔掌（returnToInTheClutchesOfChaos · 54049）· 章节装配。
import { scenario, identities, CARD_DATA } from './definition.js'
import { layout } from './layout.js'
import { behavior } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export { scenario, identities, layout, behavior, CARD_DATA }
export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'returnToTheCircleUndone',
  status: 'playable',
  layout,
  // 01135/01136（午夜假面诡计，卡尔分支）归属 notz 包，沿用基础《混沌魔掌》依赖清单。
  requiredPackIds: ['core', 'tcuCampaign', 'notz', 'rttcuCampaign'],
  requiredEncounterGroupIds: [
    'inTheClutchesOfChaos',
    'agentsOfAzathoth',
    'nightgaunts',
    'musicOfTheDamned',
    'anettesCoven',
    'cityOfTheDamned',
    'hexcraft',
    'secretsOfTheUniverse',
    'silverTwilightLodge',
    'strikingFear',
    'returnToInTheClutchesOfChaos',
  ],
  requiredMechanicIds: ['tcuBreaches', 'tcuChaos'],
  setAsideAliases: ['05088'],
  recordReads: [
    'anetteMasonIsPossessedByEvil', 'carlSanfordPossessesTheSecretsOfTheUniverse',
    'theInvestigatorsAreNeverSeenOrHeardFromAgain',
  ],
  recordWrites: [
    'theInvestigatorsContinuedAlone', 'theInvestigatorsAskedAnetteForAssistance',
    'theInvestigatorsArrestedAnette', 'anetteTaughtYouTheSpellsOfOld',
    'theInvestigatorsAskedSanfordForAssistance', 'theInvestigatorsArrestedSanford',
    'theInvestigatorsAssumedControlOfTheSilverTwilightLodge', 'doomDrawsEverCloser',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
