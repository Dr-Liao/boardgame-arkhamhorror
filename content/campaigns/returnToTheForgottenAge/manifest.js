// 「重返失落的时代」战役（战役 53，pack `rttfa`，共 10 章）。
//
// 章节内容见 scenarios/<returnToXxx>/；通关结构、混乱袋、战役记录、补给清单与
// 幕间流程沿用基础《失落的时代》，只把十章 id 映射到重返章节。默认弱点池与玩家卡
// 通过 requiredPackIds 引入 `rttfaPlayer` 与 `rttfaCampaign`。
import { manifest as base } from '../theForgottenAge/manifest.js'
import { returnCampaignManifest } from '../returnCampaignShared.js'

const SCENARIO_ID_MAP = Object.freeze({
  theUntamedWilds: 'returnToTheUntamedWilds',
  theDoomOfEztli: 'returnToTheDoomOfEztli',
  threadsOfFate: 'returnToThreadsOfFate',
  theBoundaryBeyond: 'returnToTheBoundaryBeyond',
  heartOfTheEldersPart1: 'returnToHeartOfTheEldersPart1',
  heartOfTheEldersPart2: 'returnToHeartOfTheEldersPart2',
  theCityOfArchives: 'returnToTheCityOfArchives',
  theDepthsOfYoth: 'returnToTheDepthsOfYoth',
  shatteredAeons: 'returnToShatteredAeons',
  turnBackTime: 'returnToTurnBackTime',
})

export const manifest = Object.freeze(returnCampaignManifest(base, {
  id: 'returnToTheForgottenAge',
  name: '重返失落的时代',
  nameEn: 'Return to The Forgotten Age',
  scenarioIdMap: SCENARIO_ID_MAP,
  requiredPackIds: ['core', 'tfaCampaign', 'rttfaCampaign', 'rttfaPlayer'],
}))

export const CAMPAIGN = Object.freeze({
  id: manifest.id,
  name: manifest.name,
  nameEn: manifest.nameEn,
  scenarioOrder: manifest.scenarioIds,
})
