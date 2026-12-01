// 重返隐秘之名（returnToTheSecretName · 54029）· 关卡数据。
//
// 参考：ReturnToTheSecretName.hs + TheSecretName.hs `whenReturnTo` 分支。
// 重返差异（54029 剧本卡）：
//   · 遭遇组替换：罪恶之城 → 诅咒之城（cityOfTheDamned）、在劫难逃 → 难言命运（unspeakableFate）、
//     冥界 → 惘界（unstableRealm）、巫法 → 邪术（hexcraft），并加入 `returnToTheSecretName`；
//   · 新增 4 张「未知地点」异次元地点：
//     拉莱耶神庙（54030）、普莱斯庄园（54031）、第九区（54032）、埃勃拉图书馆（54033）；
//   · 未知地点牌库布置：将 4 张新未知地点加入原版 6 张（不含巫宅遗址）共 10 张，随机移出 4 张，
//     余下 6 张中 3 张与巫宅遗址混洗放底部、3 张放顶部（保持 7 张未知地点牌库结构）。
import {
  scenario as baseScenario,
  NAHAB,
  THE_BLACK_BOOK,
  GHOSTLY_PRESENCE,
  SWARM_OF_RATS,
  UNKNOWN_PLACES as BASE_UNKNOWN_PLACES,
} from '../../../theCircleUndone/scenarios/theSecretName/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, linkSymbolLocations,
} from '../../scenario-utils.js'

export const BASE_ID = 'theSecretName'
export const REFERENCE_CODE = '54029'
export const SCENARIO_ID = 'returnToTheSecretName'

export const RETURN_UNKNOWN_PLACES = Object.freeze([
  'templeOfRlyeh',
  'thePriceManor',
  'the9thWard',
  'libraryOfEbla',
])

export const ALL_UNKNOWN_PLACES = Object.freeze([
  ...BASE_UNKNOWN_PLACES,
  ...RETURN_UNKNOWN_PLACES,
])

export const DECK_GROUPS = returnToGroups(
  ['theSecretName', 'cityOfSins', 'inexorableFate', 'realmOfDeath', 'witchcraft'],
  {
    replace: {
      cityOfSins: 'cityOfTheDamned',
      inexorableFate: 'unspeakableFate',
      realmOfDeath: 'unstableRealm',
      witchcraft: 'hexcraft',
    },
    add: ['returnToTheSecretName'],
  },
)

export const ENCOUNTER_GROUPS = Object.freeze([...DECK_GROUPS, 'rats'])

const SET_ASIDE_CODES = new Set([NAHAB, THE_BLACK_BOOK, GHOSTLY_PRESENCE])
const deckCards = [
  ...gather(DECK_GROUPS).filter(card => !SET_ASIDE_CODES.has(card.code)),
  ALL_CARDS[SWARM_OF_RATS],
]
const extraDefs = [
  ALL_CARDS[NAHAB],
  ALL_CARDS[GHOSTLY_PRESENCE],
]

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  templeOfRlyeh: location('templeOfRlyeh', '54030', {
    name: '未知地点',
    subname: '',
    symbol: 'moon',
    links: ['square'],
    victory: 1,
    unrevealed: { nameZh: '拉莱耶神庙', traitsZh: ['异次元', '异界'], symbol: 'moon', links: ['square'] },
  }),
  thePriceManor: location('thePriceManor', '54031', {
    name: '未知地点',
    subname: '',
    symbol: 'moon',
    links: ['square'],
    haunted: [{
      text: '闹鬼 - 在那赫卜上放置1个毁灭标记(即使她不在场)。',
      effect: [{ kind: 'doom', target: 'enemy', code: NAHAB, amount: 1 }],
    }],
    unrevealed: { nameZh: '普莱斯庄园', traitsZh: ['异次元'], symbol: 'moon', links: ['square'] },
  }),
  the9thWard: location('the9thWard', '54032', {
    name: '未知地点',
    subname: '',
    symbol: 'moon',
    links: ['square'],
    haunted: [{
      text: '闹鬼 - 你不能离开第九区，直到本轮结束。在你的回合期间，第九区的隐藏值降低1点。',
      effect: [{ kind: 'script', id: 'the9thWardHaunted' }],
    }],
    unrevealed: { nameZh: '第九区', traitsZh: ['异次元'], symbol: 'moon', links: ['square'] },
  }),
  libraryOfEbla: location('libraryOfEbla', '54033', {
    name: '未知地点',
    subname: '',
    symbol: 'moon',
    links: ['square'],
    victory: 1,
    unrevealed: { nameZh: '埃勃拉图书馆', traitsZh: ['异次元'], symbol: 'moon', links: ['square'] },
  }),
}
linkSymbolLocations(locations)

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 隐秘之名',
  nameEn: 'Return to The Secret Name',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《隐秘之名》，将遭遇组替换为诅咒之城、难言命运、惘界、邪术并加入重返隐秘之名组。'
    + '创建「未知地点」牌库前，将拉莱耶神庙（54030）、普莱斯庄园（54031）、第九区（54032）与埃勃拉图书馆（54033）'
    + '加入原版未知地点池，先将巫宅遗址放一边并从其余 10 张中随机移出 4 张，再以剩余 6 张与巫宅遗址照常组建 7 张牌库。',
  setupNote: '重返参考卡 54029：替换 4 个重返遭遇组，新增 4 张未知地点（10 张池随机移出 4 张后再建牌库）。',
  locations,
  encounterDeck: encounterDeck(deckCards),
  resolutions: { ...baseScenario.resolutions },
}, [...deckCards, ...extraDefs])

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS, RETURN_UNKNOWN_PLACES, ALL_UNKNOWN_PLACES,
})
