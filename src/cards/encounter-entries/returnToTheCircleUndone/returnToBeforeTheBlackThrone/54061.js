// 54061 夜魇坐骑（Nightgaunt Steed）
// 归属：重返黑色王座 · returnToTheCircleUndone/returnToBeforeTheBlackThrone
// 卡面：你控制夜魇坐骑时，你可以进入虚空格子，如同其是一个地点。
//       强制 - 在你进入虚空格子后：夜魇坐骑受到 1 点直接伤害。
//       强制 - 如果夜魇坐骑离场，将其从游戏中移除且你移动到最近的已揭示地点。
//
// 读点：
//   · scenarioPlayable: true 声明剧情资产支持运行时控制与检验；
//   · flags.allowsEmptySpaceEntry 声明控制者可进入虚空格子；
//   · 进入虚空格子强制伤害与离场移出/就近归位均通过 ctx.api 执行，零直写运行时状态。
import { entryDistance } from '../../_shared.js'

function nearestRevealedLocation(state, fromLocationId) {
  const revealed = (state?.locations || []).filter(loc => loc?.revealed)
  if (!revealed.length) return null
  if (!fromLocationId) return revealed[0]
  let best = revealed[0]
  let bestDist = entryDistance(state, fromLocationId, best.id)
  for (const loc of revealed.slice(1)) {
    const dist = entryDistance(state, fromLocationId, loc.id)
    if (dist < bestDist) {
      best = loc
      bestDist = dist
    }
  }
  return best
}

export default {
  code: '54061',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    traits: ['Monster', 'Nightgaunt'],
    allowsEmptySpaceEntry: true,
    removeOnLeavePlay: true,
  },
  modifiers: [],
  abilities: [
    {
      kind: 'forced',
      trigger: 'move',
      label: '进入虚空格子后：夜魇坐骑受到 1 点直接伤害',
      criteria: [({ inv, context }) => Boolean(
        inv
        && context
        && (context.seat == null || context.seat === inv.seat)
        && (context.emptySpace === true || context.toEmptySpace === true),
      )],
      resolve: ({ inv, source, api }) => {
        if (source?.id && typeof api.scenario?.damageAsset === 'function') {
          api.scenario.damageAsset(inv.seat, source.id, 1, { direct: true })
        }
        api.info?.(`🦇 ${inv.name} 骑乘夜魇坐骑穿越虚空：夜魇坐骑受到 1 点直接伤害。`)
      },
    },
    {
      kind: 'forced',
      trigger: 'assetLeavesPlay',
      label: '夜魇坐骑离场：将其从游戏中移除并移动到最近的已揭示地点',
      criteria: [({ source, context }) => !context?.asset
        || context.asset.id === source?.id
        || (context.asset.originalCode || context.asset.code) === '54061'],
      resolve: ({ state, inv, api }) => {
        api.removeFromGame?.('54061')
        const destination = nearestRevealedLocation(state, inv?.location)
        if (destination && inv && destination.id !== inv.location) {
          api.moveInvestigator?.(inv.seat, destination.id)
          api.info?.(`🦇 夜魇坐骑消散于虚空并移出游戏，${inv.name} 被送回「${destination.name}」。`)
        } else {
          api.info?.('🦇 夜魇坐骑离场并从游戏中移除。')
        }
      },
    },
  ],
  note: '《重返黑色王座》开局消耗 2 参考卡资源获得的剧情坐骑，支持穿越虚空格子；全部状态变更通过 ctx.api 执行。',
}
