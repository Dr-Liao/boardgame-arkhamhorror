// 重返破碎永世（returnToShatteredAeons）· 章节装配与注册期清单。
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
    'shatteredAeons', 'pnakoticBrotherhood', 'ancientEvils', 'agentsOfYig',
    'returnToShatteredAeons', 'temporalHunters', 'cultOfPnakotus',
  ],
  requiredMechanicIds: ['tfaExploration', 'tfaVengeance', 'tfaYigsFury', 'tfaRelicOfAges'],
  setAsideLocations: [...SET_ASIDE_LOCATIONS],
  setAsideAliases: [
    '04343', '04325', '04326', '04337', '04322', '04323',
    '04102', '04102', '04102', '04102',
  ],
  recordReads: [
    'theBraziersAreLit',
    'theRelicIsMissing',
    'theInvestigatorsFoundTheMissingRelic',
    'ichtacaIsSetAgainstYou',
    'alejandroIsSetAgainstYou',
    'yigsFury',
  ],
  recordWrites: [
    'theInvestigatorsMendedTheTearInTheFabricOfTime',
    'theInvestigatorsSavedTheCivilizationOfTheSerpents',
    'theInvestigatorsSavedTheCivilizationOfTheYithians',
    'theFabricOfTimeIsUnwoven',
    'theInvestigatorsTurnedBackTime',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
