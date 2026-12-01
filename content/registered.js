import { createContentRegistry } from './registry.js'
import { registerScenarioCards } from '../src/engine/scenario-card-index.js'
import { packs } from './packs/manifests.js'
import { returnCampaignPacks } from './packs/returnCampaign/manifests.js'
import { expansionBundles } from './expansions.js'
import { manifest as nightOfTheZealot } from './campaigns/nightOfTheZealot/manifest.js'
import * as gathering from './campaigns/nightOfTheZealot/scenarios/theGathering/index.js'
import * as masks from './campaigns/nightOfTheZealot/scenarios/theMidnightMasks/index.js'
import * as devourer from './campaigns/nightOfTheZealot/scenarios/theDevourerBelow/index.js'
import { manifest as dunwichCampaignPack } from './packs/dunwichCampaign/manifest.js'
import { manifest as theDunwichLegacy } from './campaigns/theDunwichLegacy/manifest.js'
import { manifest as dunwichInvestigators } from './packs/dunwichInvestigators/manifest.js'
import * as extracurricularActivity from './campaigns/theDunwichLegacy/scenarios/extracurricularActivity/index.js'
import * as theHouseAlwaysWins from './campaigns/theDunwichLegacy/scenarios/theHouseAlwaysWins/index.js'
import * as theMiskatonicMuseum from './campaigns/theDunwichLegacy/scenarios/theMiskatonicMuseum/index.js'
import * as theEssexCountyExpress from './campaigns/theDunwichLegacy/scenarios/theEssexCountyExpress/index.js'
import * as bloodOnTheAltar from './campaigns/theDunwichLegacy/scenarios/bloodOnTheAltar/index.js'
import * as undimensionedAndUnseen from './campaigns/theDunwichLegacy/scenarios/undimensionedAndUnseen/index.js'
import * as whereDoomAwaits from './campaigns/theDunwichLegacy/scenarios/whereDoomAwaits/index.js'
import * as lostInTimeAndSpace from './campaigns/theDunwichLegacy/scenarios/lostInTimeAndSpace/index.js'
import { manifest as carcosaCampaignPack } from './packs/carcosaCampaign/manifest.js'
import { manifest as carcosaInvestigators } from './packs/carcosaInvestigators/manifest.js'
import { manifest as thePathToCarcosa } from './campaigns/thePathToCarcosa/manifest.js'
import * as curtainCall from './campaigns/thePathToCarcosa/scenarios/curtainCall/index.js'
import * as theLastKing from './campaigns/thePathToCarcosa/scenarios/theLastKing/index.js'
import * as echoesOfThePast from './campaigns/thePathToCarcosa/scenarios/echoesOfThePast/index.js'
import * as theUnspeakableOath from './campaigns/thePathToCarcosa/scenarios/theUnspeakableOath/index.js'
import * as aPhantomOfTruth from './campaigns/thePathToCarcosa/scenarios/aPhantomOfTruth/index.js'
import * as thePallidMask from './campaigns/thePathToCarcosa/scenarios/thePallidMask/index.js'
import * as blackStarsRise from './campaigns/thePathToCarcosa/scenarios/blackStarsRise/index.js'
import * as dimCarcosa from './campaigns/thePathToCarcosa/scenarios/dimCarcosa/index.js'
import { manifest as tcuCampaignPack } from './packs/tcuCampaign/manifest.js'
import { manifest as tcuInvestigators } from './packs/tcuInvestigators/manifest.js'
import { manifest as tcuPlayer } from './packs/tcuPlayer/manifest.js'
import { manifest as theCircleUndone } from './campaigns/theCircleUndone/manifest.js'
// P8（M3 剧本）：9 章全部从占位升级为真实章节（M0 占位工厂 buildCatalogChapter 保留在
// chapters.js 供「尚未迁移章节」的校验工具使用，组合根不再注册任何占位关卡）。
import * as tcuDisappearanceAtTheTwilightEstate from './campaigns/theCircleUndone/scenarios/disappearanceAtTheTwilightEstate/index.js'
import * as tcuTheWitchingHour from './campaigns/theCircleUndone/scenarios/theWitchingHour/index.js'
import * as tcuAtDeathsDoorstep from './campaigns/theCircleUndone/scenarios/atDeathsDoorstep/index.js'
import * as tcuTheSecretName from './campaigns/theCircleUndone/scenarios/theSecretName/index.js'
import * as tcuTheWagesOfSin from './campaigns/theCircleUndone/scenarios/theWagesOfSin/index.js'
import * as tcuForTheGreaterGood from './campaigns/theCircleUndone/scenarios/forTheGreaterGood/index.js'
import * as tcuUnionAndDisillusion from './campaigns/theCircleUndone/scenarios/unionAndDisillusion/index.js'
import * as tcuInTheClutchesOfChaos from './campaigns/theCircleUndone/scenarios/inTheClutchesOfChaos/index.js'
import * as tcuBeforeTheBlackThrone from './campaigns/theCircleUndone/scenarios/beforeTheBlackThrone/index.js'
import { manifest as tfaCampaignPack } from './packs/tfaCampaign/manifest.js'
import { manifest as tfaInvestigators } from './packs/tfaInvestigators/manifest.js'
import { manifest as tfaPlayer } from './packs/tfaPlayer/manifest.js'
import { manifest as theForgottenAge } from './campaigns/theForgottenAge/manifest.js'
import * as theUntamedWilds from './campaigns/theForgottenAge/scenarios/theUntamedWilds/index.js'
import * as theDoomOfEztli from './campaigns/theForgottenAge/scenarios/theDoomOfEztli/index.js'
import * as threadsOfFate from './campaigns/theForgottenAge/scenarios/threadsOfFate/index.js'
import * as theBoundaryBeyond from './campaigns/theForgottenAge/scenarios/theBoundaryBeyond/index.js'
import * as heartOfTheEldersPart1 from './campaigns/theForgottenAge/scenarios/heartOfTheEldersPart1/index.js'
import * as heartOfTheEldersPart2 from './campaigns/theForgottenAge/scenarios/heartOfTheEldersPart2/index.js'
import * as theCityOfArchives from './campaigns/theForgottenAge/scenarios/theCityOfArchives/index.js'
import * as theDepthsOfYoth from './campaigns/theForgottenAge/scenarios/theDepthsOfYoth/index.js'
import * as shatteredAeons from './campaigns/theForgottenAge/scenarios/shatteredAeons/index.js'
import * as turnBackTime from './campaigns/theForgottenAge/scenarios/turnBackTime/index.js'
// P10（M5 发布）：第五循环《食梦者》三包 + 战役 + 8 章注册进生产组合根。
// 内容本身仍是 earlyAccess 口径（87 条显式简化、equivalenceCertified=false），但已可在大厅启动。
import { manifest as tdeCampaignPack } from './packs/tdeCampaign/manifest.js'
import { manifest as tdeInvestigators } from './packs/tdeInvestigators/manifest.js'
import { manifest as tdePlayer } from './packs/tdePlayer/manifest.js'
import { manifest as theDreamEaters } from './campaigns/theDreamEaters/manifest.js'
import * as tdeBeyondTheGatesOfSleep from './campaigns/theDreamEaters/scenarios/beyondTheGatesOfSleep/index.js'
import * as tdeWakingNightmare from './campaigns/theDreamEaters/scenarios/wakingNightmare/index.js'
import * as tdeTheSearchForKadath from './campaigns/theDreamEaters/scenarios/theSearchForKadath/index.js'
import * as tdeAThousandShapesOfHorror from './campaigns/theDreamEaters/scenarios/aThousandShapesOfHorror/index.js'
import * as tdeDarkSideOfTheMoon from './campaigns/theDreamEaters/scenarios/darkSideOfTheMoon/index.js'
import * as tdePointOfNoReturn from './campaigns/theDreamEaters/scenarios/pointOfNoReturn/index.js'
import * as tdeWhereTheGodsDwell from './campaigns/theDreamEaters/scenarios/whereTheGodsDwell/index.js'
import * as tdeWeaverOfTheCosmos from './campaigns/theDreamEaters/scenarios/weaverOfTheCosmos/index.js'
import { manifest as ticCampaignPack } from './packs/ticCampaign/manifest.js'
import { manifest as ticInvestigators } from './packs/ticInvestigators/manifest.js'
import { manifest as ticPlayer } from './packs/ticPlayer/manifest.js'
// P8（六循环发布）：《印斯茅斯暗潮》战役 + 8 章真实章节 + 三个内容包进入生产组合根。
// 8 章模块经 chapter-entry.js 构建：真实 layout + status 'playable'（P7 逐章验收 8/8 已完成）。
//
// 静态 import 环的处理：本章装配链原本经 companions-setup.js 直接 import
//   `src/engine/hand-entry.js`，而 hand-entry → content/registered.js，形成
//   registered → scenarios/<id>/index.js → chapter-entry → companions-setup → hand-entry → registered。
// 在 registered.js 作为入口时该环可求值，但「先 import chapter-entry」的测试/工具会因
// hand-entry 的 contentRegistry 绑定尚未初始化而 TDZ。P8 已把 companions-setup 改为走场景
// 运行时 api.putInHand(seat, code)（src/engine/scenario-runtime.js），环因此断开；这里不再
// 保留 P7 的惰性 `ensureInnsmouthCatalogRegistered()` 注册路径（保留同名空操作仅为兼容旧测试）。
import { manifest as theInnsmouthConspiracy } from './campaigns/theInnsmouthConspiracy/manifest.js'
import * as ticThePitOfDespair from './campaigns/theInnsmouthConspiracy/scenarios/thePitOfDespair/index.js'
import * as ticTheVanishingOfElinaHarper from './campaigns/theInnsmouthConspiracy/scenarios/theVanishingOfElinaHarper/index.js'
import * as ticInTooDeep from './campaigns/theInnsmouthConspiracy/scenarios/inTooDeep/index.js'
import * as ticDevilReef from './campaigns/theInnsmouthConspiracy/scenarios/devilReef/index.js'
import * as ticHorrorInHighGear from './campaigns/theInnsmouthConspiracy/scenarios/horrorInHighGear/index.js'
import * as ticALightInTheFog from './campaigns/theInnsmouthConspiracy/scenarios/aLightInTheFog/index.js'
import * as ticTheLairOfDagon from './campaigns/theInnsmouthConspiracy/scenarios/theLairOfDagon/index.js'
import * as ticIntoTheMaelstrom from './campaigns/theInnsmouthConspiracy/scenarios/intoTheMaelstrom/index.js'
// P0（七循环 M0）：《地球边缘》只把三个 catalog-only 内容包装进生产组合根，作为「目录身份」；
// 战役清单与八章占位模块已存在（content/campaigns/edgeOfTheEarth/），但**不进生产组合根**：
// 战役仍是 catalog-only，目录期不注册就无法被大厅/选人/构筑/音乐/指南流程当成可玩内容。
// 身份与依赖关系由 tests/eote-migration.test.mjs 用本地 createContentRegistry 复算，P7 再整体注册。
import { manifest as eoteCampaignPack } from './packs/eoteCampaign/manifest.js'
import { manifest as eoteCampaignManifest } from './campaigns/edgeOfTheEarth/manifest.js'
import * as eoteIceAndDeathPart1 from './campaigns/edgeOfTheEarth/scenarios/iceAndDeathPart1/index.js'
import * as eoteIceAndDeathPart2 from './campaigns/edgeOfTheEarth/scenarios/iceAndDeathPart2/index.js'
import * as eoteIceAndDeathPart3 from './campaigns/edgeOfTheEarth/scenarios/iceAndDeathPart3/index.js'
import * as eoteFatalMirage from './campaigns/edgeOfTheEarth/scenarios/fatalMirage/index.js'
import * as eoteToTheForbiddenPeaks from './campaigns/edgeOfTheEarth/scenarios/toTheForbiddenPeaks/index.js'
import * as eoteCityOfTheElderThings from './campaigns/edgeOfTheEarth/scenarios/cityOfTheElderThings/index.js'
import * as eoteTheHeartOfMadnessPart1 from './campaigns/edgeOfTheEarth/scenarios/theHeartOfMadnessPart1/index.js'
import * as eoteTheHeartOfMadnessPart2 from './campaigns/edgeOfTheEarth/scenarios/theHeartOfMadnessPart2/index.js'
import { manifest as eoteInvestigators } from './packs/eoteInvestigators/manifest.js'
import { manifest as eotePlayer } from './packs/eotePlayer/manifest.js'
// P0（八循环 M0）：《绯红密钥》只把三个 catalog-only 内容包装进生产组合根，作为「目录身份」。
// 战役清单与十章占位模块已存在（content/campaigns/theScarletKeys/），但**不进生产组合根**：
// 战役仍是 catalog-only，目录期不注册就无法被大厅/选人/构筑/音乐/指南流程当成可玩内容。
// 身份与依赖关系由 tests/tsk-migration.test.mjs 用本地 createContentRegistry 复算，P7 再整体注册。
import { manifest as tskCampaignPack } from './packs/tskCampaign/manifest.js'
import { manifest as tskInvestigators } from './packs/tskInvestigators/manifest.js'
import { manifest as tskPlayer } from './packs/tskPlayer/manifest.js'
// P7（八循环 M3）：《绯红密钥》战役 + 十章逐章行为验收后进生产组合根（playable）。
import { manifest as tskCampaignManifest } from './campaigns/theScarletKeys/manifest.js'
import * as tskRiddlesAndRain from './campaigns/theScarletKeys/scenarios/riddlesAndRain/index.js'
import * as tskDeadHeat from './campaigns/theScarletKeys/scenarios/deadHeat/index.js'
import * as tskSanguineShadows from './campaigns/theScarletKeys/scenarios/sanguineShadows/index.js'
import * as tskDealingsInTheDark from './campaigns/theScarletKeys/scenarios/dealingsInTheDark/index.js'
import * as tskDancingMad from './campaigns/theScarletKeys/scenarios/dancingMad/index.js'
import * as tskOnThinIce from './campaigns/theScarletKeys/scenarios/onThinIce/index.js'
import * as tskDogsOfWar from './campaigns/theScarletKeys/scenarios/dogsOfWar/index.js'
import * as tskShadesOfSuffering from './campaigns/theScarletKeys/scenarios/shadesOfSuffering/index.js'
import * as tskWithoutATrace from './campaigns/theScarletKeys/scenarios/withoutATrace/index.js'
import * as tskCongressOfTheKeys from './campaigns/theScarletKeys/scenarios/congressOfTheKeys/index.js'
// P7（九循环 M3）：《铁杉谷盛宴》战役 + 12 个场景单元（4 序曲 + 8 章）逐章验收后进生产组合根（playable）。
import { manifest as fhvCampaignManifest } from './campaigns/theFeastOfHemlockVale/manifest.js'
import * as fhvWelcomeToHemlockVale from './campaigns/theFeastOfHemlockVale/scenarios/welcomeToHemlockVale/index.js'
import * as fhvWrittenInRock from './campaigns/theFeastOfHemlockVale/scenarios/writtenInRock/index.js'
import * as fhvHemlockHouse from './campaigns/theFeastOfHemlockVale/scenarios/hemlockHouse/index.js'
import * as fhvTheSilentHeath from './campaigns/theFeastOfHemlockVale/scenarios/theSilentHeath/index.js'
import * as fhvTheLostSister from './campaigns/theFeastOfHemlockVale/scenarios/theLostSister/index.js'
import * as fhvTheThingInTheDepths from './campaigns/theFeastOfHemlockVale/scenarios/theThingInTheDepths/index.js'
import * as fhvTheTwistedHollow from './campaigns/theFeastOfHemlockVale/scenarios/theTwistedHollow/index.js'
import * as fhvDawnOfTheSecondDay from './campaigns/theFeastOfHemlockVale/scenarios/dawnOfTheSecondDay/index.js'
import * as fhvTheLongestNight from './campaigns/theFeastOfHemlockVale/scenarios/theLongestNight/index.js'
import * as fhvDawnOfTheFinalDay from './campaigns/theFeastOfHemlockVale/scenarios/dawnOfTheFinalDay/index.js'
import * as fhvPreludeTheFinalEvening from './campaigns/theFeastOfHemlockVale/scenarios/preludeTheFinalEvening/index.js'
import * as fhvFateOfTheVale from './campaigns/theFeastOfHemlockVale/scenarios/fateOfTheVale/index.js'
// P7（十循环 M3）：《沉没之城》战役 + 10 个场景单元。内容为 development（战役不可启动），
// 章节内容、共享遭遇与双语指南随 P7 逐章验收；playable 提升留给 P8。
import { manifest as tdcCampaignManifest } from './campaigns/theDrownedCity/manifest.js'
import * as tdcOneLastJob from './campaigns/theDrownedCity/scenarios/oneLastJob/index.js'
import * as tdcTheWesternWall from './campaigns/theDrownedCity/scenarios/theWesternWall/index.js'
import * as tdcTheDrownedQuarter from './campaigns/theDrownedCity/scenarios/theDrownedQuarter/index.js'
import * as tdcTheApiary from './campaigns/theDrownedCity/scenarios/theApiary/index.js'
import * as tdcTheGrandVault from './campaigns/theDrownedCity/scenarios/theGrandVault/index.js'
import * as tdcCourtOfTheAncients from './campaigns/theDrownedCity/scenarios/courtOfTheAncients/index.js'
import * as tdcObsidianCanyons from './campaigns/theDrownedCity/scenarios/obsidianCanyons/index.js'
import * as tdcSepulchreOfTheSleeper from './campaigns/theDrownedCity/scenarios/sepulchreOfTheSleeper/index.js'
import * as tdcTheDoomOfArkhamPartI from './campaigns/theDrownedCity/scenarios/theDoomOfArkhamPartI/index.js'
import * as tdcTheDoomOfArkhamPartII from './campaigns/theDrownedCity/scenarios/theDoomOfArkhamPartII/index.js'
// 批次 2（「重返」与首批平行调查员）：重返敦威治遗产 / 重返卡尔克萨之路进入生产组合根。
// 「重返夜之狂热」待其三章齐备后同批注册（见下方 returnTo... 区块）。
import { manifest as returnToTheDunwichLegacy } from './campaigns/returnToTheDunwichLegacy/manifest.js'
import * as retDwlExtracurricularActivities from './campaigns/returnToTheDunwichLegacy/scenarios/returnToExtracurricularActivities/index.js'
import * as retDwlTheHouseAlwaysWins from './campaigns/returnToTheDunwichLegacy/scenarios/returnToTheHouseAlwaysWins/index.js'
import * as retDwlTheMiskatonicMuseum from './campaigns/returnToTheDunwichLegacy/scenarios/returnToTheMiskatonicMuseum/index.js'
import * as retDwlTheEssexCountyExpress from './campaigns/returnToTheDunwichLegacy/scenarios/returnToTheEssexCountyExpress/index.js'
import * as retDwlBloodOnTheAltar from './campaigns/returnToTheDunwichLegacy/scenarios/returnToBloodOnTheAltar/index.js'
import * as retDwlUndimensionedAndUnseen from './campaigns/returnToTheDunwichLegacy/scenarios/returnToUndimensionedAndUnseen/index.js'
import * as retDwlWhereDoomAwaits from './campaigns/returnToTheDunwichLegacy/scenarios/returnToWhereDoomAwaits/index.js'
import * as retDwlLostInTimeAndSpace from './campaigns/returnToTheDunwichLegacy/scenarios/returnToLostInTimeAndSpace/index.js'
import { manifest as returnToThePathToCarcosa } from './campaigns/returnToThePathToCarcosa/manifest.js'
import * as retCarcosaCurtainCall from './campaigns/returnToThePathToCarcosa/scenarios/returnToCurtainCall/index.js'
import * as retCarcosaTheLastKing from './campaigns/returnToThePathToCarcosa/scenarios/returnToTheLastKing/index.js'
import * as retCarcosaEchoesOfThePast from './campaigns/returnToThePathToCarcosa/scenarios/returnToEchoesOfThePast/index.js'
import * as retCarcosaTheUnspeakableOath from './campaigns/returnToThePathToCarcosa/scenarios/returnToTheUnspeakableOath/index.js'
import * as retCarcosaAPhantomOfTruth from './campaigns/returnToThePathToCarcosa/scenarios/returnToAPhantomOfTruth/index.js'
import * as retCarcosaThePallidMask from './campaigns/returnToThePathToCarcosa/scenarios/returnToThePallidMask/index.js'
import * as retCarcosaBlackStarsRise from './campaigns/returnToThePathToCarcosa/scenarios/returnToBlackStarsRise/index.js'
import * as retCarcosaDimCarcosa from './campaigns/returnToThePathToCarcosa/scenarios/returnToDimCarcosa/index.js'
// 批次 4：Blob（普通 + ELSE! 双章节）、War of the Outer Gods、Labyrinths of Lunacy。
import { manifest as theBlobThatAteEverything } from './campaigns/theBlobThatAteEverything/manifest.js'
import * as theBlobThatAteEverythingChapter from './campaigns/theBlobThatAteEverything/scenarios/theBlobThatAteEverything/index.js'
import * as theBlobThatAteEverythingElseChapter from './campaigns/theBlobThatAteEverything/scenarios/theBlobThatAteEverythingElse/index.js'
import { manifest as warOfTheOuterGods } from './campaigns/warOfTheOuterGods/manifest.js'
import * as warOfTheOuterGodsChapter from './campaigns/warOfTheOuterGods/scenarios/warOfTheOuterGods/index.js'
import { manifest as machinationsThroughTime } from './campaigns/machinationsThroughTime/manifest.js'
import * as machinationsThroughTimeChapter from './campaigns/machinationsThroughTime/scenarios/machinationsThroughTime/index.js'
import { manifest as redTideRising } from './campaigns/redTideRising/manifest.js'
import * as redTideRisingChapter from './campaigns/redTideRising/scenarios/redTideRising/index.js'
import { manifest as relicsOfThePast } from './campaigns/relicsOfThePast/manifest.js'
import * as relicsOfThePastChapter from './campaigns/relicsOfThePast/scenarios/relicsOfThePast/index.js'
import { manifest as laidToRest } from './campaigns/laidToRest/manifest.js'
import * as laidToRestChapter from './campaigns/laidToRest/scenarios/laidToRest/index.js'
import { manifest as enthrallingEncore } from './campaigns/enthrallingEncore/manifest.js'
import * as enthrallingEncoreChapter from './campaigns/enthrallingEncore/scenarios/enthrallingEncore/index.js'
import { manifest as guardiansOfTheAbyss } from './campaigns/guardiansOfTheAbyss/manifest.js'
import * as guardiansTheEternalSlumberChapter from './campaigns/guardiansOfTheAbyss/scenarios/theEternalSlumber/index.js'
import * as guardiansTheNightsUsurperChapter from './campaigns/guardiansOfTheAbyss/scenarios/theNightsUsurper/index.js'
import { manifest as theLabyrinthsOfLunacy } from './campaigns/theLabyrinthsOfLunacy/manifest.js'
import * as theLabyrinthsOfLunacyChapter from './campaigns/theLabyrinthsOfLunacy/scenarios/theLabyrinthsOfLunacy/index.js'
// 批次 2：独立支线（Curse of the Rougarou）作为独立单章战役注册；主战役的关间插入
// 由各主战役 manifest 的 `sideStories` 声明 + hubStartSideStory 驱动（引擎已接通）。
import { manifest as curseOfTheRougarou } from './campaigns/curseOfTheRougarou/manifest.js'
import * as curseOfTheRougarouChapter from './campaigns/curseOfTheRougarou/scenarios/curseOfTheRougarou/index.js'
// 批次 2：「重返夜之狂热」三章齐备（RtG/RtMM/RtDB），与 51/52 同批进入生产组合根。
import { manifest as returnToNightOfTheZealot } from './campaigns/returnToNightOfTheZealot/manifest.js'
import * as retNotzGathering from './campaigns/returnToNightOfTheZealot/scenarios/returnToTheGathering/index.js'
import * as retNotzMasks from './campaigns/returnToNightOfTheZealot/scenarios/returnToTheMidnightMasks/index.js'
import * as retNotzDevourer from './campaigns/returnToNightOfTheZealot/scenarios/returnToTheDevourerBelow/index.js'
import { manifest as carnevaleOfHorrors } from './campaigns/carnevaleOfHorrors/manifest.js'
import * as carnevaleOfHorrorsChapter from './campaigns/carnevaleOfHorrors/scenarios/carnevaleOfHorrors/index.js'
import { manifest as murderAtTheExcelsiorHotel } from './campaigns/murderAtTheExcelsiorHotel/manifest.js'
import * as murderAtTheExcelsiorHotelChapter from './campaigns/murderAtTheExcelsiorHotel/scenarios/murderAtTheExcelsiorHotel/index.js'
// 批次 2：四项调查员挑战（独立单章战役；opening 固定指定调查员与 3 点起始经验）。
import { manifest as readOrDie } from './campaigns/readOrDie/manifest.js'
import * as readOrDieChapter from './campaigns/readOrDie/scenarios/readOrDie/index.js'
import { manifest as allOrNothing } from './campaigns/allOrNothing/manifest.js'
import * as allOrNothingChapter from './campaigns/allOrNothing/scenarios/allOrNothing/index.js'
import { manifest as badBlood } from './campaigns/badBlood/manifest.js'
import * as badBloodChapter from './campaigns/badBlood/scenarios/badBlood/index.js'
import { manifest as byTheBook } from './campaigns/byTheBook/manifest.js'
import * as byTheBookChapter from './campaigns/byTheBook/scenarios/byTheBook/index.js'
// 剩余独立支线：Fortune and Folly（双章）/ The Midwinter Gala / Film Fatale。
import { manifest as fortuneAndFolly } from './campaigns/fortuneAndFolly/manifest.js'
import * as fortuneAndFollyPartI from './campaigns/fortuneAndFolly/scenarios/fortuneAndFollyPartI/index.js'
import * as fortuneAndFollyPartII from './campaigns/fortuneAndFolly/scenarios/fortuneAndFollyPartII/index.js'
import { manifest as theMidwinterGala } from './campaigns/theMidwinterGala/manifest.js'
import * as theMidwinterGalaChapter from './campaigns/theMidwinterGala/scenarios/theMidwinterGala/index.js'
import { manifest as filmFatale } from './campaigns/filmFatale/manifest.js'
import * as filmFataleChapter from './campaigns/filmFatale/scenarios/filmFatale/index.js'
// 剩余「重返」战役：重返失落的时代（53，10 章）与重返万象无终（54，9 章）。
import { manifest as returnToTheForgottenAge } from './campaigns/returnToTheForgottenAge/manifest.js'
import * as retTfaTheUntamedWilds from './campaigns/returnToTheForgottenAge/scenarios/returnToTheUntamedWilds/index.js'
import * as retTfaTheDoomOfEztli from './campaigns/returnToTheForgottenAge/scenarios/returnToTheDoomOfEztli/index.js'
import * as retTfaThreadsOfFate from './campaigns/returnToTheForgottenAge/scenarios/returnToThreadsOfFate/index.js'
import * as retTfaTheBoundaryBeyond from './campaigns/returnToTheForgottenAge/scenarios/returnToTheBoundaryBeyond/index.js'
import * as retTfaHeartOfTheEldersPart1 from './campaigns/returnToTheForgottenAge/scenarios/returnToHeartOfTheEldersPart1/index.js'
import * as retTfaHeartOfTheEldersPart2 from './campaigns/returnToTheForgottenAge/scenarios/returnToHeartOfTheEldersPart2/index.js'
import * as retTfaTheCityOfArchives from './campaigns/returnToTheForgottenAge/scenarios/returnToTheCityOfArchives/index.js'
import * as retTfaTheDepthsOfYoth from './campaigns/returnToTheForgottenAge/scenarios/returnToTheDepthsOfYoth/index.js'
import * as retTfaShatteredAeons from './campaigns/returnToTheForgottenAge/scenarios/returnToShatteredAeons/index.js'
import * as retTfaTurnBackTime from './campaigns/returnToTheForgottenAge/scenarios/returnToTurnBackTime/index.js'
import { manifest as returnToTheCircleUndone } from './campaigns/returnToTheCircleUndone/manifest.js'
import * as retTcuDisappearanceAtTheTwilightEstate from './campaigns/returnToTheCircleUndone/scenarios/returnToDisappearanceAtTheTwilightEstate/index.js'
import * as retTcuTheWitchingHour from './campaigns/returnToTheCircleUndone/scenarios/returnToTheWitchingHour/index.js'
import * as retTcuAtDeathsDoorstep from './campaigns/returnToTheCircleUndone/scenarios/returnToAtDeathsDoorstep/index.js'
import * as retTcuTheSecretName from './campaigns/returnToTheCircleUndone/scenarios/returnToTheSecretName/index.js'
import * as retTcuTheWagesOfSin from './campaigns/returnToTheCircleUndone/scenarios/returnToTheWagesOfSin/index.js'
import * as retTcuForTheGreaterGood from './campaigns/returnToTheCircleUndone/scenarios/returnToForTheGreaterGood/index.js'
import * as retTcuUnionAndDisillusion from './campaigns/returnToTheCircleUndone/scenarios/returnToUnionAndDisillusion/index.js'
import * as retTcuInTheClutchesOfChaos from './campaigns/returnToTheCircleUndone/scenarios/returnToInTheClutchesOfChaos/index.js'
import * as retTcuBeforeTheBlackThrone from './campaigns/returnToTheCircleUndone/scenarios/returnToBeforeTheBlackThrone/index.js'
// 新战役：灰烬同袍会（Brethren of Ash · 12，3 章）与血之子（Children of Blood · 13，3 章）。
import { manifest as brethrenOfAsh } from './campaigns/brethrenOfAsh/manifest.js'
import * as boaSpreadingFlames from './campaigns/brethrenOfAsh/scenarios/spreadingFlames/index.js'
import * as boaSmokeAndMirrors from './campaigns/brethrenOfAsh/scenarios/smokeAndMirrors/index.js'
import * as boaQueenOfAsh from './campaigns/brethrenOfAsh/scenarios/queenOfAsh/index.js'
import { manifest as childrenOfBlood } from './campaigns/childrenOfBlood/manifest.js'
import * as cobRiverOfBlood from './campaigns/childrenOfBlood/scenarios/riverOfBlood/index.js'
import * as cobNewHorizons from './campaigns/childrenOfBlood/scenarios/newHorizons/index.js'
import * as cobBloodMoney from './campaigns/childrenOfBlood/scenarios/bloodMoney/index.js'

let bundle = {
  packs: [...packs, ...expansionBundles.map(entry => entry.manifest), dunwichCampaignPack, dunwichInvestigators,
    carcosaCampaignPack, carcosaInvestigators, tfaCampaignPack, tfaInvestigators, tfaPlayer,
    tcuCampaignPack, tcuInvestigators, tcuPlayer, tdeCampaignPack, tdeInvestigators, tdePlayer,
    ticCampaignPack, ticInvestigators, ticPlayer, eoteCampaignPack, eoteInvestigators, eotePlayer,
    tskCampaignPack, tskInvestigators, tskPlayer],
  campaigns: [nightOfTheZealot, theDunwichLegacy, thePathToCarcosa, theForgottenAge, theCircleUndone,
    theDreamEaters, theInnsmouthConspiracy, eoteCampaignManifest, tskCampaignManifest, fhvCampaignManifest,
    tdcCampaignManifest, returnToTheDunwichLegacy, returnToThePathToCarcosa,
    curseOfTheRougarou, carnevaleOfHorrors, murderAtTheExcelsiorHotel, returnToNightOfTheZealot,
    readOrDie, allOrNothing, badBlood, byTheBook,
    theBlobThatAteEverything, warOfTheOuterGods, theLabyrinthsOfLunacy, guardiansOfTheAbyss,
    laidToRest, enthrallingEncore, redTideRising, relicsOfThePast, machinationsThroughTime,
    fortuneAndFolly, theMidwinterGala, filmFatale,
    returnToTheForgottenAge, returnToTheCircleUndone,
    brethrenOfAsh, childrenOfBlood],
  scenarios: [gathering, masks, devourer, extracurricularActivity, theHouseAlwaysWins, theMiskatonicMuseum,
    theEssexCountyExpress, bloodOnTheAltar, undimensionedAndUnseen, whereDoomAwaits, lostInTimeAndSpace,
    curtainCall, theLastKing, echoesOfThePast, theUnspeakableOath, aPhantomOfTruth, thePallidMask,
    blackStarsRise, dimCarcosa,
    theUntamedWilds, theDoomOfEztli, threadsOfFate, theBoundaryBeyond, heartOfTheEldersPart1,
    heartOfTheEldersPart2, theCityOfArchives, theDepthsOfYoth, shatteredAeons, turnBackTime,
    tcuDisappearanceAtTheTwilightEstate, tcuTheWitchingHour, tcuAtDeathsDoorstep, tcuTheSecretName,
    tcuTheWagesOfSin, tcuForTheGreaterGood, tcuUnionAndDisillusion, tcuInTheClutchesOfChaos,
    tcuBeforeTheBlackThrone,
    tdeBeyondTheGatesOfSleep, tdeWakingNightmare, tdeTheSearchForKadath, tdeAThousandShapesOfHorror,
    tdeDarkSideOfTheMoon, tdePointOfNoReturn, tdeWhereTheGodsDwell, tdeWeaverOfTheCosmos,
    ticThePitOfDespair, ticTheVanishingOfElinaHarper, ticInTooDeep, ticDevilReef, ticHorrorInHighGear,
    ticALightInTheFog, ticTheLairOfDagon, ticIntoTheMaelstrom,
    eoteIceAndDeathPart1, eoteIceAndDeathPart2, eoteIceAndDeathPart3, eoteFatalMirage, eoteToTheForbiddenPeaks, eoteCityOfTheElderThings, eoteTheHeartOfMadnessPart1, eoteTheHeartOfMadnessPart2,
    tskRiddlesAndRain, tskDeadHeat, tskSanguineShadows, tskDealingsInTheDark, tskDancingMad,
    tskOnThinIce, tskDogsOfWar, tskShadesOfSuffering, tskWithoutATrace, tskCongressOfTheKeys,
    fhvWelcomeToHemlockVale, fhvWrittenInRock, fhvHemlockHouse, fhvTheSilentHeath, fhvTheLostSister,
    fhvTheThingInTheDepths, fhvTheTwistedHollow, fhvDawnOfTheSecondDay, fhvTheLongestNight,
    fhvDawnOfTheFinalDay, fhvPreludeTheFinalEvening, fhvFateOfTheVale,
    tdcOneLastJob, tdcTheWesternWall, tdcTheDrownedQuarter, tdcTheApiary, tdcTheGrandVault,
    tdcCourtOfTheAncients, tdcObsidianCanyons, tdcSepulchreOfTheSleeper,
    tdcTheDoomOfArkhamPartI, tdcTheDoomOfArkhamPartII,
    retDwlExtracurricularActivities, retDwlTheHouseAlwaysWins, retDwlTheMiskatonicMuseum,
    retDwlTheEssexCountyExpress, retDwlBloodOnTheAltar, retDwlUndimensionedAndUnseen,
    retDwlWhereDoomAwaits, retDwlLostInTimeAndSpace,
    retNotzGathering, retNotzMasks, retNotzDevourer,
    retCarcosaCurtainCall, retCarcosaTheLastKing, retCarcosaEchoesOfThePast, retCarcosaTheUnspeakableOath,
    retCarcosaAPhantomOfTruth, retCarcosaThePallidMask, retCarcosaBlackStarsRise, retCarcosaDimCarcosa,
    curseOfTheRougarouChapter, carnevaleOfHorrorsChapter, murderAtTheExcelsiorHotelChapter,
    readOrDieChapter, allOrNothingChapter, badBloodChapter, byTheBookChapter,
    theBlobThatAteEverythingChapter, theBlobThatAteEverythingElseChapter, warOfTheOuterGodsChapter, theLabyrinthsOfLunacyChapter,
    guardiansTheEternalSlumberChapter, guardiansTheNightsUsurperChapter,
    laidToRestChapter, enthrallingEncoreChapter, redTideRisingChapter, relicsOfThePastChapter,
    machinationsThroughTimeChapter,
    fortuneAndFollyPartI, fortuneAndFollyPartII, theMidwinterGalaChapter, filmFataleChapter,
    retTfaTheUntamedWilds, retTfaTheDoomOfEztli, retTfaThreadsOfFate, retTfaTheBoundaryBeyond,
    retTfaHeartOfTheEldersPart1, retTfaHeartOfTheEldersPart2, retTfaTheCityOfArchives,
    retTfaTheDepthsOfYoth, retTfaShatteredAeons, retTfaTurnBackTime,
    retTcuDisappearanceAtTheTwilightEstate, retTcuTheWitchingHour, retTcuAtDeathsDoorstep,
    retTcuTheSecretName, retTcuTheWagesOfSin, retTcuForTheGreaterGood,
    retTcuUnionAndDisillusion, retTcuInTheClutchesOfChaos, retTcuBeforeTheBlackThrone,
    boaSpreadingFlames, boaSmokeAndMirrors, boaQueenOfAsh,
    cobRiverOfBlood, cobNewHorizons, cobBloodMoney],
}
export let contentRegistry = createContentRegistry(bundle)
for (const entry of contentRegistry.listScenarios()) {
  if (['playable', 'verified'].includes(entry.status)) registerScenarioCards(contentRegistry.getScenarioData(entry.id))
}

// 工具/测试用只读快照：把当前组合根（含迁移中的占位章节）交给校验工具，
// 让 tools/check-tcu-registry.mjs 能在替换 registered.js 之前用真实章节做注册期校验。
// 运行时不得依赖这个函数（它是 composition root 的镜像，不是内容 API）。
export function currentContentBundle() {
  return { packs: [...bundle.packs], campaigns: [...bundle.campaigns], scenarios: [...bundle.scenarios] }
}

// For trusted content modules only. HTTP input never reaches this function.
export function registerContentBundle(additions) {
  const next = Object.fromEntries(['packs', 'campaigns', 'scenarios'].map(key => [key, [...bundle[key], ...(additions[key] || [])]]))
  const validated = createContentRegistry(next)
  bundle = next
  contentRegistry = validated
}

// P8《印斯茅斯暗潮》：战役与 8 章已在组合根静态注册（见上方 import 区注释），
// 这里只保留 P7 的异步入口作为兼容别名：旧测试（tests/campaign-experience.test.mjs）
// 与外部工具仍可 `await ensureInnsmouthCatalogRegistered()`，返回当前生产战役清单。
// 运行时不需要它，也不得用它做重复注册（registerContentBundle 会因重复 ID 失败）。
export async function ensureInnsmouthCatalogRegistered() {
  return contentRegistry.getCampaign('theInnsmouthConspiracy')
}

// 浏览器验收专用：只有 playwright.tde-ui.config.mjs 的 webServer 会设置该环境变量。
// 默认不注册、不进入玩家可见的战役列表；见 content/browser-demo/dualHub.js 的说明。
if (typeof process !== 'undefined' && process.env?.ARKHAM_BROWSER_DEMO === 'dualHub') {
  const { registerDualHubDemo } = await import('./browser-demo/dualHub.js')
  registerDualHubDemo(registerContentBundle)
}
