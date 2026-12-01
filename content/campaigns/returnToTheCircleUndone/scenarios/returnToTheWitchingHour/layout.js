// 重返巫异时刻 · 桌面布局（纳入 9 张女巫作祟之林与 8 张阿卡姆密林）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario, RETURN_WOODS, RETURN_ARKHAM_WOODS } from './definition.js'

const mapSlots = {
  [RETURN_WOODS[0].id]: { x: 4, y: 0 },
  [RETURN_WOODS[1].id]: { x: 0, y: 4 },
  [RETURN_WOODS[2].id]: { x: 8, y: 4 },
  [RETURN_WOODS[3].id]: { x: 2, y: 8 },
  [RETURN_WOODS[4].id]: { x: 6, y: 8 },
  [RETURN_WOODS[5].id]: { x: 11, y: 0 },
  [RETURN_WOODS[6].id]: { x: 11, y: 4 },
  [RETURN_WOODS[7].id]: { x: 11, y: 8 },
  [RETURN_WOODS[8].id]: { x: 11, y: 12 },
  witchesCircle: { x: 4, y: 4 },
}

const woodsCoordinates = Object.fromEntries(RETURN_ARKHAM_WOODS.map((entry, index) => [
  entry.id, { x: 14, y: index * 2 },
]))

export const layout = layoutFor(scenario, { ...mapSlots, ...woodsCoordinates })
