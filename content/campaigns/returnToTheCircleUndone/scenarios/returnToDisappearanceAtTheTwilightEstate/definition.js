// 重返暮色庄园失踪事件（returnToDisappearanceAtTheTwilightEstate · 54016）· 关卡数据。
//
// 参考：ReturnToDisappearanceAtTheTwilightEstate.hs + DisappearanceAtTheTwilightEstate.hs `whenReturnTo` 分支。
// 重返差异（54016 剧本卡）：
//   · 遭遇组替换：在劫难逃 → 难言命运（unspeakableFate）、冥界 → 惘界（unstableRealm）、
//     被困的灵魂 → 嗜血魂灵（bloodthirstySpirits）、寒冷刺骨 → 寒意迷雾（chillingMists），
//     并加入本重返章组 `returnToDisappearanceAtTheTwilightEstate`；
//   · 将幽灵版酒窖（54028）放置入场，与维多利亚式宴会厅相互连接；
//   · 附加规则（54016b）：结算看守人的攫噬（05087）时，幽灵看守人在攻击后不会横置；
//   · 塔罗系统：保留原版序章 4 位故事调查员的剧情塔罗抽牌（命运记录 + 证据数），并在不冲突
//     的前提下与通用塔罗占卜协同记录。
import {
  scenario as baseScenario,
  THE_SPECTRAL_WATCHER,
  STORY_INVESTIGATOR_CODES,
  STORY_INVESTIGATOR_SETUP,
} from '../../../theCircleUndone/scenarios/disappearanceAtTheTwilightEstate/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'disappearanceAtTheTwilightEstate'
export const REFERENCE_CODE = '54016'
export const SCENARIO_ID = 'returnToDisappearanceAtTheTwilightEstate'
export const WINE_CELLAR_SPECTRAL = '54028'
export const RETURN_FATE_OF_ALL_FOOLS = '54067'

export const ENCOUNTER_GROUPS = returnToGroups(
  ['disappearanceAtTheTwilightEstate', 'inexorableFate', 'realmOfDeath', 'spectralPredators', 'trappedSpirits', 'theWatcher', 'chillingCold'],
  {
    replace: {
      inexorableFate: 'unspeakableFate',
      realmOfDeath: 'unstableRealm',
      trappedSpirits: 'bloodthirstySpirits',
      chillingCold: 'chillingMists',
    },
    add: ['returnToDisappearanceAtTheTwilightEstate'],
  },
)

const setAside = new Set([THE_SPECTRAL_WATCHER])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !setAside.has(card.code))
const returnCards = [...gathered, ALL_CARDS[THE_SPECTRAL_WATCHER]]

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  wineCellar: location('wineCellar', WINE_CELLAR_SPECTRAL, {
    spectral: true,
    connections: ['victorianHalls'],
    haunted: [{
      text: '闹鬼 - 你必须在场上一个[[银暮密社]]敌人上放置1个毁灭标记，或受到1点直接恐惧。',
      effect: [{ kind: 'script', id: 'wineCellarSpectralHaunted' }],
    }],
  }),
}
// 维多利亚式宴会厅与酒窖双向相连（54028 印刷文本）。
locations.victorianHalls.explicitConnections = [...new Set([
  ...(locations.victorianHalls.explicitConnections || []),
  'wineCellar',
])]
linkSymbolLocations(locations)

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 暮色庄园失踪事件',
  nameEn: 'Return to Disappearance at the Twilight Estate',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《暮色庄园失踪事件》，并将遭遇组替换为：难言命运、惘界、嗜血魂灵、寒意迷雾，'
    + '再加入「重返暮色庄园失踪事件」组。将幽灵版酒窖（54028）放置入场，与维多利亚式宴会厅相连。'
    + '本场冒险期间，结算「看守人的攫噬」时，幽灵看守人在攻击后不会横置。保留原序章剧情塔罗抽牌并与通用塔罗占卜协同记录。',
  setupNote: '重返参考卡 54016：替换 4 个重返遭遇组，置入幽灵版酒窖（54028），看守人的攫噬不横置看守人。',
  locations,
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, returnCards)

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, WINE_CELLAR_SPECTRAL,
  THE_SPECTRAL_WATCHER, STORY_INVESTIGATOR_CODES, STORY_INVESTIGATOR_SETUP,
})
