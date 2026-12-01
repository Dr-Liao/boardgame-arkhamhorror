// 54008 魔法手势 (3)
// 卡面：快速。
// 卡面：你拥有额外1个法术槽位，只能用来携带一张[[法术]]或[[仪式]]支援。
// 卡面：[reaction]在你执行一个[[法术]]或[[仪式]]支援的[action]能力后，横置魔法手势：执行一个你控制的不同的[[法术]]或[[仪式]]支援的[action]能力(不支付其[action]费用)。

import { ALL_CARDS } from '../cards-data.js'
import { registeredEntry } from '../../engine/ability.js'

function isSpellOrRitualAsset(code) {
  const def = code ? ALL_CARDS[code] : null
  if (!def || def.type !== 'asset') return false
  return (def.traits || []).some(trait => {
    const lower = String(trait).toLowerCase()
    return lower === 'spell' || lower === 'ritual'
  })
}

function hasActionAbility(code) {
  return (registeredEntry(code)?.abilities || []).some(descriptor => descriptor.kind === 'action')
}

export default {
  code: '54008',
  fast: true,
  restrictedSlots: [
    { slot: 'arcane', traitsAny: ['Spell', 'Ritual'], count: 1 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'assetActionResolved',
      label: '横置：免费执行另一张[[法术]]或[[仪式]]支援的[action]能力',
      cost: { exhaust: true },
      criteria: [({ inv, context }) => {
        if (context?.seat !== inv.seat || !isSpellOrRitualAsset(context?.assetCode)) return false
        return (inv.assets || []).some(asset => asset.id !== context.assetId
          && isSpellOrRitualAsset(asset.code) && hasActionAbility(asset.code))
      }],
      resolve: ({ inv, context, api }) => {
        const candidates = (inv.assets || [])
          .filter(asset => asset.id !== context?.assetId && isSpellOrRitualAsset(asset.code))
          .flatMap(asset => api.cardAbilityOptions(inv.seat, asset, { actionOnly: true, ignoreActionCost: true })
            .map(option => ({
              id: `${asset.id}:${option.index}`,
              assetId: asset.id,
              abilityIndex: option.index,
              label: `${api.cardName(asset.code)}：${option.label}`,
            })))
        if (!candidates.length) {
          api.info('没有另一张可执行[action]能力的[[法术]]或[[仪式]]支援。')
          return
        }
        const chosenId = candidates.length === 1 ? candidates[0].id : api.choice({
          kind: 'ability',
          source: '54008',
          seat: inv.seat,
          prompt: '「魔法手势」：选择另一张[[法术]]或[[仪式]]支援的[action]能力执行（不支付行动费用）。',
          options: candidates.map(item => ({ id: item.id, label: item.label })),
        })
        const picked = candidates.find(item => item.id === chosenId) || candidates[0]
        api.resolveAssetAction(inv.seat, {
          assetId: picked.assetId,
          abilityIndex: picked.abilityIndex,
          waive: 'action',
        })
      },
    },
  ],
  modifiers: [],
}
