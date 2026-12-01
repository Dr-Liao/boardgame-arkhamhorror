// 重返久远腹地（下）· 桌面布局（补入 4 处重返昆扬地点坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  mouthOfKnYan: { x: 0, y: 2 },
  vastPassages: { x: 1, y: 2 },
  darkHollow: { x: 1, y: 4 },
  ruinsOfKnYan: { x: 1, y: 5 },
  hallOfIdolatry: { x: 2, y: 3 },
  chthonianDepths: { x: 2, y: 4 },
  perilousGulch: { x: 1, y: 0 },
  subterraneanSwamp: { x: 1, y: 1 },
  crystalPillars: { x: 2, y: 1 },
  treacherousDescent: { x: 2, y: 0 },
  descentToYoth: { x: 3, y: 2 },
}

export const layout = layoutFor(scenario, coordinates)
