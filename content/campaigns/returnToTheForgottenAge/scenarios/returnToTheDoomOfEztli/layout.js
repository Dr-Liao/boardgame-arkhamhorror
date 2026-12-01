// 重返埃兹特里的覆灭 · 桌面布局（对应 ReturnToTheDoomOfEztli.hs 九处遗迹坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  entryway: { x: 0, y: 2 },           // circle (53019)
  ancientHall: { x: 2, y: 0 },        // square (53025)
  sealedPassage: { x: 2, y: 2 },      // diamond (53020)
  grandChamber: { x: 2, y: 4 },       // star (53026)
  mosaicChamber: { x: 4, y: 0 },      // heart (53021)
  throneRoom: { x: 4, y: 4 },         // plus (53023)
  snakePit: { x: 6, y: 0 },           // t (53024)
  tombOfTheAncients: { x: 6, y: 4 },  // triangle (53022)
  chamberOfTime: { x: 8, y: 2 },      // hourglass (53027)
}

export const layout = layoutFor(scenario, coordinates)
