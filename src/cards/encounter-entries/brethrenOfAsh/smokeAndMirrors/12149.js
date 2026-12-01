// 12149 北区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[action]花费5资源：发现任意已揭示的[[阿卡姆]]地点的1个线索。（每轮仅限1次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

import { hasTrait } from '../../_shared.js'

export default {
  code: '12149',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'activate',
    label: '花费 5 个资源：在一处已揭示的阿卡姆地点发现 1 个线索',
    cost: { action: 1, resources: 5 },
    limit: { scope: 'perRound', owner: 'investigatorInstance' },
    target: {
      kind: 'location',
      range: 'anywhere',
      query: ({ entity }) => entity.revealed && entity.clues > 0 && hasTrait(entity, 'Arkham'),
    },
    resolve: ({ inv, target, api }) => api.discoverClue(inv.seat, 1, target.entity.id),
  }],
}
