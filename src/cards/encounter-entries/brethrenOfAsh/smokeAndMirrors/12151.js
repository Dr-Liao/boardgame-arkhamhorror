// 12151 商人区
// 归属：关卡专用 · smokeAndMirrors（迷烟重重 · Smoke and Mirrors）
// 遭遇组：arkham_ch2
// 卡面：[free]如果游戏中正好有1或2位调查员，在你的回合期间：移动至一个连接地点。（每轮仅限一次）
//
// 一卡一文件：这张卡的规则只在这里维护，不要写回 encounter-abilities.js。

export default {
  code: '12151',
  scope: 'location',
  implemented: true,
  abilities: [{
    kind: 'free',
    actionKind: 'move',
    label: '移动到一处连接地点',
    limit: { scope: 'perRound', owner: 'investigatorInstance' },
    criteria: ({ state, inv }) => state.phase === 'investigation' && state.currentSeat === inv.seat
      && !inv.turnEnded && state.investigators.filter(other => !other.defeated && !other.resigned).length <= 2,
    effect: { type: 'moveTo' },
  }],
}
