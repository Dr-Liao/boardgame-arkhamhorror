// 《灰烬同袍会》· 第三章《灰烬女王》· 桌面坐标。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario, LOCATION_COORDINATES } from './definition.js'

export const layout = layoutFor(scenario, LOCATION_COORDINATES)
export const CONNECTIONS = Object.freeze(Object.fromEntries(
  Object.values(scenario.locations).map(loc => [loc.id, [...loc.connections]]),
))
