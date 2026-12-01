// 重返恶罪报应 · 桌面布局（新版绞刑者河 54037 与原版 05166 共用坐标）。
import { layoutFor } from '../../../../scenario-manifest.js'
import { scenario } from './definition.js'

const columns = [0, 2, 4, 6, 8]
const rows = [0, 2, 4]
const at = (column, row) => ({ x: columns[column], y: rows[row] })

const coordinates = {
  hereticsGraves171: at(0, 1),
  hereticsGraves172: at(0, 1),
  hauntedFields: at(1, 1),
  abandonedChapel: at(3, 1),
  chapelCrypt173: at(4, 1),
  chapelCrypt174: at(4, 1),
  theGallows169: at(1, 0),
  theGallows170: at(1, 0),
  chapelAttic175: at(3, 0),
  chapelAttic176: at(3, 0),
  hangmansBrook: at(2, 2),
  hangmansBrookReturn: at(2, 2),
}

export const layout = layoutFor(scenario, coordinates)
