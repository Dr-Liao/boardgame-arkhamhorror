// 重返天机之城 · 桌面布局（对应 ReturnToTheCityOfArchives.hs，补入南翼廊道/巨石密库/异星培育所）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  yithianOrrery: { x: 1, y: 0 },
  laboratory: { x: 2, y: 0 },
  deconstructionRoom: { x: 3, y: 0 },
  hallsNorthern: { x: 2, y: -1 },
  interviewRoom1: { x: 4, y: -1 },
  towersOfPnakotus: { x: 0, y: -2 },
  hallsWestern: { x: 1, y: -2 },
  hallsEastern: { x: 3, y: -2 },
  interviewRoom2: { x: 4, y: -2 },
  greatLibrary: { x: 1, y: -3 },
  hallsSouthern: { x: 2, y: -3 },
  cyclopeanVaults: { x: 3, y: -3 },
  interviewRoom3: { x: 4, y: -3 },
  alienConservatory: { x: 2, y: -4 },
}

export const layout = layoutFor(scenario, coordinates)
