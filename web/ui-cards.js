// 浏览器 UI 需要的「卡号 → 用途」表（第 127 轮建立，第 128 轮移入 web/）。
//
// 原先这些卡号散落在 `web/*.js` 里（table-regions / deck-rules / table-components /
// game-ui / rulebook-data / situation-view），属于「单卡特判」。
// 现在集中到这个纯数据模块，由 web/*.js 直接 import。
//
// **必须放在 web/ 内**：大厅只把 Mod 声明的 web 目录挂到 `/mods/<id>/`（见 lib/mods.js 的
// web 契约），浏览器的相对导入不能跨出这个挂载点。放在 `presentation/` 时，
// `import '../presentation/ui-cards.js'` 会被解析成 `/mods/presentation/...` → 404，
// 导致整个浏览器模块加载失败：启动页退回大厅通用弹窗，开局后也停在「正在加载界面…」。
// 这是**纯展示**数据（桌面上画哪张卡、数字怎么显示、规则书怎么归类），不含任何规则判定；
// 规则判定仍在条目/引擎里。web/ 里除本文件外不得再出现卡号字面量
// （tests/architecture-guard.test.mjs 的浏览器边界守卫会检查）。
//
// 说明：
// - `scenarioCards`：剧本参考卡（桌面上显示的那张剧本卡）；
// - `story`：剧情资产/弱点，表格用它把「座位标记」渲染成一张卡；
// - `locationMarkers`：地点上的附属标记卡；
// - `enemyDisplay`：敌人卡面数字的特殊显示规则；
// - `deckRules`：两组**构筑规则**用的调查员集合（敦威治五人 / 黛西的「命运」限制）；
// - `rulebookActAgenda`：规则书里当作「幕/议程」展示的卡；
// - `rulebookReferences`：卡名不在卡文里的「按卡号归类」（序章调查员、专属设置卡、战役资产），
//   规则书靠这张表把它们的详情页连到对应条目；
// - `tomeInvestigators`：拥有「书籍行动」的调查员。

export const UI_CARDS = Object.freeze({
  scenarioCards: Object.freeze({
    theBlobThatAteEverything: '85001',
    theBlobThatAteEverythingElse: '85001',
    warOfTheOuterGods: '86001',
    theLabyrinthsOfLunacy: '70001',
    theEternalSlumber: '83001',
    theNightsUsurper: '83016',
    laidToRest: '90054',
    enthrallingEncore: '90094',
    redTideRising: '90041',
    relicsOfThePast: '90065',
    machinationsThroughTime: '87001',
    theGathering: '01104',
    theMidnightMasks: '01120',
    theDevourerBelow: '01142',
    extracurricularActivity: '02041',
    theHouseAlwaysWins: '02062',
    theMiskatonicMuseum: '02118',
    theEssexCountyExpress: '02159',
    bloodOnTheAltar: '02195',
    undimensionedAndUnseen: '02236',
    whereDoomAwaits: '02274',
    lostInTimeAndSpace: '02311',
    // 卡尔克萨之路（三循环）：id / 卡号与 content/campaigns/thePathToCarcosa/shared.js 的 chapters 一致；
    // 卡号是各章桌面上那张剧本参考卡（简单/普通看正面，困难/专家看背面）。
    curtainCall: '03043',
    theLastKing: '03061',
    echoesOfThePast: '03120',
    theUnspeakableOath: '03159',
    aPhantomOfTruth: '03200',
    thePallidMask: '03240',
    blackStarsRise: '03274',
    dimCarcosa: '03316',
    // 失落的时代（五循环）：id / 卡号与 content/campaigns/theForgottenAge/shared.js 的 chapters 一致。
    // 久远腹地分上下两篇，但两篇共用同一张剧本参考卡 04205。
    theUntamedWilds: '04043',
    theDoomOfEztli: '04054',
    threadsOfFate: '04113',
    theBoundaryBeyond: '04161',
    heartOfTheEldersPart1: '04205',
    heartOfTheEldersPart2: '04205',
    theCityOfArchives: '04237',
    theDepthsOfYoth: '04277',
    shatteredAeons: '04314',
    turnBackTime: '04344',
    // 万象无终（四循环，P4 补）：id 与 content/campaigns/theCircleUndone/chapters.js 的章节 id 一致，
    // 卡号是各章的剧本参考卡；章节未开放时只作为提示卡素材，不影响任何既有战役。
    disappearanceAtTheTwilightEstate: '05043',
    theWitchingHour: '05050',
    atDeathsDoorstep: '05065',
    theSecretName: '05120',
    theWagesOfSin: '05161',
    forTheGreaterGood: '05197',
    unionAndDisillusion: '05238',
    inTheClutchesOfChaos: '05284',
    beforeTheBlackThrone: '05325',
    // 食梦者（五循环，P10 注册时补）：id / 卡号与 content/campaigns/theDreamEaters/shared.js 的 chapters 一致；
    // 这是各章桌面上那张剧本参考卡（简单/普通看正面，困难/专家看背面）。
    beyondTheGatesOfSleep: '06039',
    wakingNightmare: '06063',
    theSearchForKadath: '06119',
    aThousandShapesOfHorror: '06168',
    darkSideOfTheMoon: '06206',
    pointOfNoReturn: '06247',
    whereTheGodsDwell: '06286',
    weaverOfTheCosmos: '06333',
    // 印斯茅斯暗潮（八循环，P7 注册时补）：id / 卡号与
    // content/campaigns/theInnsmouthConspiracy/shared.js 的 chapters 一致；
    // 这是各章桌面上那张剧本参考卡（简单/普通看正面，困难/专家看背面）。
    thePitOfDespair: '07041',
    theVanishingOfElinaHarper: '07056',
    inTooDeep: '07123',
    devilReef: '07163',
    horrorInHighGear: '07198',
    aLightInTheFog: '07231',
    theLairOfDagon: '07274',
    intoTheMaelstrom: '07311',
    // 地球边缘（七循环，P7 注册时补）：id / 卡号与
    // content/campaigns/edgeOfTheEarth/shared.js 的 chapters 一致；
    // 双面部分章共用 08501/08648 正面提示卡。
    iceAndDeathPart1: '08501',
    iceAndDeathPart2: '08501',
    iceAndDeathPart3: '08501',
    fatalMirage: '08549',
    toTheForbiddenPeaks: '08596',
    cityOfTheElderThings: '08621',
    theHeartOfMadnessPart1: '08648',
    theHeartOfMadnessPart2: '08648',
    // 八循环《绯红密钥》：十章剧本参考卡（简单/普通看正面，困难/专家看背面）。
    riddlesAndRain: '09501',
    deadHeat: '09520',
    sanguineShadows: '09545',
    dealingsInTheDark: '09566',
    dancingMad: '09591',
    onThinIce: '09609',
    dogsOfWar: '09635',
    shadesOfSuffering: '09660',
    withoutATrace: '09681',
    congressOfTheKeys: '09694',
    // 九循环《铁杉谷盛宴》：4 段序曲共用 10704，8 章各用其剧本提示卡。
    welcomeToHemlockVale: '10704',
    writtenInRock: '10501',
    hemlockHouse: '10523',
    theSilentHeath: '10549',
    theLostSister: '10569',
    theThingInTheDepths: '10588',
    theTwistedHollow: '10605',
    dawnOfTheSecondDay: '10704',
    theLongestNight: '10626',
    dawnOfTheFinalDay: '10704',
    preludeTheFinalEvening: '10704',
    fateOfTheVale: '10651',
    // 十循环《沉没之城》：10 章剧本提示卡（简单/普通看正面，困难/专家看背面）。
    oneLastJob: '11501',
    theWesternWall: '11517',
    theDrownedQuarter: '11536',
    theApiary: '11553',
    theGrandVault: '11587',
    courtOfTheAncients: '11612',
    obsidianCanyons: '11639',
    sepulchreOfTheSleeper: '11673',
    theDoomOfArkhamPartI: '11682',
    theDoomOfArkhamPartII: '11688a',
    // 灰烬同袍会
    spreadingFlames: '12105',
    smokeAndMirrors: '12133',
    queenOfAsh: '12168',
    // 批次 2 重返战役：各章桌面上的重返版剧本参考卡。
    returnToTheGathering: '50011',
    returnToTheMidnightMasks: '50025',
    returnToTheDevourerBelow: '50032a',
    returnToExtracurricularActivities: '51012',
    returnToTheHouseAlwaysWins: '51015',
    returnToTheMiskatonicMuseum: '51020',
    returnToTheEssexCountyExpress: '51025',
    returnToBloodOnTheAltar: '51032',
    returnToUndimensionedAndUnseen: '51041',
    returnToWhereDoomAwaits: '51047',
    returnToLostInTimeAndSpace: '51053',
    returnToCurtainCall: '52014',
    returnToTheLastKing: '52021',
    returnToEchoesOfThePast: '52028',
    returnToTheUnspeakableOath: '52034',
    returnToAPhantomOfTruth: '52040',
    returnToThePallidMask: '52048',
    returnToBlackStarsRise: '52054',
    returnToDimCarcosa: '52059',
    // 批次 2 独立支线/挑战：各章剧本参考卡。
    curseOfTheRougarou: '81001',
    carnevaleOfHorrors: '82001',
    murderAtTheExcelsiorHotel: '84001',
    readOrDie: '90004',
    allOrNothing: '90011',
    badBlood: '90020',
    byTheBook: '90032',
  }),
  story: Object.freeze({
    smiteTheWicked: '02007',
    searchingForIzzie: '02011',
    shadowSpawned: '02142',
  }),
  locationMarkers: Object.freeze({
    barricade: '01038',
    arcaneBarrier: '02102',
    sordidAndSilent: '02089',
    searchingForIzzie: '02011',
  }),
  enemyDisplay: Object.freeze({
    fightMinusTwo: '03103',
  }),
  deckRules: Object.freeze({
    dunwichInvestigators: Object.freeze(['02001', '02002', '02003', '02004', '02005']),
    noFortuneInvestigator: '02002',
    // 地球边缘 P5：陈丽丽的演武选择（P5 契约；web 卡号字面量只允许出现在本文件）。
    eoteDisciplineSelection: Object.freeze({
      '08010': Object.freeze({ codes: Object.freeze(['08011a', '08012a', '08013a', '08014a']), perXp: 15 }),
    }),
  }),
  rulebookActAgenda: Object.freeze(['02085', '02220']),
  // 万象无终（P4）：这些卡的「身份」写在卡名而不是卡文里（序章调查员、专属设置卡、战役资产），
  // 规则书只能按卡号把它们连到 tcuPrologue / tcuCampaignAssets 条目。
  // 食梦者（P4）：章节参考卡按线归属、剧情支援与地点毁灭按卡号登记；章节尚未开放时
  // 这些表只服务规则书「卡文直达」，不参与任何战役流程（章节 id → 提示卡的映射属 P8）。
  rulebookReferences: Object.freeze({
    storyInvestigators: Object.freeze(['05046', '05047', '05048', '05049']),
    storySetupCards: Object.freeze(['05258', '05259', '05260', '05261']),
    campaignAssets: Object.freeze(['05150', '05203', '05207', '05228']),
    tdeDreamQuestChapters: Object.freeze(['06039', '06119', '06206', '06286']),
    tdeWebOfDreamsChapters: Object.freeze(['06063', '06168', '06247', '06333']),
    tdeStoryAssetCards: Object.freeze(['06059', '06079', '06080', '06144', '06189', '06224', '06225', '06266']),
    tdeLocationDoomCards: Object.freeze(['06333', '06341', '06342', '06343', '06345', '06351', '06354']),
    // 铁杉谷盛宴（P3）：居民剧情支援／敌人双面、传家宝与时间标记的「身份」写在卡名或战役记录里，
    // 卡文自身不一定出现机制名；规则书按卡号把它们连到 fhvResidents / fhvTime 条目。
    // 章节尚未开放时这些表只服务规则书「卡文直达」，不参与任何战役流程。
    fhvResidentFaces: Object.freeze([
      '10693', '10693b', '10694', '10694b', '10695', '10695b', '10696', '10696b', '10697',
      '10697b', '10698', '10698b', '10699', '10699b', '10700', '10700b', '10701', '10701b',
    ]),
    fhvHeirloomCards: Object.freeze(['10713', '10714', '10715']),
    fhvTimeMarkerCards: Object.freeze(['10675', '10677', '10679']),
  }),
  tomeInvestigators: Object.freeze(['01002']),
})
