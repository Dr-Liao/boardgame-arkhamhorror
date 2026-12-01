// 独立支线《致命电影》（Film Fatale · 72001）· 战役清单。
//
// 参考：
//   Scenario/Scenarios/FilmFatale.hs（Setup / 混乱标记 / 结局 R1–R5 & Fin）
//   frontend/src/arkham/data/side-stories.json（72001：xp 3 / Standard,Hard）
//   frontend/src/locales/en/standalone/filmFatale.json
//
// opening.experience = side-stories.json 的 xp 3；单章 `filmFatale` → 结局奖励选择（72005 赫利俄斯望远镜 /
// 72006 巨蛇之杖 / 72007 受诅咒的斗篷 / 72024 安德烈·帕特尔）→ end。
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import {
  ACCURSED_CAPE_CODE, ANDRE_PATEL_CODE, CAMPAIGN_ID, CHAOS_BAGS,
  HELIOS_TELESCOPE_CODE, OPENING_EXPERIENCE, PACK_ID,
  RECORD_LABELS, RECORD_TYPES, SCENARIO_ID, STAFF_OF_THE_SERPENT_CODE,
} from './shared.js'

export const SCENARIO_ORDER = Object.freeze([SCENARIO_ID])
export { CHAOS_BAGS, OPENING_EXPERIENCE, RECORD_LABELS, RECORD_TYPES }

export const manifest = Object.freeze({
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: CAMPAIGN_ID,
  sideStory: true,
  name: '致命电影',
  nameEn: 'Film Fatale',
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  requiredPackIds: Object.freeze(['core', PACK_ID]),
  opening: Object.freeze({ experience: OPENING_EXPERIENCE }),
  scenarioIds: SCENARIO_ORDER,
  unlock: Object.freeze({
    [SCENARIO_ID]: Object.freeze([]),
  }),
  chaosBags: CHAOS_BAGS,
  recordSchema: RECORD_TYPES,
  recordLabels: RECORD_LABELS,
  interludeHandlerId: 'coreInterlude',
  resolutionIds: Object.freeze([
    'noResolution', 'resolution1', 'resolution2', 'resolution3', 'resolution4', 'resolution5',
  ]),
  flow: Object.freeze({
    start: SCENARIO_ID,
    nodes: Object.freeze({
      [SCENARIO_ID]: Object.freeze({
        type: 'scenario',
        scenarioId: SCENARIO_ID,
        next: 'wrapReward',
      }),
      // 杀青结局奖励选择：
      //   · 72024 安德烈·帕特尔（结局时受调查员控制且未在结局 1 中失踪）
      //   · 72005 赫利俄斯望远镜（宇宙之旅结局 2）
      //   · 72006 巨蛇之杖（被遗忘的岛屿结局 3）
      //   · 72007 受诅咒的斗篷（可憎的伯爵夫人结局 4）
      wrapReward: Object.freeze({
        type: 'choice',
        prompt: '杀青结算：选择让一位调查员获得的剧情支援或电影道具奖励：',
        options: Object.freeze([
          Object.freeze({
            id: 'addAndrePatel',
            label: '将「安德烈·帕特尔」加入一位调查员的牌组（不计牌组张数）',
            when: Object.freeze({ record: 'andrePatelJoinedTheInvestigators', equals: true }),
            effects: Object.freeze([Object.freeze({
              type: 'addCampaignCardToDeck',
              code: ANDRE_PATEL_CODE,
              seats: Object.freeze([0]),
              reason: '安德烈·帕特尔与调查员并肩杀青',
            })]),
            next: 'end',
          }),
          Object.freeze({
            id: 'addHeliosTelescope',
            label: '将「赫利俄斯望远镜」加入一位调查员的牌组（宇宙之旅 · 结局 2）',
            when: Object.freeze({ resolution: Object.freeze({ scenarioId: SCENARIO_ID, value: 'resolution2' }) }),
            effects: Object.freeze([Object.freeze({
              type: 'addCampaignCardToDeck',
              code: HELIOS_TELESCOPE_CODE,
              seats: Object.freeze([0]),
              reason: '掌握赫利俄斯望远镜并驱逐土星人君主',
            })]),
            next: 'end',
          }),
          Object.freeze({
            id: 'addStaffOfTheSerpent',
            label: '将「巨蛇之杖」加入一位调查员的牌组（被遗忘的岛屿 · 结局 3）',
            when: Object.freeze({ resolution: Object.freeze({ scenarioId: SCENARIO_ID, value: 'resolution3' }) }),
            effects: Object.freeze([Object.freeze({
              type: 'addCampaignCardToDeck',
              code: STAFF_OF_THE_SERPENT_CODE,
              seats: Object.freeze([0]),
              reason: '粉碎巨蛇之杖的诅咒源头',
            })]),
            next: 'end',
          }),
          Object.freeze({
            id: 'addAccursedCape',
            label: '将「受诅咒的斗篷」加入一位调查员的牌组（可憎的伯爵夫人 · 结局 4）',
            when: Object.freeze({ resolution: Object.freeze({ scenarioId: SCENARIO_ID, value: 'resolution4' }) }),
            effects: Object.freeze([Object.freeze({
              type: 'addCampaignCardToDeck',
              code: ACCURSED_CAPE_CODE,
              seats: Object.freeze([0]),
              reason: '撕裂伯爵夫人的受诅咒斗篷',
            })]),
            next: 'end',
          }),
          Object.freeze({
            id: 'continue',
            label: '不领取剧情支援，结束《致命电影》',
            next: 'end',
          }),
        ]),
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
