// 独立支线《仲冬晚会》（The Midwinter Gala · 71001）· 战役清单。
//
// 参考：
//   Scenario/Scenarios/TheMidwinterGala.hs
//   frontend/src/arkham/data/side-stories.json（71001：xp 2 / Standard,Hard,Expert）
//   frontend/src/locales/en/standalone/theMidwinterGala.json
//
// 流程：chooseFaction（五选一结盟阵营）→ theMidwinterGala → aftermath（按结局与阵营发放萨纳斯之宝/宾客奖励）→ end。
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import {
  CAMPAIGN_ID, CHAOS_BAGS, FACTIONS, FACTION_ORDER, OPENING_EXPERIENCE,
  PACK_ID, RECORD_LABELS, RECORD_TYPES, RESOLUTION_IDS, SCENARIO_ID,
} from './shared.js'

export { CHAOS_BAGS, FACTIONS, FACTION_ORDER, OPENING_EXPERIENCE, RECORD_LABELS, RECORD_TYPES, RESOLUTION_IDS, SCENARIO_ID }

const SURVIVED_RESOLUTIONS = Object.freeze([
  'resolution1', 'resolution2', 'resolution3', 'resolution4', 'resolution5', 'resolution6',
])

const SURVIVED_CONDITION = Object.freeze({
  any: Object.freeze(SURVIVED_RESOLUTIONS.map(value => Object.freeze({
    resolution: Object.freeze({ scenarioId: SCENARIO_ID, value }),
  }))),
})

const factionGuestRewardOptions = Object.freeze(FACTION_ORDER.map(id => {
  const faction = FACTIONS[id]
  const featuredGuest = faction.guests[0]
  return Object.freeze({
    id: `reward_${id}`,
    label: `领取「${faction.name}」阵营宾客支援并带上萨纳斯之宝，结束支线`,
    when: Object.freeze({
      all: Object.freeze([
        SURVIVED_CONDITION,
        Object.freeze({ record: 'alliedFaction', equals: id }),
      ]),
    }),
    effects: Object.freeze([
      Object.freeze({
        type: 'addCampaignCardToDeck',
        code: featuredGuest,
        seats: Object.freeze([0]),
        reason: `${faction.name}结盟奖励`,
      }),
      Object.freeze({
        type: 'addCampaignCardToDeck',
        code: '71052',
        seats: Object.freeze([0]),
        reason: '仲冬晚会夺得萨纳斯之宝',
      }),
    ]),
    next: 'end',
  })
}))

export const manifest = Object.freeze({
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: CAMPAIGN_ID,
  sideStory: true,
  name: '仲冬晚会',
  nameEn: 'The Midwinter Gala',
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  requiredPackIds: Object.freeze(['core', PACK_ID]),
  opening: Object.freeze({ experience: OPENING_EXPERIENCE }),
  scenarioIds: Object.freeze([SCENARIO_ID]),
  unlock: Object.freeze({ [SCENARIO_ID]: Object.freeze([]) }),
  chaosBags: CHAOS_BAGS,
  recordSchema: RECORD_TYPES,
  recordLabels: RECORD_LABELS,
  interludeHandlerId: 'coreInterlude',
  resolutionIds: RESOLUTION_IDS,
  flow: Object.freeze({
    start: SCENARIO_ID,
    nodes: Object.freeze({
      [SCENARIO_ID]: Object.freeze({
        type: 'scenario',
        scenarioId: SCENARIO_ID,
        next: 'aftermath',
      }),
      aftermath: Object.freeze({
        type: 'choice',
        prompt: '仲冬晚会结算：确认阵营结局奖励与萨纳斯之宝归属。',
        options: Object.freeze([
          ...factionGuestRewardOptions,
          Object.freeze({
            id: 'claimJewelOnly',
            label: '仅将「萨纳斯之宝」加入调查员牌组，结束支线',
            when: Object.freeze({
              all: Object.freeze([
                SURVIVED_CONDITION,
                Object.freeze({ record: 'jewelOfSarnathEarned', equals: true }),
              ]),
            }),
            effects: Object.freeze([
              Object.freeze({
                type: 'addCampaignCardToDeck',
                code: '71052',
                seats: Object.freeze([0]),
                reason: '仲冬晚会夺得萨纳斯之宝',
              }),
            ]),
            next: 'end',
          }),
          Object.freeze({
            id: 'finish',
            label: '不额外领取剧情卡，结束《仲冬晚会》支线',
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
