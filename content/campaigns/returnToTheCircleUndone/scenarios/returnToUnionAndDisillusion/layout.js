// 重返聚合幻灭 · 桌面布局（沿用未访之岛 9 地点布局）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  miskatonicRiver: { x: 1, y: 0 },
  forsakenWoods: { x: 0, y: 2 },
  forbiddingShore: { x: 1, y: 2 },
  mossCoveredSteps: { x: 2, y: 2 },
  standingStones: { x: 0, y: 4 },
  mistyClearing: { x: 2, y: 4 },
  hauntedSpring: { x: 0, y: 6 },
  geistTrap: { x: 1, y: 6 },
  decayedWillow: { x: 2, y: 6 },
}

export const layout = layoutFor(scenario, coordinates)
