// 50046 阿尔玛·希尔（Alma Hill）· 敌人 · return_cult
// 卡面：生成 - 南区。[action]：谈判。抽取遭遇牌库顶 3 张卡牌。然后，将阿尔玛·希尔加入胜利区。
// 读点：engine/parley.js#parleyMovesFor → 实体 abilities 的 actionKind:'parley' 描述子。
export default {
  code: '50046',
  scope: 'enemy',
  implemented: true,
  abilities: [{
    kind: 'action',
    actionKind: 'parley',
    label: '谈判：抽取遭遇牌库顶 3 张，然后将阿尔玛·希尔加入胜利区',
    cost: { action: 1 },
    resolve: ({ state, inv, source, api }) => {
      for (let index = 0; index < 3; index++) {
        if (inv.defeated || inv.resigned || (!state.encounterDeck.length && !state.encounterDiscard.length)) return
        api.drawEncounter(inv.seat)
      }
      if (api.scenario.addEnemyToVictory(source)) api.info('阿尔玛·希尔加入胜利区。')
    },
  }],
}
