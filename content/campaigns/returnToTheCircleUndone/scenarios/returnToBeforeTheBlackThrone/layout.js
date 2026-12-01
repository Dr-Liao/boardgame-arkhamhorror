// 重返黑色王座 · 宇宙展示布局（补齐 3 张新宇宙地点：梦魇裂口、星际深渊、曲折深壑）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  cosmicIngress: { x: 0, y: 0 },
  hideousPalace: { x: 2, y: 0 },
  courtOfTheGreatOldOnes: { x: 4, y: 0 },
  theBlackThrone: { x: 6, y: 0 },
  cosmicGate: { x: 0, y: 2 },
  dancersMist1: { x: 2, y: 2 },
  dancersMist2: { x: 3, y: 2 },
  dancersMist3: { x: 4, y: 2 },
  flightIntoOblivion1: { x: 2, y: -2 },
  flightIntoOblivion2: { x: 3, y: -2 },
  flightIntoOblivion3: { x: 4, y: -2 },
  infinityOfDarkness1: { x: 0, y: -2 },
  infinityOfDarkness2: { x: 1, y: -2 },
  infinityOfDarkness3: { x: 1, y: 2 },
  pathwayIntoVoid1: { x: 5, y: 2 },
  pathwayIntoVoid2: { x: 6, y: 2 },
  nightmareBreach: { x: 5, y: -2 },
  interstellarAbyss: { x: 6, y: -2 },
  windingGulf: { x: 7, y: 0 },
}

export const layout = layoutFor(scenario, coordinates)
