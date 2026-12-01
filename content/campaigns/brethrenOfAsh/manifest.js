// 《灰烬同袍会》（Brethren of Ash · 战役 12 · 2026 核心盒战役侧 12105–12195）· 战役清单。
//
// 参考：
//   Campaign/Campaigns/BrethrenOfAsh.hs
//   Campaigns/BrethrenOfAsh/{CampaignSteps,ChaosBag,Key}.hs
//   frontend/src/locales/{en,zh}/brethrenOfAsh/base.json
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import { INSERTABLE_SIDE_STORIES } from '../returnCampaignShared.js'
import {
  CAMPAIGN_ID, CAMPAIGN_NAME, CAMPAIGN_NAME_EN, CHAOS_BAGS, PACK_ID,
  RECORD_LABELS, RECORD_TYPES, SCENARIO_IDS,
} from './shared.js'

export const SCENARIO_ORDER = SCENARIO_IDS
export { CHAOS_BAGS, RECORD_LABELS, RECORD_TYPES }

export const PROLOGUE_TEXT = [
  '阿卡姆一直都有点奇怪。似乎你每次看新闻，都有关于骇人谋杀案和突然失踪案的最新报道。滨水区出现了尸块，法兰西山有警察失踪，维尔玛小餐馆后面的巷子里有血画的符记。城里当然不缺疯子和阴谋论者，但就算是最冷静的观察者也不能忽视事实：阿卡姆有地方不对劲。',
  '不过，阿卡姆大多数人都不愿意念着坏事。半年前的洪水后，这座城市重建了起来，更胜往昔，外界的投资也不断涌入。大家都说一切正常，看上去也是如此。但你很清楚，故事永远不可能这么简单。',
  '只是无论前方是什么，你都不必独自面对。也有人跟你一样有过相似的恐怖经历，他们不会满足于难以信服的解释和虚假的安慰。他们也明白，不能轻视这座城市古老的诅咒和巫术的传说。你会和他们一起并肩作战，面对潜伏在凡俗理解之外的邪恶，还是屈从于神话力量的恐怖？',
].join('\n\n')

export const EPILOGUE_TEXT = '阿卡姆的灰烬渐渐冷却，但城市的阴影之下仍有余烬在静静阴燃。无论这场火焰以怎样的代价平息，经历过今夜的人都再也不会忘记「灰烬同袍会」与俄洛寇斯之名。'

export const manifest = Object.freeze({
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: CAMPAIGN_ID,
  name: CAMPAIGN_NAME,
  nameEn: CAMPAIGN_NAME_EN,
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  requiredPackIds: Object.freeze(['core', PACK_ID]),
  sideStories: Object.freeze(INSERTABLE_SIDE_STORIES.map(entry => Object.freeze({ ...entry }))),
  scenarioIds: SCENARIO_ORDER,
  unlock: Object.freeze({
    spreadingFlames: Object.freeze([]),
    smokeAndMirrors: Object.freeze(['spreadingFlames']),
    queenOfAsh: Object.freeze(['smokeAndMirrors']),
  }),
  chaosBags: CHAOS_BAGS,
  recordSchema: RECORD_TYPES,
  recordLabels: RECORD_LABELS,
  interludeHandlerId: 'coreInterlude',
  resolutionIds: Object.freeze(['victory', 'defeat']),
  flow: Object.freeze({
    start: 'prologue',
    nodes: Object.freeze({
      prologue: Object.freeze({
        type: 'story',
        title: '序幕：辉煌的重生',
        text: PROLOGUE_TEXT,
        next: 'spreadingFlames',
      }),
      spreadingFlames: Object.freeze({
        type: 'scenario',
        scenarioId: 'spreadingFlames',
        next: 'interlude1',
      }),
      interlude1: Object.freeze({
        type: 'interlude',
        title: '烈火渐起后关间准备',
        next: 'smokeAndMirrors',
      }),
      smokeAndMirrors: Object.freeze({
        type: 'scenario',
        scenarioId: 'smokeAndMirrors',
        next: 'interlude2',
      }),
      interlude2: Object.freeze({
        type: 'interlude',
        title: '迷烟重重后关间准备',
        next: 'queenOfAsh',
      }),
      queenOfAsh: Object.freeze({
        type: 'scenario',
        scenarioId: 'queenOfAsh',
        next: 'epilogue',
      }),
      epilogue: Object.freeze({
        type: 'story',
        title: '尾声：余烬之后',
        text: EPILOGUE_TEXT,
        next: 'end',
      }),
      end: Object.freeze({ type: 'end' }),
    }),
  }),
})

export const CAMPAIGN = Object.freeze({
  id: manifest.id,
  name: manifest.name,
  nameEn: manifest.nameEn,
  scenarioOrder: manifest.scenarioIds,
})

export default manifest
