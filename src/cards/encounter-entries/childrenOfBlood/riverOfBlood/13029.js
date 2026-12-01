// 13029 雷诺兹侦探 · 焦头烂额（Detective Reynolds: In Over His Head）
// 归属：关卡专用 · childrenOfBlood/riverOfBlood（血河结局 4 奖励剧情资产）
// 卡面：盟友 · 警察（费用 3，盟友槽，3 生命 / 3 理智，意志图标×2）。
//       你得到 +1 [intellect]。
//       [reaction] 你发现至少 1 个线索后，横置雷诺兹侦探：抽取 1 张遭遇卡。
//       在你所在地点或一个已揭示的连接地点发现 1 个线索。
export default {
  code: '13029',
  name: '雷诺兹侦探',
  scope: 'storyAsset',
  implemented: true,
  controlledAsset: true,
  scenarioPlayable: true,
  flags: {
    cost: 3,
    slot: 'ally',
    health: 3,
    sanity: 3,
    traits: ['Ally', 'Police'],
    unique: true,
  },
  modifiers: [
    { target: 'skill:intellect', amount: 1 },
  ],
  abilities: [
    {
      kind: 'reaction',
      trigger: 'clueDiscovered',
      label: '横置：抽 1 张遭遇卡，并在本地点或已揭示连接地点额外发现 1 个线索',
      cost: { exhaust: true },
      criteria: [({ state, inv, context }) => {
        if (context?.seat !== inv.seat) return false
        const here = (state.locations || []).find(loc => loc.id === inv.location)
        if (!here) return false
        const candidates = [
          here,
          ...(here.connections || [])
            .map(id => (state.locations || []).find(loc => loc.id === id))
            .filter(loc => loc && loc.revealed),
        ]
        return candidates.some(loc => (loc.clues || 0) > 0)
      }],
      resolve: ({ state, inv, api }) => {
        api.drawEncounter?.(inv.seat)
        const here = (state.locations || []).find(loc => loc.id === inv.location)
        if (!here) return
        const candidates = [
          here,
          ...(here.connections || [])
            .map(id => (state.locations || []).find(loc => loc.id === id))
            .filter(loc => loc && loc.revealed),
        ].filter(loc => (loc.clues || 0) > 0)
        if (!candidates.length) return
        const pickedId = candidates.length === 1
          ? candidates[0].id
          : api.choice({
            kind: 'target',
            source: '13029',
            seat: inv.seat,
            prompt: '雷诺兹侦探：选择要发现 1 个线索的地点（本地点或已揭示连接地点）。',
            options: candidates.map(loc => ({ id: loc.id, label: loc.name })),
          })
        const targetLoc = candidates.find(loc => loc.id === pickedId) || candidates[0]
        if (targetLoc) {
          api.discoverClue(inv.seat, 1, targetLoc.id)
          api.info(`🕵️ 雷诺兹侦探顶着风险抽了 1 张遭遇卡，在「${targetLoc.name}」额外发现了 1 个线索。`)
        }
      },
    },
  ],
  note: '血河（13001）结局 4 授予的剧情盟友资产，+1[智力] 修正走 modifier 管线，反应能力完全经由 ctx.api 结算。',
}
