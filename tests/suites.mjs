// Arkham 回归分层清单。每一个 tests/*.test.mjs 都必须恰好落在一个 tier 里，
// 由 suite-manifest.test.mjs 守住，避免新增用例悄悄从快测里漏掉。
//
// 分层依据是 tier 级实测墙钟（Windows / node 22.23.1 / i9-13900K，2026-10-24 P0+P1 重测；
// 机器不同会有差异，日常以 `node tools/test-timings.mjs <tier>` 输出为准）：
//   fast   ≈ 25s   改规则、AI、卡牌逻辑时的日常回归（golden replay 按分组并行）
//   slow   ≈ 64s   整局模拟/长跑联机；最重的几个文件已拆分减量（见 SLOW_TESTS 注释）
//   assets ≈ 25s   生成器、媒体许可与资源完整性校验，要读 13MB 卡池与参考资源
//   all    ≈ 82s   所有文件同一个 node --test 池并行：墙钟 = 最慢单文件 + 排队，不是 tier 相加
//
// 逐文件秒数**不再写死在注释里**：引擎/内容变重后注释会迅速失真（P0 审计发现的 130.3s/71.7s
// 分别已偏离 3–4 倍）。需要逐文件耗时时跑：
//   node tools/test-timings.mjs <fast|slow|assets|all> [--top=N] [--json=out.json]
// 重新分层前请先跑它，别凭文件名的直觉。

export const FAST_TESTS = Object.freeze([
  'starter-batch-1.test.mjs',
  'return-player.test.mjs',
  'parallel-investigator.test.mjs',
  'batch-two-flow.test.mjs',
  'draft-mode.test.mjs',
  'enemy-attack-presentation.test.mjs',
  'card-audio.test.mjs',
  'tic-scenario-reference-moving.test.mjs',
  'tic-enemy-outcomes.test.mjs',
  'tic-enemy-flow.test.mjs',
  'tic-enemy-movement-review.test.mjs',
  'tic-enemy-movement.test.mjs',
  'tic-companions-setup.test.mjs',
  'tic-scenario-reference-printed.test.mjs',
  'tic-scenario-reference-final.test.mjs',
  'tic-scenario-combined-harm.test.mjs',
  'tic-scenario-reference.test.mjs',
  'tic-chapter-resolutions.test.mjs',
  'tic-interludes.test.mjs',
  'tic-scenario-atomic-spawn.test.mjs',
  'tic-scenario-key-cost.test.mjs',
  'tic-scenario-cost-followup.test.mjs',
  'tic-scenario-template-followup.test.mjs',
  'tic-scenario-spawn-followup.test.mjs',
  'tic-scenario-occurrences.test.mjs',
  'tic-scenario-zones-followup.test.mjs',
  'tic-scenarios-middle-setup.test.mjs',
  'tic-flashbacks.test.mjs',
  'tic-story-format.test.mjs',
  'story-format-p1.test.mjs',
  'tic-scenario-advanced-followup.test.mjs',
  'tic-scenario-primitives.test.mjs',
  'tic-scenario-extra-primitives.test.mjs',
  'tic-scenarios-early.test.mjs',
  'tic-scenarios-middle.test.mjs',
  'tic-scenarios-late.test.mjs',
  'tic-catching-up.test.mjs',
  'tic-hybrid-assassin.test.mjs',
  'tic-discard-costs.test.mjs',
  'tic-effect-barriers.test.mjs',
  'tic-agenda-revert.test.mjs',
  'tic-physical-faces.test.mjs',
  'tic-effect-provenance.test.mjs',
  'tic-slumbering-bosses.test.mjs',
  'tic-dynamic-aloof.test.mjs', // 冷漠的有效读点（连续条件）+ 07086 洛依高尔
  'tic-encounter-search.test.mjs', // 遭遇堆搜索 / canEnemyEnterLocation / 07090 / 07088
  'tic-flooded-agendas.test.mjs', // 07124–07127 压迫议程：失去冷漠 / 不能谈判 / 完全淹没回合结束
  'tic-aside-hazards.test.mjs', // 07095 / 07107 放在密谋牌库旁：全局隐藏值、全局禁止谈判、轮末弃 1 张
  'tic-fog-and-locals.test.mjs', // 07094 按攻击来源减伤 / 07105 线索最多生成点与谈判
  'tic-innsmouth-look.test.mjs', // 07106 威胁区卡 + 调查员特性授予（add:investigatorTrait）
  'tic-walking-surcharge.test.mjs', // 07164/07165/07166 步行额外行动费用 + 求取空气
  'tic-fishing-vessel.test.mjs', // 07178 渔船载具移动 + 07187 偷偷上船
  'tic-vehicle-restrictions.test.mjs', // 07183 交战限制 + 07188 威胁区禁止进入载具
  'tic-vortex-resign.test.mjs', // 07168 急涡水域：渔船撤退三件事（撤退/移除渔船/钥匙归公）
  'tic-road-hazards.test.mjs', // 07204–07210 道路危害：载具离开/进入地点的强制结算
  'tic-car-faces.test.mjs', // 07211a/b 与 07212a/b：载具正反面、司机限定、运行面禁止进出
  'tic-chase-vehicles.test.mjs', // 07213/07214：最后方生成；攻击伤害加成读点与 07214 的猎手阶段禁攻
  // 2026-11-04 合并：backup 分支（上一轮 A1/A2 与 B 批）带入的正式测试。
  'tic-maelstrom-agendas.test.mjs',
  'tic-maelstrom-act.test.mjs',
  'tic-scenarios-a1.test.mjs',
  'tic-scenarios-light-in-the-fog.test.mjs',
  'tic-alight-cards.test.mjs', // 2026-11-04 合并后：雾中之光 8 卡专属验收（w1）
  'tic-maelstrom-treacheries.test.mjs',
  'tic-light-in-the-fog-agendas.test.mjs',
  // 2026-11-04 晚：剩余单卡批（middle/late/新卡）与 late pending 官方验收套件。
  'tic-middle-remaining.test.mjs', // 07164b/07165b/07185/07199–07202（w4）
  'tic-late-b-cards.test.mjs', // 07280–07282/07299（w5）
  'tic-w2-new-cards.test.mjs', // 07099/07259/07332/07338（w2）
  'tic-scenarios-late-registered.test.mjs', // late pending 14 例（w1；ready 76 例已由 tic-scenarios-late.test.mjs 注册）
  // 2026-11-04 晚间：捕获/并行幕/Harper 三块引擎功能与八章逐章验收测试。
  'tic-capture.test.mjs', // 捕获/押送机制 + 07233/07252/07252b/07253/07260（w7）
  'tic-parallel-acts.test.mjs', // 并行幕 + 07316/07317/07318（w8）
  'tic-harper-acts.test.mjs', // 07060/07061 Harper 两幕（w6）
  'tic-scenario-thePitOfDespair.test.mjs', // 第一章逐章验收（w3）
  'tic-scenario-inTooDeep.test.mjs', // 第三章逐章验收（w3）
  'tic-scenario-devilReef.test.mjs', // 第四章逐章验收（w1）
  'tic-scenario-horrorInHighGear.test.mjs', // 第五章逐章验收（w1）
  'tic-scenario-theLairOfDagon.test.mjs', // 第七章逐章验收（w2）
  'tic-scenario-aLightInTheFog.test.mjs', // 第六章逐章验收（w1）
  'tic-scenario-intoTheMaelstrom.test.mjs', // 第八章逐章验收（w1）
  'tic-scenario-theVanishingOfElinaHarper.test.mjs', // 第二章逐章验收（w3）
  'tic-scenario-shared-encounters.test.mjs', // 10 张共享遭遇卡逐卡验收（w5）
  'tic-player-primitives.test.mjs', 'tic-player-guardian-seeker.test.mjs', 'tic-player-rogue-mystic.test.mjs', 'tic-player-survivor-neutral.test.mjs',
  'tic-migration.test.mjs',
  'eote-migration.test.mjs', // 七循环 P0：范围账本 / 原始基线 / catalog-only 注册 / 遭遇组分片
  'tsk-migration.test.mjs', // 八循环 P0/P1/P2：范围账本 / 基线 / 机制扫描 / 原语计划
  // P2（八循环通用原语）：七组原语的正常/负面/JSON 往返/读档校验；只验证原语，不认证卡牌行为。
  'tsk-primitives-state.test.mjs', 'tsk-primitives-concealed.test.mjs',
  'fhv-primitives.test.mjs',
  'tdc-primitives.test.mjs',
  'tdc-round2-primitives.test.mjs',
  'campaign-objective-flow.test.mjs',
  'shared-encounter-primitives.test.mjs',
  'scenario-deck-attachments.test.mjs',
  'tdc-p7-scenario-lifecycle.test.mjs',
  'tdc-p7-grid-ports.test.mjs',
  'starting-adjustments.test.mjs',
  'tdc-p7-readiness.test.mjs',
  // P7（十循环剧本与战役内容）：10 章逐章测试 + 战役层/叙事/共享遭遇/跨章完整性/注册验收。
  'tdc-scenario-oneLastJob.test.mjs',
  'tdc-scenario-theWesternWall.test.mjs',
  'tdc-scenario-theDrownedQuarter.test.mjs',
  'tdc-scenario-theApiary.test.mjs',
  'tdc-scenario-theGrandVault.test.mjs',
  'tdc-scenario-courtOfTheAncients.test.mjs',
  'tdc-scenario-obsidianCanyons.test.mjs',
  'tdc-scenario-sepulchreOfTheSleeper.test.mjs',
  'tdc-scenario-theDoomOfArkhamPartI.test.mjs',
  'tdc-scenario-theDoomOfArkhamPartII.test.mjs',
  'tdc-p7-campaign-layer.test.mjs',
  'tdc-p7-campaign-registration.test.mjs',
  'tdc-p7-scenario-integrity.test.mjs',
  'tdc-p7-story.test.mjs',
  'tdc-p7-shared-encounters.test.mjs',
  'tdc-p7-shared-assets.test.mjs',
  'tdc-p8-campaign.test.mjs',
  'tdc-rules.test.mjs',
  'tdc-investigators.test.mjs',
  'tdc-player.test.mjs',
  'tdc-player-guardian.test.mjs',
  'tdc-player-seeker.test.mjs',
  'tdc-player-survivor.test.mjs',
  // P3（九循环关键词与规则书）：6 个关键词 / 11 条双语规则 / 441 卡文直达 / 审计账本与浏览器验收。
  'fhv-rules.test.mjs',
  'fhv-rules-ledger.test.mjs',
  // P4（九循环交互与界面）：7 组交互事务（法典/演进/整备/网格/矿车/敌人-地点/调查员状态）。
  'fhv-interactions.test.mjs',
  'fhv-interactions-ledger.test.mjs',
  // P5（九循环调查员及专属依赖）：5 位调查员逐人验收 + 专属/绑定依赖五人口径。
  'fhv-investigator-10001.test.mjs',
  'fhv-investigator-10004.test.mjs',
  'fhv-investigator-10009.test.mjs',
  'fhv-investigator-10012.test.mjs',
  'fhv-investigator-10015.test.mjs',
  'fhv-investigator-signatures.test.mjs',
  // P7（九循环战役）：12 个场景（4 序曲 + 8 章）章测试 + 战役层流程/正文/记录 + 共享遭遇组。
  'fhv-scenario-welcomeToHemlockVale.test.mjs',
  'fhv-scenario-writtenInRock.test.mjs',
  'fhv-scenario-hemlockHouse.test.mjs',
  'fhv-scenario-theSilentHeath.test.mjs',
  'fhv-scenario-theLostSister.test.mjs',
  'fhv-scenario-theThingInTheDepths.test.mjs',
  'fhv-scenario-theTwistedHollow.test.mjs',
  'fhv-scenario-dawnOfTheSecondDay.test.mjs',
  'fhv-scenario-theLongestNight.test.mjs',
  'fhv-scenario-dawnOfTheFinalDay.test.mjs',
  'fhv-scenario-preludeTheFinalEvening.test.mjs',
  'fhv-scenario-fateOfTheVale.test.mjs',
  'fhv-scenario-blockers.test.mjs',
  'fhv-campaign-flow.test.mjs',
  'fhv-campaign-engine.test.mjs',
  'fhv-story.test.mjs',
  'fhv-campaign-records.test.mjs',
  // P6（九循环一般玩家卡）：12 个分片逐卡行为测试 + 通用原语/包边界。
  'fhv-player-m2-1.test.mjs',
  'fhv-player-m2-2.test.mjs',
  'fhv-player-m2-3.test.mjs',
  'fhv-player-m2-4.test.mjs',
  'fhv-player-m2-5.test.mjs',
  'fhv-player-m2-6.test.mjs',
  'fhv-player-m2-7.test.mjs',
  'fhv-player-m2-8.test.mjs',
  'fhv-player-m2-9.test.mjs',
  'fhv-player-m2-10.test.mjs',
  'fhv-player-m2-11.test.mjs',
  'fhv-player-m2-12.test.mjs',
  'fhv-player-primitives.test.mjs',
  'tsk-primitives-keys-hollow.test.mjs', 'tsk-primitives-map.test.mjs',
  'tsk-primitives-customizable.test.mjs', 'tsk-primitives-coterie-investigator.test.mjs',
  // P3（八循环关键词与规则书）：29 个关键词 / 17 条双语规则 / 439 卡文直达 / 审计账本与浏览器验收。
  'tsk-rules.test.mjs',
  // P4（八循环交互）：6 组交互事务的合法/非法/取消/空候选与隐私投影；浏览器验收见 audit/tsk-interactions.json。
  'tsk-interactions.test.mjs',
  // P5（八循环调查员）：六人能力/旧印/构筑 + 14 张专属依赖。
  'tsk-investigator-09001.test.mjs',
  'tsk-investigator-09004.test.mjs',
  'tsk-investigator-09008.test.mjs',
  'tsk-investigator-09011.test.mjs',
  'tsk-investigator-09015.test.mjs',
  'tsk-investigator-09018.test.mjs',
  'tsk-investigator-signatures.test.mjs',
  // P6（八循环一般玩家卡）：四份分片逐卡行为验收（108 条记录 / 126 例）。
  'tsk-player-m2-1.test.mjs',
  'tsk-player-m2-2.test.mjs',
  'tsk-player-m2-3.test.mjs',
  'tsk-player-m2-4.test.mjs',
  // P7（八循环战役）：剧情/指南生成物与战役分片计划结构性验收（场景测试在 P7 完成时统一注册）。
  'tsk-story.test.mjs',
  'tsk-campaign-plan.test.mjs',
  // P7（八循环战役）：十章设置/幕议程/遭遇/结局逐章测试 + 26 个遭遇组 + 战役流程/幕间。
  'tsk-scenario-riddlesAndRain.test.mjs',
  'tsk-scenario-deadHeat.test.mjs',
  'tsk-scenario-sanguineShadows.test.mjs',
  'tsk-scenario-dealingsInTheDark.test.mjs',
  'tsk-scenario-dancingMad.test.mjs',
  'tsk-scenario-onThinIce.test.mjs',
  'tsk-scenario-dogsOfWar.test.mjs',
  'tsk-scenario-shadesOfSuffering.test.mjs',
  'tsk-scenario-withoutATrace.test.mjs',
  'tsk-scenario-congressOfTheKeys.test.mjs',
  // P0 回归（2026-11-13 全量扫描修复）：真实引擎入口覆盖 7 项 P0。
  'tsk-p0-regressions.test.mjs',
  // P1 回归（2026-11-13）：窗口/密钥/Concealed/遭遇 api/四档标记/运行时原语/战役流程。
  'tsk-p1-regressions.test.mjs',
  'tsk-shared-encounters-a.test.mjs',
  'tsk-shared-encounters-b.test.mjs',
  'tsk-campaign-flow.test.mjs',
  'tsk-interludes.test.mjs',
  // P2（七循环通用原语）：六组原语的正常/负面/JSON 往返/注册校验；只验证原语，不认证卡牌行为。
  'eote-primitives-frost.test.mjs', 'eote-primitives-campaign.test.mjs', 'eote-primitives-flow.test.mjs',
  'eote-primitives-geo.test.mjs', 'eote-primitives-travel.test.mjs', 'eote-primitives-investigator.test.mjs',
  // P3（七循环关键词与规则书）：38 个关键词全集/代表卡直达、23 条双语规则条目与检索索引。
  'eote-rules.test.mjs',
  // P4（七循环交互）：待决选择事务、取消/伪造拒绝、跨座位与 deckTop/tekeli 隐私投影。
  'eote-interactions.test.mjs',
  // P5（七循环调查员）：逐人构筑/旧印/能力/专属依赖/存档；真实大厅浏览器验收见 P5 账本。
  'eote-investigator-daniela.test.mjs',
  'eote-investigator-norman.test.mjs',
  'eote-investigator-lily.test.mjs',
  'eote-investigator-monterey.test.mjs',
  'eote-investigator-bob.test.mjs',
  // P6（地球边缘一般玩家卡）：四份分片逐卡行为验收。
  'eote-player-m2-1.test.mjs',
  'eote-player-m2-2.test.mjs',
  'eote-player-m2-3.test.mjs',
  'eote-player-m2-4.test.mjs',
  'eote-player-primitives.test.mjs',
  // P7（地球边缘战役）：八章、共享遭遇、战役流程与指南生成。
  'eote-scenario-iceAndDeathPart1.test.mjs',
  'eote-scenario-iceAndDeathPart2.test.mjs',
  'eote-scenario-iceAndDeathPart3.test.mjs',
  'eote-scenario-fatalMirage.test.mjs',
  'eote-scenario-toTheForbiddenPeaks.test.mjs',
  'eote-scenario-cityOfTheElderThings.test.mjs',
  'eote-scenario-theHeartOfMadnessPart1.test.mjs',
  'eote-scenario-theHeartOfMadnessPart2.test.mjs',
  'eote-scenario-shared.test.mjs',
  'eote-campaign-flow.test.mjs',
  'eote-story.test.mjs',
  // P8（地球边缘发布验收）：逐卡账本、注册/战役/多人/replay 与总迁移账本。
  'eote-all-cards.test.mjs',
  'eote-p8-registration.test.mjs',
  'eote-p8-campaign.test.mjs',
  'eote-p8-multiplayer.test.mjs',
  'replay-eote-p8.test.mjs',
  'eote-migration-ledger.test.mjs',
  'tic-p8-registration.test.mjs', // P8 生产注册：战役/8 章/三包 playable、layout、遭遇组、记录键、大厅可见
  'tic-p8-campaign.test.mjs', // P8 完整战役：八章推进、失败/撤退、四档难度、记忆/闪回、存档/replay 确定性
  'tic-p8-multiplayer.test.mjs', // P8 多人/AI/观察隐私/权限边界/断线恢复
  'tic-interactions.test.mjs',
  'tic-investigators.test.mjs',
  'tic-primitives.test.mjs',
  'tic-rules.test.mjs',
  'availability.test.mjs',
  'game-settings.test.mjs', // 开局高级设置：卡牌范围 / 回档 / AI 感知剧情
  'content-schema.test.mjs',
  'content-registry.test.mjs',
  'hall-boundary.test.mjs',
  'card-identity.test.mjs',
  'reprint-aliases.test.mjs', // P2-4：重印别名（015xx → 01xx）+ 快速事件统一通道候选视图
  'state-presentation.test.mjs',
  'vitals-display.test.mjs', // 生命/理智仪表：卡城幽影剩余理智允许为负（web/vitals.js）
  'view-privacy.test.mjs', // 观察投影隐私边界（阶段 A 拆分护栏：手牌/牌组/选项/私人检定）
  'hall-static.test.mjs', // 大厅静态资源（P7 前就存在但漏登记，P7 合并时补入并实测全绿）
  'view-shared-state.test.mjs', // 观察投影共享状态（同上）
  'view-static.test.mjs', // 观察投影静态内容（同上）
  'attack-style.test.mjs',
  'direct-damage-presentation.test.mjs',
  'themed-attacks.test.mjs',
  'rules-n3.test.mjs',
  'limit-defeat-and-harm-log.test.mjs', // 生命/神智上限变化立即判负 + 非攻击自身伤害的时间线 cue（2026-11-09 TFA 实机）
  'p0-regressions.test.mjs', // P0：选择 id / 弱点 / 基础弱点池 / 能力 API / 杜克 / 苍白面具
  'encounter-resolve-context.test.mjs', // 真实遭遇抽取把所在地点作为第 5 参传给 encounterResolve（01168 崩溃回归）
  'card-fidelity-p0.test.mjs', // 卡牌保真度审计 P0 逐卡行为回归（24 张高严重度）
  'card-fidelity-p1.test.mjs', // 卡牌保真度审计 P1/P2：地点限制与双实现收敛
  'card-fidelity-core-p3.test.mjs', // 卡牌保真度 P3：核心包批次
  'card-fidelity-dunwich-p3.test.mjs', // 卡牌保真度 P3：敦威治机制批次
  'card-fidelity-carcosa-p3.test.mjs', // 卡牌保真度 P3：卡尔克萨机制批次
  'card-fidelity-tfa-p3.test.mjs', // 卡牌保真度 P3：失落时代首批
  'encounter-handler-guard.test.mjs', // campaignRule 诡计必须有条目结算或章节显式登记
  'p1-regressions.test.mjs', // P1：全灭继续 / 02178 去向 / 03186 攻击限制
  'ability-layer.test.mjs',
  'card-entries.test.mjs', // 一卡一文件 / 索引 / 禁止批次大文件
  'encounter-entries.test.mjs', // 非玩家条目：一卡一文件 / 归属 / 索引 / 跨条目查询单独 import
  'architecture-guard.test.mjs',
  'i18n-dict.test.mjs', // 界面词典完整性：中英 key/占位符/重复 key/裸 key/残留中文
  'scenario-guides.test.mjs', // 关卡设置：每关都有布置文本和说明，并投影到观察视图
  'authored-scenario-guide.test.mjs',
  'phase6-guard.test.mjs', // Phase 6 门禁：引擎里无卡号 / 无战役名
  'phase6-implementation.test.mjs', // Phase 6（6e-1）实现账本：通道判定 / 摘要形状 / isPlayable 一致
  'phase6-campaign.test.mjs', // Phase 6（6e-17）战役插件化：公开投影 / agentHints / observation 守卫
  'card-lifecycle.test.mjs',
  'slot-rules.test.mjs', // 槽位规则回归：05009/02147 的候选卡与受限槽判定（含全槽位卡矩阵）
  'phase1-state.test.mjs', // A1 效果实体 / B1 目标枚举 / playCondition / schema v7
  'phase2-primitives.test.mjs', // C1-C4 语义原语 / B2-B6 / 逃生卡迁移门禁
  'parley-primitive.test.mjs', // P2.7 通用谈判：4 张敌人谈判条目改走描述子（05095/05096/03093/03258）
  'phase3-content.test.mjs', // D1 非玩家卡通道 / D3 剧本声明 / D4 战役结果声明
  'migration-tools.test.mjs', // Phase 5 迁移账本 / 读点一致 / 工具纯函数
  'card-rules.test.mjs', // Phase 5（5a）卡号级规则数据读点
  'phase5-migration.test.mjs', // 5c 逃生卡改写后的行为（地点附属 / 连抽遭遇 / 检索）
  'replay.test.mjs', // 日志/指纹/重放/撤销的契约（含 4 局随机走子）
  'replay-golden.test.mjs', // golden replay 基线一致性 / 待决选择自检 / 动作覆盖率（只读 JSON）
  'replay-golden-notz-gathering.test.mjs', // golden replay 分组 1：夜之狂热·集结 5 局
  'replay-golden-notz-long.test.mjs', // golden replay 分组 2：midnight-masks 长局 + strict 3 人随机局
  'replay-golden-campaigns.test.mjs', // golden replay 分组 3：卡尔克萨 / 敦威治 / 失落时代 5 局
  'replay-tic-p8.test.mjs', // TIC P8 独立 replay 基线：8 章阶梯 + 4 难度 + 失败路线（独立 payload，不动 golden）
  'decision-http.test.mjs',
  'ai-completion.test.mjs',
  'ai-combat-odds.test.mjs', // AI 决策资料里的战斗/躲避预估（combat-odds.js）：只给 AI 读
  'ai-enemy-visibility.test.mjs', // AI 敌人观察：卡面规则文本 / 冷漠 / 胜利复仇 / 特性 / 所在地点
  'ai-location-visibility.test.mjs', // AI 地点资料：卡面原文 + 与 entry 提示去重 + 未揭示不泄露
  'ai-prompt-order.test.mjs', // AI 观察顺序：局势 → 决策资料 → 决策块（推进条件/敌人/行动）必须收尾
  'ai-guidance.test.mjs', // AI 决策点：投入弃牌代价 / 图标差距 / 行动点成本 / 借机攻击标注
  'ai-story.test.mjs',
  'ai-dialogue.test.mjs',
  'card-interactions.test.mjs',
  'cards-under-ui.test.mjs', // 压在卡下面/附属在卡上的牌：卡面表、打出通道、选择面板卡图、免费行动死按钮
  'turn-end-window.test.mjs', // 收尾窗口的快速卡 / 被击败前的救命卡窗口
  'play-channels.test.mjs', // 「如同手牌」通道统一原语：各存储形状 × 反应/收尾/能力窗口 + uiKey 映射
  'location-traits.test.mjs', // 地点特性原语：运行期授予/撤销 + 「带某特性的地点互相连接」阶段规则
  'script-actions.test.mjs',
  'script-card-ownership.test.mjs',
  'engagement-flow.test.mjs',
  'reaction-preferences.test.mjs',
  'auto-pass.test.mjs', // P0：自动跳过纯判定 + Mod autoPassChoice 钩子（大厅代答的输入契约）
  'card-filters.test.mjs',
  'arkhamdb-import.test.mjs',
  'deck-library.test.mjs',
  'campaign-http-n4.test.mjs',
  'core-n4.test.mjs',
  'scenario-n4b.test.mjs',
  'core-n4b.test.mjs',
  'core-acceptance.test.mjs',
  'core-special-acceptance.test.mjs',
  'core-encounter-acceptance.test.mjs',
  'core-timing-acceptance.test.mjs',
  'core-scenario-acceptance.test.mjs',
  'core-story-acceptance.test.mjs',
  'core-ledger.test.mjs',
  'campaign-experience.test.mjs',
  'hub-concurrent.test.mjs',
  'hub-replacement.test.mjs', // 两关直接相邻时阵亡席位在下一关准备窗口重新换人（AI 队友阵亡回归）
  'checkpoint-rewind.test.mjs',
  'flow-n5.test.mjs',
  'dunwich-migration.test.mjs',
  'dunwich-player-gaps.test.mjs',
  'dunwich-encounter-acceptance.test.mjs',
  'dunwich-scenario-acceptance.test.mjs',
  'dunwich-ledger.test.mjs',
  'carcosa-investigators.test.mjs',
  'carcosa-player-acceptance.test.mjs',
  'carcosa-opening.test.mjs',
  'scenario-reset.test.mjs', // 关卡切换清空压牌/调查员附属：黛安娜「下方」不跨关残留重复卡
  'carcosa-middle-a.test.mjs',
  'echoes-passageways.test.mjs', // 往事回声：隐藏的图书馆 / [[通道]] 动态连接与关键字（用户 bug 回归）
  'carcosa-middle-b.test.mjs',
  'carcosa-final.test.mjs',
  'carcosa-campaign.test.mjs',
  'carcosa-scenario-acceptance.test.mjs',
  'carcosa-rules.test.mjs',
  'carcosa-campaign-card-acceptance.test.mjs',
  'carcosa-all-card-ledger.test.mjs',
  'carcosa-pending-encounters.test.mjs',
  'carcosa-literal-behavior.test.mjs',
  'carcosa-implementation-gaps.test.mjs',
  'tfa-migration.test.mjs',
  'tfa-launch-supplies.test.mjs',
  'tfa-interludes.test.mjs',
  'tfa-visibility.test.mjs',
  'tfa-p2-hooks.test.mjs',
  'tfa-p2-restart.test.mjs',
  'tfa-player-p1.test.mjs',
  'tfa-encounter-p1.test.mjs',
  'tfa-investigators.test.mjs',
  'tfa-mechanics.test.mjs',
  'tfa-player-acceptance.test.mjs',
  'tfa-scenario-acceptance.test.mjs',
  'tfa-engine-integration.test.mjs',
  'tfa-engine-setups.test.mjs',
  'tfa-untamed-wilds.test.mjs',
  'tfa-doom-of-eztli.test.mjs',
  'tfa-threads-of-fate.test.mjs',
  'tfa-boundary-beyond.test.mjs',
  'tfa-heart-of-the-elders-part1.test.mjs',
  'tfa-heart-of-the-elders-part2.test.mjs',
  'tfa-city-of-archives.test.mjs',
  'tfa-depths-of-yoth.test.mjs',
  'tfa-depths-of-yoth-ending.test.mjs', // 幽嘶深渊结局 1 深度结算：全队被击败后仍标阵亡/创伤
  'tfa-shattered-aeons.test.mjs',
  'tfa-turn-back-time.test.mjs',
  'tfa-story.test.mjs',
  'tfa-rules.test.mjs',
  'tfa-supply-picker.test.mjs',
  'campaign-story-asset-playable.test.mjs', // 2026-11-11 原语收口：战役发放的剧情资产在牌组中可打出
  'tcu-primitives-haunted.test.mjs', // 万象无终第 2 步原语 P2.1（闹鬼）
  'tcu-primitives-spectral-deck.test.mjs', // 第 2 步原语 P2.2（幽灵界第二遭遇牌堆）
  'tcu-primitives-spectral-location.test.mjs', // 第 2 步原语 P2.3（幽灵地点与翻面）
  'tcu-primitives-tarot.test.mjs', // 第 2 步原语 P2.4（塔罗牌组）
  'tcu-primitives-circle.test.mjs', // 第 2 步原语 P2.5（阵法多技能检定）
  'tcu-primitives-story-investigators.test.mjs', // 第 2 步原语 P2.6（无牌组故事调查员）
  'tcu-primitives-parley.test.mjs', // 第 2 步原语 P2.7（通用谈判）
  'tcu-primitives-bonded.test.mjs', // 第 2 步原语 P2.8（绑定）
  'tcu-primitives-tarot-slot.test.mjs', // 第 2 步原语 P2.9（塔罗槽位与开局入场）
  'tcu-primitives-campaign-records.test.mjs', // 第 2 步原语 P2.10（Memento/看守人/战役资产）
  'tcu-primitives-location-state.test.mjs', // 第 2 步原语 P2.11（裂口/火盆）
  'tcu-primitives-enemy-faces.test.mjs', // 第 2 步原语 P2.12（异端者多面/放逐）
  'tcu-primitives-cosmos.test.mjs', // 第 2 步原语 P2.13（Cosmos/未知地点牌库）
  'tcu-primitives-p7.test.mjs', // P7 玩家卡批次新增原语（openingHandBonus / leavesPlay resolve / eventPlayed / conditionalIcons）
  'tcu-location-api.test.mjs', // P2-6 05125 地点原语（swapLocation / removeLocationFromGame / 放一边 / 洗入遭遇牌库）
  'tcu-migration.test.mjs', 'tcu-completion.test.mjs', // 万象无终 P1：范围/三包/9 章占位/不可启动
  'tcu-scenario-acceptance.test.mjs', // 万象无终 P8：逐章账本/来源锁/内容结构接线
  'tcu-story.test.mjs', // 万象无终 P9：剧情导入/分支/幕间/隐私
  'tcu-campaign-card-acceptance.test.mjs', // 万象无终 P10：237 战役卡 + 34 关联面逐卡字面验收
  'tcu-all-card-ledger.test.mjs', // 万象无终 P10：377 条印刷记录全卡账本守卫
  'tcu-rules.test.mjs', // 万象无终 P4：关键词清单/规则书条目/卡文直达/机制登记
  'tcu-interactions.test.mjs', // 万象无终 P5：塔罗/选人/闹鬼协议与面板模型
  'tcu-investigators.test.mjs', // 万象无终 P6：六位调查员 + 13 张专属卡 + 序章故事调查员逐人验收
  'tcu-player-m2-1.test.mjs', // 万象无终 P7：M2-1 玩家卡 05020–05041 逐卡行为
  'tcu-player-m2-2.test.mjs', // 万象无终 P7：M2-2 玩家卡 05042/05109–05119/05151–05160 逐卡行为
  'tcu-player-m2-3.test.mjs', // 万象无终 P7：M2-3 玩家卡 05186–05196/05229–05237/05273–05274 逐卡行为
  'tcu-player-m2-4.test.mjs', // 万象无终 P7：M2-4 玩家卡 05275–05283/05313–05324 逐卡行为
  'tcu-player-ledger.test.mjs', // 万象无终 P7：M2 玩家卡账本/availability/campaign 接线
  'tcu-scenario-hooks.test.mjs', // 万象无终 P8：behavior.encounterDeckFor（幽灵遭遇牌堆自动路由）
  'tcu-prologue.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-deaths-doorstep.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-greater-good.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-witching-hour.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-clutches-chaos.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-shared-encounters.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-black-throne.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-secret-name.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-wages-of-sin.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-union-disillusion.test.mjs', // 万象无终 P8：章节/共享组/账本测试
  'tcu-p0-regressions.test.mjs', // 万象无终全量扫描 P0 修复回归：05130 崩溃/幽灵面线索/变体分组/05201 反应
  'tcu-p1-regressions.test.mjs', // 万象无终全量扫描 P1 修复回归：标记含义/05095 入场毁灭/05311 裂口
  'tcu-prologue-handoff.test.mjs', // 序章→《巫异时刻》交接：关间准备换回真实调查员、序章失败不计创伤/经验
  'tcu-chapters-smoke.test.mjs', // 万象无终 P1-12：九章真实引擎冒烟（setup 不变量 + 连续合法动作）
  'tde-campaign-parts.test.mjs', // 食梦者 P3 批次 1：双 part 数据模型（纯数据，不建局）
  'tde-primitives-counters.test.mjs', // 食梦者 P3 批次 2：按调查员计数器
  'tde-primitives-swarming.test.mjs', // 食梦者 P3 批次 2：Swarming X 求值
  'tde-primitives-swarm.test.mjs', // 食梦者 P3 批次 2：蜂拥卡放置与击败判定
  'tde-primitives-veiled.test.mjs', // 食梦者 P3 批次 2：掩藏地点
  'tde-primitives-token-bag.test.mjs', // 食梦者 P3 批次 2：蛛群滋生袋
  'tde-primitives-vertical-chain.test.mjs', // 食梦者 P3 批次 2：纵向地点链
  'tde-primitives-bonded-location.test.mjs', // 食梦者 P3 批次 3：地点型 Bonded
  'tde-primitives-epilogue-matrix.test.mjs', // 食梦者 P3 批次 3：双线结局矩阵
  'tde-primitives-myriad.test.mjs', // 食梦者 P3 批次 3：多重构筑限制
  'tde-primitives-location-doom.test.mjs', // 食梦者 P3 批次 3：地点毁灭
  'tde-primitives-marker-count.test.mjs', // 食梦者 P3 批次 3：剧本参考卡计数
  'tde-rules.test.mjs', // 食梦者 P4：关键词 5 项 + 规则书 17 条 + 卡文直达（388 张）
  'tde-modes.test.mjs', // 食梦者 P5 批次 1：开局四模式的可用性/默认分线/改线校验
  'tde-dual-flow.test.mjs', // 食梦者 P5 批次 1：16 种章对先手、partGate、双线条件与投影脱敏
  'tde-hub-modes.test.mjs', // 食梦者 P5 批次 2：hub 四模式、座位分线、按线准备与批次 3 gate
  'tde-lane-adapter.test.mjs', // 食梦者 P5 批次 3：roomSeat↔laneSeat 边界、待决选择/事件转换
  'tde-dual-runtime.test.mjs', // 食梦者 P5 批次 3：双运行时容器（双版本/屏障/单文件存档）
  'tde-lane-runtime.test.mjs', // 食梦者 P5 批次 3：关卡运行时重建（laneSeat）与大厅边界转换
  'tde-parallel.test.mjs', // 食梦者 P5 批次 3：并行双运行时管线（container/路由/投影/存档/屏障）
  'tde-mode-panel.test.mjs', // 食梦者 P5 批次 3：开局模式面板模型（模式/置灰原因/座位分线）
  'tde-investigators.test.mjs', // 食梦者 P6：五位调查员 + 11 张专属卡 + 13 条记录的逐人验收
  'dream-gate-asif-fix.test.mjs', // 卢克「如同位于」+ 梦境之门：事件结算期间生成的敌人不带走交战（官方 FAQ）+ 旧存档跨地点交战修复
  'tde-player-m2-1.test.mjs', // 食梦者 P7：M2-1 玩家卡 06018–06110 逐卡行为
  'tde-player-m2-2.test.mjs', // 食梦者 P7：M2-2 玩家卡 06111–06195 逐卡行为
  'tde-player-m2-3.test.mjs', // 食梦者 P7：M2-3 玩家卡 06196–06245 逐卡行为
  'tde-player-m2-4.test.mjs', // 食梦者 P7：M2-4 玩家卡 06246–06332 逐卡行为
  'tde-player-ledger.test.mjs', // 食梦者 P7：M2 玩家卡账本/availability/campaign/Myriad 接线
  'tde-completion-primitives.test.mjs', // 食梦者完整规则的实体/窗口/归属回归
  'tde-scenario-interactions.test.mjs', // 食梦者 P5：场景交互投影（蜂拥/滋生/警戒/隐私/掩藏/计数/纵向链/结局）
  'tde-scenario-runtime-api.test.mjs', // 食梦者 P8：内容层通用 api（遭遇牌库/线索/隐私手牌/投入上限）+ 共享规则层
  'tde-campaign-layer.test.mjs', // 食梦者 P8：55 记录键/A-B 双袋/parts+modes/16 排列 flow/三幕间/16 段尾声矩阵
  'tde-scenario-beyondTheGatesOfSleep.test.mjs', // 食梦者 P8：A1《梦境门外》章节 + 遭遇条目
  'tde-scenario-wakingNightmare.test.mjs', // 食梦者 P8：B1《清醒噩梦》章节 + 蛛群滋生袋
  'tde-scenario-theSearchForKadath.test.mjs', // 食梦者 P8：A2《寻觅卡达斯》章节 + 掩藏地点
  'tde-scenario-aThousandShapesOfHorror.test.mjs', // 食梦者 P8：B2《万千骇形》章节 + 纵向链
  'tde-scenario-darkSideOfTheMoon.test.mjs', // 食梦者 P8：A3《月之暗面》章节 + 警报等级
  'tde-scenario-pointOfNoReturn.test.mjs', // 食梦者 P8：B3《无归之地》章节 + 洗回
  'tde-scenario-whereTheGodsDwell.test.mjs', // 食梦者 P8：A4《神居之所》章节 + Hidden 手牌
  'tde-scenario-weaverOfTheCosmos.test.mjs', // 食梦者 P8：B4《编织宇宙》章节 + 大网/地点毁灭
  'tde-story.test.mjs', // 食梦者 P8-T：自译批次覆盖 + story-text 生成物 + 8 章/幕间/尾声中文接线 + 账本
  'tde-journal-story.test.mjs', // 食梦者：调查纪事/故事导入投影（战役序章 + 8 章开场分支 + 14 条梦境 + 历史不重写）
  'tde-campaign-card-acceptance.test.mjs', // 食梦者 P9：283 条战役记录逐卡验收（TDE <code> 已验收/待实现）
  'tde-all-card-ledger.test.mjs', // 食梦者 P9：388 条全卡账本门禁（分区守恒/证据/sha256/note 注册表）
  'tde-p95-flow.test.mjs', // 食梦者 P9.5：16 排列 + A-first/B-first 真实全流程（walkCampaign 等价驱动）
  'tde-p95-interludes.test.mjs', // 食梦者 P9.5：3 个幕间跨线读写/绿字/双线袋不串线（真实数据 + 效果解释器）
  'tde-p95-matrix.test.mjs', // 食梦者 P9.5：双线开闸 10 条门禁（真实 TDE 世界 + mod 边界）
  'tde-p95-parallel-full.test.mjs', // 食梦者 P9.5：并行 4 人 2+2 四个章对全流程（双封盘/幕间单次/终局）
  'tde-migration.test.mjs',
  'tde-completion.test.mjs', // 食梦者 P10：发布账本门禁（audit/tde-migration.json 的 gate/确认/earlyAccess/remaining）
  'debug-engine.test.mjs', // 调试控制台：引擎 debug move 校验/执行/重放（7 种指令）
  'debug-console.test.mjs', // 调试控制台：服务端命令解析器 + Mod 钩子（中文指令/别名/名称匹配）
  // 批次 2：重返战役（50/51/52）、独立支线与关间插入、调查员挑战
  'ret-notz.test.mjs', // 重返夜之狂热：RtG/RtMM 真实开局/推进/结局/存档往返
  'ret-notz-devourer.test.mjs', // 重返夜之狂热第三章（RtDB）：布置/幕密谋/结局/单卡规则/存档往返
  'ret-dunwich-extracurricular.test.mjs',
  'ret-dunwich-house.test.mjs',
  'ret-dunwich-museum.test.mjs',
  'ret-dunwich-essex.test.mjs',
  'ret-dunwich-altar.test.mjs',
  'ret-dunwich-undimensioned.test.mjs',
  'ret-dunwich-hill.test.mjs',
  'ret-dunwich-timelesspace.test.mjs',
  'ret-carcosa-opening.test.mjs', // 重返卡尔克萨：八章真实引擎开局
  'ret-carcosa-chapters.test.mjs', // 重返卡尔克萨：结局记录/存档往返/条目接线
  'ret-carcosa-campaign.test.mjs', // 重返卡尔克萨：注册/flow/解锁顺序/大厅开局
  'side-story-curseOfTheRougarou.test.mjs',
  'side-story-carnevaleOfHorrors.test.mjs',
  'side-story-murderAtTheExcelsiorHotel.test.mjs',
  'return-side-story-insert.test.mjs', // 引擎契约：关间插入支线（扣经验/记录回写/回下一章/存档往返）
  'return-to-campaigns.test.mjs', // 批次 2 战役/支线生产注册与大厅路径验收
  'challenge-readOrDie.test.mjs', // 调查员挑战：Read or Die（Daisy）
  'challenge-allOrNothing.test.mjs', // 调查员挑战：All or Nothing（Skids）
  'challenge-badBlood.test.mjs', // 调查员挑战：Bad Blood（Agnes）
  'challenge-byTheBook.test.mjs', // 调查员挑战：By the Book（Roland + Directive）
  // 批次 4：调查员挑战 90041/90065/90054/90094 + Blob / Beta 支线。
  'starter-batch-4.test.mjs', // 批次 4：调查员套件/替换签名/Subject 特殊构筑
  'challenge-redTideRising.test.mjs',
  'challenge-relicsOfThePast.test.mjs',
  'challenge-laidToRest.test.mjs',
  'challenge-enthrallingEncore.test.mjs',
  'side-story-machinationsThroughTime.test.mjs',
  'side-story-theBlobThatAteEverything.test.mjs',
  'side-story-theLabyrinthsOfLunacy.test.mjs',
  'side-story-guardiansOfTheAbyss.test.mjs',
  'side-story-warOfTheOuterGods.test.mjs',
  'starter-batch-3.test.mjs', // 批次 3：2026 核心盒 + 五个入门包开放/构筑/别名验收
  'batch3-primitives.test.mjs', // 批次 3：原语批 A/B 回归（窗口/字段/API）
  // 逐单元验收（docs/test/ACCEPTANCE-ORDER.md）：账本证据用例，随账本一起进快测防漂移。
  'acceptance-01-a-rcore.test.mjs',
  'acceptance-04-a-shard1.test.mjs',
  'acceptance-04-a-shard2.test.mjs',
  'acceptance-04-a-shard3.test.mjs',
  'acceptance-05-a-shard1.test.mjs',
  'acceptance-05-a-shard2.test.mjs',
  'acceptance-05-a-shard3.test.mjs',
  'acceptance-05-a-shard4.test.mjs',
  'acceptance-05-a-shard5.test.mjs',
  'acceptance-05-a-shard6.test.mjs',
  'acceptance-05-a-shard7.test.mjs',
  'acceptance-05-a-shard8.test.mjs',
  'acceptance-06-a-shard1.test.mjs',
  'acceptance-06-a-shard2.test.mjs',
  'acceptance-06-a-shard3.test.mjs',
  'acceptance-06-a-shard4.test.mjs',
  'acceptance-06-a-shard5.test.mjs',
  'acceptance-06-a-shard6.test.mjs',
  'acceptance-06-a-shard7.test.mjs',
  'acceptance-06-a-shard8.test.mjs',
  'acceptance-06-a-shard9.test.mjs',
  'acceptance-07-a-shard1.test.mjs',
  'acceptance-07-a-shard2.test.mjs',
  'acceptance-07-a-shard3.test.mjs',
  'acceptance-07-a-shard5.test.mjs',
  'acceptance-07-a-shard6.test.mjs',
  'acceptance-07-a-shard7.test.mjs',
  'acceptance-07-a-shard8.test.mjs',
  'acceptance-08-a-shard1.test.mjs',
  'acceptance-08-a-shard2.test.mjs',
  'acceptance-08-a-shard4.test.mjs',
  'acceptance-08-a-shard5.test.mjs',
  'acceptance-08-a-shard6.test.mjs',
  'acceptance-08-a-shard7.test.mjs',
  'acceptance-08-a-shard8.test.mjs',
  'acceptance-08-a-shard9.test.mjs',
  'acceptance-09-a-shard1.test.mjs',
  'acceptance-09-a-shard2.test.mjs',
  'acceptance-09-a-shard3.test.mjs',
  'acceptance-09-a-shard10.test.mjs',
  'acceptance-09-a-shard4.test.mjs',
  'acceptance-09-a-shard5.test.mjs',
  'acceptance-09-a-shard6.test.mjs',
  'acceptance-09-a-shard7.test.mjs',
  'acceptance-09-a-shard8.test.mjs',
  'acceptance-09-a-shard9.test.mjs',
  'acceptance-10-a-shard1.test.mjs',
  'acceptance-10-a-shard10.test.mjs',
  'acceptance-10-a-shard11.test.mjs',
  'acceptance-10-a-shard2.test.mjs',
  'acceptance-10-a-shard3.test.mjs',
  'acceptance-10-a-shard4.test.mjs',
  'acceptance-10-a-shard5.test.mjs',
  'acceptance-10-a-shard6.test.mjs',
  'acceptance-10-a-shard7.test.mjs',
  'acceptance-10-a-shard8.test.mjs',
  'acceptance-10-a-shard9.test.mjs',
  'acceptance-11-a-shard1.test.mjs',
  'acceptance-11-a-shard10.test.mjs',
  'acceptance-11-a-shard3.test.mjs',
  'acceptance-11-a-shard4.test.mjs',
  'acceptance-11-a-shard5.test.mjs',
  'acceptance-11-a-shard6.test.mjs',
  'acceptance-11-a-shard7.test.mjs',
  'acceptance-11-a-shard8.test.mjs',
  'acceptance-11-a-shard9.test.mjs',
  'acceptance-12-a-shard1.test.mjs',
  'acceptance-12-a-shard2.test.mjs',
  'acceptance-12-a-shard3.test.mjs',
  'acceptance-12-a-flames.test.mjs',
  'acceptance-12-a-smoke-repair.test.mjs',
  'acceptance-12-a-queen-runtime.test.mjs',
  'acceptance-50-a.test.mjs',
  'acceptance-50-a-notz-repair.test.mjs',
  'acceptance-50-a-dwl-repair.test.mjs',
  'acceptance-50-a-ptc-repair.test.mjs',
  'acceptance-60-a.test.mjs',
  'acceptance-70-a.test.mjs',
  'acceptance-90-a.test.mjs',
  'acceptance-98-a.test.mjs',
  'acceptance-99-a.test.mjs',
  'side-story-fortuneAndFolly.test.mjs',
  'side-story-theMidwinterGala.test.mjs',
  'side-story-filmFatale.test.mjs',
  'return-player-tfa-tcu.test.mjs',
  'ret-tfa-chapters.test.mjs',
  'ret-tcu-chapters.test.mjs',
  'boa-campaign.test.mjs',
  'cob-campaign.test.mjs',
])

export const SLOW_TESTS = Object.freeze([
  // P8（八循环发布验收）：世界地图启程/逐章推进、逐卡账本、发布总账本自检、结局/时间回归。
  'tsk-p8-campaign.test.mjs',
  'tsk-p8-fixes.test.mjs',
  'tsk-p8-customization.test.mjs', // P8：定制卡构筑期初始勾选 + 关间升级（真实 hub/dispatch/投影）
  'tsk-all-cards.test.mjs',
  'tsk-p8-migration.test.mjs',
  // P8（九循环发布验收）：铁杉谷盛宴完整三天三夜/多勘察顺序/夜探/居民/失败/四难度/存档/replay，
  // 以及发布总账本自检与素材账本。
  'fhv-p8-campaign.test.mjs',
  'fhv-p8-migration.test.mjs',
  // 万象无终：关间升级窗 + 三选一模式下战役奖赏卡不计张数的真实 hub 流程回归
  // （5 条用例各自跑序章→巫异时刻，文件墙钟较长，放在 slow 层；`npm run test:tcu` 仍全量覆盖）。
  'tcu-interlude-windows.test.mjs',
  'campaign-n4.test.mjs', // N4 战役快速回归（升级/回滚/结局/创伤/牌组迁移）
  'campaign-n4-purchase-stress.test.mjs', // 连续取消购卡压测：默认 50 轮，N4_CANCEL_LOOPS=300 跑原深度
  'campaign-n4-matrix.test.mjs', // /2/4 人整局合法走子矩阵（原 7 组含难度，难度差异由混沌袋用例覆盖）
  'replay-fuzz.test.mjs', // Phase 4 门禁：随机对局重放（默认 40 局，REPLAY_FUZZ_FULL=1 跑 100 局）
  'replay-fuzz-walker.test.mjs', // Phase 4 门禁：随机走子器不变量（默认 2,000 步，FULL=5,000 步）
  'decision-invariants.test.mjs',
  'dunwich-rules.test.mjs',
  'p2-hub-http.test.mjs',
  'dunwich-player-acceptance.test.mjs',
  'core-final-acceptance.test.mjs',
  'notz-n4.test.mjs',
  'save-migration.test.mjs',
  'hall-online.test.mjs', // 联机集成，含四人长跑；从大厅回归迁入
])

export const ASSET_TESTS = Object.freeze([
  'tsk-media.test.mjs',
  'eote-media.test.mjs',
  'audit-resources.test.mjs',
  'import-cards.test.mjs',
  'presentation-images.test.mjs',
  'image-cache.test.mjs',
  'music-cache.test.mjs',
  'music-library.test.mjs',
  'scenario-images.test.mjs',
  'image-translation.test.mjs',
  'presentation-http.test.mjs',
  'presentation-polish.test.mjs',
  'p6-content.test.mjs',
  'p7-images.test.mjs',
  'music-assets.test.mjs',
  'tcu-media.test.mjs',
  'tic-media.test.mjs',
  'carcosa-migration.test.mjs',
  'carcosa-story.test.mjs',
  'fhv-p8-assets.test.mjs',
])
