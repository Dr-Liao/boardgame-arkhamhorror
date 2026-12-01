// 88045 时运泉源（The Wellspring of Fortune · 天命象征 · 稳定面）
// 归属：战役共用 · fortuneAndFolly/_shared/fortune_and_folly
// 卡面：变换 - 本轮下一次技能检定期间，执行检定的调查员额外揭示 1 个混乱标记，
//       选择其中 1 个结算并忽略另一个。将本钥匙翻至[[动荡]]面（88045b）。
// 说明：在《时运与愚行》本支线进行期间，按剧本特殊规则将本卡文本框视为空白，仅作目标与线索标记；
//       携带进入后续战役（如《猩红密钥》）时启用变换能力。
const CODE = '88045'
const KEY_TITLE = '88045'

function isInsideFortuneAndFolly(state) {
  const id = String(state?.scenario?.id || '')
  return id === 'fortuneAndFollyPartI' || id === 'fortuneAndFollyPartII'
}

function currentKey(api, inv) {
  const list = api?.tsk?.keys?.all?.() || []
  return list.find(key => (key.stable ? key.stableFace : key.unstableFace) === CODE
    && key.bearer?.type === 'investigator' && key.bearer?.seat === inv?.seat) || null
}

function resolveFace({ state, api }) {
  if (isInsideFortuneAndFolly(state)) {
    api.info?.('「时运泉源」在《时运与愚行》支线期间文本框视为空白，不可触发变换能力。')
    return { shifted: false, blanked: true }
  }
  api.info?.('🪙 「时运泉源（稳定面）」变换：本轮下一次技能检定将额外揭示 1 个混乱标记并择一结算，随后翻至动荡面（88045b）。')
  return { shifted: true, extraChaosTokenChoice: true }
}

export default {
  code: CODE,
  scope: 'storyAsset',
  implemented: true,
  fast: true,
  flags: {
    scarletKey: true,
    keyTitle: KEY_TITLE,
    keyFace: 'stable',
    pairCode: '88045b',
    blankInFortuneAndFolly: true,
    traits: ['Stable'],
  },
  assetRule: {
    keyShift: {
      face: 'stable',
      resolve: ({ state, api, inv }) => resolveFace({ state, api, inv }),
    },
  },
  modifiers: [],
  abilities: [
    {
      kind: 'free',
      actionKind: 'activate',
      label: '变换（时运泉源·稳定面）：下一次技能检定额外揭示 1 枚混乱标记并择一结算，随后翻至动荡面',
      resolve: ({ state, inv, api }) => {
        if (isInsideFortuneAndFolly(state)) {
          api.info?.('「时运泉源」在《时运与愚行》支线期间文本框视为空白。')
          return false
        }
        const key = currentKey(api, inv)
        if (key && api?.tsk?.keys?.shiftedThisRound?.(key.id)) return false
        resolveFace({ state, api, inv })
        if (key) api?.tsk?.keys?.shift?.(key.id)
        return true
      },
    },
  ],
  note: '与《猩红密钥》密钥条目（如 09770a）同口径：在《时运与愚行》内遵循空白规则，在外部战役通过 api.tsk.keys.shift 执行变换。',
}
