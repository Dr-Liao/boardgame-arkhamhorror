// 重返死亡门前 · 桌面布局（加入酒窖 54027/54028）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  billiardsRoom: { x: 0, y: 4 },
  trophyRoom: { x: 2, y: 4 },
  victorianHalls: { x: 4, y: 4 },
  masterBedroom: { x: 6, y: 4 },
  balcony: { x: 8, y: 4 },
  office: { x: 4, y: 2 },
  entryHall: { x: 4, y: 6 },
  wineCellar: { x: 6, y: 6 },
}

export const layout = layoutFor(scenario, coordinates)
