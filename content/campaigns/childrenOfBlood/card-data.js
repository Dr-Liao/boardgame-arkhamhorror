// 《血之子》（Children of Blood · 战役 13，参考 Alpha）· 完整卡面目录（13001–13119，含双面卡）。
//
// 权威来源（只读参考）：
//   参考资源/ArkhamHorror-main/backend/arkham-api/library/Arkham/{Act,Agenda,Location,Enemy,Treachery,Story}/CardDefs/ChildrenOfBlood/
//   参考资源/ArkhamHorror-main/backend/arkham-api/library/Arkham/Asset/Cards/ChildrenOfBlood.hs
//   参考资源/ArkhamHorror-main/frontend/src/locales/en/childrenOfBlood/
//
// 本地 N0 冻结目录（src/cards/cards-data.js）未收录 13xxx，因此全部 13xxx 的中英文卡面由本文件
// 集中提供，并随三章 scenario.{locations,enemies,treacheries,storyAssets,acts,agendas} 注册到引擎
// （registerScenarioCards → ALL_ENEMIES / ALL_TREACHERIES / ALL_STORY_ASSETS → cardDef）。

const PACK = 'cobc'
const PACK_NAME = 'Children of Blood Campaign Expansion'
const PACK_NAME_ZH = '《血之子》战役扩展'

const TRAIT_ZH = Object.freeze({
  Abomination: '畸形体',
  Ally: '盟友',
  Arkham: '阿卡姆',
  Blight: '疫病',
  Cave: '洞窟',
  Central: '中心',
  Civilian: '平民',
  Condition: '状态',
  Creature: '生物',
  Cultist: '异教徒',
  Curse: '诅咒',
  Dawn: '黎明',
  Day: '白昼',
  Dusk: '黄昏',
  Elite: '精英',
  Evidence: '证据',
  Hall: '大厅',
  Hazard: '险境',
  Hex: '妖术',
  Humanoid: '类人',
  Illicit: '非法',
  Item: '道具',
  Lab: '实验室',
  Lair: '巢穴',
  Madness: '疯狂',
  Monster: '怪物',
  Night: '黑夜',
  Omen: '征兆',
  Patron: '资助人',
  Police: '警察',
  Power: '力量',
  Relic: '遗物',
  Reward: '奖励',
  Scheme: '阴谋',
  Spell: '法术',
  Terror: '恐怖',
  Warehouse: '仓库',
  Weapon: '武器',
})

const ENCOUNTER_NAME = Object.freeze({
  river_of_blood: ['River of Blood', '血河'],
  new_horizons: ['New Horizons', '新地平线'],
  blood_money: ['Blood Money', '血钱'],
  afflicted: ['Afflicted', '受难者'],
  agents_of_zburamoarte: ['Agents of Zburamoarte', '兹布拉莫尔特的爪牙'],
  blood_blight: ['Blood Blight', '血疫蔓延'],
  blood_moon: ['Blood Moon', '血月'],
  bloodthirst: ['Bloodthirst', '嗜血'],
  children_of_blood: ['Children of Blood', '血之子'],
  friends_in_low_places: ['Friends in Low Places', '暗处之友'],
  hunted: ['Hunted', '猎物'],
  infected: ['Infected', '感染'],
  misinformation: ['Misinformation', '误导情报'],
  mongrels: ['Mongrels', '狂犬'],
  preyed_upon: ['Preyed Upon', '沦为猎物'],
  sanguine_secrets: ['Sanguine Secrets', '猩红秘辛'],
  stalked: ['Stalked', '尾随暗影'],
  vermin: ['Vermin', '血疫鼠群'],
})

const SLOT_ZH = Object.freeze({
  Ally: '盟友',
  Hand: '手部',
  Arcane: '法术',
})

const toCamel = value => String(value).replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase())

function makeCard(spec) {
  const {
    code, name, nameZh, subname = '', subnameZh = '', type, encounterCode,
    traits = [], quantity = 1, text = '', textZh = '', backName = '', backNameZh = '',
    backText = '', backTextZh = '', ...rest
  } = spec
  const [encounterName, encounterNameZh] = ENCOUNTER_NAME[encounterCode] || [encounterCode, encounterCode]
  const traitsZh = traits.map(trait => TRAIT_ZH[trait] || trait)
  return Object.freeze({
    code,
    originalCode: code,
    pack: PACK,
    packName: PACK_NAME,
    packNameZh: PACK_NAME_ZH,
    type,
    encounterCode,
    encounterName,
    encounterNameZh,
    name,
    nameZh,
    ...(subname ? { subname, subnameZh } : {}),
    traits: Object.freeze([...traits]),
    traitsZh: Object.freeze(traitsZh),
    quantity,
    text,
    textZh,
    ...(backName ? { backName, backNameZh: backNameZh || nameZh } : {}),
    ...(backText ? { backText, backTextZh: backTextZh || textZh } : {}),
    ...rest,
  })
}

const RAW_CARDS = [
  // =========================================================================
  // 第一章：血河（River of Blood · 13001–13030）
  // =========================================================================
  makeCard({
    code: '13001', type: 'scenario', encounterCode: 'river_of_blood', doubleSided: true,
    name: 'River of Blood', nameZh: '血河',
    text: 'Easy / Standard: [skull] -X (X is current agenda number). [tablet] -2. If you fail at a Lair, take 1 horror. [elder_thing] -3. If you fail with sealed blood, release 1 blood and take 1 damage.',
    textZh: '简单/标准：[skull] -X（X 为当前密谋序号）。[tablet] -2。若你在[[巢穴]]地点检定失败，受到 1 点恐惧。[elder_thing] -3。若你检定失败且调查员卡上封印有血印记，检定结算后释放 1 枚血印记并受到 1 点伤害。',
    backText: 'Hard / Expert: [skull] -X (X is 1 more than current agenda number). [tablet] -3. If at a Lair, take 1 horror. [elder_thing] -4. If you have sealed blood, release 1 blood and take 1 direct damage.',
    backTextZh: '困难/专家：[skull] -X（X 为当前密谋序号 +1）。[tablet] -3。若你在[[巢穴]]地点，受到 1 点恐惧。[elder_thing] -4。若你调查员卡上封印有血印记，检定结算后释放 1 枚血印记并受到 1 点直接伤害。',
  }),
  // Agendas 13002–13005
  makeCard({
    code: '13002', type: 'agenda', encounterCode: 'river_of_blood', stage: 1, doom: 4,
    name: 'The First Day', nameZh: '第一昼',
    text: 'Forced - When the enemy phase ends: If Julia Stern is at a Lair, shuffle her with the top card of the encounter deck beneath that Lair. Otherwise, if she is ready, move her toward the nearest Lair.',
    textZh: '强制 - 敌人阶段结束时：若朱莉娅·斯特恩位于[[巢穴]]地点，将她与遭遇牌库顶 1 张牌洗混并面朝下置于该地点下方。否则，若她处于准备状态，令她朝最近的[[巢穴]]移动。',
    backText: 'If 2 or more cards remain beneath locations, add 1 blood token to the chaos bag. Reveal all cards beneath locations, spawn a Waterfront Civilian if none are in play, ready Julia Stern and move her toward the nearest Civilian.',
    backTextZh: '若地点下方仍有至少 2 张卡牌，往混乱袋加入 1 枚血印记。翻开地点下方全部卡牌，若场上无滨水区平民则生成 1 名，重整朱莉娅·斯特恩并令其朝最近的平民移动。',
  }),
  makeCard({
    code: '13003', type: 'agenda', encounterCode: 'river_of_blood', stage: 2, doom: 5,
    name: 'The First Night', nameZh: '第一夜',
    text: 'Darkness blankets the Waterfront District as the hunters prowl.',
    textZh: '夜幕笼罩滨水区，嗜血猎手在阴影中伺机而动。',
    backText: 'Heal all damage from Julia Stern (remember half on the scenario card), hide her beneath the Lair locations with 2 encounter cards, and draw remaining set-aside Waterfront Civilians.',
    backTextZh: '治疗朱莉娅·斯特恩的全部伤害（将其一半伤害记录在剧本卡上），将她与 2 张遭遇牌洗混面朝下置于[[巢穴]]下方，并令调查员抽取其余放一边的滨水区平民。',
  }),
  makeCard({
    code: '13004', type: 'agenda', encounterCode: 'river_of_blood', stage: 3, doom: 4,
    name: 'The Second Day', nameZh: '第二昼',
    text: 'Forced - When the enemy phase ends: If Julia Stern is at a Lair, hide her beneath it; otherwise move her toward the nearest Lair.',
    textZh: '强制 - 敌人阶段结束时：若朱莉娅·斯特恩位于[[巢穴]]地点，将她藏匿其下；否则若她处于准备状态，朝最近的[[巢穴]]移动。',
    backText: 'Reveal all cards beneath locations, transfer saved damage to Julia Stern, spawn a Civilian if none remain, ready Julia Stern and move her toward the nearest Civilian.',
    backTextZh: '翻开地点下方全部卡牌，将剧本卡上记录的伤害转移至朱莉娅·斯特恩；若场上无平民则生成 1 名，重整朱莉娅·斯特恩并令其朝最近平民移动。',
  }),
  makeCard({
    code: '13005', type: 'agenda', encounterCode: 'river_of_blood', stage: 4, doom: 5,
    name: 'The Final Night', nameZh: '终末之夜',
    text: 'Time is running out before Julia disappears into the blood-soaked streets forever.',
    textZh: '时间所剩无几，朱莉娅即将彻底消失在血色街道深处。',
    backText: 'Julia Stern escapes into the night. Proceed to Resolution 3.',
    backTextZh: '朱莉娅·斯特恩逃入茫茫夜色。进入结局 3。',
  }),
  // Acts 13006–13007
  makeCard({
    code: '13006', type: 'act', encounterCode: 'river_of_blood', stage: 1,
    name: 'Locate the Lair', nameZh: '追查巢穴',
    text: '[action] Investigators at a Lair with cards underneath spend 2 clues as a group: Draw each card beneath that Lair. If Julia Stern is found, place 1 snare token on her. Objective - When Julia Stern enters play, advance.',
    textZh: '[action] 位于下方有卡牌的[[巢穴]]地点的调查员共同花费 2 个线索：抽取该地点下方的全部卡牌。若发现朱莉娅·斯特恩，在其上放置 1 枚陷阱标记。目标 - 当朱莉娅·斯特恩入场时，推进。',
    backText: 'Replenish clues on non-victory revealed locations up to their clue value and advance to Act 2.',
    backTextZh: '为所有非胜利区已揭示地点补充线索至线索值，并推进至幕 2。',
  }),
  makeCard({
    code: '13007', type: 'act', encounterCode: 'river_of_blood', stage: 2,
    name: 'Corner the Suspect', nameZh: '围堵嫌犯',
    text: '[action] Investigators at Julia Stern\'s location spend 1 [per_investigator] clues as a group: Place 1 snare token on Julia Stern. Objective - After Julia Stern leaves play, advance.',
    textZh: '[action] 位于朱莉娅·斯特恩所在地点的调查员共同花费 1[per_investigator] 个线索：在朱莉娅·斯特恩上放置 1 枚陷阱标记。目标 - 当朱莉娅·斯特恩离场后，推进。',
    backText: 'If Julia Stern is in the victory display, choose whether to spare her (R1) or kill her (R2). Otherwise, reset the act deck to Act 1.',
    backTextZh: '若朱莉娅·斯特恩在胜利区，选择饶她一命（结局 1）或彻底处决（结局 2）。否则将幕牌库重置回幕 1。',
  }),
  // Locations 13008–13023 (Dawn / Dusk pairs)
  makeCard({
    code: '13008', type: 'location', encounterCode: 'river_of_blood', shroud: 2, clues: 1,
    name: 'Water Street', nameZh: '水街', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Dawn'],
    text: '[action]: Search the top 6 cards of your deck for an Item asset and draw it.',
    textZh: '[action]：查找你牌库顶 6 张牌中的 1 张[[道具]]支援并抽入手牌。',
  }),
  makeCard({
    code: '13009', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 1,
    name: 'Water Street', nameZh: '水街', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Dusk'],
    text: 'Forced - After discovering the last clue at Water Street: Add 1 blood token to the chaos bag.',
    textZh: '强制 - 发现水街最后一个线索后：往混乱袋加入 1 枚血印记。',
  }),
  makeCard({
    code: '13010', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 1,
    name: 'Garrison Street', nameZh: '驻军街', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Dawn'],
    text: 'Quiet tenements line the waterfront street in the morning mist.',
    textZh: '晨雾中，安静的廉租公寓沿滨水街道排开。',
  }),
  makeCard({
    code: '13011', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 1,
    name: 'Garrison Street', nameZh: '驻军街', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Dusk'],
    text: 'While an enemy is at Garrison Street, it gets +1 shroud.',
    textZh: '当驻军街有敌人时，本地点帷幕值 +1。',
  }),
  makeCard({
    code: '13012', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 1,
    name: 'River Docks', nameZh: '河岸码头', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Dawn'],
    text: '[action] Investigators at River Docks spend 3 resources as a group: Charter a boat to Unvisited Isle (connects River Docks and Unvisited Isle).',
    textZh: '[action] 位于河岸码头的调查员共同花费 3 个资源：雇船前往无人岛（建立河岸码头与无人岛的双向连接）。',
  }),
  makeCard({
    code: '13013', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 1,
    name: 'River Docks', nameZh: '河岸码头', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Dusk'],
    text: '[action] Investigators at River Docks spend 5 resources as a group: Charter a boat to Unvisited Isle (connects River Docks and Unvisited Isle).',
    textZh: '[action] 位于河岸码头的调查员共同花费 5 个资源：雇船前往无人岛（建立河岸码头与无人岛的双向连接）。',
  }),
  makeCard({
    code: '13014', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 2,
    name: 'Main Street', nameZh: '主街', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Dawn'],
    text: '[free]: Guide a Waterfront Civilian at Main Street to a connecting location.',
    textZh: '[free]：引导主街的一名滨水区平民移动至连接地点。',
  }),
  makeCard({
    code: '13015', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 2,
    name: 'Main Street', nameZh: '主街', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Dusk'],
    text: 'Forced - At the end of the enemy phase: The nearest Monster enemy moves toward the nearest Civilian.',
    textZh: '强制 - 敌人阶段结束时：距离最近的[[怪物]]敌人朝最近的[[平民]]移动。',
  }),
  makeCard({
    code: '13016', type: 'location', encounterCode: 'river_of_blood', shroud: 1, clues: 0, cluesFixed: 0,
    name: 'Erwin Bridge', nameZh: '欧文大桥', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Central', 'Dawn'],
    text: 'Erwin Bridge connects the north and south banks of the Waterfront District.',
    textZh: '欧文大桥横跨米斯卡塔尼克河，连通滨水区南北两岸。',
  }),
  makeCard({
    code: '13017', type: 'location', encounterCode: 'river_of_blood', shroud: 1, clues: 0, cluesFixed: 0,
    name: 'Erwin Bridge', nameZh: '欧文大桥', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Central', 'Dusk'],
    text: 'Shadowed arches overlook the dark waters below.',
    textZh: '桥拱投下幽深暗影，俯瞰下方漆黑湍流。',
  }),
  makeCard({
    code: '13018', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 3, victory: 2,
    name: 'Unvisited Isle', nameZh: '无人岛', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Lair', 'Dawn'],
    text: 'Leaving Unvisited Isle costs 1 additional action. [free] If there are no clues here, add 1 blood token to the chaos bag: Remember that you found a sacrificial dagger.',
    textZh: '离开无人岛需要额外花费 1 个行动。[free] 若此处没有线索，往混乱袋加入 1 枚血印记：记住“调查员发现了一把祭祀匕首”。',
  }),
  makeCard({
    code: '13019', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 3, victory: 2,
    name: 'Unvisited Isle', nameZh: '无人岛', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Lair', 'Dusk'],
    text: 'Leaving Unvisited Isle costs 1 additional action. [free] If there are no clues here, add 2 blood tokens to the chaos bag: Remember that you found a sacrificial dagger.',
    textZh: '离开无人岛需要额外花费 1 个行动。[free] 若此处没有线索，往混乱袋加入 2 枚血印记：记住“调查员发现了一把祭祀匕首”。',
  }),
  makeCard({
    code: '13020', type: 'location', encounterCode: 'river_of_blood', shroud: 5, clues: 1, victory: 2,
    name: 'Waterfront Warehouse', nameZh: '滨水仓库', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Lair', 'Dawn'],
    text: '[action] If there are no clues here, add 1 blood token to the chaos bag: Inspect the ritual altar and clear this Lair.',
    textZh: '[action] 若此处没有线索，往混乱袋加入 1 枚血印记：调查祭坛并封锁此巢穴。',
  }),
  makeCard({
    code: '13021', type: 'location', encounterCode: 'river_of_blood', shroud: 5, clues: 1, victory: 2,
    name: 'Waterfront Warehouse', nameZh: '滨水仓库', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Lair', 'Dusk'],
    text: '[action] If there are no clues here, add 2 blood tokens to the chaos bag: Inspect the ritual altar and clear this Lair.',
    textZh: '[action] 若此处没有线索，往混乱袋加入 2 枚血印记：调查祭坛并封锁此巢穴。',
  }),
  makeCard({
    code: '13022', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 2, victory: 2,
    name: 'Back Alley', nameZh: '幽暗后巷', subname: 'Dawn', subnameZh: '黎明',
    traits: ['Arkham', 'Lair', 'Dawn'],
    text: 'Bloodstains lead deep into the narrow alley behind Water Street.',
    textZh: '斑驳血迹沿着水街背后的窄巷一路蜿蜒。',
  }),
  makeCard({
    code: '13023', type: 'location', encounterCode: 'river_of_blood', shroud: 3, clues: 2, victory: 2,
    name: 'Back Alley', nameZh: '幽暗后巷', subname: 'Dusk', subnameZh: '黄昏',
    traits: ['Arkham', 'Lair', 'Dusk'],
    text: 'Damp brick walls echo with inhuman whispers.',
    textZh: '潮湿砖墙间回荡着非人的低语。',
  }),
  // Enemies 13024–13027
  makeCard({
    code: '13024', type: 'enemy', encounterCode: 'river_of_blood', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'On the Run', subnameZh: '仓皇逃窜',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 4, damage: 1, horror: 1,
    elusive: true, predator: true,
    text: 'Elusive. Patrol (nearest Civilian). Predator.',
    textZh: '飘忽。巡逻（最近的[[平民]]）。捕食者。',
  }),
  makeCard({
    code: '13025', type: 'enemy', encounterCode: 'river_of_blood', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'Stalking the Streets', subnameZh: '潜行街巷',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 8, healthPerInvestigator: true, evade: 4, damage: 1, horror: 1,
    elusive: true, predator: true, retaliate: true,
    text: 'Elusive. Patrol (nearest Civilian). Predator. Retaliate.',
    textZh: '飘忽。巡逻（最近的[[平民]]）。捕食者。反击。',
  }),
  makeCard({
    code: '13026', type: 'enemy', encounterCode: 'river_of_blood', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'Preying Upon Arkham', subnameZh: '猎杀阿卡姆',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 8, healthPerInvestigator: true, evade: 4, damage: 2, horror: 1,
    elusive: true, predator: true, retaliate: true,
    text: 'Elusive. Patrol (nearest Civilian). Predator. Retaliate.',
    textZh: '飘忽。巡逻（最近的[[平民]]）。捕食者。反击。',
  }),
  makeCard({
    code: '13027', type: 'enemy', encounterCode: 'river_of_blood', quantity: 4, victory: 0,
    name: 'Waterfront Civilian', nameZh: '滨水区平民',
    traits: ['Humanoid', 'Civilian'],
    fight: 1, health: 1, evade: 1, damage: 1, horror: 0,
    aloof: true,
    text: 'Aloof. Doomed. Protect civilians from Predator monsters.',
    textZh: '冷漠。注定毁灭。若被捕食者怪物击败将助长血疫。',
  }),
  // Treachery 13028
  makeCard({
    code: '13028', type: 'treachery', encounterCode: 'river_of_blood', quantity: 3,
    name: 'Burning Daylight', nameZh: '白昼渐逝',
    traits: ['Scheme'],
    text: 'Revelation - Place 1 doom on the current agenda (this may cause it to advance), or lose 1 action and add 1 blood token to the chaos bag.',
    textZh: '显现 - 在当前密谋上放置 1 个毁灭（此效果可导致密谋推进），或失去 1 个行动并往混乱袋加入 1 枚血印记。',
  }),
  // Player Story Assets 13029–13030
  makeCard({
    code: '13029', type: 'asset', encounterCode: 'river_of_blood', unique: true,
    name: 'Detective Reynolds', nameZh: '雷诺兹侦探', subname: 'In Over His Head', subnameZh: '焦头烂额',
    traits: ['Ally', 'Police'], cost: 3, slot: 'Ally', slots: ['Ally'],
    health: 3, sanity: 3, icons: { willpower: 2 },
    text: 'You get +1 [intellect]. [reaction] After you discover 1 or more clues, exhaust Detective Reynolds: Draw 1 encounter card. Discover 1 clue at your location or a connected revealed location.',
    textZh: '你得到 +1 [intellect]。[reaction] 你发现至少 1 个线索后，横置雷诺兹侦探：抽取 1 张遭遇卡。在你所在地点或一个已揭示的连接地点发现 1 个线索。',
  }),
  makeCard({
    code: '13030', type: 'asset', encounterCode: 'river_of_blood', unique: true,
    name: 'Fang of Zburamoarte', nameZh: '兹布拉莫尔特之牙',
    traits: ['Item', 'Weapon', 'Relic'], cost: 3, slot: 'Hand', slots: ['Hand'],
    uses: 4, usesType: 'charges', icons: { combat: 2 },
    text: 'Uses (4 charges). [action]: Fight. You get +3 [combat] for this attack. You may spend 1 charge to reveal an additional chaos token during this attack. If a blood token is revealed during this attack, it deals +1 damage.',
    textZh: '使用（4 充能）。[action]：攻击。本次攻击中你得到 +3 [combat]。你可花费 1 充能以额外揭示 1 枚混乱标记。若本次攻击揭示了血印记，则造成 +1 点伤害。',
  }),

  // =========================================================================
  // 第二章：新地平线（New Horizons · 13031–13067）
  // =========================================================================
  makeCard({
    code: '13031', type: 'scenario', encounterCode: 'new_horizons', doubleSided: true,
    name: 'New Horizons', nameZh: '新地平线',
    text: 'Easy / Standard: [skull] -X (X is current act number). [cultist] -1; if sealed blood, reveal another token & release 1 blood after test. [tablet] -3 (-5 if sealed blood & release 1 blood). [elder_thing] -4; if fail with sealed blood, take 1 damage & release 1 blood.',
    textZh: '简单/标准：[skull] -X（X 为当前幕序号）。[cultist] -1；若封印有血印记则额外揭示标记并在检定后释放 1 枚。[tablet] -3（若封印有血印记改为 -5 并在检定后释放 1 枚）。[elder_thing] -4；若检定失败且封印有血印记，受到 1 点伤害并释放 1 枚。',
    backText: 'Hard / Expert: [skull] -X (X is current act number + 1). [cultist] -2; if sealed blood, reveal another token. [tablet] -3 (auto-fail if sealed blood). [elder_thing] -4; after test, if sealed blood, take 1 damage & release 1 blood.',
    backTextZh: '困难/专家：[skull] -X（X 为当前幕序号 +1）。[cultist] -2；若封印有血印记则额外揭示标记。[tablet] -3（若封印有血印记则改为自动失败）。[elder_thing] -4；检定后若封印有血印记，受到 1 点伤害并释放 1 枚。',
  }),
  // Agendas 13032–13035
  makeCard({
    code: '13032', type: 'agenda', encounterCode: 'new_horizons', stage: 1, doom: 5,
    name: 'Busy Day', nameZh: '繁忙白昼',
    text: 'The meat packing plant hums with daytime shifts while guards watch your every move.',
    textZh: '肉类加工厂日班机器轰鸣，工头和保安时刻盯着你的一举一动。',
    backText: 'Spawn the set-aside Javier Rivera engaged with the investigator with the most clues. Advance to Agenda 2.',
    backTextZh: '将放一边的哈维尔·里维拉生成并与持有线索最多的调查员交战。推进至密谋 2。',
  }),
  makeCard({
    code: '13033', type: 'agenda', encounterCode: 'new_horizons', stage: 1, doom: 6,
    name: 'Quiet Night', nameZh: '寂静长夜',
    text: 'After dark, the factory floor grows eerily silent.',
    textZh: '夜幕降临后，工厂车间陷入诡异的死寂。',
    backText: 'Spawn the set-aside Night Watchman at the nearest Factory Floor location. Advance to Agenda 2.',
    backTextZh: '将放一边的夜班守卫生成在最近的工厂车间地点。推进至密谋 2。',
  }),
  makeCard({
    code: '13034', type: 'agenda', encounterCode: 'new_horizons', stage: 2, doom: 12,
    name: 'Digging Deeper (v. I)', nameZh: '深入险境（版本 I）',
    text: 'Beneath the factory lies an ancient cavern pulsing with tainted blood.',
    textZh: '工厂地底的古老洞窟正涌动着腐化鲜血。',
    backText: 'The cult overwhelms the investigators. Proceed to Resolution 4.',
    backTextZh: '异教徒蜂拥而至将调查员制服。进入结局 4。',
  }),
  makeCard({
    code: '13035', type: 'agenda', encounterCode: 'new_horizons', stage: 2, doom: 14,
    name: 'Digging Deeper (v. II)', nameZh: '深入险境（版本 II）',
    text: 'The subterranean tunnels reverberate with chanting in the darkness.',
    textZh: '漆黑的地底隧道中回荡着低沉的吟唱。',
    backText: 'The cult overwhelms the investigators. Proceed to Resolution 4.',
    backTextZh: '异教徒在黑夜中将调查员拖入深窟。进入结局 4。',
  }),
  // Acts 13036–13038
  makeCard({
    code: '13036', type: 'act', encounterCode: 'new_horizons', stage: 1,
    name: 'To New Horizons', nameZh: '潜入新地平线',
    text: 'Objective - When the round ends, investigators at Storage may spend 3 [per_investigator] clues as a group to advance. If all undefeated investigators resign, proceed to R1.',
    textZh: '目标 - 一轮结束时，位于储藏室的调查员可共同花费 3[per_investigator] 个线索推进。若全体未击败调查员撤退，进入结局 1。',
    backText: 'Put Cavern Entrance into play, remove Factory Workers from the game, shuffle set-aside Echoing in Darkness and Flying Terrors into the encounter deck, and advance to Act 2.',
    backTextZh: '将洞窟入口放置入场，将所有工厂工人移出游戏，将放一边的黑暗回响洗入遭遇牌库，并推进至幕 2。',
  }),
  makeCard({
    code: '13037', type: 'act', encounterCode: 'new_horizons', stage: 2,
    name: 'The Search for Answers', nameZh: '探寻真相',
    text: 'Objective - When the round ends, if there are 2 clues on this act (placed via Hidden Laboratory / Locked Chamber), advance. If all undefeated investigators resign, proceed to R1.',
    textZh: '目标 - 一轮结束时，若本幕上有 2 个线索（来自隐秘实验室与上锁密室），推进。若全体未击败调查员撤退，进入结局 1。',
    backText: 'Put Descending Tunnel (Zburamoarte\'s Lair) into play and advance to Act 3.',
    backTextZh: '将下行隧道（兹布拉莫尔特之巢）放置入场，并推进至幕 3。',
  }),
  makeCard({
    code: '13038', type: 'act', encounterCode: 'new_horizons', stage: 3,
    name: 'Bring Down the Beast', nameZh: '斩杀血兽',
    text: 'Objective - If Zburamoarte is defeated, advance (R3). If all undefeated investigators resign, proceed to R2.',
    textZh: '目标 - 若兹布拉莫尔特被击败，推进（结局 3）。若全体未击败调查员撤退，进入结局 2。',
    backText: 'Zburamoarte collapses, ending the source of the blood blight. Proceed to Resolution 3.',
    backTextZh: '兹布拉莫尔特轰然倒下，血疫之源被彻底斩断。进入结局 3。',
  }),
  // Locations 13039–13057 (Day / Night Factory + Shallow / Darkest Caves)
  makeCard({
    code: '13039', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Factory Floor', nameZh: '工厂车间', subname: 'West (Day)', subnameZh: '西侧 · 白昼',
    traits: ['Warehouse', 'Day'],
    text: 'Forced - After you discover clues here: Factory Workers take notice.',
    textZh: '强制 - 你在此处发现线索后：引起工厂工人的警觉。',
  }),
  makeCard({
    code: '13040', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Factory Floor', nameZh: '工厂车间', subname: 'East (Day)', subnameZh: '东侧 · 白昼',
    traits: ['Warehouse', 'Day'],
    text: 'Forced - After you discover clues here: Factory Workers take notice.',
    textZh: '强制 - 你在此处发现线索后：引起工厂工人的警觉。',
  }),
  makeCard({
    code: '13041', type: 'location', encounterCode: 'new_horizons', shroud: 4, clues: 1, victory: 1,
    name: 'Manager\'s Office', nameZh: '经理办公室', subname: 'Day', subnameZh: '白昼',
    traits: ['Warehouse', 'Day'],
    text: 'Ledgers and shipping manifests reveal forged permits.',
    textZh: '办公桌上的账本与货运单据藏有伪造许可证的线索。',
  }),
  makeCard({
    code: '13042', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1,
    name: 'Loading Dock', nameZh: '装卸码头', subname: 'Day', subnameZh: '白昼',
    traits: ['Warehouse', 'Day'],
    text: '[action]: Resign. You slip out of the New Horizons facility.',
    textZh: '[action]：撤退。你从装卸区悄然撤离新地平线工厂。',
  }),
  makeCard({
    code: '13043', type: 'location', encounterCode: 'new_horizons', shroud: 4, clues: 1, victory: 1,
    name: 'Storage', nameZh: '冷库储藏室', subname: 'Day', subnameZh: '白昼',
    traits: ['Warehouse', 'Day'],
    text: 'Behind the hanging carcasses lies a concealed hatch leading underground.',
    textZh: '成排冷肉后方隐藏着通往地底的秘密活门。',
  }),
  makeCard({
    code: '13044', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Factory Floor', nameZh: '工厂车间', subname: 'West (Night)', subnameZh: '西侧 · 黑夜',
    traits: ['Warehouse', 'Night'],
    text: 'Forced - After you discover the last clue here: Draw 1 encounter card.',
    textZh: '强制 - 你在此处发现最后一个线索后：抽取 1 张遭遇卡。',
  }),
  makeCard({
    code: '13045', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Factory Floor', nameZh: '工厂车间', subname: 'East (Night)', subnameZh: '东侧 · 黑夜',
    traits: ['Warehouse', 'Night'],
    text: 'Forced - After you discover the last clue here: Draw 1 encounter card.',
    textZh: '强制 - 你在此处发现最后一个线索后：抽取 1 张遭遇卡。',
  }),
  makeCard({
    code: '13046', type: 'location', encounterCode: 'new_horizons', shroud: 4, clues: 1, victory: 1,
    name: 'Manager\'s Office', nameZh: '经理办公室', subname: 'Night', subnameZh: '黑夜',
    traits: ['Warehouse', 'Night'],
    text: 'The dark office holds Howard Wilkes\'s shipping permits.',
    textZh: '漆黑办公室的保险柜里锁着霍华德·威尔克斯的伪造许可文件。',
  }),
  makeCard({
    code: '13047', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1,
    name: 'Loading Dock', nameZh: '装卸码头', subname: 'Night', subnameZh: '黑夜',
    traits: ['Warehouse', 'Night'],
    text: '[action]: Resign. You retreat into the night.',
    textZh: '[action]：撤退。你趁着夜色撤离工厂。',
  }),
  makeCard({
    code: '13048', type: 'location', encounterCode: 'new_horizons', shroud: 4, clues: 1, victory: 1,
    name: 'Storage', nameZh: '冷库储藏室', subname: 'Night', subnameZh: '黑夜',
    traits: ['Warehouse', 'Night'],
    text: 'A draft of iron-scented air rises from beneath the floor.',
    textZh: '地板缝隙间涌出带着浓重血腥味的阴风。',
  }),
  makeCard({
    code: '13049', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Cavern Entrance', nameZh: '洞窟入口', subname: 'Shallow Tunnels', subnameZh: '浅层隧道',
    traits: ['Cave', 'Central'],
    text: 'Forced - After Cavern Entrance is revealed: Put the 3 Shallow Tunnels Side Chambers into play.',
    textZh: '强制 - 洞窟入口被揭示后：将 3 张浅层隧道侧室放置入场。',
  }),
  makeCard({
    code: '13050', type: 'location', encounterCode: 'new_horizons', shroud: 2, clues: 1,
    name: 'Cavern Entrance', nameZh: '洞窟入口', subname: 'Darkest Depths', subnameZh: '幽暗深窟',
    traits: ['Cave', 'Central'],
    text: '[action] Spend 1 [per_investigator] clues as a group: Put the 3 Darkest Depths Side Chambers into play.',
    textZh: '[action] 共同花费 1[per_investigator] 个线索：将 3 张幽暗深窟侧室放置入场。',
  }),
  makeCard({
    code: '13051', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1,
    name: 'Zburamoarte\'s Lair', nameZh: '兹布拉莫尔特之巢', backName: 'Descending Tunnel', backNameZh: '下行隧道',
    traits: ['Cave', 'Lair'],
    text: 'Forced - After Zburamoarte\'s Lair is revealed: Spawn the set-aside Zburamoarte here. [action] Spend 1 [per_investigator] clues as a group: Fight Zburamoarte with weakened defenses.',
    textZh: '强制 - 揭示兹布拉莫尔特之巢后：将放一边的兹布拉莫尔特生成于此。[action] 共同花费 1[per_investigator] 个线索：削弱兹布拉莫尔特并对其发动攻击。',
  }),
  makeCard({
    code: '13052', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1, victory: 2,
    name: 'Hidden Laboratory', nameZh: '隐秘实验室', subname: 'Shallow Tunnels', subnameZh: '浅层隧道',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave', 'Lab'],
    text: '[action] Group limit once per game: Test [intellect] (3) to place 1 clue on the current act and remember finding a sheet of arcane symbols.',
    textZh: '[action] 全场限一次：进行 [intellect](3) 检定，成功则在当前幕上放置 1 个线索并记住“调查员发现了一张奥术符号手稿”。',
  }),
  makeCard({
    code: '13053', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1, victory: 2,
    name: 'Locked Chamber', nameZh: '上锁密室', subname: 'Shallow Tunnels', subnameZh: '浅层隧道',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave'],
    text: '[action] Group limit once per game: Unlock the chamber to place 1 clue on the current act and remember finding forged permits.',
    textZh: '[action] 全场限一次：撬开密室锁具，在当前幕上放置 1 个线索并记住“调查员发现了伪造许可证”。',
  }),
  makeCard({
    code: '13054', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1,
    name: 'Secret Chamber', nameZh: '秘道石室', subname: 'Shallow Tunnels', subnameZh: '浅层隧道',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave'],
    text: 'A concealed passage connects directly to Descending Tunnel.',
    textZh: '一条隐秘石阶直通下方的下行隧道。',
  }),
  makeCard({
    code: '13055', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1, victory: 2,
    name: 'Hidden Laboratory', nameZh: '隐秘实验室', subname: 'Darkest Depths', subnameZh: '幽暗深窟',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave', 'Lab'],
    text: '[action] Add 1 blood token to the chaos bag (group limit once per game): Place 1 clue on the current act and remember finding a sheet of arcane symbols.',
    textZh: '[action] 往混乱袋加入 1 枚血印记（全场限一次）：在当前幕上放置 1 个线索并记住“调查员发现了一张奥术符号手稿”。',
  }),
  makeCard({
    code: '13056', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1, victory: 2,
    name: 'Locked Chamber', nameZh: '上锁密室', subname: 'Darkest Depths', subnameZh: '幽暗深窟',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave'],
    text: '[action] Add 1 blood token to the chaos bag (group limit once per game): Place 1 clue on the current act and remember finding forged permits.',
    textZh: '[action] 往混乱袋加入 1 枚血印记（全场限一次）：在当前幕上放置 1 个线索并记住“调查员发现了伪造许可证”。',
  }),
  makeCard({
    code: '13057', type: 'location', encounterCode: 'new_horizons', shroud: 3, clues: 1,
    name: 'Secret Chamber', nameZh: '秘道石室', subname: 'Darkest Depths', subnameZh: '幽暗深窟',
    backName: 'Side Chamber', backNameZh: '洞窟侧室',
    traits: ['Cave'],
    text: 'A jagged chasm leads downward toward Zburamoarte\'s Lair.',
    textZh: '崎岖裂缝一路通向深处的兹布拉莫尔特之巢。',
  }),
  // Enemies 13058–13064
  makeCard({
    code: '13058', type: 'enemy', encounterCode: 'new_horizons', unique: true, victory: 2,
    name: 'Zburamoarte', nameZh: '兹布拉莫尔特', subname: 'Lethargic Beast', subnameZh: '蛰伏血兽',
    traits: ['Monster', 'Abomination', 'Elite'],
    fight: 4, health: 8, healthPerInvestigator: true, evade: 4, damage: 2, horror: 2,
    massive: true, predator: true, retaliate: true,
    text: 'Massive. Predator. Retaliate.',
    textZh: '庞大。捕食者。反击。',
  }),
  makeCard({
    code: '13059', type: 'enemy', encounterCode: 'new_horizons', unique: true, victory: 2,
    name: 'Zburamoarte', nameZh: '兹布拉莫尔特', subname: 'The Source of the Blight', subnameZh: '血疫之源',
    traits: ['Monster', 'Abomination', 'Elite'],
    fight: 4, health: 8, healthPerInvestigator: true, evade: 4, damage: 2, horror: 2,
    alert: true, massive: true, predator: true, retaliate: true,
    text: 'Alert. Massive. Predator. Retaliate.',
    textZh: '警戒。庞大。捕食者。反击。',
  }),
  makeCard({
    code: '13060', type: 'enemy', encounterCode: 'new_horizons', unique: true, victory: 2,
    name: 'Zburamoarte', nameZh: '兹布拉莫尔特', subname: 'Progenitor of Monsters', subnameZh: '群魔之祖',
    traits: ['Monster', 'Abomination', 'Elite'],
    fight: 5, health: 8, healthPerInvestigator: true, evade: 4, damage: 2, horror: 2,
    alert: true, massive: true, predator: true, retaliate: true,
    text: 'Alert. Massive. Predator. Retaliate.',
    textZh: '警戒。庞大。捕食者。反击。',
  }),
  makeCard({
    code: '13061', type: 'enemy', encounterCode: 'new_horizons', unique: true, victory: 2,
    name: 'Javier Rivera', nameZh: '哈维尔·里维拉', subname: 'New Horizons Manager', subnameZh: '新地平线厂长',
    traits: ['Humanoid', 'Civilian', 'Elite'],
    fight: 4, health: 3, healthPerInvestigator: true, evade: 4, damage: 2, horror: 0,
    hunter: true,
    text: 'Doomed. Hunter.',
    textZh: '注定毁灭。猎手。',
  }),
  makeCard({
    code: '13062', type: 'enemy', encounterCode: 'new_horizons', unique: true, victory: 2,
    name: 'Night Watchman', nameZh: '夜班守卫', subname: 'Bloodthirsty Butcher', subnameZh: '嗜血屠夫',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 3, damage: 2, horror: 1,
    hunter: true, predator: true, retaliate: true,
    text: 'Hunter. Predator. Retaliate.',
    textZh: '猎手。捕食者。反击。',
  }),
  makeCard({
    code: '13063', type: 'enemy', encounterCode: 'new_horizons', quantity: 4,
    name: 'Factory Worker', nameZh: '工厂工人',
    traits: ['Humanoid', 'Civilian'],
    fight: 1, health: 1, evade: 1, damage: 1, horror: 0,
    text: 'Doomed. Patrol (location without Elite enemy).',
    textZh: '注定毁灭。巡逻（不含[[精英]]敌人的地点）。',
  }),
  makeCard({
    code: '13064', type: 'enemy', encounterCode: 'new_horizons', quantity: 4,
    name: 'Blighted Worker', nameZh: '疫化苦工',
    traits: ['Humanoid', 'Monster'],
    fight: 3, health: 1, evade: 2, damage: 1, horror: 0,
    hunter: true,
    text: 'Hunter.',
    textZh: '猎手。',
  }),
  // Treachery 13065
  makeCard({
    code: '13065', type: 'treachery', encounterCode: 'new_horizons', quantity: 4,
    name: 'Echoing in Darkness', nameZh: '黑暗回响',
    traits: ['Terror'],
    text: 'Revelation - Test [willpower] (3). If you fail, take 1 horror and seal 1 blood token on your investigator if able.',
    textZh: '显现 - 进行 [willpower](3) 检定。若失败，受到 1 点恐惧，若可能则将 1 枚血印记封印在你的调查员卡上。',
  }),
  // Player Story Assets 13066–13067
  makeCard({
    code: '13066', type: 'asset', encounterCode: 'new_horizons',
    name: 'Sanguine Song', nameZh: '猩红之歌',
    traits: ['Spell'], cost: 3, slot: 'Arcane', slots: ['Arcane'],
    uses: 4, usesType: 'charges', icons: { intellect: 2 },
    text: 'Uses (4 charges). [action]: Investigate. You get +3 [intellect] for this investigation. You may spend 1 charge to reveal an additional chaos token. If a blood token is revealed, discover 1 additional clue.',
    textZh: '使用（4 充能）。[action]：调查。本次调查中你得到 +3 [intellect]。你可花费 1 充能以额外揭示 1 枚混乱标记。若揭示了血印记，则额外发现 1 个线索。',
  }),
  makeCard({
    code: '13067', type: 'asset', encounterCode: 'new_horizons',
    name: 'Forged Permit', nameZh: '伪造许可证',
    traits: ['Item', 'Evidence', 'Illicit'], cost: 1, slots: [],
    icons: { wild: 2 },
    text: '[free] Discard Forged Permit: Put an Item asset from your hand into play at no cost, and you may immediately activate an action ability on it ignoring its action cost.',
    textZh: '[free] 弃掉伪造许可证：免费将你手牌中的 1 张[[道具]]支援放置入场，并可立即发动其上的 1 个行动能力（忽略行动费用）。',
  }),

  // =========================================================================
  // 第三章：血钱（Blood Money · 13068–13093b）
  // =========================================================================
  makeCard({
    code: '13068', type: 'scenario', encounterCode: 'blood_money', doubleSided: true,
    name: 'Blood Money', nameZh: '血钱',
    text: 'Easy / Standard: [skull] -X (X is 1 + sealed blood on you). [cultist] -2; if you fail attacking/evading a Monster, add 1 blood token. [tablet] -3; if you fail with sealed blood, place 1 clue on your location. [elder_thing] -4; if you fail, ready nearest exhausted Monster.',
    textZh: '简单/标准：[skull] -X（X 为你封印的血印记数 +1）。[cultist] -2；若攻击或躲避[[怪物]]失败，往混乱袋加入 1 枚血印记。[tablet] -3；若失败且封印有血印记，将 1 个线索放到你所在地点。[elder_thing] -4；若失败，重整最近的已横置[[怪物]]敌人。',
    backText: 'Hard / Expert: [skull] -X (X is 2 + sealed blood on you). [cultist] -3; if revealed attacking/evading a Monster, add 1 blood token. [tablet] -4; if you fail with sealed blood, place 1 clue on your location. [elder_thing] -5; if you fail, ready nearest exhausted Monster.',
    backTextZh: '困难/专家：[skull] -X（X 为你封印的血印记数 +2）。[cultist] -3；若在攻击或躲避[[怪物]]时揭示，检定后往混乱袋加入 1 枚血印记。[tablet] -4；若失败且封印有血印记，将 1 个线索放到你所在地点。[elder_thing] -5；若失败，重整最近的已横置[[怪物]]敌人。',
  }),
  // Agendas 13069–13072
  makeCard({
    code: '13069', type: 'agenda', encounterCode: 'blood_money', stage: 1, doom: 5,
    name: 'Party Without a Host', nameZh: '缺席主人的晚宴',
    text: 'Each Ally, Civilian, and Cultist gains Victory 0.',
    textZh: '每张[[盟友]]、[[平民]]与[[异教徒]]卡牌获得胜利 0。',
    backText: 'Spawn set-aside Julia Stern (or Spawn of Zburamoarte) at Dining Hall, place 1 (or 2 on Hard/Expert) Civilian into the victory display, spawn 1 Civilian per investigator, and advance to Agenda 2.',
    backTextZh: '在宴会厅生成放一边的朱莉娅·斯特恩（若不在则生成兹布拉莫尔特之裔），将 1 名（困难/专家为 2 名）[[平民]]放入胜利区，生成每名调查员 1 名平民，推进至密谋 2。',
  }),
  makeCard({
    code: '13070', type: 'agenda', encounterCode: 'blood_money', stage: 2, doom: 2,
    name: 'Feeding Frenzy (v. I)', nameZh: '嗜血狂宴（版本 I）',
    text: 'Each Ally, Civilian, and Cultist gains Victory 0.',
    textZh: '每张[[盟友]]、[[平民]]与[[异教徒]]卡牌获得胜利 0。',
    backText: 'Spawn set-aside Children of Blood exhausted equal to partygoers in the victory display (adding blood tokens for any excess), shuffle remaining into the encounter deck, and advance to Agenda 3.',
    backTextZh: '按胜利区中宾客数量生成等量放一边的血之子（已横置，溢出数量转为血印记加入混乱袋），将其余洗入遭遇牌库并推进至密谋 3。',
  }),
  makeCard({
    code: '13071', type: 'agenda', encounterCode: 'blood_money', stage: 2, doom: 3,
    name: 'Feeding Frenzy (v. II)', nameZh: '嗜血狂宴（版本 II）',
    text: 'Each Ally, Civilian, and Cultist gains Victory 0.',
    textZh: '每张[[盟友]]、[[平民]]与[[异教徒]]卡牌获得胜利 0。',
    backText: 'Spawn set-aside Children of Blood exhausted equal to partygoers in the victory display, shuffle remaining into the encounter deck, and advance to Agenda 3.',
    backTextZh: '按胜利区中宾客数量生成等量放一边的血之子（已横置），将其余洗入遭遇牌库并推进至密谋 3。',
  }),
  makeCard({
    code: '13072', type: 'agenda', encounterCode: 'blood_money', stage: 3, doom: 8,
    name: 'Under a Blood Moon', nameZh: '血月之下',
    text: 'Forced - After a Predator enemy defeats a Civilian or Cultist: Remove it from the game and spawn a Monster from the encounter deck exhausted.',
    textZh: '强制 - 带有捕食者关键字的敌人击败[[平民]]或[[异教徒]]后：将被击败敌人移出游戏，并从遭遇牌库生成 1 名[[怪物]]（已横置）。',
    backText: 'Each uneliminated investigator is defeated.',
    backTextZh: '所有尚未出局的调查员立即被击败。',
  }),
  // Acts 13073–13075
  makeCard({
    code: '13073', type: 'act', encounterCode: 'blood_money', stage: 1,
    name: 'Deal or No Deal', nameZh: '交易与否',
    text: '[free] Spend 1 clue or 2 resources: Parley a ready Suspicious Guest at your location (Codex A). Objective - When the round ends, if Priscilla Thomas is not in play, advance.',
    textZh: '[free] 花费 1 个线索或 2 个资源：与你所在地点一名准备状态的可疑宾客谈判（法典 A）。目标 - 一轮结束时，若普里西拉·托马斯不在场上，推进。',
    backText: 'Put Master Bedroom (and Balcony if set aside) into play, replenish clues on non-victory revealed locations, shuffle set-aside Cultists and Sanguine Rebirth into the encounter deck, release tokens sealed on enemies, and advance to Act 2.',
    backTextZh: '将主卧室（及放一边的阳台）放置入场，为非胜利区地点补充线索，将放一边的异教徒与猩红重生洗入遭遇牌库，释放敌人上封印的混乱标记，并推进至幕 2。',
  }),
  makeCard({
    code: '13074', type: 'act', encounterCode: 'blood_money', stage: 2,
    name: 'Where Is Wilkes?', nameZh: '威尔克斯何在？',
    text: 'Objective - After any investigator enters Master Bedroom, advance.',
    textZh: '目标 - 当任意调查员进入主卧室后，推进。',
    backText: 'Spawn Howard Wilkes at Master Bedroom (exhausted if Zburamoarte was defeated; otherwise he attacks investigators there), flip Foyer to Bloody Night (13076b), advance Agenda 1 if still active, and advance to Act 3.',
    backTextZh: '在主卧室生成霍华德·威尔克斯（若已击败兹布拉莫尔特则其已横置，否则立即攻击当地调查员），将门厅翻面为“血夜”（13076b），若仍处于密谋 1 则立即推进密谋，并推进至幕 3。',
  }),
  makeCard({
    code: '13075', type: 'act', encounterCode: 'blood_money', stage: 3,
    name: 'Bloodbath', nameZh: '血腥屠场',
    text: '[action]: Parley. Test [willpower] or [intellect] (4) (or spend 1 [per_investigator] clues to auto-succeed) to escort Civilians at your location to a connecting location. Objective - Defeat Howard Wilkes (R1) or all resign (R2).',
    textZh: '[action]：谈判。进行 [willpower] 或 [intellect](4) 检定（或花费 1[per_investigator] 线索自动成功），掩护同地点的[[平民]]移动至连接地点。目标 - 击败霍华德·威尔克斯（结局 1）或全员撤退（结局 2）。',
    backText: 'If Howard Wilkes was defeated, proceed to Resolution 1. Otherwise, proceed to Resolution 2.',
    backTextZh: '若霍华德·威尔克斯被击败，进入结局 1；否则进入结局 2。',
  }),
  // Locations 13076, 13076b, 13077–13082
  makeCard({
    code: '13076', type: 'location', encounterCode: 'blood_money', shroud: 2, clues: 0, cluesFixed: 0,
    doubleSided: true, linkedCardCode: '13076b',
    name: 'Foyer', nameZh: '门厅', subname: 'Boring Party', subnameZh: '沉闷晚宴',
    traits: ['Hall'],
    text: '[action]: Place 1 clue on each revealed non-victory location below its clue value. [action]: Resign.',
    textZh: '[action]：为每个线索未满的已揭示非胜利区地点补充 1 个线索。[action]：撤退。',
  }),
  makeCard({
    code: '13076b', type: 'location', encounterCode: 'blood_money', shroud: 2, clues: 0, cluesFixed: 0,
    doubleSided: true, linkedCardCode: '13076',
    name: 'Foyer', nameZh: '门厅', subname: 'Bloody Night', subnameZh: '血夜',
    traits: ['Hall'],
    text: '[action]: Rescue a Civilian at Foyer (place them beneath the scenario reference card for bonus XP). [action]: Resign.',
    textZh: '[action]：护送门厅的一名[[平民]]脱险（将其置于剧本参考卡下方以获得额外经验）。[action]：撤退。',
  }),
  makeCard({
    code: '13077', type: 'location', encounterCode: 'blood_money', shroud: 3, clues: 1,
    name: 'Dining Hall', nameZh: '宴会厅',
    traits: ['Hall'],
    text: 'Crystal chandeliers illuminate Priscilla Thomas and the whispering party guests.',
    textZh: '水晶吊灯映照着普里西拉·托马斯与低声私语的宾客。',
  }),
  makeCard({
    code: '13078', type: 'location', encounterCode: 'blood_money', shroud: 3, clues: 1,
    name: 'Study', nameZh: '书房',
    traits: [],
    text: 'Shelves of financial ledgers and occult volumes line the walls.',
    textZh: '满墙书架并排陈列着财务账簿与神秘学典籍。',
  }),
  makeCard({
    code: '13079', type: 'location', encounterCode: 'blood_money', shroud: 4, clues: 2, victory: 1,
    name: 'Master Bedroom', nameZh: '主卧室',
    traits: ['Lair'],
    text: 'The private sanctum of Howard Wilkes reeks of copper and stale incense.',
    textZh: '霍华德·威尔克斯的私人卧室弥漫着铁锈血腥与陈旧焚香。',
  }),
  makeCard({
    code: '13080', type: 'location', encounterCode: 'blood_money', shroud: 4, clues: 1, victory: 1,
    name: 'Kitchen', nameZh: '厨房',
    traits: [],
    text: 'Forced - After discovering the last clue here: Uncover the tainted meat supply.',
    textZh: '强制 - 发现此处最后一个线索后：揭穿宴会菜肴中暗藏的腐化肉源。',
  }),
  makeCard({
    code: '13081', type: 'location', encounterCode: 'blood_money', shroud: 4, clues: 1, victory: 1,
    name: 'Office', nameZh: '办公间',
    traits: [],
    text: '[reaction] When you would discover clues here: Instead, gain 2 resources per clue.',
    textZh: '[reaction] 当你将在此处发现线索时：改为每应发现 1 个线索获得 2 个资源。',
  }),
  makeCard({
    code: '13082', type: 'location', encounterCode: 'blood_money', shroud: 1, clues: 0, cluesFixed: 0, victory: 1,
    name: 'Balcony', nameZh: '阳台',
    traits: [],
    text: '[action]: Push a Humanoid enemy here over the railing to deal 2 damage to it.',
    textZh: '[action]：将此处一名[[类人]]敌人推向栏杆，对其造成 2 点伤害。',
  }),
  // Enemies 13083–13091
  makeCard({
    code: '13083', type: 'enemy', encounterCode: 'blood_money', unique: true,
    name: 'Priscilla Thomas', nameZh: '普里西拉·托马斯', subname: 'Skeptical Business Partner', subnameZh: '心存疑虑的商界伙伴',
    traits: ['Humanoid', 'Civilian', 'Elite'],
    fight: 1, health: 3, evade: 2, damage: 1, horror: 0,
    aloof: true, elusive: true,
    text: 'Aloof. Doomed. Elusive. [action]: Parley (Codex B). Convince Priscilla with 4 horror tokens to make her leave the party.',
    textZh: '冷漠。注定毁灭。飘忽。[action]：谈判（法典 B）。通过说服在其上累积 4 点恐惧即可劝离她。',
  }),
  makeCard({
    code: '13084', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Howard Wilkes', nameZh: '霍华德·威尔克斯', subname: 'First Child of Zburamoarte', subnameZh: '兹布拉莫尔特初裔',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 4, healthPerInvestigator: true, evade: 3, damage: 2, horror: 1,
    hunter: true, predator: true,
    text: 'Hunter. Predator.',
    textZh: '猎手。捕食者。',
  }),
  makeCard({
    code: '13085', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Howard Wilkes', nameZh: '霍华德·威尔克斯', subname: 'Too Far Gone', subnameZh: '彻底堕落',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 3, damage: 2, horror: 2,
    hunter: true, predator: true, retaliate: true,
    text: 'Hunter. Predator. Retaliate.',
    textZh: '猎手。捕食者。反击。',
  }),
  makeCard({
    code: '13086', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Howard Wilkes', nameZh: '霍华德·威尔克斯', subname: 'Ultimate Predator', subnameZh: '终极捕食者',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 4, damage: 2, horror: 2,
    hunter: true, predator: true, retaliate: true,
    text: 'Hunter. Predator. Retaliate.',
    textZh: '猎手。捕食者。反击。',
  }),
  makeCard({
    code: '13087', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'First Victim of New Horizons', subnameZh: '新地平线首位受害者',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 4, healthPerInvestigator: true, evade: 4, damage: 1, horror: 1,
    elusive: true, hunter: true,
    text: 'Elusive. Hunter.',
    textZh: '飘忽。猎手。',
  }),
  makeCard({
    code: '13088', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'Out for Blood', subnameZh: '嗜血复仇',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 4, damage: 2, horror: 1,
    alert: true, elusive: true, hunter: true,
    text: 'Alert. Elusive. Hunter.',
    textZh: '警戒。飘忽。猎手。',
  }),
  makeCard({
    code: '13089', type: 'enemy', encounterCode: 'blood_money', unique: true, victory: 2,
    name: 'Julia Stern', nameZh: '朱莉娅·斯特恩', subname: 'Child of Vengeance', subnameZh: '复仇血子',
    traits: ['Humanoid', 'Monster', 'Elite'],
    fight: 4, health: 6, healthPerInvestigator: true, evade: 4, damage: 2, horror: 1,
    alert: true, elusive: true, hunter: true, predator: true,
    text: 'Alert. Elusive. Hunter. Predator.',
    textZh: '警戒。飘忽。猎手。捕食者。',
  }),
  makeCard({
    code: '13090', type: 'enemy', encounterCode: 'blood_money', quantity: 6,
    name: 'Suspicious Guest', nameZh: '可疑宾客',
    traits: ['Humanoid', 'Civilian'],
    fight: 1, health: 1, evade: 1, damage: 1, horror: 0,
    aloof: true,
    text: 'Aloof. Doomed. Parley via Act 1 (Codex A) or rescue at Foyer (Bloody Night).',
    textZh: '冷漠。注定毁灭。可通过幕 1 谈判（法典 A）或在血夜门厅护送脱险。',
  }),
  makeCard({
    code: '13091', type: 'enemy', encounterCode: 'blood_money', quantity: 3,
    name: 'Child of Blood', nameZh: '血之子',
    traits: ['Humanoid', 'Monster'],
    fight: 3, health: 2, evade: 3, damage: 1, horror: 1,
    hunter: true,
    text: 'Hunter.',
    textZh: '猎手。',
  }),
  // Treachery 13092
  makeCard({
    code: '13092', type: 'treachery', encounterCode: 'blood_money', quantity: 2,
    name: 'Sanguine Rebirth', nameZh: '猩红重生',
    traits: ['Scheme'],
    text: 'Revelation - Add 1 blood token to the chaos bag and ready the nearest Monster enemy.',
    textZh: '显现 - 往混乱袋加入 1 枚血印记，并重整距离最近的[[怪物]]敌人。',
  }),
  // Campaign Reward Story Asset 13093a / 13093b
  makeCard({
    code: '13093a', type: 'asset', encounterCode: 'blood_money', unique: true, permanent: true,
    doubleSided: true, linkedCardCode: '13093b',
    name: 'Chosen of Zburamoarte', nameZh: '兹布拉莫尔特之选', subname: 'Fighting the Hunger', subnameZh: '抗拒饥渴',
    traits: ['Condition', 'Blight', 'Reward'], cost: null, slots: [],
    text: 'Permanent. Forced - When the game begins: Add up to 5 blood tokens to the chaos bag. When a blood token is revealed during your skill test, seal it here and flip Chosen of Zburamoarte to Compelled to Feed.',
    textZh: '永久。强制 - 游戏开始时：往混乱袋加入至多 5 枚血印记（总数不超过 12）。当你的技能检定揭示血印记时，将其封印于本卡上并将本卡翻面为“嗜血驱使”。',
  }),
  makeCard({
    code: '13093b', type: 'asset', encounterCode: 'blood_money', unique: true, permanent: true,
    doubleSided: true, linkedCardCode: '13093a',
    name: 'Chosen of Zburamoarte', nameZh: '兹布拉莫尔特之选', subname: 'Compelled to Feed', subnameZh: '嗜血驱使',
    traits: ['Condition', 'Blight', 'Reward'], cost: null, slots: [],
    text: 'Permanent. You get +1 [combat] and +1 [agility]. [free] Exhaust Chosen of Zburamoarte and release 1 blood token sealed here: Deal 1 damage to an enemy at your location and heal 1 damage from yourself. If no blood tokens remain sealed here, flip this card.',
    textZh: '永久。你得到 +1 [combat] 与 +1 [agility]。[free] 横置本卡并释放其上封印的 1 枚血印记：对你所在地点一名敌人造成 1 点伤害并治疗自身 1 点伤害。若本卡上不再封印血印记，将本卡翻面。',
  }),

  // =========================================================================
  // 共享遭遇组与幕间/故事卡（13094–13119）
  // =========================================================================
  // Afflicted (13094–13096)
  makeCard({
    code: '13094', type: 'treachery', encounterCode: 'afflicted', quantity: 2,
    name: 'Frenzied Hunger', nameZh: '狂乱饥渴',
    traits: ['Curse'],
    text: 'Revelation - Test [willpower] (3). If you fail, take 1 damage and 1 horror (plus 1 horror if you have sealed blood).',
    textZh: '显现 - 进行 [willpower](3) 检定。若失败，受到 1 点伤害与 1 点恐惧（若你封印有血印记则额外受到 1 点恐惧）。',
  }),
  makeCard({
    code: '13095', type: 'treachery', encounterCode: 'afflicted', quantity: 3,
    name: 'Torturous Transformation', nameZh: '剧痛异变',
    traits: ['Power', 'Blight'],
    text: 'Revelation - Test [combat] (3). For each point you fail by, take 1 damage or seal 1 blood token on your investigator.',
    textZh: '显现 - 进行 [combat](3) 检定。你每差 1 点失败，受到 1 点伤害或在调查员卡上封印 1 枚血印记。',
  }),
  makeCard({
    code: '13096', type: 'treachery', encounterCode: 'afflicted', quantity: 2,
    name: 'Rotting Remains', nameZh: '腐烂遗骸',
    traits: ['Terror'],
    text: 'Revelation - Test [willpower] (3). For each point you fail by, take 1 horror.',
    textZh: '显现 - 进行 [willpower](3) 检定。你每差 1 点失败，受到 1 点恐惧。',
  }),
  // Agents of Zburamoarte (13097–13098)
  makeCard({
    code: '13097', type: 'enemy', encounterCode: 'agents_of_zburamoarte', quantity: 3, victory: 1,
    name: 'Spawn of Zburamoarte', nameZh: '兹布拉莫尔特之裔',
    traits: ['Humanoid', 'Monster'],
    fight: 4, health: 5, evade: 3, damage: 2, horror: 1,
    hunter: true, predator: true,
    text: 'Hunter. Predator.',
    textZh: '猎手。捕食者。',
  }),
  makeCard({
    code: '13098', type: 'treachery', encounterCode: 'agents_of_zburamoarte', quantity: 2,
    name: 'Unnatural Strength', nameZh: '非人蛮力',
    traits: ['Power'],
    text: 'Revelation - Ready the nearest Monster enemy and move it toward you; if no Monster is in play, surge.',
    textZh: '显现 - 重整距离最近的[[怪物]]敌人并令其朝你移动；若场上没有[[怪物]]敌人，则获得涌动。',
  }),
  // Blood Blight (13099–13100)
  makeCard({
    code: '13099', type: 'treachery', encounterCode: 'blood_blight', quantity: 2,
    name: 'Blighted Blood', nameZh: '腐化血脉',
    traits: ['Curse', 'Blight'],
    text: 'Revelation - Seal 1 blood token from the chaos bag on your investigator, or add 1 blood token to the chaos bag and take 1 damage.',
    textZh: '显现 - 将混乱袋中 1 枚血印记封印在你的调查员卡上；若无法执行，则往混乱袋加入 1 枚血印记并受到 1 点伤害。',
  }),
  makeCard({
    code: '13100', type: 'treachery', encounterCode: 'blood_blight', quantity: 3,
    name: 'Grisly Compulsion', nameZh: '狰狞冲动',
    traits: ['Power'],
    text: 'Revelation - Test [willpower] (2 + number of blood tokens sealed on you). If you fail, take 2 horror.',
    textZh: '显现 - 进行 [willpower](2 + 你身上封印的血印记数) 检定。若失败，受到 2 点恐惧。',
  }),
  // Blood Moon (13101)
  makeCard({
    code: '13101', type: 'treachery', encounterCode: 'blood_moon', quantity: 3,
    name: 'Blood Moon', nameZh: '血月当空',
    traits: ['Omen'], peril: true,
    text: 'Peril. Revelation - Either add 1 blood token to the chaos bag or place 1 doom on the current agenda.',
    textZh: '险恶。显现 - 选择往混乱袋加入 1 枚血印记，或在当前密谋上放置 1 个毁灭。',
  }),
  // Bloodthirst (13102)
  makeCard({
    code: '13102', type: 'treachery', encounterCode: 'bloodthirst', quantity: 3,
    name: 'Bloodthirst', nameZh: '嗜血狂躁',
    traits: ['Madness'],
    text: 'Revelation - Test [willpower] (3). If you fail, deal 1 damage to an investigator or Ally at your location.',
    textZh: '显现 - 进行 [willpower](3) 检定。若失败，对你所在地点的一名调查员或[[盟友]]造成 1 点伤害。',
  }),
  // Children of Blood (13103–13104)
  makeCard({
    code: '13103', type: 'enemy', encounterCode: 'children_of_blood', quantity: 3,
    name: 'Child of Blood', nameZh: '血之子',
    traits: ['Humanoid', 'Monster'],
    fight: 3, health: 2, evade: 3, damage: 1, horror: 1,
    hunter: true,
    text: 'Hunter.',
    textZh: '猎手。',
  }),
  makeCard({
    code: '13104', type: 'treachery', encounterCode: 'children_of_blood', quantity: 2,
    name: 'Grasping Hands', nameZh: '暗影抓握',
    traits: ['Hazard'],
    text: 'Revelation - Test [agility] (3). For each point you fail by, take 1 damage.',
    textZh: '显现 - 进行 [agility](3) 检定。你每差 1 点失败，受到 1 点伤害。',
  }),
  // Friends in Low Places (13105)
  makeCard({
    code: '13105', type: 'asset', encounterCode: 'friends_in_low_places', unique: true,
    name: 'Charlie Kane', nameZh: '查理·凯恩', subname: 'Knows a Guy', subnameZh: '门路广博',
    traits: ['Ally', 'Patron'], cost: 3, slot: 'Ally', slots: ['Ally'],
    health: 2, sanity: 2, icons: { agility: 2 },
    text: 'You have 2 additional Ally slots. [reaction] After Charlie Kane enters play: Play an Ally asset from your hand, reducing its cost by 2.',
    textZh: '你获得 2 个额外盟友槽位。[reaction] 查理·凯恩入场后：从手牌打出 1 张[[盟友]]支援，其费用减少 2。',
  }),
  // Hunted (13106–13107)
  makeCard({
    code: '13106', type: 'treachery', encounterCode: 'hunted', quantity: 2,
    name: 'Of the Night', nameZh: '夜之猎影',
    traits: ['Terror'],
    text: 'Revelation - Test [agility] (3). If you fail, the nearest Monster enemy moves toward you.',
    textZh: '显现 - 进行 [agility](3) 检定。若失败，距离最近的[[怪物]]敌人朝你移动。',
  }),
  makeCard({
    code: '13107', type: 'treachery', encounterCode: 'hunted', quantity: 2,
    name: 'Nowhere to Hide', nameZh: '无处遁形',
    traits: ['Terror'],
    text: 'Revelation - Test [intellect] (3). If you fail, lose 1 action or take 1 horror.',
    textZh: '显现 - 进行 [intellect](3) 检定。若失败，失去 1 个行动或受到 1 点恐惧。',
  }),
  // Misinformation (13108)
  makeCard({
    code: '13108', type: 'treachery', encounterCode: 'misinformation', quantity: 3,
    name: 'Misinformation', nameZh: '误导情报',
    traits: ['Scheme'],
    text: 'Revelation - Test [intellect] (3). If you fail, place 1 of your clues on your location.',
    textZh: '显现 - 进行 [intellect](3) 检定。若失败，将你的 1 个线索放置到你所在地点。',
  }),
  // Mongrels (13109)
  makeCard({
    code: '13109', type: 'enemy', encounterCode: 'mongrels', quantity: 3,
    name: 'Blood-Crazed Mongrel', nameZh: '嗜血狂犬',
    traits: ['Creature', 'Monster'],
    fight: 3, health: 3, evade: 3, damage: 2, horror: 0,
    hunter: true,
    text: 'Hunter.',
    textZh: '猎手。',
  }),
  // Preyed Upon (13110–13111)
  makeCard({
    code: '13110', type: 'enemy', encounterCode: 'preyed_upon', quantity: 3,
    name: 'Night Feeder', nameZh: '暗夜食血者',
    traits: ['Humanoid', 'Monster'],
    fight: 3, health: 4, evade: 3, damage: 1, horror: 1,
    elusive: true, hunter: true,
    text: 'Elusive. Hunter.',
    textZh: '飘忽。猎手。',
  }),
  makeCard({
    code: '13111', type: 'treachery', encounterCode: 'preyed_upon', quantity: 2,
    name: 'Feeding Grounds', nameZh: '猎食场',
    traits: ['Hazard'],
    text: 'Revelation - Test [agility] (3). If you fail, take 1 damage and add 1 blood token to the chaos bag.',
    textZh: '显现 - 进行 [agility](3) 检定。若失败，受到 1 点伤害并往混乱袋加入 1 枚血印记。',
  }),
  // Sanguine Secrets (13112–13114)
  makeCard({
    code: '13112', type: 'enemy', encounterCode: 'sanguine_secrets', quantity: 3,
    name: 'Sanguine Cultist', nameZh: '猩红教徒',
    traits: ['Humanoid', 'Cultist'],
    fight: 3, health: 1, evade: 3, damage: 1, horror: 0,
    text: 'Forced - When Sanguine Cultist enters play: Add 1 blood token to the chaos bag.',
    textZh: '强制 - 猩红教徒入场时：往混乱袋加入 1 枚血印记。',
  }),
  makeCard({
    code: '13113', type: 'enemy', encounterCode: 'sanguine_secrets', quantity: 1,
    name: 'Blood-Crazed Zealot', nameZh: '血狂狂热者',
    traits: ['Humanoid', 'Cultist'],
    fight: 4, health: 2, evade: 3, damage: 1, horror: 0,
    text: 'Forced - When Blood-Crazed Zealot enters play: Place 1 doom on him.',
    textZh: '强制 - 血狂狂热者入场时：在其上放置 1 个毁灭。',
  }),
  makeCard({
    code: '13114', type: 'treachery', encounterCode: 'sanguine_secrets', quantity: 2,
    name: 'Morbid Rituals', nameZh: '病态仪式',
    traits: ['Hex'],
    text: 'Revelation - Test [willpower] (3). If you fail, add 1 blood token to the chaos bag and take 1 horror.',
    textZh: '显现 - 进行 [willpower](3) 检定。若失败，往混乱袋加入 1 枚血印记并受到 1 点恐惧。',
  }),
  // Stalked (13115–13116)
  makeCard({
    code: '13115', type: 'treachery', encounterCode: 'stalked', quantity: 2,
    name: 'In the Shadows', nameZh: '潜藏阴影',
    traits: ['Scheme'],
    text: 'Revelation - Test [intellect] (3). If you fail, discard 1 random card from your hand.',
    textZh: '显现 - 进行 [intellect](3) 检定。若失败，随机弃掉你手牌中的 1 张牌。',
  }),
  makeCard({
    code: '13116', type: 'treachery', encounterCode: 'stalked', quantity: 3,
    name: 'Voices in the Night', nameZh: '夜半低语',
    traits: ['Terror'],
    text: 'Revelation - Test [willpower] (3). If you fail, take 1 horror for each blood token sealed on you (minimum 1).',
    textZh: '显现 - 进行 [willpower](3) 检定。若失败，你身上每封印 1 枚血印记便受到 1 点恐惧（至少 1 点）。',
  }),
  // Vermin (13117)
  makeCard({
    code: '13117', type: 'enemy', encounterCode: 'vermin', quantity: 3,
    name: 'Blood-Crazed Vermin', nameZh: '血狂鼠群',
    traits: ['Creature', 'Blight'],
    fight: 2, health: 1, evade: 3, damage: 1, horror: 0,
    hunter: true,
    text: 'Hunter.',
    textZh: '猎手。',
  }),
  // Infected Campaign Weakness (13118)
  makeCard({
    code: '13118', type: 'treachery', subtype: 'weakness', encounterCode: 'infected',
    quantity: 4, deckLimit: 1, permanent: true,
    name: 'The Blood Blight', nameZh: '血疫',
    traits: ['Curse', 'Blight'],
    text: 'Permanent. Weakness. Revelation - Put The Blood Blight into play in your threat area. Forced - When the round ends: Seal 1 blood token from the chaos bag on your investigator (max 3). [action]: Choose 1–3 blood tokens sealed on you, deal that much damage to an investigator at your location, and release them (if 3, remove 1 blood token from the chaos bag).',
    textZh: '永久。弱点。显现 - 将血疫放置入场并置于你的威胁区域。强制 - 一轮结束时：将混乱袋中 1 枚血印记封印在你的调查员卡上（最多 3 枚）。[action]：选择你身上封印的 1–3 枚血印记，对你所在地点一名调查员造成等量伤害并释放这些标记（若释放 3 枚，再从混乱袋移除 1 枚血印记）。',
  }),
  // Blood Token Reference Story Card (13119)
  makeCard({
    code: '13119', type: 'story', encounterCode: 'children_of_blood',
    name: 'Blood Token', nameZh: '血印记',
    traits: [],
    text: 'First blood token revealed in a skill test: -1. Reveal another token. If this test fails, seal 1 blood token revealed during this test on the performing investigator (max 3 per investigator, max 12 total). Each additional blood token: -1. Reveal another token.',
    textZh: '技能检定中揭示的第 1 枚血印记：-1，额外揭示 1 枚标记；若本次检定失败，将本次揭示的 1 枚血印记封印在执行检定的调查员卡上（每人最多封印 3 枚，全局最多 12 枚）。之后每多揭示 1 枚血印记：-1，额外揭示 1 枚标记。',
  }),
]

export const COB_CARDS = Object.freeze(Object.fromEntries(RAW_CARDS.map(card => [card.code, card])))
export const COB_CARD_CODES = Object.freeze(RAW_CARDS.map(card => card.code).sort())
export const COB_ENCOUNTER_GROUPS = Object.freeze(
  [...new Set(RAW_CARDS.map(card => toCamel(card.encounterCode)))].sort(),
)
export const COB_CHAPTER_ENCOUNTER_GROUPS = Object.freeze(['riverOfBlood', 'newHorizons', 'bloodMoney'])
export const COB_SHARED_ENCOUNTER_GROUPS = Object.freeze(
  COB_ENCOUNTER_GROUPS.filter(group => !COB_CHAPTER_ENCOUNTER_GROUPS.includes(group)),
)
export const COB_PLAYER_STORY_ASSET_CODES = Object.freeze([
  '13029', '13030', '13066', '13067', '13093a', '13093b', '13105',
])
export const COB_WEAKNESS_CODE = '13118'
export const COB_BLOOD_TOKEN_STORY_CODE = '13119'

export function cobCard(code) {
  const card = COB_CARDS[String(code)]
  if (!card) throw new RangeError(`Unknown Children of Blood card: ${code}`)
  return card
}

export function cobPrinted(code) {
  const c = cobCard(code)
  return {
    code: c.code,
    originalCode: c.code,
    name: c.nameZh || c.name,
    nameZh: c.nameZh || c.name,
    nameEn: c.name,
    subname: c.subnameZh || c.subname || '',
    subnameZh: c.subnameZh || c.subname || '',
    subnameEn: c.subname || '',
    text: c.textZh || c.text || '',
    textZh: c.textZh || c.text || '',
    textEn: c.text || '',
    backText: c.backTextZh || c.backText || '',
    backTextZh: c.backTextZh || c.backText || '',
    backTextEn: c.backText || '',
    type: c.type,
    ...(c.subtype ? { subtype: c.subtype } : {}),
    encounterCode: c.encounterCode,
    traits: [...(c.traits || [])],
    traitsZh: [...(c.traitsZh || [])],
    ...(c.victory != null ? { victory: c.victory } : {}),
    ...(c.cost !== undefined ? { cost: c.cost } : {}),
    ...(c.slot ? { slot: c.slot, slotZh: SLOT_ZH[c.slot] || c.slot } : {}),
    ...(c.slots ? { slots: [...c.slots] } : {}),
    ...(c.icons ? { icons: { ...c.icons } } : {}),
    ...(c.health != null ? { health: c.health } : {}),
    ...(c.sanity != null ? { sanity: c.sanity } : {}),
    ...(c.uses != null ? { uses: c.uses } : {}),
    ...(c.usesType ? { usesType: c.usesType } : {}),
    ...(c.unique ? { unique: true } : {}),
    ...(c.permanent ? { permanent: true } : {}),
    ...(c.doubleSided ? { doubleSided: true } : {}),
    ...(c.linkedCardCode ? { linkedCardCode: c.linkedCardCode } : {}),
    ...(c.deckLimit != null ? { deckLimit: c.deckLimit } : {}),
  }
}

export function cobLocation(data) {
  const { id, code, cluesFixed, clues, victory, hasVictory, connections, ...rest } = data
  const c = cobCard(code)
  return {
    ...cobPrinted(code),
    id,
    shroud: c.shroud ?? 0,
    connections: [...(connections || [])],
    ...rest,
    ...(cluesFixed != null
      ? { cluesFixed }
      : (c.cluesFixed != null ? { cluesFixed: c.cluesFixed } : { cluesPerInvestigator: clues ?? c.clues ?? 0 })),
    ...(hasVictory ? { victory: victory ?? c.victory ?? 0 } : (c.victory != null ? { victory: c.victory } : {})),
    unrevealedName: c.backNameZh || c.backName || c.nameZh || c.name,
    unrevealedNameEn: c.backName || c.name,
  }
}

export function cobStage(code, extra = {}) {
  const c = cobCard(code)
  const { number, doom, ...rest } = extra
  return {
    ...cobPrinted(code),
    id: `${c.type}${code}`,
    type: c.type,
    stage: `${number ?? c.stage ?? 1}a`,
    reveal: { type: 'campaignRule' },
    ...rest,
    ...(c.type === 'agenda' ? { doomThreshold: doom ?? c.doom } : {}),
  }
}

export function cobEncounterDefinitions(codes, extraCards = {}) {
  const enemies = {}
  const treacheries = {}
  const storyAssets = {}
  for (const code of new Set(codes)) {
    const c = COB_CARDS[code] || extraCards[code]
    if (!c) throw new RangeError(`Unknown Children of Blood encounter definition: ${code}`)
    const base = COB_CARDS[code] ? cobPrinted(code) : {
      code, originalCode: code,
      name: c.nameZh || c.name, nameZh: c.nameZh || c.name, nameEn: c.name,
      subname: c.subnameZh || c.subname || '', subnameEn: c.subname || '',
      text: c.textZh || c.text || '', textEn: c.text || '',
      type: c.type, traits: [...(c.traits || [])],
      ...(c.victory != null ? { victory: c.victory } : {}),
    }
    if (c.type === 'enemy') {
      enemies[code] = {
        ...base,
        fight: c.fight ?? null,
        evade: c.evade ?? null,
        health: c.health ?? null,
        damage: c.damage || 0,
        horror: c.horror || 0,
        ...(c.healthPerInvestigator ? { healthPerInvestigator: c.health } : {}),
        ...(c.victory != null ? { victory: c.victory } : {}),
        ...(c.hunter ? { hunter: true } : {}),
        ...(c.aloof ? { aloof: true } : {}),
        ...(c.massive ? { massive: true } : {}),
        ...(c.retaliate ? { retaliate: true } : {}),
        ...(c.alert ? { alert: true } : {}),
        ...(c.elusive ? { elusive: true } : {}),
        ...(c.predator ? { predator: true } : {}),
        elite: (c.traits || []).includes('Elite'),
      }
    } else if (c.type === 'treachery') {
      treacheries[code] = {
        ...base,
        entryRevelation: true,
        surge: Boolean(c.surge) || /^Surge\./m.test(c.text || ''),
        peril: Boolean(c.peril) || /(?:^|\n|\. )Peril\./.test(c.text || ''),
      }
    } else if (c.type === 'story' || c.type === 'asset') {
      storyAssets[code] = {
        ...base,
        global: c.type === 'story',
      }
    }
  }
  return { enemies, treacheries, storyAssets }
}

const snake = value => String(value).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()

export function cobGroupDeck(groups, exclude = [], extraCards = {}) {
  const groupSet = new Set(groups.map(snake))
  const excluded = new Set(exclude)
  const deckTypes = new Set(['enemy', 'treachery'])
  const pool = [...Object.entries(COB_CARDS), ...Object.entries(extraCards)]
  const seen = new Set()
  const chosen = []
  for (const [code, card] of pool) {
    if (seen.has(code) || excluded.has(code)) continue
    seen.add(code)
    if (!groupSet.has(card.encounterCode)) continue
    if (!deckTypes.has(card.type)) continue
    if (card.subtype === 'weakness' || card.subtype === 'basicweakness') continue
    chosen.push([code, card])
  }
  return chosen
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([code, card]) => Array(Math.max(1, Number(card.quantity) || 1)).fill(code))
}

export function cobIdentitiesFor(scenarioData) {
  const identity = value => ({
    originalCode: value.originalCode || value.code,
    artCode: value.originalCode || value.code,
  })
  return Object.fromEntries(['locations', 'enemies', 'treacheries', 'storyAssets', 'acts', 'agendas']
    .map(category => [category, Object.fromEntries(Object.values(scenarioData[category] || {})
      .map(value => [value.id || value.code, identity(value)]))]))
}

export default COB_CARDS
