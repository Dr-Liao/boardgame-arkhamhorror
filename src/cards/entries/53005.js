// 53005 彩饰骷髅 · 不祥之物招致厄运 (3)
// 卡面：使用(0充能)。
// 卡面：[reaction]在你所在地点有调查员、[[盟友]]支援或敌人被击败后：在彩饰骷髅上放置1资源(从供应堆拿取)，作为充能。
// 卡面：[action]花费最多3充能：抽取等量的卡牌并获得等量资源。

import { ownSeat } from '../../engine/matcher.js'

const flagKeyOf = source => `decoratedSkull53005:${source?.id || '53005'}`

const chargeEventKey = ctx => {
  const state = ctx?.state
  const context = ctx?.context || {}
  return [
    state?.round, state?.phase, state?.turnSerial ?? 0, state?.moveCount ?? 0,
    context.enemy?.id || '', context.kind || '', context.assetCode || '', context.location || '',
  ].join('|')
}

const differentDefeatEvent = ctx => {
  const source = ctx?.source
  if (!source) return false
  return ctx?.state?.scenarioFlags?.[flagKeyOf(source)] !== chargeEventKey(ctx)
}

export default {
  code: '53005',
  uses: 0,
  usesType: 'charges',
  abilities: [
    {
      kind: 'reaction',
      trigger: ['defeatEnemy', 'defeatAtLocation'],
      label: '本地点的调查员/盟友/敌人被击败后放置 1 充能',
      criteria: [ownSeat(), differentDefeatEvent],
      resolve: ({ state, source, api, context }) => {
        if (!source) return
        const key = chargeEventKey({ state, context })
        if (api.scenarioFlag(flagKeyOf(source)) === key) return
        api.setScenarioFlag(flagKeyOf(source), key)
        api.addUses(source, 1)
        api.info(`「${api.cardName('53005')}」获得 1 充能（${source.uses}）。`)
      },
    },
    {
      kind: 'action',
      label: '花费最多 3 充能：抽取等量卡牌并获得等量资源',
      cost: { action: true },
      criteria: [({ source }) => (source?.uses || 0) >= 1],
      resolve: ({ inv, source, api }) => {
        if (!source) return
        const max = Math.min(3, api.availableUses(source))
        if (max < 1) return
        const amount = max === 1 ? 1 : Number(api.choice({
          kind: 'resource',
          source: '53005',
          seat: inv.seat,
          prompt: `「彩饰骷髅」：选择花费多少充能（1–${max}）以抽取等量卡牌并获得等量资源。`,
          options: Array.from({ length: max }, (_, idx) => {
            const n = idx + 1
            return { id: String(n), label: `花费 ${n} 充能（抽 ${n} 牌，获 ${n} 资源）` }
          }),
        }))
        if (!Number.isSafeInteger(amount) || amount < 1 || amount > max) return
        if (!api.spendUses(source, amount)) return
        api.drawCardsLogged(inv.seat, amount)
        api.gainResources(inv.seat, amount)
      },
    },
  ],
  modifiers: [],
}
