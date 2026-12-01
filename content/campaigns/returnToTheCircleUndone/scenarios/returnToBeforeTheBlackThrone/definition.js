// 重返黑色王座（returnToBeforeTheBlackThrone · 54056）· 关卡数据。
//
// 参考：ReturnToBeforeTheBlackThrone.hs + BeforeTheBlackThrone.hs `whenReturnTo` 分支。
// 重返差异（54056 剧本卡）：
//   · 遭遇组替换：在劫难逃 → 难言命运（unspeakableFate）、远古恶魔 → 迫近之邪（impendingEvils），
//     并加入 `returnToBeforeTheBlackThrone`；
//   · 场景 3 替换：使用新版场景 3a「必竟之事（版本二）」（54057）替换原场景 3（05331），
//     背面支持「怪异咒语 + 血树雕刻 → 结局 6」；
//   · 新增 3 张宇宙地点并入宇宙牌库（总计 15 张）：
//     梦魇裂口（54058）、星际深渊（54059）、曲折深壑（54060）；
//   · 新增剧情资产「夜魇坐骑」（54061 ×4）：开局时调查员可从冒险参考卡移除 2 个资源，
//     使每位调查员开局即控制 1 张夜魇坐骑在场（其余移出游戏）。
import {
  scenario as baseScenario,
  AZATHOTH,
  PIPER,
  COSMOS_DECK_IDS as BASE_COSMOS_DECK_IDS,
  ULTIMATE_CHAOS,
} from '../../../theCircleUndone/scenarios/beforeTheBlackThrone/definition.js'
import { ALL_CARDS } from '../../../../../src/cards/cards-data.js'
import {
  deriveScenario, finishScenario, gather, returnToGroups, encounterDeck, location, stages, storyCards,
} from '../../scenario-utils.js'

export const BASE_ID = 'beforeTheBlackThrone'
export const REFERENCE_CODE = '54056'
export const SCENARIO_ID = 'returnToBeforeTheBlackThrone'
export const ACT_WHAT_MUST_BE_DONE_V2 = '54057'
export const NIGHTMARE_BREACH = 'nightmareBreach'
export const INTERSTELLAR_ABYSS = 'interstellarAbyss'
export const WINDING_GULF = 'windingGulf'
export const NIGHTGAUNT_STEED = '54061'

export const RETURN_COSMOS_DECK_IDS = Object.freeze([
  ...BASE_COSMOS_DECK_IDS,
  NIGHTMARE_BREACH,
  INTERSTELLAR_ABYSS,
  WINDING_GULF,
])

export const ENCOUNTER_GROUPS = returnToGroups(
  ['beforeTheBlackThrone', 'agentsOfAzathoth', 'inexorableFate', 'ancientEvils', 'pentagram'],
  {
    replace: {
      inexorableFate: 'unspeakableFate',
      ancientEvils: 'impendingEvils',
    },
    add: ['returnToBeforeTheBlackThrone'],
  },
)

const sideCodes = new Set([AZATHOTH, PIPER])
const gathered = gather(ENCOUNTER_GROUPS).filter(card => !sideCodes.has(card.code))
const extraDefs = [ALL_CARDS[AZATHOTH], ALL_CARDS[PIPER]]

const locations = {
  ...Object.fromEntries(Object.entries(baseScenario.locations).map(([id, def]) => [id, structuredClone(def)])),
  [NIGHTMARE_BREACH]: location(NIGHTMARE_BREACH, '54058', {
    connections: [],
    cosmos: { direction: 'any', mode: 'emptySpace' },
  }),
  [INTERSTELLAR_ABYSS]: location(INTERSTELLAR_ABYSS, '54059', {
    connections: [],
    cosmos: { direction: 'nearestThrone', mode: 'self' },
  }),
  [WINDING_GULF]: location(WINDING_GULF, '54060', {
    connections: [],
    cosmos: { direction: 'any', mode: 'leftmost' },
    haunted: [{
      text: '闹鬼 - 受到 1 点伤害和 1 点恐惧。',
      effect: [{ kind: 'damage', amount: 1 }, { kind: 'horror', amount: 1 }],
    }],
  }),
}

const returnActCodes = ['05329', '05330', ACT_WHAT_MUST_BE_DONE_V2]
const acts = stages(returnActCodes, 'act').map((act, index) => ({
  ...act,
  reveal: { type: 'campaignRule' },
  ...(index === 0 ? { objective: { type: 'clues', perInvestigator: 1, atLocation: 'hideousPalace' } } : {}),
  ...(index === 1 ? { objective: { type: 'clues', perInvestigator: 2, atLocation: 'courtOfTheGreatOldOnes' } } : {}),
}))

const derived = deriveScenario(baseScenario, {
  id: SCENARIO_ID,
  originalCode: REFERENCE_CODE,
  name: '重返万象无终 · 黑色王座',
  nameEn: 'Return to Before the Black Throne',
  intro: baseScenario.intro,
  setup: '遵循万象无终剧本手册设置《黑色王座》，将遭遇组替换为难言命运与迫近之邪，并加入重返黑色王座组。'
    + '用新版场景 3a「必竟之事（版本二）」（54057）替换原版场景 3；将梦魇裂口（54058）、星际深渊（54059）与曲折深壑（54060）'
    + '加入宇宙牌库（共 15 张）。游戏开始时，若参考卡上至少有 2 个资源，调查员可移除 2 个资源使每位调查员携带 1 张夜魇坐骑（54061）开局。',
  setupNote: '重返参考卡 54056：替换难言命运/迫近之邪、新版场景 3（54057）、3 张新宇宙地点（54058–54060）与夜魇坐骑（54061）。',
  locations,
  acts,
  scriptCards: { rules: { actCosmosTake: { card: 'act', codes: returnActCodes } } },
  storyAssets: {
    ...baseScenario.storyAssets,
    ...storyCards([NIGHTGAUNT_STEED]),
  },
  encounterDeck: encounterDeck(gathered),
  resolutions: { ...baseScenario.resolutions },
}, [...gathered, ...extraDefs])

if (derived.enemies[AZATHOTH]) {
  Object.assign(derived.enemies[AZATHOTH], {
    rulesPending: false, cannotBeDefeated: true, immuneToPlayerCards: true, omnipotent: true, spawnAt: null,
  })
}
if (derived.treacheries[ULTIMATE_CHAOS]) {
  Object.assign(derived.treacheries[ULTIMATE_CHAOS], { cannotBeCanceledRevelation: true })
}

const finished = finishScenario(derived)
export const scenario = finished.scenario
export const identities = finished.identities
export const CARD_DATA = Object.freeze({
  BASE_ID, REFERENCE_CODE, SCENARIO_ID, ENCOUNTER_GROUPS,
  ACT_WHAT_MUST_BE_DONE_V2, RETURN_COSMOS_DECK_IDS, NIGHTGAUNT_STEED, AZATHOTH,
})
