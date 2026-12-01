// 《血之子》（Children of Blood · 战役 13，参考 Alpha）· 战役清单与幕间/尾声流程。
//
// 流程严格镜像参考 Haskell `Campaigns/ChildrenOfBlood.hs`：
//   prologue → riverOfBlood → interlude1 → newHorizons
//   → friendsInLowPlaces（幕间 1：12 枚血印记直转分支 4 获 1 精神创伤；否则二选一：
//      道谢 → 分支 2 每人 +2 经验；邀请同行 → 核查朱莉娅已解决 && 搜查完成 && 无人携带血疫
//      → 满足则分支 5 获查理·凯恩 13105，否则分支 6 独自赴宴）
//   → bloodMoney → epilogue（4 段尾声分支）→ end。

import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import { INSERTABLE_SIDE_STORIES } from '../returnCampaignShared.js'
import { registerCampaignEffectHandler } from '../../../src/campaign/content-effects.js'
import { awardExperience, campaignCardChange, updateCampaignStatus } from '../../../src/campaign/campaign.js'
import {
  COB_ENCOUNTER_GROUPS, COB_SHARED_ENCOUNTER_GROUPS, COB_WEAKNESS_CODE,
} from './card-data.js'
import {
  CAMPAIGN_ID, CAMPAIGN_NAME, CAMPAIGN_NAME_EN, CHAOS_BAGS, INTERLUDE_HANDLER_ID,
  PACK_ID, RECORD_DEFAULTS, RECORD_LABELS, RECORD_TYPES, SCENARIO_IDS,
  syncBloodRecord,
} from './shared.js'

const CHARLIE_KANE_CODE = '13105'

function activeInvestigatorRecords(campaign) {
  return Object.values(campaign?.investigators || {})
    .filter(record => record && record.status === 'active')
    .sort((a, b) => a.seat - b.seat)
}

function addMentalTraumaToAll(campaign, amount = 1) {
  campaign.trauma ||= {}
  for (const record of activeInvestigatorRecords(campaign)) {
    campaign.trauma[record.seat] ||= { physical: 0, mental: 0 }
    campaign.trauma[record.seat].mental += amount
    record.trauma ||= { physical: 0, mental: 0 }
    record.trauma.mental = (Number(record.trauma.mental) || 0) + amount
    try { updateCampaignStatus(campaign, record.seat) } catch { /* 测试夹具容错 */ }
  }
}

function anyInvestigatorHasBloodBlight(campaign) {
  const bearers = campaign?.records?.bloodBlightBearers
  if (Array.isArray(bearers) && bearers.length > 0) return true
  return activeInvestigatorRecords(campaign).some(record =>
    Array.isArray(record.deck) && record.deck.includes(COB_WEAKNESS_CODE))
}

function addCharlieKaneToLead(campaign) {
  const records = activeInvestigatorRecords(campaign)
  const target = records[0]
  if (!target) return false
  target.deck ||= []
  if (target.deck.includes(CHARLIE_KANE_CODE)) return true
  try {
    campaignCardChange(campaign, target.seat, CHARLIE_KANE_CODE, 'add', '幕间：暗处之友')
  } catch {
    target.deck.push(CHARLIE_KANE_CODE)
  }
  campaign.records ||= {}
  campaign.records.charlieJoinedTheParty = true
  return true
}

registerCampaignEffectHandler(INTERLUDE_HANDLER_ID, (state, effect = {}, log) => {
  const campaign = state?.campaign || state
  const event = effect?.event
  if (!campaign) return
  campaign.records ||= {}
  syncBloodRecord(state?.campaign ? state : { campaign })
  switch (event) {
    case 'prologueSetup': {
      const difficulty = String(state?.difficulty || campaign.difficulty || 'standard').toLowerCase()
      if (['hard', 'expert'].includes(difficulty)) {
        for (const record of activeInvestigatorRecords(campaign)) {
          awardExperience(campaign, record.seat, 5, '血之子序幕（困难/专家初始经验）')
        }
        log?.('🩸 困难/专家难度序幕：每位调查员获得 5 点初始经验。')
      }
      break
    }
    case 'interlude1Sync': {
      syncBloodRecord(state || { campaign })
      log?.('🩸 调查员在雷诺兹侦探的办公室会合，将线索锁定在新地平线肉类加工厂。')
      break
    }
    case 'friendsThankCharlie': {
      for (const record of activeInvestigatorRecords(campaign)) {
        awardExperience(campaign, record.seat, 2, '幕间：暗处之友')
      }
      log?.('🤝 查理·凯恩提醒你务必要在晚宴上阻止威尔克斯。每位调查员获得 2 点额外经验。')
      break
    }
    case 'friendsBloodFullTrauma': {
      addMentalTraumaToAll(campaign, 1)
      log?.('🩸 混乱袋中已满 12 枚血印记！查理察觉到你身上的嗜血脉动，仓皇逃离餐厅。每位调查员承受 1 点精神创伤。')
      break
    }
    case 'friendsEvaluateInvite': {
      const settledJulia = Boolean(
        campaign.records.investigatorsSparedJuliaStern || campaign.records.investigatorsKilledJuliaStern)
      const completedSearch = Boolean(campaign.records.investigatorsCompletedTheirSearch)
      const hasBlight = anyInvestigatorHasBloodBlight(campaign)
      const qualifies = settledJulia && completedSearch && !hasBlight
      if (qualifies) {
        addCharlieKaneToLead(campaign)
        log?.('🤝 查理·凯恩认可你为滨水区所做的一切，决定亲自随行赴宴！领队调查员将查理·凯恩（13105）加入牌组。')
      } else {
        campaign.records.charlieJoinedTheParty = false
        log?.('🤝 查理·凯恩叹了口气，表示如今风声太紧，无法亲自随你涉险。')
      }
      break
    }
    case 'epilogueSummary': {
      log?.('📖 血之子战役迎来终局，依据战役日志进入对应尾声。')
      break
    }
    default:
      break
  }
})

export const COB_UNLOCK = Object.freeze({
  riverOfBlood: Object.freeze([]),
  newHorizons: Object.freeze(['riverOfBlood']),
  bloodMoney: Object.freeze(['newHorizons']),
})

const reg = event => ({ type: 'registered', handler: INTERLUDE_HANDLER_ID, event })

export const COB_FLOW = Object.freeze({
  start: 'prologue',
  nodes: Object.freeze({
    prologue: {
      type: 'story',
      title: '序幕：强烈的饥渴',
      text: '深秋的寒风吹过阿卡姆湿漉漉的鹅卵石街道，满月高悬在滨水区上空。一连串离奇命案与失踪事件笼罩着河岸码头、货运站与新地平线肉类加工厂。你与阿卡姆警局的雷诺兹侦探受克里斯托弗·斯特恩之托，调查他日益反常、甚至在暗巷吸食邻居鲜血的妻子朱莉娅。',
      effects: [reg('prologueSetup')],
      next: 'riverOfBlood',
    },
    riverOfBlood: {
      type: 'scenario',
      scenarioId: 'riverOfBlood',
      title: '第一章：血河',
      next: 'interlude1',
    },
    interlude1: {
      type: 'interlude',
      title: '滨水区余波',
      text: '回到雷诺兹侦探的办公室后，你将搜集到的线索拼凑起来。所有迹象都指向朱莉娅曾工作的新地平线肉类加工厂，以及夜晚出没在厂房周围的神秘长袍人。',
      effects: [reg('interlude1Sync')],
      next: 'newHorizons',
    },
    newHorizons: {
      type: 'scenario',
      scenarioId: 'newHorizons',
      title: '第二章：新地平线',
      next: 'friendsInLowPlaces',
    },
    friendsInLowPlaces: {
      type: 'interlude',
      title: '幕间：暗处之友',
      text: '清晨你在维尔玛餐厅与雷诺兹侦探碰头。加工厂的幕后主使霍华德·威尔克斯今晚将在北区的新顶层公寓设宴，企图拉拢波士顿女商人普里西拉·托马斯将腐化肉类销往全州。前任市长查理·凯恩推门而入，答应把你们的名字添进宾客名单。',
      next: 'friendsInLowPlacesGate',
    },
    friendsInLowPlacesGate: {
      type: 'branch',
      options: [
        {
          id: 'bloodFull',
          label: '混乱袋中已有 12 枚血印记',
          when: { record: 'bloodTokensInBag', atLeast: 12 },
          next: 'friendsInLowPlaces4',
        },
        {
          id: 'canDecide',
          label: '向查理作出回应',
          when: { not: { record: 'bloodTokensInBag', atLeast: 12 } },
          next: 'friendsInLowPlacesChoice',
        },
      ],
    },
    friendsInLowPlacesChoice: {
      type: 'choice',
      prompt: '暗处之友：领队调查员决定如何回应查理·凯恩',
      options: [
        {
          id: 'thankCharlie',
          label: '“谢谢帮忙，查理。如果你再次竞选，我一定投你一票。”（每人 +2 经验）',
          next: 'friendsInLowPlaces2',
        },
        {
          id: 'inviteCharlie',
          label: '“不如跟我们一起去吧，查理，让盯上你的人知道你并不怕他们。”（满足条件获查理·凯恩 13105）',
          next: 'friendsInLowPlaces3',
        },
      ],
    },
    friendsInLowPlaces2: {
      type: 'story',
      title: '暗处之友 2',
      text: '查理嗤笑一声：“我想我不会再竞选了——至少不会再参加选举活动。”随即目光凌厉地盯着你：“你们绝不能失败。若让威尔克斯与普里西拉达成协议，整个马萨诸塞很快都会沦陷。”每位调查员获得 2 点额外经验。',
      effects: [reg('friendsThankCharlie')],
      next: 'bloodMoney',
    },
    friendsInLowPlaces3: {
      type: 'story',
      title: '暗处之友 3',
      text: '查理眯起眼睛权衡你的提议，仔细审视你一路以来为滨水区居民所做的努力与代价。',
      effects: [reg('friendsEvaluateInvite')],
      next: 'friendsInLowPlacesOutcome',
    },
    friendsInLowPlacesOutcome: {
      type: 'branch',
      options: [
        {
          id: 'joined',
          label: '查理决定亲自随行赴宴',
          when: { record: 'charlieJoinedTheParty', equals: true },
          next: 'friendsInLowPlaces5',
        },
        {
          id: 'declined',
          label: '查理婉拒亲自前往',
          when: { record: 'charlieJoinedTheParty', equals: false },
          next: 'friendsInLowPlaces6',
        },
      ],
    },
    friendsInLowPlaces4: {
      type: 'story',
      title: '暗处之友 4',
      text: '查理起身与你握手，刹那间你清晰听见他骤然加快的心跳，甚至嗅到了他体内滋生的恐惧。他猛地抽回手，一言不发地冲出餐厅大门。每位调查员承受 1 点精神创伤。',
      effects: [reg('friendsBloodFullTrauma')],
      next: 'bloodMoney',
    },
    friendsInLowPlaces5: {
      type: 'story',
      title: '暗处之友 5',
      text: '查理叹了口气：“你为滨水区居民付出了太多。好吧，今晚的晚宴我跟你们一起去。”一名调查员将剧情资产查理·凯恩（13105）加入牌组。',
      next: 'bloodMoney',
    },
    friendsInLowPlaces6: {
      type: 'story',
      title: '暗处之友 6',
      text: '查理摇了摇头：“你已经做了不少，但这还不够，而且你们招来了太多我承担不起的目光。抱歉，接下来的路只能靠你们自己了。”',
      next: 'bloodMoney',
    },
    bloodMoney: {
      type: 'scenario',
      scenarioId: 'bloodMoney',
      title: '第三章：血钱',
      next: 'epilogue',
    },
    epilogue: {
      type: 'branch',
      options: [
        {
          id: 'toEpilogue1',
          label: '尾声 1：血疫蔓延新英格兰',
          when: { record: 'investigatorsFailedToStopTheChildrenOfBlood', equals: true },
          next: 'epilogue1',
        },
        {
          id: 'toEpilogue4',
          label: '尾声 2 & 4：阿卡姆重归安宁与水街重逢',
          when: {
            all: [
              { record: 'investigatorsStoppedTheChildrenOfBlood', equals: true },
              { record: 'investigatorsDefeatedZburamoarte', equals: true },
              { record: 'investigatorsSparedJuliaStern', equals: true },
            ],
          },
          next: 'epilogue4',
        },
        {
          id: 'toEpilogue2',
          label: '尾声 2：阿卡姆重归安宁',
          when: {
            all: [
              { record: 'investigatorsStoppedTheChildrenOfBlood', equals: true },
              { record: 'investigatorsDefeatedZburamoarte', equals: true },
              { not: { record: 'investigatorsSparedJuliaStern', equals: true } },
            ],
          },
          next: 'epilogue2',
        },
        {
          id: 'toEpilogue3',
          label: '尾声 3：死灰复燃',
          when: {
            all: [
              { record: 'investigatorsStoppedTheChildrenOfBlood', equals: true },
              { not: { record: 'investigatorsDefeatedZburamoarte', equals: true } },
            ],
          },
          next: 'epilogue3',
        },
      ],
      next: 'epilogue1',
    },
    epilogue1: {
      type: 'story',
      epilogueNumber: 1,
      title: '尾声 1：无处可逃',
      text: '别无选择，你逃离了北区那座化作屠场的顶层公寓。短短数月后，即便迁居波士顿，相似的失踪传闻仍在新英格兰四处蔓延——兹布拉莫尔特的腐化之血与猩红教团的阴谋已无法遏制。',
      effects: [reg('epilogueSummary')],
      next: 'end',
    },
    epilogue2: {
      type: 'story',
      epilogueNumber: 2,
      title: '尾声 2：漫长黑夜的终结',
      text: '北区顶层公寓的血案终于落幕，阿卡姆得以喘息。随着日子一天天过去，曾被腐化血脉侵蚀的人们逐渐康复，霍华德·威尔克斯与猩红教团的邪恶图谋终告终结。',
      effects: [reg('epilogueSummary')],
      next: 'end',
    },
    epilogue3: {
      type: 'story',
      epilogueNumber: 3,
      title: '尾声 3：阴影再临',
      text: '虽粉碎了顶层公寓的血腥交易，但数周之后，黑夜猎杀的流言再度在滨水区兴起。未曾铲除的源头仍在暗处蠕动，腐化之血再度向整个新英格兰蔓延。',
      effects: [reg('epilogueSummary')],
      next: 'end',
    },
    epilogue4: {
      type: 'story',
      epilogueNumber: 4,
      title: '尾声 4：晨光下的水街',
      text: '北区顶层公寓的阴霾散去后，受血疫折磨的受害者们逐渐痊愈。数周后的清晨，你再次漫步水街，在东升旭日下与一位穿着蓝色工装、挽着发髻的熟悉女子擦肩而过——她已记不得你，却朝你礼貌地微微一笑，旋即融入人群。那是重获新生的朱莉娅。',
      effects: [reg('epilogueSummary')],
      next: 'end',
    },
    end: {
      type: 'end',
      title: '战役结束',
    },
  }),
})

export const manifest = Object.freeze({
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: CAMPAIGN_ID,
  name: CAMPAIGN_NAME,
  nameEn: CAMPAIGN_NAME_EN,
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  requiredPackIds: ['core', PACK_ID],
  scenarioIds: SCENARIO_IDS,
  sharedEncounterGroupIds: COB_SHARED_ENCOUNTER_GROUPS,
  // 血疫（13118）在三章 treacheries 中均有声明，且因 13xxx 不在 N0 冻结目录 ALL_CARDS 中，
  // 显式声明其遭遇组目录 'infected'，确保 encounter-entry-placement 算法精准落入 childrenOfBlood/_shared/infected/13118.js。
  sharedStoryAssetGroups: Object.freeze({
    [COB_WEAKNESS_CODE]: 'infected',
  }),
  encounterGroupIds: COB_ENCOUNTER_GROUPS,
  unlock: COB_UNLOCK,
  chaosBags: CHAOS_BAGS,
  interludeHandlerId: INTERLUDE_HANDLER_ID,
  resolutionIds: Object.freeze(['epilogue1', 'epilogue2', 'epilogue3', 'epilogue4']),
  sideStories: INSERTABLE_SIDE_STORIES.map(entry => ({ ...entry })),
  opening: { experience: 0 },
  flow: COB_FLOW,
  recordSchema: RECORD_TYPES,
  recordDefaults: RECORD_DEFAULTS,
  recordLabels: RECORD_LABELS,
})

export default manifest
