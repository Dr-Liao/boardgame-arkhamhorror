// Curated by setting and pacing. Track files remain shared; playlists never copy audio.
const chapter = (name, mood, tracks) => Object.freeze({ name, mood, tracks: Object.freeze(tracks) })
const BASE_SCENARIO_MUSIC = Object.freeze({
  // 九循环：24 首新曲 + 12 首旧曲（33.3%），36 个位置无循环内重复。
  theFeastOfHemlockVale: Object.freeze({
    welcomeToHemlockVale: chapter('欢迎来到铁杉谷', '渡口上岸、海雾小镇、初见居民', ['fhvFirefliesAndStardust', 'fhvAlmostBliss', 'eoteEveningFallHarp']),
    writtenInRock: chapter('岩间密语', '废弃矿道、岩壁回音、矿车逃生', ['fhvEternalTerminal', 'fhvIronHorseDistressed', 'enterTheMaze']),
    hemlockHouse: chapter('汉洛克庄园', '旧宅探查、走廊异动、压迫渐强', ['fhvTheHouseOfLeaves', 'fhvGhostStory', 'tcuThisHouse']),
    theSilentHeath: chapter('寂静荒野', '荒野勘察、风声渐息、异样动静', ['fhvWillowAndTheLight', 'fhvCrowdHammer', 'tcuMystOnTheMoor']),
    theLostSister: chapter('消失的姐妹', '离岛寻踪、海雾潮声、失落往事', ['fhvSkyeCuillin', 'fhvThunderbird', 'lostFrontier']),
    theThingInTheDepths: chapter('深沼之物', '湿地低鸣、水下潜伏、沼泽危机', ['fhvWaterPrelude', 'fhvTenebrousBrothersCarnivalMermaid', 'ticDeepHaze']),
    theTwistedHollow: chapter('扭曲空洞', '林间夜探、诡异枝影、迷途与追猎', ['fhvFolkRound', 'fhvZombieChase', 'magicForest']),
    dawnOfTheSecondDay: chapter('第二日黎明', '雨晨整备、屋檐滴水、暂时平静', ['fhvRainsWillFall', 'fhvFeatherWaltz', 'eoteLostTime']),
    theLongestNight: chapter('最长一夜', '农舍围守、黑暗逼近、破晓前的鏖战', ['fhvSouthernGothic', 'fhvHidingYourReality', 'ticClashDefiant']),
    dawnOfTheFinalDay: chapter('最终日黎明', '金色晨曦、果园静候、宴前整备', ['fhvAscendingTheVale', 'fhvCattails', 'tdeDreamsBecomeReal']),
    preludeTheFinalEvening: chapter('最终夜', '长桌烛火、暮色聚拢、不祥的宴席', ['fhvDuetMusette', 'fhvAncientMysteryWaltzAllegro', 'ritual']),
    fateOfTheVale: chapter('山谷的命运', '光色异变、山谷崩裂、终局抉择', ['fhvVanes', 'fhvMagistar', 'eoteBlackVortex']),
  }),
  // 八循环：20 首新曲 + 10 首旧曲（33.3%），30 个位置无循环内重复。
  theScarletKeys: Object.freeze({
    riddlesAndRain: chapter("谜雨", "伦敦雨夜、街巷追踪、初见红衣人", ["tskNightOnTheDocksSax","tskNoGoodLayabout","darkWalk"]),
    deadHeat: chapter("死亡酷暑", "马拉喀什、灼热集市、死者苏醒", ["tskTabuk","tskDesertCity","ticOppressiveGloom"]),
    sanguineShadows: chapter("血色阴影", "布宜诺斯艾利斯、探戈、屋顶追逐", ["tskTangoDeManzana","tskBassWalker","chasePulse"]),
    dealingsInTheDark: chapter("暗中交易", "君士坦丁堡、夜市接头、追查货物", ["tskIntrepid","tskDhaka","penumbra"]),
    dancingMad: chapter("疯星乱舞", "哈瓦那、舞台与后台、潜入失控", ["tskNoFrillsComparsa","tskNoFrillsSalsa","eveningOfChaos"]),
    onThinIce: chapter("如履薄冰", "安克雷奇、冰原追猎、暴风雪", ["tskNorthernGlade","tskLongNoteFour","tdeFrozenStar"]),
    dogsOfWar: chapter("战争疮痍", "亚历山大港、阵营交锋、要塞突围", ["tskNilesBlues","tskKillers","ticClashDefiant"]),
    shadesOfSuffering: chapter("苦痛之影", "吉隆坡、雨夜幽魂、红伞旧怨", ["tskGhostpocalypse6CrossingTheThreshold","tskTrepidation","tcuAnguish"]),
    withoutATrace: chapter("不留痕迹", "百慕大、异界漂流、寻找失踪者", ["tskGhostpocalypse1Departure","tskNightmareMachine","tcuSymmetry"]),
    congressOfTheKeys: chapter("钥匙议会", "通古斯卡、密钥审判、异界决战", ["tskNightVigil","tskMovementProposition","tcuFinalBattleOfTheDarkWizards"]),
  }),
  // 七循环：16 首新曲 + 8 首旧曲（33.3%），24 个位置无循环内重复。
  edgeOfTheEarth: Object.freeze({
    iceAndDeathPart1: chapter("亡命冰原 I", "坠机冰原、寻找庇护、极地求生", ["eoteDespairAndTriumph","eoteMoorland","tdeFrozenStar"]),
    iceAndDeathPart2: chapter("亡命冰原 II", "风雪寻人、失踪伙伴、冰隙低语", ["eoteSpacialWinds","eoteInexorable","ticIceDemon"]),
    iceAndDeathPart3: chapter("亡命冰原 III", "营地遇袭、黑雾围困、守住庇护", ["eoteDayOfChaos","eoteDarkeningDevelopments","ticStormfront"]),
    fatalMirage: chapter("致命幻景", "记忆迷宫、伙伴往事、幻景救赎", ["eoteEveningFallHarp","eoteLostTime","tdeDreamlike"]),
    toTheForbiddenPeaks: chapter("失落之峰", "负重登山、险峻山道、远征不归", ["eoteCrossingTheChasm","eoteLongRoadAheadB","lostFrontier"]),
    cityOfTheElderThings: chapter("古老者之城", "极地古城、异星遗迹、远古机关", ["eoteSpacialHarvest","eoteShadowlands3Machine","truthInTheStones"]),
    theHeartOfMadnessPart1: chapter("疯狂之心 I", "冰下设施、探索封印、黑暗深处", ["eoteScpX2xUnseenPresence","eoteScpX4xMindLeech","orion300xb"]),
    theHeartOfMadnessPart2: chapter("疯狂之心 II", "邪雾苏醒、封印中枢、最后逃离", ["eoteBlackVortex","eoteTheComplex","thunderDreams"]),
  }),
  theCircleUndone: Object.freeze({
    disappearanceAtTheTwilightEstate: chapter("暮色庄园失踪事件", "庄园晚宴、失踪者、暮色疑云", ["tcuVanishing","tcuEveningFallPiano","tcuThisHouse"]),
    theWitchingHour: chapter("巫异时刻", "林间迷途、女巫集会、命运占卜", ["tcuBabaYaga","tcuMystOnTheMoor","tcuSpellbound"]),
    atDeathsDoorstep: chapter("死亡门前", "幽灵庄园、现实翻面、看守人追猎", ["tcuScpX5xOuterThoughts","tcuOssuary4Animate","tcuPhantasm"]),
    theSecretName: chapter("隐秘之名", "女巫旧屋、异次元走廊、黑书秘密", ["tcuMetaphysik","tcuCrypto","tcuInnerSanctum"]),
    theWagesOfSin: chapter("恶罪报应", "绞刑山墓地、异端幽魂、未了之事", ["tcuOssuary5Rest","tcuAnguish","tcuLandOfTheDead"]),
    forTheGreaterGood: chapter("崇高利益", "秘社调查、机关钥匙、内殿阴谋", ["tcuHiddenPast","tcuHiddenWonders","tcuMysticForce"]),
    unionAndDisillusion: chapter("聚合幻灭", "荒岛火盆、阵法仪式、阵营对峙", ["tcuShadowlands1Horizon","tcuShadowlands2Bridge","tcuFinalBattleOfTheDarkWizards"]),
    inTheClutchesOfChaos: chapter("混沌魔掌", "阿卡姆裂口、连锁入侵、危机升级", ["tcuTheEscalation","tcuDarkling","tcuVolatileReaction"]),
    beforeTheBlackThrone: chapter("黑色王座", "宇宙漂流、虚空吞噬、终末倒计时", ["tcuOssuary3Words","tcuSymmetry","tcuShadowlands6ThePit"]),
  }),
  theForgottenAge: Object.freeze({
    theUntamedWilds: chapter('荒莽密林', '潮湿丛林、未知踪迹、远处神庙', ['magicForest', 'shamanistic', 'lostFrontier']),
    theDoomOfEztli: chapter('埃兹特里的覆灭', '古代神庙、陷阱、崩塌逃生', ['invariance', 'enterTheMaze', 'ancientRite']),
    threadsOfFate: chapter('命运之线', '城市追查、失窃文物、暗处势力', ['penumbra', 'gloomHorizon']),
    theBoundaryBeyond: chapter('界限彼端', '城市与古代重叠、时空裂隙', ['staticMotion', 'orion300xb', 'digitalBark']),
    heartOfTheEldersPart1: chapter('久远腹地（上）', '重返雨林、寻找洞窟入口', ['truthInTheStones', 'magicForest']),
    heartOfTheEldersPart2: chapter('久远腹地（下）', '洞窟深处、古老仪式与遗物', ['rites', 'ancientRite', 'enterTheMaze']),
    theCityOfArchives: chapter('天机之城', '异星档案、陌生身体、科技低鸣', ['orion300xb', 'digitalBark', 'staticMotion']),
    theDepthsOfYoth: chapter('幽嘶深渊', '地下蛇城、逼近的危险', ['controlledChaos', 'interloper']),
    shatteredAeons: chapter('破碎永世', '纪元崩裂、终局迫近', ['thunderDreams', 'interloper', 'itIsLost']),
    turnBackTime: chapter('时间倒流', '回到过去、封印遗物、余音', ['truthInTheStones', 'itIsLost', 'lostFrontier']),
  }),
  nightOfTheZealot: Object.freeze({
    theGathering: chapter('集结', '封闭宅邸、地下异响、恐惧初现', ['darkestChild', 'comePlayWithMe', 'longNoteOne']),
    theMidnightMasks: chapter('午夜假面', '夜街追踪、秘密调查、午夜倒计时', ['darkWalk', 'onTheGround', 'chasePulse']),
    theDevourerBelow: chapter('地底噬魔', '森林邪教、献祭仪式、古神迫近', ['ritual', 'theVoices', 'gatheringDarkness']),
  }),
  theDunwichLegacy: Object.freeze({
    extracurricularActivity: chapter('课外活动', '夜间校园、失踪学者、实验体阴影', ['echoesOfTime', 'rightBehindYou', 'unseenHorrors']),
    theHouseAlwaysWins: chapter('百赌百胜', '地下赌场、爵士俱乐部、黑帮试探', ['deadlyRoulette', 'iKnewAGuy', 'dancesAndDames']),
    theMiskatonicMuseum: chapter('米斯卡塔尼克博物馆', '夜探展厅、古物禁书、潜伏追猎', ['theDread', 'decay', 'longNoteThree']),
    theEssexCountyExpress: chapter('疯狂列车', '疾行列车、车厢崩塌、紧迫逃生', ['chasePulse', 'nightBreak', 'wretchedDestroyer']),
    bloodOnTheAltar: chapter('血色祭坛', '失踪村民、隐秘地窖、献祭仪式', ['ritual', 'ossuaryTwoTurn', 'ghostProcessional']),
    undimensionedAndUnseen: chapter('无人知晓', '乡野搜寻、无形巨兽、危险逼近', ['unseenHorrors', 'lightlessDawn', 'shadowlandsFourBreath']),
    whereDoomAwaits: chapter('毁灭之地', '哨兵山、邪教仪式、时空裂隙', ['gatheringDarkness', 'shadowlandsSevenCodex']),
    lostInTimeAndSpace: chapter('迷失时空', '异界漂流、空间错乱、绝望迷航', ['shadowlandsAntechamber', 'ossuarySevenResolve', 'longNoteTwo']),
  }),
  thePathToCarcosa: Object.freeze({
    curtainCall: chapter('谢幕', '荒废剧院、失谐旋律、现实崩解', ['eveningOfChaos', 'comePlayWithMe', 'darkestChild']),
    theLastKing: chapter('最后的王者', '华丽晚宴、怪诞舞曲、宾客异变', ['danseMacabre', 'ghostProcessional', 'ossuaryOneBeginning']),
    echoesOfThePast: chapter('往事回声', '历史档案、幽远钟声、尘封秘密', ['echoesOfTime', 'longNoteOne', 'decay']),
    theUnspeakableOath: chapter('邪秽誓约', '疗养院、心理压迫、漫长疑惧', ['longNoteTwo', 'theDread', 'rightBehindYou']),
    aPhantomOfTruth: chapter('真相幻影', '巴黎夜街、追踪陌客、梦魇追逐', ['dancesAndDames', 'onTheGround', 'darkWalk']),
    thePallidMask: chapter('苍白面具', '地下墓穴、幽灵行进、石室迷宫', ['ossuarySixAir', 'ossuaryTwoTurn', 'longNoteThree']),
    blackStarsRise: chapter('黑星升起', '风暴修道院、黑星预兆、异界门扉', ['shadowlandsAntechamber', 'shadowlandsFourBreath', 'lightlessDawn']),
    dimCarcosa: chapter('卡城幽影', '哈利湖、失落之城、黄衣终幕', ['ossuarySixAir', 'ossuarySevenResolve', 'shadowlandsSevenCodex']),
  }),
  // 食梦者：24 个位置中 16 个使用 8 首新曲，8 个复用旧曲（33.3%）；音频统一放在 common/。
  theDreamEaters: Object.freeze({
    beyondTheGatesOfSleep: chapter('梦境门外', '七十级台阶、幻梦森林、初次入梦', ['tdeDreamsBecomeReal', 'tdeDreamlike', 'magicForest']),
    wakingNightmare: chapter('清醒噩梦', '圣玛丽医院、蛛群滋生、现实交融', ['tdeUnnaturalSituation', 'tdeSpiderEyes', 'controlledChaos']),
    theSearchForKadath: chapter('寻觅卡达斯', '幻梦境远行、乌撒与狄拉斯-利恩、黑夜将至', ['tdeAirPrelude', 'tdeFloatingCities', 'ancientRite']),
    aThousandShapesOfHorror: chapter('万千骇形', '无名之屋、无尽阶梯、地下世界', ['tdeDreamlike', 'tdeSoporific', 'enterTheMaze']),
    darkSideOfTheMoon: chapter('月之暗面', '月兽之城、警报等级、月核深处', ['tdeFloatingCities', 'tdeSoporific', 'orion300xb']),
    pointOfNoReturn: chapter('无归之地', '辛之墓穴、食尸鬼平原、地下世界围困', ['tdeUnnaturalSituation', 'tdeSpiderEyes', 'interloper']),
    whereTheGodsDwell: chapter('神居之所', '冷原冰封荒土、缟玛瑙城堡、食梦者终局', ['tdeAirPrelude', 'tdeFrozenStar', 'thunderDreams']),
    weaverOfTheCosmos: chapter('编织宇宙', '巨网竖列、蛛后阿特拉克·纳克亚、现实交织', ['tdeDreamsBecomeReal', 'tdeFrozenStar', 'darkestChild']),
  }),
  // 六循环：16 首新增曲目 + 8 首旧曲，旧曲位置占 8/24（33.3%），循环内无重复。
  theInnsmouthConspiracy: Object.freeze({
    thePitOfDespair: chapter('绝望深坑', '洞穴深处、淹没水道、钥匙与记忆', ['ticIceDemon', 'ticBentAndBroken', 'rites']),
    theVanishingOfElinaHarper: chapter('艾莲娜·哈珀失踪案', '小镇疑云、封锁街区、指认与营救', ['ticAwkwardMeeting', 'ticDistantTension', 'penumbra']),
    inTooDeep: chapter('深陷危局', '洪水漫城、路障封锁、逐街推进', ['ticDeepHaze', 'ticDarkTimes', 'controlledChaos']),
    devilReef: chapter('魔鬼礁石', '渔船出海、沉没洞窟、海底钥匙', ['ticNightOfChaos', 'ticDarknessIsComing', 'truthInTheStones']),
    horrorInHighGear: chapter('全速恐惧', '旧公路追逐、载具疾驰、抵达时机', ['ticHitman', 'ticClashDefiant', 'chasePulse']),
    aLightInTheFog: chapter('雾中之光', '灯塔迷雾、停尸房与地下室、多线终局', ['ticDarkFog', 'ticHush', 'lostFrontier']),
    theLairOfDagon: chapter('达贡巢穴', '深海祭坛、誓约仪式、诅咒与祝福', ['ticOppressiveGloom', 'ticAnxiety', 'ancientRite']),
    intoTheMaelstrom: chapter('暗潮之下', '伊哈·恩斯雷门扉、深海之城、终局抉择', ['ticTheDescent', 'ticStormfront', 'thunderDreams']),
  }),
  // 十循环：20 首新曲 + 10 首旧曲（33.3%），30 个位置无循环内重复。
  theDrownedCity: Object.freeze({
    oneLastJob: chapter('金盆洗手', '阿卡姆夜街、帮派谈判、赌局揭底', ['tdcCoolVibes', 'tskNightOnTheDocksSax', 'tdcSmokingGun']),
    theWesternWall: chapter('西墙', '深海高墙、垂降与淹没、古城的压迫感', ['tdcDeepNoise', 'ticTheDescent', 'tdcDrumsOfTheDeep']),
    theDrownedQuarter: chapter('淹没城区', '海床遗迹、供能核心、潮水逼近', ['tdcWithTheSea', 'tdcAftermath', 'ticDeepHaze']),
    theApiary: chapter('养育场', '血肉隧道、蜂巢回响、朝圣者的低语', ['tdcSimplex', 'eoteScpX2xUnseenPresence', 'tdcSatiate']),
    theGrandVault: chapter('大秘库', '秘库阶梯、升降机、内殿封印', ['tdcCheeZeeCavesV2', 'tcuInnerSanctum', 'tdcTheChamber']),
    courtOfTheAncients: chapter('古代议庭', '古代议庭、石柱与符文、跨层升降', ['tdcVulcan', 'tcuHiddenWonders', 'tdcDragonAndToast']),
    obsidianCanyons: chapter('黑曜石峡谷', '黑曜石峡谷、风暴与吊船、峰顶牌库', ['tdcRiverOfIo', 'eoteCrossingTheChasm', 'tdcUndaunted']),
    sepulchreOfTheSleeper: chapter('沉睡者墓穴', '墓穴静默、克苏鲁苏醒、仪式收束', ['tdcHallsOfTheUndead', 'tcuPhantasm', 'tdcTheSecondComingInstrumental']),
    theDoomOfArkhamPartI: chapter('阿卡姆的毁灭 第一部分', '幽灵商店、暴雨、街区失守', ['tdcDisquiet', 'tdcDarkDance', 'eoteDayOfChaos']),
    theDoomOfArkhamPartII: chapter('阿卡姆的毁灭 第二部分', '克苏鲁降临、终局鏖战、尾声抉择', ['tdcUnlight', 'tdcColossus', 'eoteDespairAndTriumph']),
  }),
  // 第二季 · 2026 核心盒战役《灰烬同袍会》（Brethren of Ash · 3 章）：6 首新曲 + 3 首旧曲（33.3%），9 个位置无重复。
  brethrenOfAsh: Object.freeze({
    spreadingFlames: chapter('烈火渐起', '米斯卡塔尼克校园、夜间火势蔓延、寻找阿米蒂奇博士', ['boaFirePrelude', 'boaConstance', 'controlledChaos']),
    smokeAndMirrors: chapter('迷烟重重', '阿卡姆迷雾、六位市民疑踪、烈焰印记', ['boaNightOnTheDocksTrumpet', 'boaSpyGlass', 'darkWalk']),
    queenOfAsh: chapter('灰烬女王', '阿卡姆下水道、水闸机关、灰烬女王俄洛寇斯', ['boaThePyre', 'boaFinalCount', 'enterTheMaze']),
  }),
  // 第二季 · 战役 13《血之子》（Children of Blood · 3 章）：6 首新曲 + 3 首旧曲（33.3%），9 个位置无重复。
  childrenOfBlood: Object.freeze({
    riverOfBlood: chapter('血河', '滨水区血案、昼夜交替、朱莉娅·斯特恩疑踪', ['cobScpX6xHopes', 'cobRedletter', 'ticDarkFog']),
    newHorizons: chapter('新地平线', '工厂日夜轮转、幽暗洞窟、血疫源头', ['cobIndustrialCinematic', 'cobGiantWyrm', 'eoteShadowlands3Machine']),
    bloodMoney: chapter('血钱', '威尔克斯庄园晚宴、血月异变、终局对决', ['cobGrandDarkWaltzAllegro', 'cobNerves', 'gatheringDarkness']),
  }),
})

const returnChapters = (campaignId, overrides = {}) => Object.freeze(Object.fromEntries(
  Object.entries(BASE_SCENARIO_MUSIC[campaignId]).map(([id, original]) => {
    const { returnId = 'returnTo' + id[0].toUpperCase() + id.slice(1), name = '重返' + original.name,
      tracks = original.tracks } = overrides[id] || {}
    return [returnId, chapter(name, original.mood, tracks)]
  })))

export const SIDE_STORY_MUSIC = Object.freeze({
  curseOfTheRougarou: Object.freeze({
    curseOfTheRougarou: chapter('狼人诅咒', '河口沼泽、林中潜伏、追猎鲁加鲁', ['ticDarkFog', 'fhvWaterPrelude', 'unseenHorrors']),
  }),
  carnevaleOfHorrors: Object.freeze({
    carnevaleOfHorrors: chapter('恐怖狂欢节', '威尼斯运河、假面游行、舞曲异变', ['fhvDuetMusette', 'danseMacabre', 'eveningOfChaos']),
  }),
  murderAtTheExcelsiorHotel: Object.freeze({
    murderAtTheExcelsiorHotel: chapter('精益酒店谋杀案', '雨夜酒店、追查疑点、凶手潜伏', ['dancesAndDames', 'ticDistantTension', 'rightBehindYou']),
  }),
  readOrDie: Object.freeze({
    readOrDie: chapter('读书至死', '图书馆禁书区、失控的咒语、暗处怪物', ['echoesOfTime', 'decay', 'unseenHorrors']),
  }),
  allOrNothing: Object.freeze({
    allOrNothing: chapter('破釜沉舟', '地下赌场、孤注一掷、赌局失控', ['deadlyRoulette', 'iKnewAGuy', 'chasePulse']),
  }),
  badBlood: Object.freeze({
    badBlood: chapter('血海深仇', '前世回忆、古物寻踪、宿敌对峙', ['eoteLostTime', 'tdeDreamlike', 'ancientRite']),
  }),
  byTheBook: Object.freeze({
    byTheBook: chapter('循规蹈矩', '夜巡阿卡姆、命案线索、秘密仪式', ['darkWalk', 'onTheGround', 'theVoices']),
  }),
  theBlobThatAteEverything: Object.freeze({
    theBlobThatAteEverything: chapter('吞噬万物', '绿光陨坑、小镇隔离、软泥扩散', ['ticDistantTension', 'eoteScpX2xUnseenPresence', 'controlledChaos']),
    theBlobThatAteEverythingElse: chapter('吞噬万物 · ELSE! 变体', '米·戈介入、实验体变异、隔离区失控', ['eoteTheComplex', 'eoteScpX4xMindLeech', 'eoteDayOfChaos']),
  }),
  guardiansOfTheAbyss: Object.freeze({
    theEternalSlumber: chapter('永恒沉睡', '开罗疑云、沙漠远征、遗迹诅咒', ['tskTabuk', 'tskDesertCity', 'ritual']),
    theNightsUsurper: chapter('夜之篡位者', '神庙深处、深渊门扉、异界争夺', ['ancientRite', 'enterTheMaze', 'eoteBlackVortex']),
  }),
  warOfTheOuterGods: Object.freeze({
    warOfTheOuterGods: chapter('外神之战', '教团混战、异象遮天、古神降临', ['gatheringDarkness', 'thunderDreams', 'wretchedDestroyer']),
  }),
  theLabyrinthsOfLunacy: Object.freeze({
    theLabyrinthsOfLunacy: chapter('疯狂迷宫', '封闭密室、机关迷宫、分组突围', ['eoteShadowlands3Machine', 'enterTheMaze', 'ticClashDefiant']),
  }),
  machinationsThroughTime: Object.freeze({
    machinationsThroughTime: chapter('时间阴谋', '时代交错、传送研究、时间线修复', ['echoesOfTime', 'staticMotion', 'orion300xb']),
  }),
  laidToRest: Object.freeze({
    laidToRest: chapter('安魂镇息', '号角余音、异端者墓地、幽魂徘徊', ['ghostProcessional', 'tcuOssuary5Rest', 'tcuLandOfTheDead']),
  }),
  enthrallingEncore: Object.freeze({
    enthrallingEncore: chapter('惑人返场', '空荡剧院、幽灵独奏、舞台扭曲', ['eveningOfChaos', 'fhvAncientMysteryWaltzAllegro', 'ossuaryOneBeginning']),
  }),
  redTideRising: Object.freeze({
    redTideRising: chapter('红潮涌起', '印斯茅斯雾港、身世线索、街巷追逐', ['ticNightOfChaos', 'ticAwkwardMeeting', 'chasePulse']),
  }),
  relicsOfThePast: Object.freeze({
    relicsOfThePast: chapter('往昔遗物', '密林探险、古墓机关、尘封遗物', ['magicForest', 'truthInTheStones', 'ancientRite']),
  }),
  fortuneAndFolly: Object.freeze({
    fortuneAndFollyPartI: chapter('时运与愚行（上）', '蒙特卡洛赌场、筹备踩点、隐秘试探', ['deadlyRoulette', 'iKnewAGuy', 'dancesAndDames']),
    fortuneAndFollyPartII: chapter('时运与愚行（下）', '警铃大作、潜入金库、夺宝突围', ['chasePulse', 'ticHitman', 'eveningOfChaos']),
  }),
  theMidwinterGala: Object.freeze({
    theMidwinterGala: chapter('仲冬晚会', '冬夜庄园、五方阵营、面具舞会与暗流', ['danseMacabre', 'fhvDuetMusette', 'tcuThisHouse']),
  }),
  filmFatale: Object.freeze({
    filmFatale: chapter('致命电影', '好莱坞片场、三重布景、现实交错', ['tskNightOnTheDocksSax', 'eoteTheComplex', 'controlledChaos']),
  }),
})

export const SCENARIO_MUSIC = Object.freeze({
  ...BASE_SCENARIO_MUSIC,
  returnToNightOfTheZealot: returnChapters('nightOfTheZealot', {
    theGathering: { name: '重返聚集于此' },
  }),
  returnToTheDunwichLegacy: returnChapters('theDunwichLegacy', {
    extracurricularActivity: { returnId: 'returnToExtracurricularActivities' },
    theMiskatonicMuseum: { name: '重返博物馆之夜' },
    whereDoomAwaits: { tracks: [...BASE_SCENARIO_MUSIC.theDunwichLegacy.whereDoomAwaits.tracks, 'ritual'] },
  }),
  returnToThePathToCarcosa: returnChapters('thePathToCarcosa'),
  returnToTheForgottenAge: returnChapters('theForgottenAge'),
  returnToTheCircleUndone: returnChapters('theCircleUndone'),
  ...SIDE_STORY_MUSIC,
})

const SIDE_STORY_BY_SCENARIO = new Map(Object.entries(SIDE_STORY_MUSIC).flatMap(([campaignId, chapters]) =>
  Object.keys(chapters).map(scenarioId => [scenarioId, campaignId])))

export const sideStoryCampaignId = scenarioId => SIDE_STORY_BY_SCENARIO.get(scenarioId)

export function scenarioPlaylistId(campaignId, scenarioId) {
  const owner = SCENARIO_MUSIC[campaignId]?.[scenarioId] ? campaignId : sideStoryCampaignId(scenarioId)
  return owner ? `${owner}/${scenarioId}` : null
}

export const SCENARIO_PLAYLISTS = Object.freeze(Object.fromEntries(
  Object.entries(SCENARIO_MUSIC).flatMap(([campaignId, chapters]) =>
    Object.entries(chapters).map(([scenarioId, chapter]) => [`${campaignId}/${scenarioId}`, chapter.tracks]))))
