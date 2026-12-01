import { ALL_CARDS } from '../../../src/cards/cards-data.js'
import { CONTENT_SCHEMA_VERSION } from '../../schema.js'

const catalog = Object.values(ALL_CARDS)
  .filter(card => card.pack === 'core_2026' && card.code >= '12105')
  .sort((left, right) => left.code.localeCompare(right.code))

const encounterTypes = new Set(['enemy', 'treachery'])
const implementedStoryCodes = new Set(['12115', '12181'])

const encounterGroupIds = [...new Set(
  catalog
    .map(card => card.encounterCode)
    .filter(Boolean)
    .map(code => code.replace(/_([a-z0-9])/g, (_, character) => character.toUpperCase())),
)].sort()

export const manifest = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  id: 'boaCampaign',
  name: '灰烬同袍会 · 战役内容',
  contentVersion: '1.0.0',
  minRulesVersion: 'n6.0',
  status: 'playable',
  dependencies: ['core'],
  cardRanges: [
    { from: '12105', to: '12195' },
    { from: '12179b', to: '12179b' },
  ],
  cards: catalog.map(card => ({
    code: card.code,
    name: card.nameZh || card.name,
    type: encounterTypes.has(card.type) ? 'encounter' : 'other',
    cataloged: true,
    imageAvailable: Boolean(card.imagesrc),
    rulesImplemented: implementedStoryCodes.has(card.code),
    deckbuilding: false,
  })),
  encounterGroupIds,
  behaviorIds: [],
}

export default manifest
