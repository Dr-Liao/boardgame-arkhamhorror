// 重返久远腹地（上）· 桌面布局（补入 4 张重返雨林地点坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  timeWrackedWoods: { x: 2, y: 0 },
  pathOfThorns: { x: 0, y: 2 },
  riversideTemple: { x: 0, y: 3 },
  riverCanyon: { x: 2, y: 2 },
  ropeBridge: { x: 4, y: 2 },
  waterfall: { x: 4, y: 3 },
  serpentsHaven: { x: 1, y: 4 },
  trailOfTheDead: { x: 1, y: 5 },
  circuitousTrail: { x: 3, y: 4 },
  cloudForest: { x: 3, y: 5 },
  templeOfTheFang: { x: 0, y: 6 },
  stoneAltar: { x: 2, y: 6 },
  overgrownRuins: { x: 4, y: 6 },
  mouthOfKnyan: { x: 2, y: 8 },
}

export const layout = layoutFor(scenario, coordinates)
