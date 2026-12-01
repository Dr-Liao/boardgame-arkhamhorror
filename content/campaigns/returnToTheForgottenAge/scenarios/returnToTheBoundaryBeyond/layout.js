// 重返界限彼端 · 桌面布局（沿用 6 个现代格位 + 12 个古代覆盖格位坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario, PRESENT_LOCATIONS, ANCIENT_LOCATIONS } from './definition.js'

const slots = {
  templeRuins: { x: 2, y: 0 },
  metropolitanCathedral: { x: 1, y: 1 },
  zocalo: { x: 2, y: 1 },
  xochimilco: { x: 0, y: 1 },
  coyoacan: { x: 3, y: 1 },
  chapultepecPark: { x: 4, y: 0 },
}

const slotBySymbol = Object.fromEntries(
  Object.entries(PRESENT_LOCATIONS).map(([id, spec]) => [spec.symbol, slots[id]]),
)

const coordinates = { ...slots }
for (const [id, spec] of Object.entries(ANCIENT_LOCATIONS)) {
  const point = slotBySymbol[spec.symbol]
  coordinates[id] = point ? { ...point } : { x: 0, y: 0 }
}

export const layout = layoutFor(scenario, coordinates)
