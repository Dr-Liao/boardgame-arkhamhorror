// 重返隐秘之名 · 桌面布局（补齐 4 张重返未知地点坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  walterGilmansRoom: { x: 2, y: 2 },
  cityOfElderThings: { x: 6, y: 2 },
  physicsClassroom: { x: 8, y: 2 },
  siteOfTheSacrifice: { x: 10, y: 2 },
  the9thWard: { x: 12, y: 2 },
  strangeGeometry1: { x: 14, y: 2 },
  landlordsQuarters: { x: 0, y: 4 },
  moldyHalls: { x: 2, y: 4 },
  joeMazurewiczsRoom: { x: 4, y: 4 },
  moldyHallsEarlierTonight: { x: 6, y: 4 },
  keziahsRoom: { x: 8, y: 4 },
  witchHouseRuins: { x: 10, y: 4 },
  frankElwoodsRoom: { x: 2, y: 6 },
  salemGaol1692: { x: 6, y: 6 },
  twilightAbyss: { x: 8, y: 6 },
  courtOfTheGreatOldOnes: { x: 10, y: 6 },
  strangeGeometry2: { x: 14, y: 6 },
  libraryOfEbla: { x: 4, y: 8 },
  templeOfRlyeh: { x: 6, y: 8 },
  thePriceManor: { x: 14, y: 8 },
}

export const layout = layoutFor(scenario, coordinates)
