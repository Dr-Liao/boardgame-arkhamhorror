// 「重返万象无终」（Return to The Circle Undone，战役 54，pack `rttcu`）战役清单。
//
// 剧情结构、混乱袋、战役记录、幕间流程（幕间 II/III/IV）与尾声沿用基础《万象无终》，
// 通过 `returnCampaignManifest` 把 9 章 id 整体重映射到重返章节，并引入 `rttcuCampaign`
// 与 `rttcuPlayer`（含 54001–54015 玩家塔罗卡与弱点）。通用塔罗占卜系统在 `tarot-reading.js`
// 定义，并与序章/巫异时刻既有的剧情塔罗无冲突协作。
import { manifest as base } from '../theCircleUndone/manifest.js'
import { returnCampaignManifest, returnScenarioCards } from '../returnCampaignShared.js'

export const SCENARIO_ID_MAP = Object.freeze({
  disappearanceAtTheTwilightEstate: 'returnToDisappearanceAtTheTwilightEstate',
  theWitchingHour: 'returnToTheWitchingHour',
  atDeathsDoorstep: 'returnToAtDeathsDoorstep',
  theSecretName: 'returnToTheSecretName',
  theWagesOfSin: 'returnToTheWagesOfSin',
  forTheGreaterGood: 'returnToForTheGreaterGood',
  unionAndDisillusion: 'returnToUnionAndDisillusion',
  inTheClutchesOfChaos: 'returnToInTheClutchesOfChaos',
  beforeTheBlackThrone: 'returnToBeforeTheBlackThrone',
})

export const REFERENCE_CODES = Object.freeze(returnScenarioCards(SCENARIO_ID_MAP, {
  disappearanceAtTheTwilightEstate: '54016',
  theWitchingHour: '54017',
  atDeathsDoorstep: '54024',
  theSecretName: '54029',
  theWagesOfSin: '54034',
  forTheGreaterGood: '54042',
  unionAndDisillusion: '54046',
  inTheClutchesOfChaos: '54049',
  beforeTheBlackThrone: '54056',
}))

export const manifest = Object.freeze(returnCampaignManifest(base, {
  id: 'returnToTheCircleUndone',
  name: '重返万象无终',
  nameEn: 'Return to The Circle Undone',
  scenarioIdMap: SCENARIO_ID_MAP,
  requiredPackIds: ['core', 'tcuCampaign', 'rttcuCampaign', 'rttcuPlayer'],
}))

export const CAMPAIGN = Object.freeze({
  id: manifest.id,
  name: manifest.name,
  nameEn: manifest.nameEn,
  scenarioOrder: manifest.scenarioIds,
  referenceCodes: REFERENCE_CODES,
})
