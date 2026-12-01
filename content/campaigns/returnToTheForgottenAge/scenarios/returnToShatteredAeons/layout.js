// 重返破碎永世 · 桌面布局（补入塞拉伊诺大图书馆、布宜诺斯艾利斯、极北之地）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  yuggoth: { x: 0, y: 0 },
  shoresOfRlyeh: { x: 0, y: 2 },
  cityOfTheUnseen: { x: 0, y: 4 },
  greatHallOfCeleano: { x: 0, y: 6 },
  nexusOfNKai: { x: 2, y: 2 },
  aPocketInTime: { x: 4, y: 2 },
  ruinsOfNewYork: { x: 6, y: 0 },
  mu: { x: 6, y: 4 },
  atlantis: { x: 8, y: 1 },
  pnakotus: { x: 8, y: 3 },
  valusia: { x: 10, y: 0 },
  plateauOfLeng: { x: 10, y: 4 },
  ultimaThule: { x: 6, y: 6 },
  buenosAires: { x: 10, y: 6 },
}

export const layout = layoutFor(scenario, coordinates)
