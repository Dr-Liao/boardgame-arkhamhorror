import { readFileSync } from 'node:fs'

const report = JSON.parse(readFileSync(new URL('../../docs/test/验收-50-a-重返系列.json', import.meta.url), 'utf8'))
const acceptanceId = 'return-series-2026-11'
const reverified = new Set([
  '50001', '50002', '50003', '50004', '50005', '50007', '50008', '50009', '50010',
  '50011', '50012', '50013', '50014', '50015', '50016', '50017', '50018', '50019', '50020', '50021',
  '50024', '50027', '50030', '50031', '50033', '50034', '50035', '50036', '50037', '50038', '50040',
  '50044', '50045', '50046',
  '51001', '51002', '51004', '51005', '51006', '51008', '51009', '51010', '51011',
  '51014', '51028', '51030', '51043', '51044', '51061', '51064', '51066', '51068', '51071',
  '52001', '52002', '52003', '52004', '52005', '52006', '52007', '52008', '52009', '52010',
  '52011', '52012', '52013', '52066',
])

export default {
  id: '50-a',
  acceptanceId,
  exportPrefix: 'RETURN_SERIES',
  verifiedFn: 'returnSeriesCardVerified',
  profile: {
    id: acceptanceId,
    scope: '重返系列 50–54 段（rtnotz、rtdwl、rtptc、rttfa、rttcu）的 368 条目录记录，含独立关联面。',
    basis: '按印刷卡面核对本地引擎读点、原语、交互和可执行证据。未通过项保留未验收并记录在 50-a 报告。',
    houseRules: [
      '结构卡按真实开局、区域入场和运行时行为判定。',
      '关联面分别核对，复用同一实体行为。',
    ],
    sources: ['src/cards/cards-data.js', 'content/registered.js', 'docs/test/验收-50-a-重返系列.json'],
  },
  select: card => /^5[0-4][0-9]{3}[a-z]?$/.test(card.code),
  expectedCount: 368,
  exclude: [],
  failed: report.failedCodes.filter(({ code }) => !reverified.has(code))
    .map(({ code, dimension, reason }) => ({ code, dimension, reason })),
  testFiles: [
    'games/arkhamhorror/tests/acceptance-50-a.test.mjs',
    'games/arkhamhorror/tests/acceptance-50-a-notz-repair.test.mjs',
    'games/arkhamhorror/tests/acceptance-50-a-dwl-repair.test.mjs',
    'games/arkhamhorror/tests/acceptance-50-a-ptc-repair.test.mjs',
  ],
  evidence: { forbidTitles: /条目存在|目录收录/ },
  outputs: { ledger: 'audit/50-a-acceptance.json', module: 'src/cards/50-a-acceptance.js' },
}
