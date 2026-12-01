// 独立支线《时运与愚行》（Fortune and Folly · 88001 · pack fof）双章战役清单。
//
// 参考：
//   Scenario/Scenarios/FortuneAndFolly.hs（Part I → Checkpoint: The Plan → Part II → Additional Rewards）
//   frontend/src/arkham/data/side-stories.json（88001：xp 3 / Standard,Hard）
//   frontend/src/locales/en/standalone/fortuneAndFolly.json
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import {
  CHAOS_BAGS, RECORD_LABELS, RECORD_TYPES,
  DECK_OF_POSSIBILITIES_CODE, ISAMARA_TORCH_SINGER_CODE, WELLSPRING_STABLE_CODE,
} from './shared.js'

export const SCENARIO_ORDER = Object.freeze(['fortuneAndFollyPartI', 'fortuneAndFollyPartII'])
export const OPENING_EXPERIENCE = 3
export { CHAOS_BAGS, RECORD_LABELS, RECORD_TYPES }

export const manifest = Object.freeze({
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: 'fortuneAndFolly',
  sideStory: true,
  name: '时运与愚行',
  nameEn: 'Fortune and Folly',
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  requiredPackIds: Object.freeze(['core', 'fofCampaign']),
  opening: Object.freeze({ experience: OPENING_EXPERIENCE }),
  scenarioIds: SCENARIO_ORDER,
  unlock: Object.freeze({
    fortuneAndFollyPartI: Object.freeze([]),
    fortuneAndFollyPartII: Object.freeze(['fortuneAndFollyPartI']),
  }),
  chaosBags: CHAOS_BAGS,
  recordSchema: RECORD_TYPES,
  recordLabels: RECORD_LABELS,
  interludeHandlerId: 'coreInterlude',
  resolutionIds: Object.freeze(['noResolution', 'resolution1', 'resolution2', 'resolution3']),
  flow: Object.freeze({
    start: 'fortuneAndFollyPartI',
    nodes: Object.freeze({
      fortuneAndFollyPartI: Object.freeze({
        type: 'scenario',
        scenarioId: 'fortuneAndFollyPartI',
        next: 'checkpointThePlan',
      }),
      // 检查点：计划（第一部分与第二部分之间不能花费经验或修改牌组，只继承筹备任务、角色分配、藏匿支援与警戒等级）
      checkpointThePlan: Object.freeze({
        type: 'checkpoint',
        title: '检查点：计划',
        text: '踩点已经结束，距离周六夜晚的正式劫案只剩几天。你们汇总在赌场收集到的全部情报、'
          + '记录每位调查员的角色分工、警戒等级、藏匿于赌场大厅的支援以及时运泉源上的剩余线索；'
          + '若任意调查员累计伤害与恐惧达到 6 点或以上，则记录「调查员需要时间休整」。'
          + '在第一部分与第二部分之间不能花费经验值或改动牌组。',
        effects: Object.freeze([
          Object.freeze({ type: 'record', key: 'checkpointResolved', value: true }),
        ]),
        next: 'checkpointChoice',
      }),
      // 检查点准备加成选择（依据「事前准备」故事卡上的线索降低警戒等级或将角色卡翻至老练面）
      checkpointChoice: Object.freeze({
        type: 'choice',
        prompt: '检查点：计划——根据「事前准备」故事卡上收集的线索，选择一项劫案前准备加成：',
        options: Object.freeze([
          Object.freeze({
            id: 'reduceAlarm',
            label: '降低每位调查员的警戒等级 1 级（消耗事前准备线索加成）',
            when: Object.freeze({ record: 'stakeoutClues', atLeast: 1 }),
            effects: Object.freeze([
              Object.freeze({ type: 'increment', key: 'checkpointAlarmReduction', amount: 1 }),
            ]),
            next: 'fortuneAndFollyPartII',
          }),
          Object.freeze({
            id: 'practiceFace',
            label: '将角色卡「万人迷」升级为老练面（88028b）',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ record: 'stakeoutClues', atLeast: 1 }),
                Object.freeze({ record: 'assignedRoles', includes: '88028' }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'recordUnion', key: 'practicedRoles', values: Object.freeze(['88028b']) }),
            ]),
            next: 'fortuneAndFollyPartII',
          }),
          Object.freeze({
            id: 'practiceMuscle',
            label: '将角色卡「打手」升级为老练面（88029b）',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ record: 'stakeoutClues', atLeast: 1 }),
                Object.freeze({ record: 'assignedRoles', includes: '88029' }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'recordUnion', key: 'practicedRoles', values: Object.freeze(['88029b']) }),
            ]),
            next: 'fortuneAndFollyPartII',
          }),
          Object.freeze({
            id: 'practiceThief',
            label: '将角色卡「神偷」升级为老练面（88030b）',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ record: 'stakeoutClues', atLeast: 1 }),
                Object.freeze({ record: 'assignedRoles', includes: '88030' }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'recordUnion', key: 'practicedRoles', values: Object.freeze(['88030b']) }),
            ]),
            next: 'fortuneAndFollyPartII',
          }),
          Object.freeze({
            id: 'practiceGrifter',
            label: '将角色卡「老千」升级为老练面（88031b）',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ record: 'stakeoutClues', atLeast: 1 }),
                Object.freeze({ record: 'assignedRoles', includes: '88031' }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'recordUnion', key: 'practicedRoles', values: Object.freeze(['88031b']) }),
            ]),
            next: 'fortuneAndFollyPartII',
          }),
          Object.freeze({
            id: 'continue',
            label: '保持当前部署，进入《时运与愚行（第二部分）》',
            next: 'fortuneAndFollyPartII',
          }),
        ]),
      }),
      fortuneAndFollyPartII: Object.freeze({
        type: 'scenario',
        scenarioId: 'fortuneAndFollyPartII',
        next: 'heistReward',
      }),
      // 第二部分结局奖励选择节点（88043 命运牌库 / 88044 伊萨玛拉·奥多涅斯 / 88045 时运泉源）
      heistReward: Object.freeze({
        type: 'choice',
        prompt: '劫案结算：选择要领取的结局奖励（命运牌库 / 伊萨玛拉·奥多涅斯 / 时运泉源）：',
        options: Object.freeze([
          Object.freeze({
            id: 'claimAllRewards',
            label: '全部领取：将「命运牌库（88043）」「伊萨玛拉·奥多涅斯（88044）」「时运泉源（88045）」加入牌组与持有记录',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ resolution: Object.freeze({ scenarioId: 'fortuneAndFollyPartII', value: 'resolution1' }) }),
                Object.freeze({ record: 'heistTasksCompleted', atLeast: 6 }),
                Object.freeze({ record: 'isamaraInPlayAtEnd', equals: true }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'addCampaignCardToDeck', code: DECK_OF_POSSIBILITIES_CODE, seats: Object.freeze([0]), reason: '完成 6 项以上劫案任务' }),
              Object.freeze({ type: 'addCampaignCardToDeck', code: ISAMARA_TORCH_SINGER_CODE, seats: Object.freeze([0]), reason: '完成 5 项以上任务且伊萨玛拉仍在场上' }),
              Object.freeze({ type: 'addCampaignCardToDeck', code: WELLSPRING_STABLE_CODE, seats: Object.freeze([0]), reason: '成功窃取时运泉源' }),
              Object.freeze({ type: 'record', key: 'wellspringBearer', value: 'seat:0' }),
            ]),
            next: 'end',
          }),
          Object.freeze({
            id: 'addDeckOfPossibilities',
            label: '领取「命运牌库（88043）」加入一位调查员牌组（完成至少 6 项任务）',
            when: Object.freeze({ record: 'heistTasksCompleted', atLeast: 6 }),
            effects: Object.freeze([
              Object.freeze({ type: 'addCampaignCardToDeck', code: DECK_OF_POSSIBILITIES_CODE, seats: Object.freeze([0]), reason: '完成 6 项以上劫案任务' }),
            ]),
            next: 'end',
          }),
          Object.freeze({
            id: 'addIsamaraTorchSinger',
            label: '领取「伊萨玛拉·奥多涅斯（火红歌姬 · 88044）」加入一位调查员牌组（完成至少 5 项任务且其在场）',
            when: Object.freeze({
              all: Object.freeze([
                Object.freeze({ record: 'heistTasksCompleted', atLeast: 5 }),
                Object.freeze({ record: 'isamaraInPlayAtEnd', equals: true }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({ type: 'addCampaignCardToDeck', code: ISAMARA_TORCH_SINGER_CODE, seats: Object.freeze([0]), reason: '完成 5 项以上任务且伊萨玛拉仍在场上' }),
            ]),
            next: 'end',
          }),
          Object.freeze({
            id: 'claimWellspringOfFortune',
            label: '指派持有者并保留「时运泉源（88045）」（结局 1）',
            when: Object.freeze({ resolution: Object.freeze({ scenarioId: 'fortuneAndFollyPartII', value: 'resolution1' }) }),
            effects: Object.freeze([
              Object.freeze({ type: 'addCampaignCardToDeck', code: WELLSPRING_STABLE_CODE, seats: Object.freeze([0]), reason: '成功窃取时运泉源' }),
              Object.freeze({ type: 'record', key: 'wellspringBearer', value: 'seat:0' }),
            ]),
            next: 'end',
          }),
          Object.freeze({
            id: 'continue',
            label: '不领取额外奖励，结束支线',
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
