// 重返荒莽密林 · 桌面布局（补入 4 张重返雨林地点坐标，与同符号原版地点对齐）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  expeditionCamp: { x: 3, y: 2 },
  pathOfThorns: { x: 0, y: 2 },
  riversideTemple: { x: 0, y: 3 },
  riverCanyon: { x: 2, y: 4 },
  ropeBridge: { x: 5, y: 4 },
  waterfall: { x: 5, y: 3 },
  serpentsHaven: { x: 0, y: 0 },
  trailOfTheDead: { x: 0, y: 1 },
  circuitousTrail: { x: 6, y: 0 },
  cloudForest: { x: 6, y: 1 },
  templeOfTheFang: { x: 1, y: 1 },
  overgrownRuins: { x: 4, y: 0 },
  ruinsOfEztli: { x: 3, y: -1 },
}

export const layout = layoutFor(scenario, coordinates)
