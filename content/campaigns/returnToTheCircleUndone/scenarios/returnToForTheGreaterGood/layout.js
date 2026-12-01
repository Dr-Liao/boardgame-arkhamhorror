// 重返崇高利益 · 桌面布局（补齐新版休息室 54043、遗物储藏室 54044、隐秘档案室 54045）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { LOCATIONS } from '../../../theCircleUndone/scenarios/forTheGreaterGood/definition.js'
import { scenario } from './definition.js'

const coordinates = {
  [LOCATIONS.lodgeGatesMembers]: { x: 2, y: 0 },
  [LOCATIONS.lodgeGatesWeve]: { x: 2, y: 0 },
  [LOCATIONS.lobbyMembers]: { x: 1, y: 2 },
  [LOCATIONS.lobbyWeve]: { x: 1, y: 2 },
  [LOCATIONS.lodgeCellarMembers]: { x: 3, y: 2 },
  [LOCATIONS.lodgeCellarWeve]: { x: 3, y: 2 },
  [LOCATIONS.library]: { x: 0, y: 4 },
  [LOCATIONS.lounge]: { x: 1, y: 4 },
  loungeReturn: { x: 1, y: 4 },
  relicStorage: { x: 2, y: 4 },
  [LOCATIONS.lodgeCatacombs]: { x: 3, y: 4 },
  [LOCATIONS.sanctumDoorwayCeremony]: { x: 4, y: 4 },
  [LOCATIONS.vault]: { x: 1, y: 6 },
  shroudedArchive: { x: 2, y: 6 },
  [LOCATIONS.innerSanctum]: { x: 3, y: 6 },
  [LOCATIONS.sanctumDoorwayHolding]: { x: 4, y: 6 },
}

export const layout = layoutFor(scenario, coordinates)
