// One audio transport for the entire Mod, independent of table/hub re-renders.
import { SCENARIO_MUSIC, SCENARIO_PLAYLISTS } from './scenario-music.js'
import { subscribeLocaleChange, t } from './i18n.js'

export const MUSIC_TRACKS = [
  {"id":"tskNightOnTheDocksSax","title":"Night on the Docks - Sax","mood":"伦敦雨夜、街巷追踪、初见红衣人","file":"common/night-on-the-docks-sax.mp3","isrc":"USUAN1100137"},
  {"id":"tskNoGoodLayabout","title":"No Good Layabout","mood":"伦敦雨夜、街巷追踪、初见红衣人","file":"common/no-good-layabout.mp3","isrc":"USUAN1100131"},
  {"id":"tskTabuk","title":"Tabuk","mood":"马拉喀什、灼热集市、死者苏醒","file":"common/tabuk.mp3","isrc":"USUAN1100818"},
  {"id":"tskDesertCity","title":"Desert City","mood":"马拉喀什、灼热集市、死者苏醒","file":"common/desert-city.mp3","isrc":"USUAN1100564"},
  {"id":"tskTangoDeManzana","title":"Tango de Manzana","mood":"布宜诺斯艾利斯、探戈、屋顶追逐","file":"common/tango-de-manzana.mp3","isrc":"USUAN1100404"},
  {"id":"tskBassWalker","title":"Bass Walker","mood":"布宜诺斯艾利斯、探戈、屋顶追逐","file":"common/bass-walker.mp3","isrc":"USUAN1200071"},
  {"id":"tskIntrepid","title":"Intrepid","mood":"君士坦丁堡、夜市接头、追查货物","file":"common/intrepid.mp3","isrc":"USUAN1500062"},
  {"id":"tskDhaka","title":"Dhaka","mood":"君士坦丁堡、夜市接头、追查货物","file":"common/dhaka.mp3","isrc":"USUAN1400003"},
  {"id":"tskNoFrillsComparsa","title":"No Frills Comparsa","mood":"哈瓦那、舞台与后台、潜入失控","file":"common/no-frills-comparsa.mp3","isrc":"USUAN1100285"},
  {"id":"tskNoFrillsSalsa","title":"No Frills Salsa","mood":"哈瓦那、舞台与后台、潜入失控","file":"common/no-frills-salsa.mp3","isrc":"USUAN1100133"},
  {"id":"tskNorthernGlade","title":"Northern Glade","mood":"安克雷奇、冰原追猎、暴风雪","file":"common/northern-glade.mp3","isrc":"USUAN1800017"},
  {"id":"tskLongNoteFour","title":"Long Note Four","mood":"安克雷奇、冰原追猎、暴风雪","file":"common/long-note-four.mp3","isrc":"USUAN1100467"},
  {"id":"tskNilesBlues","title":"Nile's Blues","mood":"亚历山大港、阵营交锋、要塞突围","file":"common/niles-blues.mp3","isrc":"USUAN1100610"},
  {"id":"tskKillers","title":"Killers","mood":"亚历山大港、阵营交锋、要塞突围","file":"common/killers.mp3","isrc":"USUAN1600024"},
  {"id":"tskGhostpocalypse6CrossingTheThreshold","title":"Ghostpocalypse - 6 Crossing the Threshold","mood":"吉隆坡、雨夜幽魂、红伞旧怨","file":"common/ghostpocalypse-6-crossing-the-threshold.mp3","isrc":"USUAN1100663"},
  {"id":"tskTrepidation","title":"Trepidation","mood":"吉隆坡、雨夜幽魂、红伞旧怨","file":"common/trepidation.mp3","isrc":"USUAN1100034"},
  {"id":"tskGhostpocalypse1Departure","title":"Ghostpocalypse - 1 Departure","mood":"百慕大、异界漂流、寻找失踪者","file":"common/ghostpocalypse-1-departure.mp3","isrc":"USUAN1100668"},
  {"id":"tskNightmareMachine","title":"Nightmare Machine","mood":"百慕大、异界漂流、寻找失踪者","file":"common/nightmare-machine.mp3","isrc":"USUAN1700048"},
  {"id":"tskNightVigil","title":"Night Vigil","mood":"通古斯卡、密钥审判、异界决战","file":"common/night-vigil.mp3","isrc":"USUAN1900047"},
  {"id":"tskMovementProposition","title":"Movement Proposition","mood":"通古斯卡、密钥审判、异界决战","file":"common/movement-proposition.mp3","isrc":"USUAN1100778"},
  {"id":"eoteDespairAndTriumph","title":"Despair and Triumph","mood":"坠机冰原、寻找庇护、极地求生","file":"common/despair-and-triumph.mp3","isrc":"USUAN1400012"},
  {"id":"eoteMoorland","title":"Moorland","mood":"坠机冰原、寻找庇护、极地求生","file":"common/moorland.mp3","isrc":"USUAN1200106"},
  {"id":"eoteSpacialWinds","title":"Spacial Winds","mood":"风雪寻人、失踪伙伴、冰隙低语","file":"common/spacial-winds.mp3","isrc":"USUAN1100203"},
  {"id":"eoteInexorable","title":"Inexorable","mood":"风雪寻人、失踪伙伴、冰隙低语","file":"common/inexorable.mp3","isrc":"USUAN1200097"},
  {"id":"eoteDayOfChaos","title":"Day of Chaos","mood":"营地遇袭、黑雾围困、守住庇护","file":"common/day-of-chaos.mp3","isrc":"USUAN1300040"},
  {"id":"eoteDarkeningDevelopments","title":"Darkening Developments","mood":"营地遇袭、黑雾围困、守住庇护","file":"common/darkening-developments.mp3","isrc":"USUAN1100267"},
  {"id":"eoteEveningFallHarp","title":"Evening Fall (Harp)","mood":"记忆迷宫、伙伴往事、幻景救赎","file":"common/evening-fall-harp.mp3","isrc":"USUAN1100236"},
  {"id":"eoteLostTime","title":"Lost Time","mood":"记忆迷宫、伙伴往事、幻景救赎","file":"common/lost-time.mp3","isrc":"USUAN1500032"},
  {"id":"eoteCrossingTheChasm","title":"Crossing the Chasm","mood":"负重登山、险峻山道、远征不归","file":"common/crossing-the-chasm.mp3","isrc":"USUAN1700026"},
  {"id":"eoteLongRoadAheadB","title":"Long Road Ahead B","mood":"负重登山、险峻山道、远征不归","file":"common/long-road-ahead-b.mp3","isrc":"USUAN1100589"},
  {"id":"eoteSpacialHarvest","title":"Spacial Harvest","mood":"极地古城、异星遗迹、远古机关","file":"common/spacial-harvest.mp3","isrc":"USUAN1100653"},
  {"id":"eoteShadowlands3Machine","title":"Shadowlands 3 - Machine","mood":"极地古城、异星遗迹、远古机关","file":"common/shadowlands-3-machine.mp3","isrc":"USUAN1700036"},
  {"id":"eoteScpX2xUnseenPresence","title":"SCP-x2x (Unseen Presence)","mood":"冰下设施、探索封印、黑暗深处","file":"common/scp-x2x-unseen-presence.mp3","isrc":"USUAN2000008"},
  {"id":"eoteScpX4xMindLeech","title":"SCP-x4x (Mind Leech)","mood":"冰下设施、探索封印、黑暗深处","file":"common/scp-x4x-mind-leech.mp3","isrc":"USUAN2000010"},
  {"id":"eoteBlackVortex","title":"Black Vortex","mood":"邪雾苏醒、封印中枢、最后逃离","file":"common/black-vortex.mp3","isrc":"USUAN1300037"},
  {"id":"eoteTheComplex","title":"The Complex","mood":"邪雾苏醒、封印中枢、最后逃离","file":"common/the-complex.mp3","isrc":"USUAN1300025"},
  {id: "ticIceDemon",title: "Ice Demon",mood: "潮水洞穴中的空洞低鸣",file: "common/ice-demon.mp3",isrc: "USUAN1200061"},
  {id: "ticBentAndBroken",title: "Bent and Broken",mood: "失忆与水下追猎",file: "common/bent-and-broken.mp3",isrc: "USUAN1200087"},
  {id: "ticAwkwardMeeting",title: "Awkward Meeting",mood: "失踪案中的疑点与不安",file: "common/awkward-meeting.mp3",isrc: "USUAN1100574"},
  {id: "ticDistantTension",title: "Distant Tension",mood: "封锁小镇中的暗处目光",file: "common/distant-tension.mp3",isrc: "USUAN1100257"},
  {id: "ticDeepHaze",title: "Deep Haze",mood: "洪水逼近，逐街突围",file: "common/deep-haze.mp3",isrc: "USUAN1100886"},
  {id: "ticDarkTimes",title: "Dark Times",mood: "被淹没街区的沉重绝望",file: "common/dark-times.mp3",isrc: "USUAN1100747"},
  {id: "ticNightOfChaos",title: "Night of Chaos",mood: "礁石边的诡秘海雾",file: "common/night-of-chaos.mp3",isrc: "USUAN1300042"},
  {id: "ticDarknessIsComing",title: "Darkness is Coming",mood: "海底洞窟中的未知威胁",file: "common/darkness-is-coming.mp3",isrc: "USUAN1100584"},
  {id: "ticHitman",title: "Hitman",mood: "公路追逐的疾速节拍",file: "common/hitman.mp3",isrc: "USUAN1300013"},
  {id: "ticClashDefiant",title: "Clash Defiant",mood: "载具突围与险境对抗",file: "common/clash-defiant.mp3",isrc: "USUAN1600003"},
  {id: "ticDarkFog",title: "Dark Fog",mood: "灯塔迷雾与艰难抉择",file: "common/dark-fog.mp3",isrc: "USUAN1300031"},
  {id: "ticHush",title: "Hush",mood: "地下室潜伏与突然袭击",file: "common/hush.mp3",isrc: "USUAN1400004"},
  {id: "ticOppressiveGloom",title: "Oppressive Gloom",mood: "深潜者祭仪的压迫低音",file: "common/oppressive-gloom.mp3",isrc: "USUAN1100885"},
  {id: "ticAnxiety",title: "Anxiety",mood: "达贡巢穴中的持续紧张",file: "common/anxiety.mp3",isrc: "USUAN1100328"},
  {id: "ticTheDescent",title: "The Descent",mood: "沉向深海之城的终局推进",file: "common/the-descent.mp3",isrc: "USUAN1200094"},
  {id: "ticStormfront",title: "Stormfront",mood: "漩涡中的风暴与最后冲刺",file: "common/stormfront.mp3",isrc: "USUAN1200043"},
  { id: 'tcuVanishing', title: "Vanishing", mood: "庄园晚宴、失踪者、暮色疑云", file: 'common/vanishing.mp3', isrc: 'USUAN1600050' },
  { id: 'tcuEveningFallPiano', title: "Evening Fall (Piano)", mood: "庄园晚宴、失踪者、暮色疑云", file: 'common/evening-fall-piano.mp3', isrc: 'USUAN1100235' },
  { id: 'tcuThisHouse', title: "This House", mood: "庄园晚宴、失踪者、暮色疑云", file: 'common/this-house.mp3', isrc: 'USUAN1500055' },
  { id: 'tcuBabaYaga', title: "Baba Yaga", mood: "林间迷途、女巫集会、命运占卜", file: 'common/baba-yaga.mp3', isrc: 'USUAN1500079' },
  { id: 'tcuMystOnTheMoor', title: "Myst on the Moor", mood: "林间迷途、女巫集会、命运占卜", file: 'common/myst-on-the-moor.mp3', isrc: 'USUAN1600007' },
  { id: 'tcuSpellbound', title: "Spellbound", mood: "林间迷途、女巫集会、命运占卜", file: 'common/spellbound.mp3', isrc: 'USUAN1500061' },
  { id: 'tcuScpX5xOuterThoughts', title: "SCP-x5x (Outer Thoughts)", mood: "幽灵庄园、现实翻面、看守人追猎", file: 'common/scp-x5x-outer-thoughts.mp3', isrc: 'USUAN2000011' },
  { id: 'tcuOssuary4Animate', title: "Ossuary 4 - Animate", mood: "幽灵庄园、现实翻面、看守人追猎", file: 'common/ossuary-4-animate.mp3', isrc: 'USUAN1500046' },
  { id: 'tcuPhantasm', title: "Phantasm", mood: "幽灵庄园、现实翻面、看守人追猎", file: 'common/phantasm.mp3', isrc: 'USUAN1100113' },
  { id: 'tcuMetaphysik', title: "Metaphysik", mood: "女巫旧屋、异次元走廊、黑书秘密", file: 'common/metaphysik.mp3', isrc: 'USUAN1400056' },
  { id: 'tcuCrypto', title: "Crypto", mood: "女巫旧屋、异次元走廊、黑书秘密", file: 'common/crypto.mp3', isrc: 'USUAN1600013' },
  { id: 'tcuInnerSanctum', title: "Inner Sanctum", mood: "女巫旧屋、异次元走廊、黑书秘密", file: 'common/inner-sanctum.mp3', isrc: 'USUAN1100196' },
  { id: 'tcuOssuary5Rest', title: "Ossuary 5 - Rest", mood: "绞刑山墓地、异端幽魂、未了之事", file: 'common/ossuary-5-rest.mp3', isrc: 'USUAN1500047' },
  { id: 'tcuAnguish', title: "Anguish", mood: "绞刑山墓地、异端幽魂、未了之事", file: 'common/anguish.mp3', isrc: 'USUAN1400047' },
  { id: 'tcuLandOfTheDead', title: "Land of the Dead", mood: "绞刑山墓地、异端幽魂、未了之事", file: 'common/land-of-the-dead.mp3', isrc: 'USUAN1100179' },
  { id: 'tcuHiddenPast', title: "Hidden Past", mood: "秘社调查、机关钥匙、内殿阴谋", file: 'common/hidden-past.mp3', isrc: 'USUAN1600030' },
  { id: 'tcuHiddenWonders', title: "Hidden Wonders", mood: "秘社调查、机关钥匙、内殿阴谋", file: 'common/hidden-wonders.mp3', isrc: 'USUAN1700006' },
  { id: 'tcuMysticForce', title: "Mystic Force", mood: "秘社调查、机关钥匙、内殿阴谋", file: 'common/mystic-force.mp3', isrc: 'USUAN1500060' },
  { id: 'tcuShadowlands1Horizon', title: "Shadowlands 1 - Horizon", mood: "荒岛火盆、阵法仪式、阵营对峙", file: 'common/shadowlands-1-horizon.mp3', isrc: 'USUAN1700034' },
  { id: 'tcuShadowlands2Bridge', title: "Shadowlands 2 - Bridge", mood: "荒岛火盆、阵法仪式、阵营对峙", file: 'common/shadowlands-2-bridge.mp3', isrc: 'USUAN1700035' },
  { id: 'tcuFinalBattleOfTheDarkWizards', title: "Final Battle of the Dark Wizards", mood: "荒岛火盆、阵法仪式、阵营对峙", file: 'common/final-battle-of-the-dark-wizards.mp3', isrc: 'USUAN1500085' },
  { id: 'tcuTheEscalation', title: "The Escalation", mood: "阿卡姆裂口、连锁入侵、危机升级", file: 'common/the-escalation.mp3', isrc: 'USUAN1400041' },
  { id: 'tcuDarkling', title: "Darkling", mood: "阿卡姆裂口、连锁入侵、危机升级", file: 'common/darkling.mp3', isrc: 'USUAN1700050' },
  { id: 'tcuVolatileReaction', title: "Volatile Reaction", mood: "阿卡姆裂口、连锁入侵、危机升级", file: 'common/volatile-reaction.mp3', isrc: 'USUAN1400039' },
  { id: 'tcuOssuary3Words', title: "Ossuary 3 - Words", mood: "宇宙漂流、虚空吞噬、终末倒计时", file: 'common/ossuary-3-words.mp3', isrc: 'USUAN1500045' },
  { id: 'tcuSymmetry', title: "Symmetry", mood: "宇宙漂流、虚空吞噬、终末倒计时", file: 'common/symmetry.mp3', isrc: 'USUAN1900006' },
  { id: 'tcuShadowlands6ThePit', title: "Shadowlands 6 - The Pit", mood: "宇宙漂流、虚空吞噬、终末倒计时", file: 'common/shadowlands-6-the-pit.mp3', isrc: 'USUAN1700039' },
  { id: 'darkestChild', title: 'Darkest Child', mood: '诡秘的童谣，伴你四处调查', file: 'common/darkest-child.mp3', isrc: 'USUAN1100783' },
  { id: 'longNoteOne', title: 'Long note One', mood: '阴冷的长音，适合静静读故事', file: 'common/long-note-one.mp3', isrc: 'USUAN1100418' },
  { id: 'unseenHorrors', title: 'Unseen Horrors', mood: '看不见的恐惧正在逼近', file: 'common/unseen-horrors.mp3', isrc: 'USUAN1400043' },
  { id: 'ritual', title: 'Ritual', mood: '古老仪式里的低语', file: 'common/ritual.mp3', isrc: 'USUAN1100466' },
  { id: 'gatheringDarkness', title: 'Gathering Darkness', mood: '黑暗正在聚集', file: 'common/gathering-darkness.mp3', isrc: 'USUAN1100849' },
  { id: 'theDread', title: 'The Dread', mood: '从深处传来的低鸣', file: 'common/the-dread.mp3', isrc: 'USUAN1100048' },
  { id: 'darkWalk', title: 'Dark Walk', mood: '深夜穿行在街巷里', file: 'common/dark-walk.mp3', isrc: 'USUAN1100468' },
  { id: 'eveningOfChaos', title: 'Evening of Chaos', mood: '走调的钢琴，大幕将落', file: 'common/evening-of-chaos.mp3', isrc: 'USUAN1300041' },
  { id: 'danseMacabre', title: 'Danse Macabre', mood: '怪诞的舞曲，国王的晚宴', file: 'common/danse-macabre.mp3', isrc: 'USUAN1100546' },
  { id: 'echoesOfTime', title: 'Echoes of Time', mood: '远处的钟声，翻查旧档案', file: 'common/echoes-of-time.mp3', isrc: 'USUAN1300029' },
  { id: 'longNoteTwo', title: 'Long Note Two', mood: '漫长的低音，疗养院里的不安', file: 'common/long-note-two.mp3', isrc: 'USUAN1100420' },
  { id: 'ghostProcessional', title: 'Ghost Processional', mood: '幽灵在巴黎街头游行', file: 'common/ghost-processional.mp3', isrc: 'USUAN1100219' },
  { id: 'ossuarySixAir', title: 'Ossuary 6 - Air', mood: '黑星升起，异界涌动', file: 'common/ossuary-6-air.mp3', isrc: 'USUAN1500048' },
  { id: 'deadlyRoulette', title: 'Deadly Roulette', mood: '暗色爵士，赌场里的黑帮', file: 'common/deadly-roulette.mp3', isrc: 'USUAN1600033' },
  { id: 'dancesAndDames', title: 'Dances and Dames', mood: '黑色电影风格的爵士', file: 'common/dances-and-dames.mp3', isrc: 'USUAN1100595' },
  { id: 'chasePulse', title: 'Chase Pulse', mood: '急促的低音，逃离列车', file: 'common/chase-pulse.mp3', isrc: 'USUAN1100383' },
  { id: 'shadowlandsAntechamber', title: 'Shadowlands 5 - Antechamber', mood: '时空裂隙后的未知之门', file: 'common/shadowlands-5-antechamber.mp3', isrc: 'USUAN1700038' },
  { id: 'comePlayWithMe', title: 'Come Play with Me', mood: '童谣回荡在空荡的房间', file: 'common/come-play-with-me.mp3', isrc: 'USUAN1400042' },
  { id: 'iKnewAGuy', title: 'I Knew a Guy', mood: '深夜俱乐部里的低沉爵士', file: 'common/i-knew-a-guy.mp3', isrc: 'USUAN1100199' },
  { id: 'onTheGround', title: 'On the Ground', mood: '调查街巷时的黑色电影节拍', file: 'common/on-the-ground.mp3', isrc: 'USUAN1400030' },
  { id: 'decay', title: 'Decay', mood: '尘封档案中的不祥回声', file: 'common/decay.mp3', isrc: 'USUAN1100512' },
  { id: 'lightlessDawn', title: 'Lightless Dawn', mood: '黎明前仍未散去的阴影', file: 'common/lightless-dawn.mp3', isrc: 'USUAN1100655' },
  { id: 'rightBehindYou', title: 'Right Behind You', mood: '走廊尽头似乎有人跟随', file: 'common/right-behind-you.mp3', isrc: 'USUAN1100713' },
  { id: 'longNoteThree', title: 'Long Note Three', mood: '地下石室里的漫长低鸣', file: 'common/long-note-three.mp3', isrc: 'USUAN1100424' },
  { id: 'nightBreak', title: 'Night Break', mood: '急速崩塌中的脉冲声', file: 'common/night-break.mp3', isrc: 'USUAN1100380' },
  { id: 'theVoices', title: 'The Voices', mood: '林中仪式旁的非人低语', file: 'common/the-voices.mp3', isrc: 'USUAN1100046' },
  { id: 'shadowlandsSevenCodex', title: 'Shadowlands 7 - Codex', mood: '异界密文与失控的时空', file: 'common/shadowlands-7-codex.mp3', isrc: 'USUAN1700040' },
  { id: 'shadowlandsFourBreath', title: 'Shadowlands 4 - Breath', mood: '看不见的存在正在呼吸', file: 'common/shadowlands-4-breath.mp3', isrc: 'USUAN1700037' },
  { id: 'wretchedDestroyer', title: 'Wretched Destroyer', mood: '灾厄疾驰而来', file: 'common/wretched-destroyer.mp3', isrc: 'USUAN1700041' },
  { id: 'ossuaryOneBeginning', title: 'Ossuary 1 - A Beginning', mood: '华丽晚宴下的细微裂痕', file: 'common/ossuary-1-a-beginning.mp3', isrc: 'USUAN1500043' },
  { id: 'ossuarySevenResolve', title: 'Ossuary 7 - Resolve', mood: '异界尽头的悬而未决', file: 'common/ossuary-7-resolve.mp3', isrc: 'USUAN1500049' },
  { id: 'ossuaryTwoTurn', title: 'Ossuary 2 - Turn', mood: '祭坛和墓室里逐渐逼近的恐惧', file: 'common/ossuary-2-turn.mp3', isrc: 'USUAN1500044' },
  { id: 'magicForest', title: 'Magic Forest', mood: '丛林里似有目光追随', file: 'common/magic-forest.mp3', isrc: 'USUAN1600044' },
  { id: 'shamanistic', title: 'Shamanistic', mood: '雨林深处的鼓点与低语', file: 'common/shamanistic.mp3', isrc: 'USUAN1100353' },
  { id: 'invariance', title: 'Invariance', mood: '神庙机关逐渐加速', file: 'common/invariance.mp3', isrc: 'USUAN1100847' },
  { id: 'ancientRite', title: 'Ancient Rite', mood: '沉重的古代仪式', file: 'common/ancient-rite.mp3', isrc: 'USUAN1900048' },
  { id: 'rites', title: 'Rites', mood: '洞窟里的古老圣歌', file: 'common/rites.mp3', isrc: 'USUAN1100722' },
  { id: 'lostFrontier', title: 'Lost Frontier', mood: '迷雾中的失落边界', file: 'common/lost-frontier.mp3', isrc: 'USUAN1300039' },
  { id: 'gloomHorizon', title: 'Gloom Horizon', mood: '线索背后的阴影', file: 'common/gloom-horizon.mp3', isrc: 'USUAN1100813' },
  { id: 'enterTheMaze', title: 'Enter the Maze', mood: '陷阱和迷宫步步紧逼', file: 'common/enter-the-maze.mp3', isrc: 'USUAN1100782' },
  { id: 'penumbra', title: 'Penumbra', mood: '城市调查中的不安', file: 'common/penumbra.mp3', isrc: 'USUAN1200105' },
  { id: 'staticMotion', title: 'Static Motion', mood: '时空交错的异样节拍', file: 'common/static-motion.mp3', isrc: 'USUAN1200062' },
  { id: 'controlledChaos', title: 'Controlled Chaos', mood: '深渊中的危机加速', file: 'common/controlled-chaos.mp3', isrc: 'USUAN1200059' },
  { id: 'orion300xb', title: 'Orion 300XB', mood: '陌生文明发出的讯号', file: 'common/orion-300xb.mp3', isrc: 'USUAN1100697' },
  { id: 'digitalBark', title: 'Digital Bark', mood: '异星档案的电子噪声', file: 'common/digital-bark.mp3', isrc: 'USUAN1100260' },
  { id: 'itIsLost', title: 'It is Lost', mood: '时间尽头残存的希望', file: 'common/it-is-lost.mp3', isrc: 'USUAN1100190' },
  { id: 'interloper', title: 'Interloper', mood: '危机渐强，步步紧逼', file: 'common/interloper.mp3', isrc: 'USUAN1100401' },
  { id: 'truthInTheStones', title: 'Truth in the Stones', mood: '石刻中留下的古老真相', file: 'common/truth-in-the-stones.mp3', isrc: 'USUAN1700059' },
  { id: 'thunderDreams', title: 'Thunder Dreams', mood: '破碎纪元前的最后宁静', file: 'common/thunder-dreams.mp3', isrc: 'USUAN1200063' },
  { id: 'tdeDreamlike', title: 'Dreamlike', mood: '梦境门扉后的不安旋律', file: 'common/dreamlike.mp3', isrc: 'USUAN1100410' },
  { id: 'tdeAirPrelude', title: 'Air Prelude', mood: '云端远行与神秘国度', file: 'common/air-prelude.mp3', isrc: 'USUAN1100337' },
  { id: 'tdeUnnaturalSituation', title: 'Unnatural Situation', mood: '现实逐渐扭曲的阴影', file: 'common/unnatural-situation.mp3', isrc: 'USUAN1100464' },
  { id: 'tdeFloatingCities', title: 'Floating Cities', mood: '漂浮城邦与月下旅途', file: 'common/floating-cities.mp3', isrc: 'USUAN1600018' },
  { id: 'tdeFrozenStar', title: 'Frozen Star', mood: '冷原星空下的缟玛瑙城', file: 'common/frozen-star.mp3', isrc: 'USUAN1100356' },
  { id: 'tdeDreamsBecomeReal', title: 'Dreams Become Real', mood: '梦与现实交错的宁静', file: 'common/dreams-become-real.mp3', isrc: 'USUAN1500027' },
  { id: 'tdeSpiderEyes', title: 'Spider Eyes', mood: '蛛丝深处的持续悬疑', file: 'common/spider-eyes.mp3', isrc: 'USUAN1100526' },
  { id: 'tdeSoporific', title: 'Soporific', mood: '沉睡与迷失之间的低语', file: 'common/soporific.mp3', isrc: 'USUAN1100582' },
  {"id":"fhvFirefliesAndStardust","title":"Fireflies and Stardust","mood":"渡口上岸、海雾小镇、初见居民","file":"common/fireflies-and-stardust.mp3","isrc":"USUAN1600061"},
  {"id":"fhvAlmostBliss","title":"Almost Bliss","mood":"渡口上岸、海雾小镇、初见居民","file":"common/almost-bliss.mp3","isrc":"USUAN1900015"},
  {"id":"fhvEternalTerminal","title":"Eternal Terminal","mood":"废弃矿道、岩壁回音、矿车逃生","file":"common/eternal-terminal.mp3","isrc":"USUAN1700047"},
  {"id":"fhvIronHorseDistressed","title":"Iron Horse - Distressed","mood":"废弃矿道、岩壁回音、矿车逃生","file":"common/iron-horse-distressed.mp3","isrc":"USUAN1100736"},
  {"id":"fhvTheHouseOfLeaves","title":"The House of Leaves","mood":"旧宅探查、走廊异动、压迫渐强","file":"common/the-house-of-leaves.mp3","isrc":"USUAN1100710"},
  {"id":"fhvGhostStory","title":"Ghost Story","mood":"旧宅探查、走廊异动、压迫渐强","file":"common/ghost-story.mp3","isrc":"USUAN1300034"},
  {"id":"fhvWillowAndTheLight","title":"Willow and the Light","mood":"荒野勘察、风声渐息、异样动静","file":"common/willow-and-the-light.mp3","isrc":"USUAN1100591"},
  {"id":"fhvCrowdHammer","title":"Crowd Hammer","mood":"荒野勘察、风声渐息、异样动静","file":"common/crowd-hammer.mp3","isrc":"USUAN1500064"},
  {"id":"fhvSkyeCuillin","title":"Skye Cuillin","mood":"离岛寻踪、海雾潮声、失落往事","file":"common/skye-cuillin.mp3","isrc":"USUAN1100346"},
  {"id":"fhvThunderbird","title":"Thunderbird","mood":"离岛寻踪、海雾潮声、失落往事","file":"common/thunderbird.mp3","isrc":"USUAN1600017"},
  {"id":"fhvWaterPrelude","title":"Water Prelude","mood":"湿地低鸣、水下潜伏、沼泽危机","file":"common/water-prelude.mp3","isrc":"USUAN1100017"},
  {"id":"fhvTenebrousBrothersCarnivalMermaid","title":"Tenebrous Brothers Carnival - Mermaid","mood":"湿地低鸣、水下潜伏、沼泽危机","file":"common/tenebrous-brothers-carnival-mermaid.mp3","isrc":"USUAN1100671"},
  {"id":"fhvFolkRound","title":"Folk Round","mood":"林间夜探、诡异枝影、迷途与追猎","file":"common/folk-round.mp3","isrc":"USUAN1100357"},
  {"id":"fhvZombieChase","title":"Zombie Chase","mood":"林间夜探、诡异枝影、迷途与追猎","file":"common/zombie-chase.mp3","isrc":"USUAN1100005"},
  {"id":"fhvRainsWillFall","title":"Rains Will Fall","mood":"雨晨整备、屋檐滴水、暂时平静","file":"common/rains-will-fall.mp3","isrc":"USUAN1100723"},
  {"id":"fhvFeatherWaltz","title":"Feather Waltz","mood":"雨晨整备、屋檐滴水、暂时平静","file":"common/feather-waltz.mp3","isrc":"USUAN1100658"},
  {"id":"fhvSouthernGothic","title":"Southern Gothic","mood":"农舍围守、黑暗逼近、破晓前的鏖战","file":"common/southern-gothic.mp3","isrc":"USUAN2300004"},
  {"id":"fhvHidingYourReality","title":"Hiding Your Reality","mood":"农舍围守、黑暗逼近、破晓前的鏖战","file":"common/hiding-your-reality.mp3","isrc":"USUAN1700081"},
  {"id":"fhvAscendingTheVale","title":"Ascending the Vale","mood":"金色晨曦、果园静候、宴前整备","file":"common/ascending-the-vale.mp3","isrc":"USUAN1600064"},
  {"id":"fhvCattails","title":"Cattails","mood":"金色晨曦、果园静候、宴前整备","file":"common/cattails.mp3","isrc":"USUAN1100743"},
  {"id":"fhvDuetMusette","title":"Duet Musette","mood":"长桌烛火、暮色聚拢、不祥的宴席","file":"common/duet-musette.mp3","isrc":"USUAN1100250"},
  {"id":"fhvAncientMysteryWaltzAllegro","title":"Ancient Mystery Waltz (Allegro)","mood":"长桌烛火、暮色聚拢、不祥的宴席","file":"common/ancient-mystery-waltz-allegro.mp3","isrc":"USUAN2100005"},
  {"id":"fhvVanes","title":"Vanes","mood":"光色异变、山谷崩裂、终局抉择","file":"common/vanes.mp3","isrc":"USUAN1100788"},
  {"id":"fhvMagistar","title":"Magistar","mood":"光色异变、山谷崩裂、终局抉择","file":"common/magistar.mp3","isrc":"USUAN1900003"},
  {"id":"tdcCoolVibes","title":"Cool Vibes","mood":"Slow speakeasy jazz","file":"common/cool-vibes.mp3","isrc":"USUAN1100863"},
  {"id":"tdcSmokingGun","title":"Smoking Gun","mood":"Gritty back-room tension","file":"common/smoking-gun.mp3","isrc":"USUAN1100345"},
  {"id":"tdcDeepNoise","title":"Deep Noise","mood":"A low, breathing drone","file":"common/deep-noise.mp3","isrc":"USUAN1100381"},
  {"id":"tdcDrumsOfTheDeep","title":"Drums of the Deep","mood":"Drums under the surf","file":"common/drums-of-the-deep.mp3","isrc":"USUAN1400021"},
  {"id":"tdcWithTheSea","title":"With the Sea","mood":"A still, reflective piano","file":"common/with-the-sea.mp3","isrc":"USUAN1100008"},
  {"id":"tdcAftermath","title":"Aftermath","mood":"Murky textures and silt","file":"common/aftermath.mp3","isrc":"USUAN1100575"},
  {"id":"tdcSimplex","title":"Simplex","mood":"A slow pulse through the hive","file":"common/simplex.mp3","isrc":"USUAN1200024"},
  {"id":"tdcSatiate","title":"Satiate","mood":"Mounting string dissonance","file":"common/satiate.mp3","isrc":"USUAN1200055"},
  {"id":"tdcCheeZeeCavesV2","title":"Chee Zee Caves V2","mood":"Cavernous echoes","file":"common/chee-zee-caves-v2.mp3","isrc":"USUAN1100853"},
  {"id":"tdcTheChamber","title":"The Chamber","mood":"A vault awakening","file":"common/the-chamber.mp3","isrc":"USUAN1100400"},
  {"id":"tdcVulcan","title":"Vulcan","mood":"Bells and disjointed flutes","file":"common/vulcan.mp3","isrc":"USUAN1100525"},
  {"id":"tdcDragonAndToast","title":"Dragon and Toast","mood":"Slow mineral resonance","file":"common/dragon-and-toast.mp3","isrc":"USUAN1100251"},
  {"id":"tdcRiverOfIo","title":"River of Io","mood":"A suspenseful crossing","file":"common/river-of-io.mp3","isrc":"USUAN1600065"},
  {"id":"tdcUndaunted","title":"Undaunted","mood":"Cinematic drums in the storm","file":"common/undaunted.mp3","isrc":"USUAN1400025"},
  {"id":"tdcHallsOfTheUndead","title":"Halls of the Undead","mood":"A dark burial chamber","file":"common/halls-of-the-undead.mp3","isrc":"USUAN1100355"},
  {"id":"tdcTheSecondComingInstrumental","title":"The Second Coming Instrumental","mood":"Brass for the awakening","file":"common/the-second-coming-instrumental.mp3","isrc":"USUAN1100502"},
  {"id":"tdcDisquiet","title":"Disquiet","mood":"A somber piano in the rain","file":"common/disquiet.mp3","isrc":"USUAN1500036"},
  {"id":"tdcDarkDance","title":"Dark Dance","mood":"An accelerating nocturne","file":"common/dark-dance.mp3","isrc":"USUAN1100398"},
  {"id":"tdcUnlight","title":"Unlight","mood":"Abrasive cosmic dread","file":"common/unlight.mp3","isrc":"USUAN1100878"},
  {"id":"tdcColossus","title":"Colossus","mood":"Orchestral surge","file":"common/colossus.mp3","isrc":"USUAN1100358"},
  {"id":"boaFirePrelude","title":"Fire Prelude","mood":"校园夜色、暗火初燃、诡谲蔓延","file":"common/fire-prelude.mp3","isrc":"USUAN1100228"},
  {"id":"boaConstance","title":"Constance","mood":"火势加剧、校园搜寻、迫近危机","file":"common/constance.mp3","isrc":"USUAN1100850"},
  {"id":"boaNightOnTheDocksTrumpet","title":"Night on the Docks - Trumpet","mood":"阿卡姆迷雾、深夜街巷、黑色侦探","file":"common/night-on-the-docks-trumpet.mp3","isrc":"USUAN1100136"},
  {"id":"boaSpyGlass","title":"Spy Glass","mood":"盘问嫌疑人、暗线追踪、餐馆密谈","file":"common/spy-glass.mp3","isrc":"USUAN1500058"},
  {"id":"boaThePyre","title":"The Pyre","mood":"地下火祭、焚烧仪式、远古余烬","file":"common/the-pyre.mp3","isrc":"USUAN1100846"},
  {"id":"boaFinalCount","title":"Final Count","mood":"水闸奔涌、俄洛寇斯现身、终局决战","file":"common/final-count.mp3","isrc":"USUAN1100657"},
  {"id":"cobScpX6xHopes","title":"SCP-x6x (Hopes)","mood":"滨水区疑案、悲凉追索、水街迷雾","file":"common/scp-x6x-hopes.mp3","isrc":"USUAN2000012"},
  {"id":"cobRedletter","title":"Redletter","mood":"血月升空、暗巷捕食、紧迫危机","file":"common/redletter.mp3","isrc":"USUAN1100714"},
  {"id":"cobIndustrialCinematic","title":"Industrial Cinematic","mood":"肉类加工厂、昼夜潜入、冷峻铁幕","file":"common/industrial-cinematic.mp3","isrc":"USUAN1600047"},
  {"id":"cobGiantWyrm","title":"Giant Wyrm","mood":"地下深窟、血疫源头、畸形巨兽","file":"common/giant-wyrm.mp3","isrc":"USUAN1600035"},
  {"id":"cobGrandDarkWaltzAllegro","title":"Grand Dark Waltz Allegro","mood":"北区顶层晚宴、暗流华尔兹、宾客试探","file":"common/grand-dark-waltz-allegro.mp3","isrc":"USUAN2100020"},
  {"id":"cobNerves","title":"Nerves","mood":"门厅血夜、伏击爆发、终局突围","file":"common/nerves.mp3","isrc":"USUAN1100698"},
]
export const MUSIC_PLAYLISTS = Object.freeze({
  common: Object.freeze(MUSIC_TRACKS.filter(track => track.file.startsWith('common/')).map(track => track.id)),
  ...Object.fromEntries(Object.entries(SCENARIO_MUSIC).map(([campaignId, chapters]) => [
    campaignId, Object.freeze([...new Set(Object.values(chapters).flatMap(chapter => chapter.tracks))]),
  ])),
  ...SCENARIO_PLAYLISTS,
})
export function musicTracksForPlaylist(id) {
  const ids = MUSIC_PLAYLISTS[id] || MUSIC_PLAYLISTS.common
  return ids.map(trackId => MUSIC_TRACKS.find(track => track.id === trackId)).filter(Boolean)
}
const KEY = 'arkham-music-v1'
const clock = seconds => Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '0:00'

export function createMusicPlayer(h) {
  let saved = {}
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
  let playlistId = 'common', playlist = musicTracksForPlaylist(playlistId)
  let index = Number.isInteger(saved.index) && playlist[saved.index] ? saved.index : 0
  let loopOne = saved.loopOne === true
  // error / configWarningKey 存的是词典 key（不是成品文案），切换语言时仍然能重新翻译。
  let active = false, expanded = false, error = '', pending = false, generation = 0
  let waitingGesture = false
  let refreshTicket = 0, configWarning = '', configWarningKey = '', lastRequestedPlaylist = null, refreshAutoplay = false
  const audio = new Audio()
  audio.preload = 'none'
  audio.volume = Number.isFinite(saved.volume) ? Math.max(0, Math.min(1, saved.volume)) : .3
  audio.muted = saved.muted === true
  audio.loop = loopOne
  const save = () => {
    saved = { index, playlistId, trackId: playlist[index]?.id, loopOne, volume: audio.volume, muted: audio.muted }
    try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch {}
  }
  const button = (label, text, onclick, extra = {}) => h('button', { type: 'button', 'aria-label': label, title: label, onclick, ...extra }, text)
  const title = h('strong')
  const status = h('small')
  const launcher = button(t('music.launcher.expand'), '', () => { expanded = !expanded; update(); if (expanded) refreshPlaylist() }, { className: 'ah-music-launcher', 'aria-controls': 'ah-music-panel' })
  launcher.append(h('span', { className: 'ah-music-note', 'aria-hidden': 'true' }, '♫'), h('span', {}, title, status))
  const miniPlay = button(t('music.play'), '▶', toggle, { className: 'ah-music-mini' })
  const heading = h('strong', {}, t('music.heading'))
  const now = h('strong', { className: 'ah-music-now' })
  const mood = h('span', { className: 'ah-music-mood' })
  const play = button(t('music.play'), '▶', toggle, { className: 'ah-music-play' })
  const repeat = button(t('music.repeat.list'), t('music.repeat.listText'), () => { loopOne = !loopOne; audio.loop = loopOne; save(); update() })
  const seek = h('input', { type: 'range', min: 0, max: 100, step: .1, value: 0, 'aria-label': t('music.seek'), oninput: () => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 100 * audio.duration; updateTime() } })
  const time = h('span', { className: 'ah-music-time' })
  const mute = button(t('music.mute'), '♪', () => { audio.muted = !audio.muted; save(); update() })
  const volume = h('input', { type: 'range', min: 0, max: 100, step: 1, value: audio.volume * 100, 'aria-label': t('music.volume'), oninput: () => { audio.volume = Number(volume.value) / 100; audio.muted = false; save(); update() } })
  const volumeText = h('span')
  const feedback = h('p', { className: 'ah-music-feedback', role: 'status' })
  let trackButtons = []
  const trackList = h('div', { className: 'ah-music-tracks' })
  function rebuildTracks() {
    trackButtons = playlist.map((track, n) => button(t('music.track.play', { title: track.title }), '', () => select(n, true), { className: 'ah-music-track' }))
    trackButtons.forEach((el, n) => el.append(h('span', { className: 'ah-music-number' }, String(n + 1).padStart(2, '0')), h('span', {}, h('strong', {}, playlist[n].title), h('small', {}, playlist[n].mood))))
    trackList.replaceChildren(...trackButtons)
  }
  rebuildTracks()
  const link = (text, href) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text)
  const closeButton = button(t('music.launcher.collapse'), '×', () => { expanded = false; update(); launcher.focus() })
  const previousButton = button(t('music.prev'), '❮', () => select(index - 1, true))
  const nextButton = button(t('music.next'), '❯', () => select(index + 1, true))
  const refreshButton = button(t('music.refresh'), t('music.refresh.button'), () => refreshPlaylist())
  const footerLabel = h('span', {}, t('music.footer.label'))
  const footerNote = h('span', {}, t('music.footer.note'))
  const creditsLink = link(t('music.footer.credits'), '/mods/arkhamhorror/audio/music/CREDITS.txt')
  const panel = h('section', { id: 'ah-music-panel', className: 'ah-music-panel', 'aria-label': t('music.panel') },
    h('header', {}, heading, closeButton),
    h('div', { className: 'ah-music-record', 'aria-hidden': 'true' }, h('span', {}, 'AH')),
    now, mood,
    h('div', { className: 'ah-music-controls' }, previousButton, play, nextButton, repeat),
    seek, time,
    h('div', { className: 'ah-music-volume' }, mute, volume, volumeText),
    feedback, refreshButton, trackList,
    h('footer', {}, footerLabel, link('Kevin MacLeod', 'https://incompetech.com/'), ' · ', link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), h('br'), footerNote, creditsLink))
  const root = h('aside', { className: 'ah-music', 'aria-label': t('music.player.aria'), onkeydown: e => { if (e.key === 'Escape' && expanded) { e.stopPropagation(); expanded = false; update(); launcher.focus() } } }, panel, h('div', { className: 'ah-music-dock' }, launcher, miniPlay))

  // 播放器 DOM 长期存活（createMusicPlayer 只调用一次）：切换语言时只刷新静态文案与 aria、重算动态标签，
  // 不重建音频、不丢弃当前播放状态。订阅只注册一次；组件没有销毁生命周期，监听保持到页面结束。
  function setControlLabel(node, key) {
    const text = t(key)
    node.setAttribute('aria-label', text)
    node.title = text
  }
  function syncTrackLabels() {
    trackButtons.forEach((el, n) => el.setAttribute('aria-label', t('music.track.play', { title: playlist[n].title })))
  }
  function applyStaticText() {
    heading.textContent = t('music.heading')
    panel.setAttribute('aria-label', t('music.panel'))
    root.setAttribute('aria-label', t('music.player.aria'))
    seek.setAttribute('aria-label', t('music.seek'))
    volume.setAttribute('aria-label', t('music.volume'))
    setControlLabel(closeButton, 'music.launcher.collapse')
    setControlLabel(previousButton, 'music.prev')
    setControlLabel(nextButton, 'music.next')
    setControlLabel(refreshButton, 'music.refresh')
    refreshButton.textContent = t('music.refresh.button')
    footerLabel.textContent = t('music.footer.label')
    footerNote.textContent = t('music.footer.note')
    creditsLink.textContent = t('music.footer.credits')
    syncTrackLabels()
  }
  applyStaticText()
  subscribeLocaleChange(() => { applyStaticText(); update() })

  function updateTime() {
    const duration = audio.duration
    seek.disabled = !Number.isFinite(duration) || duration <= 0
    if (document.activeElement !== seek) seek.value = duration > 0 ? audio.currentTime / duration * 100 : 0
    time.textContent = `${clock(audio.currentTime)} / ${clock(duration)}`
    seek.setAttribute('aria-valuetext', time.textContent)
  }
  function update() {
    const track = playlist[index]
    const playing = !audio.paused && !error
    root.classList.toggle('is-playing', playing)
    panel.hidden = !expanded
    launcher.setAttribute('aria-expanded', String(expanded))
    launcher.setAttribute('aria-label', expanded ? t('music.launcher.collapse') : t('music.launcher.expand'))
    launcher.title = launcher.getAttribute('aria-label')
    title.textContent = track?.title || t('music.now.empty')
    status.textContent = error ? t('music.status.error') : pending ? t('music.status.loading') : playing ? t('music.status.playing') : waitingGesture ? t('music.status.waitingGesture') : t('music.status.paused')
    now.textContent = track?.title || t('music.now.empty'); mood.textContent = track?.mood || t('music.mood.empty')
    for (const control of [play, miniPlay]) {
      control.textContent = playing || pending ? 'Ⅱ' : '▶'
      control.setAttribute('aria-label', playing || pending ? t('music.pause') : t('music.play'))
      control.title = control.getAttribute('aria-label')
      control.disabled = !track
    }
    repeat.textContent = loopOne ? t('music.repeat.oneText') : t('music.repeat.listText')
    repeat.setAttribute('aria-label', loopOne ? t('music.repeat.one') : t('music.repeat.list'))
    repeat.title = repeat.getAttribute('aria-label')
    repeat.setAttribute('aria-pressed', String(loopOne))
    mute.textContent = audio.muted || audio.volume === 0 ? '♪ ×' : '♪'
    mute.setAttribute('aria-label', audio.muted ? t('music.unmute') : t('music.mute'))
    mute.title = mute.getAttribute('aria-label')
    mute.setAttribute('aria-pressed', String(audio.muted))
    volumeText.textContent = `${Math.round(audio.volume * 100)}%`
    const warning = configWarningKey ? t(configWarningKey) : configWarning
    feedback.textContent = error ? t(error) : warning
    feedback.hidden = !(error || warning)
    trackButtons.forEach((el, n) => el.setAttribute('aria-current', String(n === index)))
    updateTime()
  }
  // cache=cdn: the hall downloads a missing track once, then serves it as a local file.
  const trackUrl = track => '/mods/arkhamhorror/audio/music/' + track.file.split('/').map(encodeURIComponent).join('/') + (track.custom ? '' : '?cache=cdn')
  function source() { return trackUrl(playlist[index]) }
  // The hall finishes caching the whole file before answering, so a one-byte range warms the local copy.
  const prefetched = new Set()
  function prefetch(track) {
    if (!track || prefetched.has(track.file)) return
    prefetched.add(track.file)
    fetch(trackUrl(track), { headers: { Range: 'bytes=0-0' } })
      .then(response => { if (!response.ok) prefetched.delete(track.file); return response.body?.cancel() })
      .catch(() => prefetched.delete(track.file))
  }
  function waitForGesture(enabled) {
    waitingGesture = enabled
    for (const event of ['click', 'keydown']) {
      document.removeEventListener(event, unlock)
      if (enabled) document.addEventListener(event, unlock)
    }
  }
  function unlock(event) {
    if (!event.isTrusted || !active || !waitingGesture || pending) return
    if (event.type === 'keydown' && (event.repeat || ['Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes(event.key))) return
    start()
  }
  async function start() {
    if (!active || !playlist.length) return
    const ticket = ++generation
    waitForGesture(false)
    error = ''; pending = true
    if (!audio.getAttribute('src') || audio.error) { audio.src = source(); audio.load() }
    update()
    try { await audio.play() } catch (err) {
      if (ticket === generation && active) {
        if (err.name === 'NotAllowedError') waitForGesture(true)
        else if (err.name !== 'AbortError') error = 'music.error.play'
      }
    } finally { if (ticket === generation) { pending = false; update() } }
  }
  function pause() { generation++; refreshAutoplay = false; pending = false; waitForGesture(false); audio.pause(); update() }
  function toggle() { if (error) start(); else if (!audio.paused || pending) pause(); else start() }
  function select(n, autoplay) {
    if (!playlist.length) return
    pause(); index = (n + playlist.length) % playlist.length
    error = ''; audio.src = source(); audio.load(); save(); update()
    if (autoplay) start()
  }
  audio.addEventListener('ended', () => { if (active && !loopOne) select(index + 1, true) })
  // Only after the current track is playing, so the two downloads never compete.
  audio.addEventListener('playing', () => { if (active && !loopOne) prefetch(playlist[(index + 1) % playlist.length]) })
  audio.addEventListener('error', () => { pending = false; error = 'music.error.load'; update() })
  for (const event of ['play', 'pause', 'loadedmetadata', 'durationchange', 'volumechange']) audio.addEventListener(event, update)
  audio.addEventListener('timeupdate', updateTime)
  window.addEventListener('pagehide', pause)
  async function refreshPlaylist(autoplay = false) {
    autoplay = autoplay || refreshAutoplay
    refreshAutoplay = autoplay
    const ticket = ++refreshTicket, requestedId = playlistId, intent = generation
    try {
      const response = await fetch('/api/mods/arkhamhorror/music/playlist?id=' + encodeURIComponent(requestedId), { cache: 'no-store' })
      if (!response.ok) throw new Error('playlist read failed')
      const result = await response.json()
      if (ticket !== refreshTicket || requestedId !== playlistId) return
      refreshAutoplay = false
      if (!Array.isArray(result.tracks) || result.playlistId !== requestedId) throw new Error('invalid playlist format')
      configWarning = (result.warnings || []).join('；'); configWarningKey = ''
      const resume = active && generation === intent && (autoplay || !audio.paused || pending || waitingGesture)
      const previous = playlist[index]
      const currentIndex = result.tracks.findIndex(t => t.file === previous?.file)
      const changed = JSON.stringify(result.tracks) !== JSON.stringify(playlist)
      if (changed) {
        const keepPlaying = currentIndex >= 0 && !!audio.getAttribute('src')
        if (!keepPlaying) { pause(); audio.removeAttribute('src') }
        playlist = result.tracks
        index = keepPlaying ? currentIndex : saved.playlistId === playlistId
          ? Math.max(0, playlist.findIndex(t => t.id === saved.trackId)) : 0
        error = ''; rebuildTracks(); save(); update()
        if (!keepPlaying && resume) start()
        else if (autoplay && resume && audio.paused) start()
      } else {
        update()
        if (autoplay && resume) start()
      }
    } catch {
      if (ticket !== refreshTicket || requestedId !== playlistId) return
      refreshAutoplay = false
      configWarning = ''; configWarningKey = 'music.warning.refresh'
      update()
      if (autoplay && active && generation === intent) start()
    }
  }
  update()
  return {
    render(enabled, nextPlaylistId = playlistId) {
      nextPlaylistId = MUSIC_PLAYLISTS[nextPlaylistId] ? nextPlaylistId : 'common'
      let resumeAfterSwitch = false
      if (nextPlaylistId !== playlistId) {
        refreshTicket++
        const wasActive = active
        resumeAfterSwitch = wasActive && (!audio.paused || pending || waitingGesture)
        if (wasActive) pause()
        playlistId = MUSIC_PLAYLISTS[nextPlaylistId] ? nextPlaylistId : 'common'
        playlist = musicTracksForPlaylist(playlistId)
        // A new chapter starts with its curated opening track; reloads restore
        // the selected track only in the same playlist (including old saves).
        index = !saved.playlistId || saved.playlistId === playlistId
          ? Math.max(0, playlist.findIndex(track => track.id === saved.trackId)) : 0
        audio.removeAttribute('src'); error = ''; rebuildTracks(); update()
      }
      const entering = enabled && !active
      if (!enabled && active) { refreshTicket++; pause(); expanded = false; update() }
      active = enabled
      // Only start on entry. Table/hub updates must not undo a manual pause.
      if (entering || (enabled && resumeAfterSwitch)) refreshPlaylist(true)
      else if (enabled && nextPlaylistId !== lastRequestedPlaylist) refreshPlaylist()
      lastRequestedPlaylist = nextPlaylistId
      return enabled ? root : null
    },
  }
}
