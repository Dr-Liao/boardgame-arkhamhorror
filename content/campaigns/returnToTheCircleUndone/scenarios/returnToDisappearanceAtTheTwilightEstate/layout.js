// 重返暮色庄园失踪事件 · 展示布局（加入幽灵版酒窖 54028）。
// 参考 ReturnToDisappearanceAtTheTwilightEstate.hs 顶部地图：
//   .             .          office         .             .
//   billiardsRoom trophyRoom victorianHalls masterBedroom balcony
//   .             .          entryHall      wineCellar    .
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  office: { x: 4, y: 0 },
  billiardsRoom: { x: 0, y: 2 },
  trophyRoom: { x: 2, y: 2 },
  victorianHalls: { x: 4, y: 2 },
  masterBedroom: { x: 6, y: 2 },
  balcony: { x: 8, y: 2 },
  entryHall: { x: 4, y: 4 },
  wineCellar: { x: 6, y: 4 },
}

export const layout = layoutFor(scenario, coordinates)
