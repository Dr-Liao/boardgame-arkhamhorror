// 53037 薇达·惠茨利（Veda Whitsley · 老练的植物学家）
// 归属：关卡专用 · returnToTheForgottenAge/returnToThreadsOfFate · 遭遇组 return_to_threads_of_fate
// 卡面：[fast] 横置薇达·惠茨利：查看探索牌库或遭遇牌库顶的卡牌。如果是敌人，
//       你可以对薇达·惠茨利造成 1 点伤害来将其弃掉。如果是诡计，你可以对薇达·惠茨利
//       造成 1 点恐惧来将其弃掉。否则，将其放回其牌库顶。
//
// 读点：scenarioPlayable: true 声明战役奖励资产入牌组后可打出；
//   [fast] 为 kind:'free' + cost:{ exhaust: true }（0 行动，payAbilityCost 统一扣横置）；
//   所有牌库读取/弃置与资产伤害/恐惧全部经 ctx.api 派发（0 直写状态）。
const CODE = '53037'

export default {
  code: CODE,
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    deckPlayable: true,
    cost: 1,
    slot: 'ally',
    traits: ['Ally', 'Wayfarer'],
  },
  modifiers: [],
  abilities: [
    {
      kind: 'free',
      actionKind: 'activate',
      label: '横置薇达·惠茨利：查看探索牌库或遭遇牌库顶 1 张牌，可承受 1 点伤害/恐惧弃掉敌人/诡计',
      cost: { exhaust: true },
      criteria: ({ state }) => Boolean(
        (state?.explorationDeck?.length || 0) > 0 || (state?.encounterDeck?.length || 0) > 0,
      ),
      resolve: ({ state, inv, source, api }) => {
        const hasExplore = (state?.explorationDeck?.length || 0) > 0
        const hasEncounter = (state?.encounterDeck?.length || 0) > 0
        if (!hasExplore && !hasEncounter) {
          api.info?.('薇达·惠茨利：探索牌库与遭遇牌库都已空。')
          return false
        }
        const deckOptions = []
        if (hasExplore) deckOptions.push({ id: 'exploration', label: '查看探索牌库顶' })
        if (hasEncounter) deckOptions.push({ id: 'encounter', label: '查看遭遇牌库顶' })
        const chosenDeck = deckOptions.length === 1 ? deckOptions[0].id : api.choice?.({
          kind: 'deck',
          source: CODE,
          seat: inv.seat,
          prompt: '薇达·惠茨利：选择要查看牌库顶的牌库。',
          options: deckOptions,
        })
        const isExploration = chosenDeck === 'exploration'
        const cards = isExploration
          ? (api.scenario?.explorationDeck?.() || [])
          : (api.encounterDeckCards?.() || [])
        const topCode = cards.length ? cards[cards.length - 1] : null
        if (!topCode) return false
        const isEnemy = Boolean(state?.scenario?.enemies?.[topCode])
        const isTreachery = Boolean(state?.scenario?.treacheries?.[topCode])
        const cardLabel = state?.scenario?.enemies?.[topCode]?.name
          || state?.scenario?.treacheries?.[topCode]?.name
          || state?.scenario?.locations?.[topCode]?.name
          || topCode
        if (!isEnemy && !isTreachery) {
          api.info?.(`🌿 薇达·惠茨利查看了${isExploration ? '探索' : '遭遇'}牌库顶的「${cardLabel}」，将其放回牌库顶。`)
          return true
        }
        const harmKind = isEnemy ? '伤害' : '恐惧'
        const decision = api.choice?.({
          kind: 'reaction',
          source: CODE,
          seat: inv.seat,
          canSkip: true,
          prompt: `薇达·惠茨利看到了「${cardLabel}」：是否对她造成 1 点${harmKind}并将其弃掉？`,
          options: [
            { id: 'discard', label: `对薇达造成 1 点${harmKind}并弃掉「${cardLabel}」` },
            { id: 'keep', label: '放回牌库顶' },
          ],
        })
        if (decision !== 'discard') {
          api.info?.(`🌿 薇达·惠茨利将「${cardLabel}」放回牌库顶。`)
          return true
        }
        if (source?.id) {
          if (isEnemy) api.scenario?.damageAsset?.(inv.seat, source.id, 1, { direct: true })
          else api.scenario?.horrorAsset?.(inv.seat, source.id, 1, { direct: true })
        }
        if (isExploration) {
          const popped = api.scenario?.takeExplorationTop?.(1)?.[0]
          if (popped) api.scenario?.discardEncounterCards?.([popped])
        } else {
          api.discardEncounterTop?.(1, { reshuffle: false })
        }
        api.info?.(`🌿 薇达·惠茨利承受 1 点${harmKind}，将「${cardLabel}」弃入遭遇弃牌堆。`)
        return true
      },
    },
  ],
  note: '全部牌库查看/弃置走 api.scenario / api.encounterDeckCards / api.discardEncounterTop，资产伤害/恐惧走 api.scenario.damageAsset / horrorAsset（0 直写状态）。',
}
