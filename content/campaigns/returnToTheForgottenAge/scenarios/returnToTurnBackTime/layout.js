// 重返时间倒流 · 桌面布局（对应 ReturnToTurnBackTime.hs 九处新版埃兹特里遗迹坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  entryway: { x: 0, y: 2 },
  ancientHall: { x: 2, y: 0 },
  sealedPassage: { x: 2, y: 2 },
  grandChamber: { x: 2, y: 4 },
  mosaicChamber: { x: 4, y: 0 },
  throneRoom: { x: 4, y: 4 },
  snakePit: { x: 6, y: 0 },
  tombOfTheAncients: { x: 6, y: 4 },
  chamberOfTime: { x: 8, y: 2 },
}

export const layout = layoutFor(scenario, coordinates)
