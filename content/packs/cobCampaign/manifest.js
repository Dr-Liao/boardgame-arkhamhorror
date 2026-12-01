// 《血之子》（Children of Blood · 战役 13）· 战役内容包清单。
//
// 本地 N0 冻结目录尚未收录 13xxx，本包直接由 content/campaigns/childrenOfBlood/card-data.js
// 派生完整 13001–13119（含 13076b / 13093a / 13093b）卡表与 18 个遭遇组。
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'
import {
  COB_CARDS, COB_ENCOUNTER_GROUPS, COB_PLAYER_STORY_ASSET_CODES, COB_WEAKNESS_CODE,
} from '../../campaigns/childrenOfBlood/card-data.js'

const encounterTypes = new Set(['enemy', 'treachery'])
const implementedCodes = new Set([...COB_PLAYER_STORY_ASSET_CODES, COB_WEAKNESS_CODE])
const catalog = Object.values(COB_CARDS).sort((left, right) => left.code.localeCompare(right.code))

export const manifest = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: 'cobCampaign',
  name: '血之子 · 战役内容',
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  dependencies: ['core'],
  cardRanges: [
    { from: '13001', to: '13119' },
    { from: '13001a', to: '13119z' },
  ],
  cards: catalog.map(card => ({
    code: card.code,
    name: card.nameZh || card.name,
    type: encounterTypes.has(card.type) ? 'encounter' : 'other',
    cataloged: true,
    imageAvailable: false,
    rulesImplemented: implementedCodes.has(card.code),
    deckbuilding: false,
  })),
  encounterGroupIds: [...COB_ENCOUNTER_GROUPS],
  behaviorIds: ['cobInterludes'],
}

export default manifest
