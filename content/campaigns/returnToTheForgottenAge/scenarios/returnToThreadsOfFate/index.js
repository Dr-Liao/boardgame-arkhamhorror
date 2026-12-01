// 重返命运之线（returnToThreadsOfFate）· 章节装配与注册期清单。
import { scenario, identities, CARD_DATA } from './definition.js'
import { layout } from './layout.js'
import { behavior } from './behavior.js'
import { scenarioManifest } from '../../../../scenario-manifest.js'

export { scenario, identities, layout, behavior, CARD_DATA }
export const manifest = scenarioManifest(scenario, identities, {
  campaignId: 'returnToTheForgottenAge',
  status: 'playable',
  layout,
  // 地图沿用夜之狂热（notz）阿卡姆市区地点（01125–01134），须声明 notz。
  requiredPackIds: ['core', 'tfaCampaign', 'notz', 'rttfaCampaign'],
  requiredEncounterGroupIds: [
    'threadsOfFate', 'pnakoticBrotherhood', 'lockedDoors', 'nightgaunts',
    'returnToThreadsOfFate', 'cultOfPnakotus',
  ],
  requiredMechanicIds: ['tfaRelicOfAges', 'tfaVengeance'],
  setAsideLocations: ['townHall'],
  setAsideAliases: ['04051', '04061', '04147', '04148', '53037', '53018'],
  recordReads: [
    'theInvestigatorsGaveCustodyOfTheRelicToHarlanEarnstone',
    'youAreForgingYourOwnWay',
  ],
  recordWrites: [
    'theInvestigatorsFoundTheMissingRelic', 'theRelicIsMissing',
    'theInvestigatorsRescuedAlejandro', 'alejandroIsMissing',
    'theInvestigatorsForgedABondWithIchtaca', 'ichtacaIsInTheDark',
    'theInvestigatorsRecruitedTheHelpOfAnotherExpedition',
    'theHarbingerIsStillAlive', 'youAreForgingYourOwnWay',
  ],
  behaviorIds: [behavior.id],
})
manifest.contentVersion = '1.0.0'
manifest.referenceCode = CARD_DATA.REFERENCE_CODE
