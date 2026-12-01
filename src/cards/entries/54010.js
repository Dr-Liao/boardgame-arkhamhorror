// 54010 勇闯火线 (3)
// 卡面：快速。只能在你回合期间打出。
// 卡面：直到你回合结束，将你所有技能的基础值设为5，或将你一项技能的基础值设为7。

import { ownTurn } from '../../engine/matcher.js'

const SKILLS = ['willpower', 'intellect', 'combat', 'agility']

export default {
  code: '54010',
  playCondition: [{ when: ownTurn(), message: '只能在你回合期间打出' }],
  abilities: [
    {
      kind: 'played',
      fast: true,
      label: '将全部技能基础值设为 5，或将一项技能基础值设为 7（直到回合结束）',
      resolve: ({ inv, api }) => {
        const mode = api.choice({
          kind: 'effect',
          source: '54010',
          seat: inv.seat,
          prompt: '「勇闯火线」：选择一项效果（持续到你的回合结束）。',
          options: [
            { id: 'all5', label: '将全部四项技能的基础值设为 5' },
            { id: 'one7', label: '将一项技能的基础值设为 7' },
          ],
        })
        if (mode === 'all5') {
          for (const skill of SKILLS) api.setBaseSkillValue(inv.seat, skill, 5, { until: 'endOfTurn' })
          api.info(`🔥 ${inv.name} 本回合的所有技能基础值视为 5。`)
          return
        }
        const answer = api.choice({
          kind: 'skill',
          source: '54010',
          seat: inv.seat,
          prompt: '选择基础值设为 7 的技能。',
          options: SKILLS.map(skill => ({ id: skill, label: api.skillName(skill) })),
        })
        const skill = SKILLS.includes(answer) ? answer : 'willpower'
        api.setBaseSkillValue(inv.seat, skill, 7, { until: 'endOfTurn' })
        api.info(`🔥 ${inv.name} 本回合的${api.skillName(skill)}基础值视为 7。`)
      },
    },
  ],
  modifiers: [],
}
