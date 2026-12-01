import { SCENARIO_MUSIC, SIDE_STORY_MUSIC, scenarioPlaylistId, sideStoryCampaignId } from './scenario-music.js'

// 单一主题入口（新增循环 / 新视觉风格只改这里）：
//   palette   循环专属的 7 个界面色，由 web/campaign-theme.css 统一映射到控件；
//   materials 刻意不跟随循环的固定材质色（例如羊皮纸上的墨色），仍可按循环覆盖；
//   assets    局外页 / 牌桌 / 剧情插画与音乐。
// 组件 CSS 只消费 --ah-theme-* 与 --ah-material-*，不要另写死主题色。

const ROOT = '/mods/arkhamhorror'
export const CAMPAIGN_IMAGE_ROOT = 'https://drliao1.com/arkhamhorror/campaigns/'
const CARCOSA = CAMPAIGN_IMAGE_ROOT + 'thePathToCarcosa'
const FORGOTTEN_AGE = CAMPAIGN_IMAGE_ROOT + 'theForgottenAge'
const DUNWICH = CAMPAIGN_IMAGE_ROOT + 'theDunwichLegacy'
const NOTZ = CAMPAIGN_IMAGE_ROOT + 'nightOfTheZealot'
const CIRCLE = CAMPAIGN_IMAGE_ROOT + 'theCircleUndone'
const DREAM_EATERS = CAMPAIGN_IMAGE_ROOT + 'theDreamEaters'
const INNSMOUTH = CAMPAIGN_IMAGE_ROOT + 'theInnsmouthConspiracy'
const EARTH_EDGE = CAMPAIGN_IMAGE_ROOT + 'edgeOfTheEarth'
const SCARLET_KEYS = CAMPAIGN_IMAGE_ROOT + 'theScarletKeys'
const HEMLOCK_VALE = CAMPAIGN_IMAGE_ROOT + 'theFeastOfHemlockVale'
const DROWNED_CITY = CAMPAIGN_IMAGE_ROOT + 'theDrownedCity'
const BRETHREN_OF_ASH = CAMPAIGN_IMAGE_ROOT + 'brethrenOfAsh'
const CHILDREN_OF_BLOOD = CAMPAIGN_IMAGE_ROOT + 'childrenOfBlood'

const COMMON = Object.freeze({
  id: 'common',
  palette: Object.freeze({
    background: '#101e1a', panel: '#11251e', header: '#09130f',
    accent: '#dfc58d', accentStrong: '#f2d99b', muted: '#acb7a4', edge: '#b59b604b',
  }),
  materials: Object.freeze({
    // 羊皮纸 / 档案卡上的字是「纸上墨迹」，不随循环换色，保持纯黑可读性。
    paperInk: '#000000',
  }),
  assets: Object.freeze({
    hubHero: `${ROOT}/img/ui/hub-manor.webp`,
    hubDesk: `${ROOT}/img/ui/hub-desk.webp`,
    casefile: `${ROOT}/img/ui/hub-casefile.webp`,
    tableOverlay: `${ROOT}/img/ui/investigation-map.webp`,
    storyDefault: `${ROOT}/img/ui/hub-manor.webp`,
  }),
  musicPlaylist: 'common',
  scenarios: Object.freeze({}),
})

const CAMPAIGNS = Object.freeze({
  brethrenOfAsh: Object.freeze({
    id: 'brethrenOfAsh',
    // 第二季·灰烬同袍会：炭灰余烬 + 琥珀火光。
    palette: Object.freeze({
      background: '#18120f', panel: '#251b16', header: '#0f0b09',
      accent: '#e09b5b', accentStrong: '#f6cfa0', muted: '#b8a99a', edge: '#c97e4266',
    }),
    assets: Object.freeze({
      hubHero: `${BRETHREN_OF_ASH}/hub/ashen-arkham.webp`,
      tableOverlay: `${BRETHREN_OF_ASH}/table/investigation-desk.webp`,
      storyDefault: `${BRETHREN_OF_ASH}/hub/ashen-arkham.webp`,
    }),
    musicPlaylist: 'brethrenOfAsh',
    scenarios: Object.freeze(Object.fromEntries(
      Object.keys(SCENARIO_MUSIC.brethrenOfAsh).map(id => [id, Object.freeze({ assets: Object.freeze({
        storyDefault: `${BRETHREN_OF_ASH}/scenarios/${id}/scene.webp`,
      }) })]),
    )),
  }),
  childrenOfBlood: Object.freeze({
    id: 'childrenOfBlood',
    // 第二季·血之子：暗夜冷雾 + 血月猩红。
    palette: Object.freeze({
      background: '#160e12', panel: '#24161c', header: '#0d080b',
      accent: '#d67a84', accentStrong: '#f4bfc5', muted: '#b6a3a9', edge: '#b5566266',
    }),
    assets: Object.freeze({
      hubHero: `${CHILDREN_OF_BLOOD}/hub/blood-moon-waterfront.webp`,
      tableOverlay: `${CHILDREN_OF_BLOOD}/table/investigation-desk.webp`,
      storyDefault: `${CHILDREN_OF_BLOOD}/hub/blood-moon-waterfront.webp`,
    }),
    musicPlaylist: 'childrenOfBlood',
    scenarios: Object.freeze(Object.fromEntries(
      Object.keys(SCENARIO_MUSIC.childrenOfBlood).map(id => [id, Object.freeze({ assets: Object.freeze({
        storyDefault: `${CHILDREN_OF_BLOOD}/scenarios/${id}/scene.webp`,
      }) })]),
    )),
  }),
  theDrownedCity: Object.freeze({
    id: 'theDrownedCity',
    palette: Object.freeze({
      background: '#101b1e', panel: '#18292c', header: '#090f12',
      accent: '#91c8bd', accentStrong: '#cceee3', muted: '#a6bab7', edge: '#70b2a766',
    }),
    assets: Object.freeze({
      hubHero: `${DROWNED_CITY}/hub/drowned-city.webp`,
      tableOverlay: `${DROWNED_CITY}/table/expedition-desk.webp`,
      storyDefault: `${DROWNED_CITY}/hub/drowned-city.webp`,
    }),
    musicPlaylist: 'theDrownedCity',
    scenarios: Object.freeze(Object.fromEntries(
      Object.keys(SCENARIO_MUSIC.theDrownedCity).map(id => [id, Object.freeze({ assets: Object.freeze({
        storyDefault: `${DROWNED_CITY}/scenarios/${id}/scene.webp`,
      }) })]),
    )),
  }),
  theFeastOfHemlockVale: Object.freeze({
    id: 'theFeastOfHemlockVale',
    palette: Object.freeze({
      background: '#151911', panel: '#24281b', header: '#0d100b',
      accent: '#d7b96f', accentStrong: '#f4dfa5', muted: '#b8b7a0', edge: '#b1935366',
    }),
    assets: Object.freeze({
      hubHero: `${HEMLOCK_VALE}/hub/inlet.webp`,
      tableOverlay: `${HEMLOCK_VALE}/table/fieldwork-desk.webp`,
      storyDefault: `${HEMLOCK_VALE}/hub/inlet.webp`,
    }),
    musicPlaylist: 'theFeastOfHemlockVale',
    scenarios: Object.freeze(Object.fromEntries(
      Object.keys(SCENARIO_MUSIC.theFeastOfHemlockVale).map(id => [id, Object.freeze({ assets: Object.freeze({
        storyDefault: `${HEMLOCK_VALE}/scenarios/${id}/scene.webp`,
      }) })]),
    )),
  }),
  theScarletKeys: Object.freeze({
    id: 'theScarletKeys',
    palette: Object.freeze({
      background: '#1a1117', panel: '#291923', header: '#100a0e',
      accent: '#e4a0a5', accentStrong: '#ffced0', muted: '#c0a9ae', edge: '#cc737c66',
    }),
    assets: Object.freeze({
      hubHero: `${SCARLET_KEYS}/hub/scarlet-dossier.webp`,
      tableOverlay: `${SCARLET_KEYS}/table/investigation-desk.webp`,
      storyDefault: `${SCARLET_KEYS}/hub/scarlet-dossier.webp`,
    }),
    musicPlaylist: 'theScarletKeys',
    scenarios: Object.freeze(Object.fromEntries([
      'riddlesAndRain', 'deadHeat', 'sanguineShadows', 'dealingsInTheDark', 'dancingMad',
      'onThinIce', 'dogsOfWar', 'shadesOfSuffering', 'withoutATrace', 'congressOfTheKeys',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${SCARLET_KEYS}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  edgeOfTheEarth: Object.freeze({
    id: 'edgeOfTheEarth',
    palette: Object.freeze({
      background: '#0c1722', panel: '#152838', header: '#08111b',
      accent: '#9bcbd8', accentStrong: '#deeff3', muted: '#a1b5c0', edge: '#9bcbd866',
    }),
    assets: Object.freeze({
      hubHero: `${EARTH_EDGE}/hub/antarctic-expedition.webp`,
      tableOverlay: `${EARTH_EDGE}/table/expedition-desk.webp`,
      storyDefault: `${EARTH_EDGE}/hub/antarctic-expedition.webp`,
    }),
    musicPlaylist: 'edgeOfTheEarth',
    scenarios: Object.freeze(Object.fromEntries([
      'iceAndDeathPart1', 'iceAndDeathPart2', 'iceAndDeathPart3', 'fatalMirage',
      'toTheForbiddenPeaks', 'cityOfTheElderThings', 'theHeartOfMadnessPart1', 'theHeartOfMadnessPart2',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${EARTH_EDGE}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  theInnsmouthConspiracy: Object.freeze({
    id: 'theInnsmouthConspiracy',
    palette: Object.freeze({
      background: '#0b191c', panel: '#11282b', header: '#061114',
      accent: '#80bdb5', accentStrong: '#c9e9df', muted: '#9caeaa', edge: '#80bdb566',
    }),
    assets: Object.freeze({
      hubHero: `${INNSMOUTH}/hub/innsmouth-harbor.webp`,
      tableOverlay: `${INNSMOUTH}/table/investigation-desk.webp`,
      storyDefault: `${INNSMOUTH}/hub/innsmouth-harbor.webp`,
    }),
    musicPlaylist: 'theInnsmouthConspiracy',
    scenarios: Object.freeze(Object.fromEntries([
      'thePitOfDespair', 'theVanishingOfElinaHarper', 'inTooDeep', 'devilReef',
      'horrorInHighGear', 'aLightInTheFog', 'theLairOfDagon', 'intoTheMaelstrom',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${INNSMOUTH}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  theCircleUndone: Object.freeze({
    id: 'theCircleUndone',
    palette: Object.freeze({
      background: '#17131e', panel: '#241e2d', header: '#100e16',
      accent: '#c7b6d6', accentStrong: '#e7d5ef', muted: '#ada3b8', edge: '#a38ab266',
    }),
    assets: Object.freeze({
      hubHero: `${CIRCLE}/scenarios/disappearanceAtTheTwilightEstate/scene.webp`,
      tableOverlay: `${CIRCLE}/table/investigation-desk.webp`,
      storyDefault: `${CIRCLE}/scenarios/disappearanceAtTheTwilightEstate/scene.webp`,
    }),
    musicPlaylist: 'theCircleUndone',
    scenarios: Object.freeze(Object.fromEntries([
      'disappearanceAtTheTwilightEstate', 'theWitchingHour', 'atDeathsDoorstep',
      'theSecretName', 'theWagesOfSin', 'forTheGreaterGood', 'unionAndDisillusion',
      'inTheClutchesOfChaos', 'beforeTheBlackThrone',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${CIRCLE}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  theForgottenAge: Object.freeze({
    id: 'theForgottenAge',
    // 失落时代：翡翠雨林 + 古铜旧纸（原画色板「深翡翠、苔绿、炭黑、古铜、暖琥珀」）。
    palette: Object.freeze({
      background: '#0d1712', panel: '#15251c', header: '#060e0a',
      accent: '#8fc7a8', accentStrong: '#d2ecd6', muted: '#b4ab8d', edge: '#8fc7a866',
    }),
    assets: Object.freeze({
      hubHero: `${FORGOTTEN_AGE}/hub/jungle-temple.webp`,
      tableOverlay: `${FORGOTTEN_AGE}/table/investigation-desk.webp`,
      storyDefault: `${FORGOTTEN_AGE}/hub/jungle-temple.webp`,
    }),
    scenarios: Object.freeze(Object.fromEntries([
      'theUntamedWilds', 'theDoomOfEztli', 'threadsOfFate', 'theBoundaryBeyond',
      'heartOfTheEldersPart1', 'heartOfTheEldersPart2', 'theCityOfArchives',
      'theDepthsOfYoth', 'shatteredAeons', 'turnBackTime',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${FORGOTTEN_AGE}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  theDunwichLegacy: Object.freeze({
    id: 'theDunwichLegacy',
    // 敦威治：褐土乡野 + 雾青（取自敦威治村落与调查桌原画的暖褐/雾青主色）。
    palette: Object.freeze({
      background: '#16130d', panel: '#221d14', header: '#0b0906',
      accent: '#7fc4b1', accentStrong: '#c8ece0', muted: '#b3a98f', edge: '#7fc4b166',
    }),
    assets: Object.freeze({
      hubHero: `${DUNWICH}/hub/dunwich-village.webp`,
      tableOverlay: `${DUNWICH}/table/investigation-desk.webp`,
      storyDefault: `${DUNWICH}/hub/dunwich-village.webp`,
    }),
    musicPlaylist: 'theDunwichLegacy',
    scenarios: Object.freeze(Object.fromEntries([
      'extracurricularActivity', 'theHouseAlwaysWins', 'theMiskatonicMuseum', 'theEssexCountyExpress',
      'bloodOnTheAltar', 'undimensionedAndUnseen', 'whereDoomAwaits', 'lostInTimeAndSpace',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${DUNWICH}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  thePathToCarcosa: Object.freeze({
    id: 'thePathToCarcosa',
    // 卡尔克萨：黑红帷幕 + 黄衣（剧院原画的暗红帷幕与「黄衣之王」的昏黄）。
    palette: Object.freeze({
      background: '#150f13', panel: '#221820', header: '#0a0709',
      accent: '#d9c56a', accentStrong: '#f2e7a4', muted: '#b5a690', edge: '#d9c56a66',
    }),
    assets: Object.freeze({
      hubHero: `${CARCOSA}/hub/theatre.webp`,
      tableOverlay: `${CARCOSA}/table/investigation-desk.webp`,
      storyDefault: `${CARCOSA}/hub/theatre.webp`,
    }),
    musicPlaylist: 'thePathToCarcosa',
    scenarios: Object.freeze(Object.fromEntries([
      'curtainCall', 'theLastKing', 'echoesOfThePast', 'theUnspeakableOath',
      'aPhantomOfTruth', 'thePallidMask', 'blackStarsRise', 'dimCarcosa',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: id === 'curtainCall' ? `${CARCOSA}/hub/theatre.webp` : `${CARCOSA}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  nightOfTheZealot: Object.freeze({
    id: 'nightOfTheZealot',
    // 夜之狂热：保留基础包原有的墨绿夜色 + 琥珀灯火（按需求继续用绿色 UI）。
    palette: Object.freeze({
      background: '#0b1518', panel: '#102226', header: '#071014',
      accent: '#c99a54', accentStrong: '#efc878', muted: '#91a8a2', edge: '#9c754f66',
    }),
    assets: Object.freeze({
      hubHero: `${NOTZ}/hub/office-hero.webp`,
      tableOverlay: `${NOTZ}/table/investigation-map.webp`,
      storyDefault: `${NOTZ}/story/default.webp`,
    }),
    musicPlaylist: 'nightOfTheZealot',
    scenarios: Object.freeze(Object.fromEntries([
      'theGathering', 'theMidnightMasks', 'theDevourerBelow',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${NOTZ}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  // 食梦者：梦境蓝紫 + 双线梦网的金铜点缀。
  theDreamEaters: Object.freeze({
    id: 'theDreamEaters',
    palette: Object.freeze({
      background: '#0d1522', panel: '#141f30', header: '#070d16',
      accent: '#8fb7d9', accentStrong: '#cfe2f4', muted: '#9aa9bd', edge: '#8fb7d966',
    }),
    assets: Object.freeze({
      hubHero: `${DREAM_EATERS}/hub/dreamlands.webp`,
      tableOverlay: `${DREAM_EATERS}/table/investigation-desk.webp`,
      storyDefault: `${DREAM_EATERS}/hub/dreamlands.webp`,
    }),
    musicPlaylist: 'theDreamEaters',
    scenarios: Object.freeze(Object.fromEntries([
      'beyondTheGatesOfSleep', 'wakingNightmare', 'theSearchForKadath',
      'aThousandShapesOfHorror', 'darkSideOfTheMoon', 'pointOfNoReturn',
      'whereTheGodsDwell', 'weaverOfTheCosmos',
    ].map(id => [id, Object.freeze({ assets: Object.freeze({
      storyDefault: `${DREAM_EATERS}/scenarios/${id}/scene.webp`,
    }) })]))),
  }),
  ...Object.fromEntries(Object.keys(SIDE_STORY_MUSIC).map(id => {
    const cover = `${CAMPAIGN_IMAGE_ROOT}side-stories/${id}.webp`
    return [id, Object.freeze({
      id,
      assets: Object.freeze({ hubHero: cover, casefile: cover, storyDefault: cover }),
    })]
  })),
})

export function campaignPresentation(campaignId, scenarioId = '') {
  const campaign = CAMPAIGNS[campaignId] || {}
  const scenario = campaign.scenarios?.[scenarioId] || {}
  const sideStoryArt = CAMPAIGNS[sideStoryCampaignId(scenarioId)]?.assets.storyDefault
  const assets = { ...COMMON.assets, ...campaign.assets, ...scenario.assets }
  if (sideStoryArt) assets.storyDefault = sideStoryArt
  return {
    id: campaign.id || COMMON.id,
    palette: { ...COMMON.palette, ...campaign.palette, ...scenario.palette },
    materials: { ...COMMON.materials, ...campaign.materials, ...scenario.materials },
    assets,
    musicPlaylist: scenarioPlaylistId(campaignId, scenarioId) || scenario.musicPlaylist || campaign.musicPlaylist
      || (SCENARIO_MUSIC[campaignId] ? campaignId : COMMON.musicPlaylist),
  }
}

export function presentationAsset(state, key) {
  return campaignPresentation(state?.campaign?.id, state?.scenario?.id || state?.hubSelectedScenarioId).assets[key]
}

const materialVariable = name => '--ah-material-' + name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase())

export function presentationAttributes(state) {
  const campaignId = state?.campaign?.id || 'common'
  const scenarioId = state?.scenario?.id || state?.hubSelectedScenarioId || ''
  const theme = campaignPresentation(campaignId, scenarioId)
  const color = theme.palette
  return {
    'data-campaign': campaignId,
    'data-scenario': scenarioId || null,
    'data-presentation-theme': theme.id,
    style: {
      '--ah-theme-bg': color.background,
      '--ah-theme-panel': color.panel,
      '--ah-theme-header': color.header,
      '--ah-theme-accent': color.accent,
      '--ah-theme-accent-strong': color.accentStrong,
      '--ah-theme-muted': color.muted,
      '--ah-theme-edge': color.edge,
      ...Object.fromEntries(Object.entries(theme.materials).map(([key, value]) => [materialVariable(key), value])),
      '--ah-table-overlay-image': `url("${theme.assets.tableOverlay}")`,
    },
  }
}

export function campaignPlaylistId(state) {
  // A hub may still carry the previous table state after selecting the next chapter.
  const inHub = ['campaignHub', 'scenarioSetup', 'interlude'].includes(state?.uiState)
  const scenarioId = inHub ? state?.hubSelectedScenarioId || state?.scenario?.id
    : state?.scenario?.id || state?.hubSelectedScenarioId
  return campaignPresentation(state?.campaign?.id, scenarioId).musicPlaylist
}

export const CAMPAIGN_PRESENTATIONS = CAMPAIGNS
