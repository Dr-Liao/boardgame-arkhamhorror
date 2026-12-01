// 重返幽嘶深渊 · 桌面布局（沿用 10 处深渊符号地点布局）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  stepsOfYoth: { x: 0, y: 4 },
  hallOfHeresy: { x: 0, y: 1 },
  cityOfTheSerpents: { x: 2, y: 5 },
  abandonedSite: { x: 2, y: 0 },
  forkedPath: { x: 4, y: 2 },
  crumblingPrecipice: { x: 6, y: 3 },
  cavernsOfYoth: { x: 8, y: 5 },
  brokenPassage: { x: 8, y: 0 },
  bridgeOverNKai: { x: 10, y: 4 },
  brightCanyon: { x: 10, y: 1 },
}

export const layout = layoutFor(scenario, coordinates)
