// 重返混沌魔掌 · 阿卡姆地图布局（每街区 3 个版本共用同一坐标，一局仅放 1 张）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const coordinates = {
  merchantDistrictA: { x: 3, y: 0 },
  merchantDistrictB: { x: 3, y: 0 },
  merchantDistrictC: { x: 3, y: 0 },
  rivertownA: { x: 5, y: 0 },
  rivertownB: { x: 5, y: 0 },
  rivertownC: { x: 5, y: 0 },
  hangmansHillMusic: { x: 0, y: 1 },
  hangmansHillSecrets: { x: 0, y: 1 },
  uptownA: { x: 2, y: 1 },
  uptownB: { x: 2, y: 1 },
  uptownC: { x: 2, y: 1 },
  southsideA: { x: 4, y: 1 },
  southsideB: { x: 4, y: 1 },
  southsideC: { x: 4, y: 1 },
  frenchHillA: { x: 6, y: 1 },
  frenchHillB: { x: 6, y: 1 },
  frenchHillC: { x: 6, y: 1 },
  silverTwilightMusic: { x: 8, y: 1 },
  silverTwilightSecrets: { x: 8, y: 1 },
  southChurchA: { x: 4, y: 2 },
  southChurchB: { x: 4, y: 2 },
  southChurchC: { x: 4, y: 2 },
}

export const layout = layoutFor(scenario, coordinates)
