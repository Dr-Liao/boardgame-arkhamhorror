// 重返命运之线 · 桌面布局（补入黑斯廷斯庄园与装货码头，对应 ReturnToThreadsOfFate.hs）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  trainTracks: { x: 2, y: 0 },
  townHall: { x: 3, y: 0 },
  arkhamPoliceStation: { x: 4, y: 0 },
  curiositieShoppe: { x: 0, y: 1 },
  northside: { x: 1, y: 1 },
  downtown: { x: 2, y: 1 },
  easttown: { x: 3, y: 1 },
  velmasDiner: { x: 4, y: 1 },
  eztliExhibit: { x: 1, y: 2 },
  miskatonicUniversity: { x: 2, y: 2 },
  rivertown: { x: 3, y: 2 },
  blackCave: { x: 4, y: 2 },
  loadingDocks: { x: 3, y: 3 },
  theHastingsEstate: { x: 4, y: 3 },
}

export const layout = layoutFor(scenario, coordinates)
