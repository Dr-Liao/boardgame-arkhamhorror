import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const output = fileURLToPath(new URL('../../../artifacts/arkham-polish', import.meta.url))
mkdirSync(output,{recursive:true})
async function fixture(page) {
  let session
  await page.route('**/api/start',async route=>{
    const response=await route.fetch({postData:JSON.stringify({modId:'arkhamhorror',settings:{legacyAutoStart:true,playerCount:2,playerInvestigator:'01001',seed:'cinematic'}})})
    const body=await response.json();session=body.session
    session.state.pendingChoice=null;session.state.currentSeat=0;session.state.phase='investigation'
    session.state.investigators[0].hand=['01087','01025'];session.state.investigators[0].resources=20
    // 手牌是注入的，标准牌组不一定含 01025；补上卡牌定义，否则 UI 只能给通用置灰理由。
    session.state.cards['01025']={code:'01025',type:'skill',name:'凶蛮打击',faction:'guardian',cost:0,level:0,traits:['Practiced']}
    session.state.legalMoves=[{action:'play',cardId:'01087',label:'装备手电筒'}]
    await route.fulfill({response,json:body})
  })
  await page.route('**/api/session?*',route=>route.fulfill({json:{ok:true,session}}))
  await page.goto('/index.html');await page.locator('.bg-card').filter({hasText:'诡镇奇谈'}).click()
  await page.getByRole('button',{name:'开始新游戏'}).click()
  await expect(page.locator('.ah-cinematic')).toBeVisible()
  return {get session(){return session},async update(change) {
    change(session);session.state.revision++
    await page.getByRole('button',{name:'刷新局势'}).click()
    await expect(page.locator('.ah-table')).toHaveAttribute('data-revision',String(session.state.revision))
  }}
}

for(const width of [1440,390])test(`P1 themed attacks use real table anchors and retain readable targets (${width})`,async({page})=>{
  test.setTimeout(100_000)
  await page.setViewportSize({width,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await f.update(s=>{
    const inv=s.state.investigators[0]
    inv.assets.push({id:'p1-source',code:'04204',uses:4,exhausted:false})
    s.state.enemies=[{id:'p1-enemy',code:'ghoulMinion',originalCode:'01160',name:'食尸鬼爪牙',health:40,damageTaken:0,fight:2,evade:2,damage:1,horror:1,location:inv.location,engagedSeat:0}]
    inv.engaged=['p1-enemy']
  })
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  for(const [code,style] of [['04305','flamethrower'],['04204','bow'],['02263','acid'],['02014','hound'],['05190','bottle'],['04310','voidSpell'],['05118','enchantedBlade'],['07159','abyssalTome']]) {
    // Freeze a visible impact frame inside the browser rather than sampling it
    // after an arbitrary driver/screenshot delay. Resume after visual assertions.
    await page.evaluate(style=>{
      window.p1Frozen=null;window.p1Animations=[]
      let frames=0
      const observe=()=>{
        const fx=document.querySelector('.ah-themed-fx.is-impact'),hit=fx?.querySelector('.ah-p1-hit')
        if(fx?.dataset.style===style&&hit&&Number(getComputedStyle(hit).opacity)>.45) {
          window.p1Animations=fx.getAnimations({subtree:true})
          for(const animation of window.p1Animations)animation.pause()
          window.p1Frozen=style
        } else if(frames++<600)requestAnimationFrame(observe)
      }
      requestAnimationFrame(observe)
    },style)
    await f.update(s=>{
      s.state.investigators[0].assets.find(a=>a.id==='p1-source').code=code
      const before=structuredClone(s.state),seq=Math.max(-1,...s.events.map(e=>e.seq??-1))+1
      s.state.enemies[0].damageTaken++
      s.events.push({seq,type:'presentation',kind:'attack',direction:'outgoing',attackStyle:style,weaponCode:code,assetId:'p1-source',seat:0,enemyId:'p1-enemy',name:'食尸鬼爪牙',location:before.investigators[0].location,damage:1,success:true,tableState:before},
        {seq:seq+1,type:'presentation',kind:'checkpoint',tableState:structuredClone(s.state)})
    })
    const scene=page.locator('.ah-themed-fx')
    await expect(scene).toHaveAttribute('data-style',style)
    const fx=page.locator('.ah-themed-fx.is-impact')
    await expect(fx).toHaveAttribute('data-style',style)
    await expect(fx.locator('.ah-combat-caption')).toContainText('食尸鬼爪牙')
    await expect.poll(()=>page.evaluate(()=>window.p1Frozen)).toBe(style)
    const anchors=await page.evaluate(()=>{
      const marker=document.querySelector('.ah-p1-hit').getBoundingClientRect()
      const nodes=[...document.querySelectorAll('.ah-table [data-interaction="enemy:p1-enemy"]')]
      const target=(nodes.find(el=>el.closest('.ah-engagement-cards'))||nodes[0]).getBoundingClientRect()
      const caption=document.querySelector('.ah-themed-fx .ah-combat-caption').getBoundingClientRect()
      return {distance:Math.hypot(marker.x+marker.width/2-target.x-target.width/2,marker.y+marker.height/2-target.y-target.height/2),left:caption.x,right:caption.right,
        opacity:Number(getComputedStyle(document.querySelector('.ah-p1-hit')).opacity)}
    })
    expect(anchors.distance).toBeLessThan(20)
    expect(anchors.opacity).toBeGreaterThan(.2)
    expect(anchors.left).toBeGreaterThanOrEqual(0);expect(anchors.right).toBeLessThanOrEqual(width)
    await page.screenshot({path:`../../artifacts/arkham-attack-audit/p1/real-${style}-${width}.png`})
    await page.evaluate(()=>{for(const animation of window.p1Animations)animation.play()})
    await expect(page.locator('.ah-themed-fx')).toHaveCount(0)
    await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  }
})

for(const width of [1440,390])test(`P0 direct damage restores lethal targets and handles discarded sources on the real table (${width})`,async({page})=>{
  await page.setViewportSize({width,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await f.update(s=>{
    const inv=s.state.investigators[0]
    inv.assets.push({id:'p0-cop',code:'01018',damage:0,horror:0,exhausted:false})
    s.state.enemies=[{id:'p0-enemy',code:'ghoulMinion',originalCode:'01160',name:'食尸鬼爪牙',health:1,damageTaken:0,fight:2,evade:2,damage:1,horror:1,location:inv.location,engagedSeat:0}]
    inv.engaged=['p0-enemy']
  })
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  await f.update(s=>{
    s.state.investigators[0].assets=s.state.investigators[0].assets.filter(a=>a.id!=='p0-cop')
    const before=structuredClone(s.state),seq=Math.max(-1,...s.events.map(e=>e.seq??-1))+1
    s.state.enemies=[];s.state.investigators[0].engaged=[]
    s.events.push({seq,type:'presentation',kind:'directDamage',style:'impact',code:'01018',assetId:'p0-cop',sourceName:'巡警',seat:0,location:before.investigators[0].location,damage:1,
      targets:[{enemyId:'p0-enemy',name:'食尸鬼爪牙',damage:1}],tableState:before},
      {seq:seq+1,type:'presentation',kind:'checkpoint',tableState:structuredClone(s.state)})
  })
  const fx=page.locator('.ah-direct-fx.is-impact')
  await expect(fx).toBeVisible()
  await expect(fx.locator('.ah-combat-caption')).toContainText('巡警 → 食尸鬼爪牙 · 1 伤害')
  const box=await fx.locator('.ah-combat-caption').boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x+box.width).toBeLessThanOrEqual(width)
  await expect(page.locator('.ah-table [data-interaction="enemy:p0-enemy"]').first()).toBeVisible()
  await page.waitForTimeout(140)
  const anchors=await page.evaluate(()=>{
    const marker=document.querySelector('.ah-direct-mark').getBoundingClientRect()
    const nodes=[...document.querySelectorAll('.ah-table [data-interaction="enemy:p0-enemy"]')]
    const target=(nodes.find(el=>el.closest('.ah-engagement-cards'))||nodes[0]).getBoundingClientRect()
    return {x:Math.abs(marker.x+marker.width/2-target.x-target.width/2),y:Math.abs(marker.y+marker.height/2-target.y-target.height/2)}
  })
  expect(anchors.x).toBeLessThan(20)
  expect(anchors.y).toBeLessThan(20)
  await page.screenshot({path:`../../artifacts/arkham-attack-audit/p0-real-table-${width}.png`})
  await expect(page.locator('.ah-direct-fx')).toHaveCount(0)
  await expect(page.locator('.ah-table [data-interaction="enemy:p0-enemy"]')).toHaveCount(0)
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
})
test('交战区真实卡牌播放攻击和受击动画，地图保持可见',async({page})=>{
  await page.setViewportSize({width:1440,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await f.update(s=>{
    const inv=s.state.investigators[0]
    s.state.enemies=[{id:'attack-enemy',code:'ghoulMinion',originalCode:'01160',name:'食尸鬼爪牙',health:3,damageTaken:0,fight:2,evade:2,damage:1,horror:1,location:inv.location,engagedSeat:0}]
    inv.engaged=['attack-enemy']
  })
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  const enemy=page.locator('.ah-engagement-cards [data-interaction="enemy:attack-enemy"]')
  await expect(enemy.locator('.ah-table-art')).toHaveAttribute('data-image-state','displayable')
  const update=direction=>f.update(s=>{
    const before=structuredClone(s.state),seq=Math.max(-1,...s.events.map(e=>e.seq??-1))+1
    if(direction==='outgoing')s.state.enemies[0].damageTaken++
    else s.state.investigators[0].damage++
    s.events.push({seq,type:'presentation',kind:'attack',direction,seat:0,enemyId:'attack-enemy',name:'食尸鬼爪牙',damage:1,success:true,tableState:before},
      {seq:seq+1,type:'presentation',kind:'checkpoint',tableState:structuredClone(s.state)})
  })
  await update('outgoing')
  await expect(page.locator('.ah-combat-fx.is-impact')).toBeVisible()
  await expect(enemy).toBeVisible()
  await expect(page.locator('.ah-cinematic')).toHaveCount(0)
  await page.screenshot({path:output+'combat-outgoing.png'})
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  await update('incoming')
  await expect(page.locator('.ah-combat-fx.is-impact')).toBeVisible()
  await expect(page.locator('.ah-combat-caption')).toContainText('受到「食尸鬼爪牙」攻击')
  await page.screenshot({path:output+'combat-incoming.png'})
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
})

test('开场依次拍脸故事导入与初始密谋卡',async({page})=>{
  const f=await fixture(page),scene=page.locator('.ah-cinematic')
  await expect(scene).toHaveAccessibleName('故事导入')
  await scene.getByRole('button',{name:'继续',exact:true}).click()
  await expect(scene).toHaveAccessibleName('密谋揭示')
  await expect(scene.locator('.ah-cinematic-detail')).toContainText(f.session.state.agendas[0].text)
  await expect(scene.locator('.ah-table-art')).toHaveAttribute('data-art-code',f.session.state.agendas[0].originalCode||f.session.state.agendas[0].code)
})

test('全屏幕卡导入、正常和非行动手牌置灰，反应窗口仍可投入',async({page})=>{
  await page.setViewportSize({width:1440,height:960})
  const f=await fixture(page), scene=page.locator('.ah-cinematic')
  await expect(scene.getByRole('button',{name:'暂停',exact:true})).toHaveCount(0)
  await expect(scene).toHaveAccessibleName('故事导入')
  await expect(scene.locator('.ah-cinematic-detail')).toContainText('1925年9月18日')
  await expect(scene.locator('.ah-cinematic-detail')).toContainText('讨论这些怪异的事件')
  await expect(scene.locator('.ah-table-art')).toHaveAttribute('data-art-code',f.session.state.acts[0].originalCode||f.session.state.acts[0].code)
  await expect(scene.locator('.ah-table-art')).toHaveAttribute('data-image-state','displayable')
  await expect(scene.locator('.ah-table-art img')).toBeVisible()
  await scene.locator('.ah-table-art img').evaluate(img=>img.decode())
  expect(await scene.locator('.ah-table-art img').evaluate(img=>getComputedStyle(img).objectFit)).toBe('contain')
  expect(await page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(true)
  await page.screenshot({path:output+'combat-story-intro.png',animations:'disabled'})
  await page.setViewportSize({width:390,height:844})
  expect(await scene.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
  await expect(scene.getByRole('button',{name:'跳过演出'})).toBeInViewport()
  await expect(scene.locator('.ah-table-art img')).toBeInViewport()
  const storyText=scene.locator('.ah-cinematic-detail')
  await storyText.evaluate(el=>{el.scrollTop=el.scrollHeight})
  expect(await storyText.evaluate(el=>Math.abs(el.scrollHeight-el.scrollTop-el.clientHeight)<2)).toBe(true)
  await page.screenshot({path:output+'combat-story-intro-mobile.png',animations:'disabled'})
  await page.setViewportSize({width:1440,height:960})
  await scene.getByRole('button',{name:'跳过演出'}).click()
  const cards=page.locator('.ah-hand-card')
  await expect(cards.nth(0)).toHaveAttribute('data-card-available','true')
  await expect(cards.nth(1)).toHaveAttribute('data-card-available','false')
  expect(await cards.nth(1).locator('.ah-table-art').evaluate(el=>getComputedStyle(el).filter)).toContain('grayscale(1)')
  await expect(cards.nth(1)).toHaveAttribute('aria-description','技能牌仅能在技能检定时投入。')
  await cards.nth(1).hover()
  await expect(page.locator('.ah-card-inspection-reason')).toHaveText('技能牌仅能在技能检定时投入。')
  await cards.nth(1).click()
  await expect(page.locator('.ah-context-reason')).toHaveText('技能牌仅能在技能检定时投入。')
  await f.update(s=>{s.state.currentSeat=1;s.state.legalMoves=[]})
  await expect(page.locator('.ah-hand-card.ah-card-unavailable')).toHaveCount(2)
  await cards.nth(1).click({button:'right'})
  await expect(page.getByRole('dialog',{name:'卡牌详情'})).toBeVisible()
  await page.getByRole('button',{name:'关闭卡牌详情'}).click()
  await f.update(s=>{
    s.state.pendingChoice={id:'commit-test',kind:'commit',seat:0,options:[{id:'1',label:'投入技能'}]}
    s.state.legalMoves=[{action:'choose',choiceId:'commit-test',optionId:'1',label:'投入技能'}]
  })
  await expect(cards.nth(1)).toHaveAttribute('data-card-available','true')
  await expect(cards.nth(0)).toHaveAttribute('data-card-available','false')
})

test('悬浮预览完整显示横向场景和密谋，竖向卡牌及窄屏不裁切',async({page})=>{
  await page.setViewportSize({width:1440,height:960})
  await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  const preview=page.locator('.ah-card-inspection')
  const checkPreview=async(landscape)=>{
    await expect(preview).toBeVisible()
    const img=preview.locator('img:not([hidden])')
    await img.evaluate(el=>el.decode())
    await expect.poll(()=>img.evaluate(el=>getComputedStyle(el).objectFit)).toBe('contain')
    const dimensions=await img.evaluate(el=>{
      const r=el.getBoundingClientRect(), p=el.closest('.ah-card-inspection').getBoundingClientRect()
      return {ratio:el.naturalWidth/el.naturalHeight,boxRatio:r.width/r.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom,p:{left:p.left,top:p.top,right:p.right,bottom:p.bottom}}
    })
    expect(dimensions.boxRatio).toBeCloseTo(dimensions.ratio,1)
    expect(dimensions.ratio>1).toBe(landscape)
    expect(dimensions.left).toBeGreaterThanOrEqual(dimensions.p.left)
    expect(dimensions.right).toBeLessThanOrEqual(dimensions.p.right)
    expect(dimensions.bottom).toBeLessThanOrEqual(dimensions.p.bottom)
    expect(dimensions.top).toBeGreaterThanOrEqual(0)
    expect(dimensions.right).toBeLessThanOrEqual(page.viewportSize().width)
    expect(dimensions.bottom).toBeLessThanOrEqual(page.viewportSize().height)
  }
  for(const card of await page.locator('.ah-story-book .ah-script-card').all()){
    await expect(card.locator('.ah-table-art')).toHaveAttribute('data-image-state','displayable')
    await card.hover();await checkPreview(true)
  }
  await page.screenshot({path:output+'story-hover-complete.png',animations:'disabled'})
  await page.setViewportSize({width:390,height:844})
  await page.mouse.move(0,0)
  await page.locator('.ah-story-book .ah-script-card').first().hover()
  await checkPreview(true)
  await page.locator('.ah-reference-card').hover();await checkPreview(false)
  await page.setViewportSize({width:900,height:420})
  await page.mouse.move(0,0)
  await page.locator('.ah-reference-card').hover()
  await checkPreview(false)
})

test('故事幕等待玩家手动继续，经过一分钟也不会自动关闭',async({page})=>{
  await fixture(page)
  const scene=page.locator('.ah-cinematic')
  await expect(scene.locator('.ah-table-art')).toHaveAttribute('data-image-state','displayable')
  await page.clock.install()
  await page.clock.fastForward(60000)
  await expect(scene).toBeVisible()
  await scene.getByRole('button',{name:'继续',exact:true}).click()
  // 开场排队两个故事幕：故事导入 → 密谋揭示；两个都要手动继续。
  await expect(scene).toHaveAccessibleName('密谋揭示')
  await scene.getByRole('button',{name:'继续',exact:true}).click()
  await expect(scene).toHaveCount(0)
  expect(await page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
})

test('局内查看信息和选牌重绘不会把已加载卡图换回占位块',async({page})=>{
  await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  const selector='.ah-story-book .ah-table-art,.ah-map-node .ah-table-art,.ah-hand-card .ah-table-art,.ah-command-roster .ah-table-art'
  await expect.poll(()=>page.locator(selector).evaluateAll(nodes=>nodes.every(el=>el.dataset.imageState==='displayable'))).toBe(true)
  await page.locator(selector).evaluateAll(nodes=>{window.tableImages=nodes})
  const stable=()=>page.evaluate(async()=>{
    for(let i=0;i<5;i++) {
      await new Promise(requestAnimationFrame)
      if(!window.tableImages.every(el=>el.isConnected && el.dataset.imageState==='displayable'))return false
    }
    return true
  })
  await page.getByRole('button',{name:'局势',exact:true}).click()
  expect(await stable()).toBe(true)
  await page.getByRole('button',{name:'关闭局势详情'}).click()
  await page.locator('.ah-hand-card').first().click()
  expect(await stable()).toBe(true)
  await page.locator('.ah-script-card[data-interaction="act:current"]').click()
  await expect(page.getByRole('dialog',{name:'卡牌详情'})).toBeVisible()
  expect(await stable()).toBe(true)
  await page.clock.install()
  await page.clock.fastForward(60000)
  await expect(page.getByRole('dialog',{name:'卡牌详情'})).toBeVisible()
  await page.getByRole('button',{name:'关闭卡牌详情'}).click()
})
test('批量返回的自动阶段按事件顺序演出，重绘不重播，减弱动效保留说明',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  const pausedAt = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: new Date(pausedAt.getTime() - 10_000) })
  await page.clock.pauseAt(pausedAt)
  const events=[
    {kind:'phase',phase:'enemy',round:1,text:'猎手开始行动'},
    {kind:'automatic',phase:'enemy',round:1,text:'食尸鬼攻击罗兰',code:'01160',effect:'attack',damage:1,horror:1},
    {kind:'phase',phase:'upkeep',round:1,text:'重整所有卡牌'},
    {kind:'automatic',phase:'upkeep',round:1,text:'罗兰抽取 1 张牌，获得 1 资源'},
    {kind:'phase',phase:'mythos',round:2,text:'密谋增加 1 点毁灭'},
    {kind:'story',title:'密谋推进',name:'黑暗降临',code:'01105',face:'back',flip:true,text:'翻页结算'},
  ]
  await f.update(s=>{for(const cue of events)s.events.push({seq:s.events.length,type:'info',text:cue.text,presentation:cue})})
  await page.clock.runFor(100)
  const scene=page.locator('.ah-phase-scene,.ah-cinematic')
  await expect(scene).toHaveAttribute('data-phase','enemy')
  await expect(page.locator('.ah-cinematic')).toHaveCount(0)
  const bounds=await scene.boundingBox(), viewport=await page.locator('.ah-map-viewport').boundingBox()
  expect(bounds.width*bounds.height).toBeLessThan(viewport.width*viewport.height/2)
  await expect(scene.getByRole('button',{name:'下一步',exact:true})).toHaveCount(0)
  await page.clock.runFor(1400)
  await expect(scene.locator('.ah-cinematic-detail')).toHaveText('食尸鬼攻击罗兰')
  const hit = scene.locator('.ah-cinematic-hit')
  await expect(hit).toHaveText('1 · 1')
  await expect(hit.getByRole('img', { name: '生命' })).toBeVisible()
  await expect(hit.getByRole('img', { name: '理智' })).toBeVisible()
  await expect(page.locator('.ah-phase-world-cue[data-effect="attack"]')).toBeVisible()
  await expect(page.locator('.ah-phase-ring')).toBeVisible()
  expect(await scene.evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0)
  await expect(scene.locator('.ah-table-art')).toHaveAttribute('data-image-state','displayable')
  await expect(scene.locator('.ah-table-art img')).toBeVisible()
  await scene.locator('.ah-table-art img').evaluate(img=>img.decode())
  await page.screenshot({path:output+'combat-enemy-sequence.png',animations:'disabled'})
  await page.setViewportSize({width:390,height:844})
  await page.clock.runFor(60)
  await expect(scene).toBeInViewport()
  await expect(scene.getByRole('button',{name:'跳过演出',exact:true})).toBeInViewport()
  expect((await scene.boundingBox()).height).toBeLessThan((await page.locator('.ah-map-viewport').boundingBox()).height*.6)
  await expect(page.locator('.ah-phase-world-cue[data-effect="attack"]')).toBeInViewport()
  await expect(page.locator('.ah-phase-ring')).toBeInViewport()
  await page.screenshot({path:output+'combat-map-phase-mobile.png',animations:'disabled'})
  await page.setViewportSize({width:1400,height:950})
  await page.clock.runFor(60)
  await page.clock.runFor(1400)
  await expect(scene).toHaveAttribute('data-phase','upkeep')
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await page.clock.runFor(1400)
  await expect(scene.locator('.ah-cinematic-detail')).toContainText('获得 1 资源')
  await page.clock.runFor(1400)
  await expect(scene).toHaveAttribute('data-phase','mythos')
  await page.clock.runFor(1400)
  await expect(scene).toHaveAccessibleName('密谋推进')
  await expect(page.locator('.ah-phase-world-cue')).toHaveCount(0)
  await scene.getByRole('button',{name:'跳过演出'}).click()
  await expect(scene).toHaveCount(0)
  await page.getByRole('button',{name:'刷新局势'}).click()
  await expect(scene).toHaveCount(0)
  expect(await page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
})

for (const width of [1440, 390]) test(`抽到妄想症会从玩家牌库揭示再结算 (${width})`, async ({ page }) => {
  const [{ fixture: engineFixture, move }, { viewState, viewEvents }] = await Promise.all([
    import('./core-fixture.mjs'), import('../src/integration/observation.js'),
  ])
  await page.setViewportSize({ width, height: 844 })
  const f = await fixture(page)
  await page.getByRole('button', { name: '跳过演出' }).click()
  const engine = engineFixture('01003', 2)
  engine.investigators[0].deck.push('01097')
  engine.revision = f.session.state.revision + 1
  await f.update(session => { session.state = { ...viewState(engine, 0), revision: session.state.revision } })
  await page.route('**/api/move', async route => {
    const session = f.session
    const events = viewEvents(move(engine, route.request().postDataJSON().move), 0)
    const firstSeq = Math.max(-1, ...session.events.map(event => event.seq ?? -1)) + 1
    session.events.push(...events.map((event, index) => ({ ...event, seq: firstSeq + index })))
    session.state = viewState(engine, 0)
    await route.fulfill({ json: { ok: true, session } })
  })

  await page.locator('.ah-dock-deck').click()
  const scene = page.getByRole('region', { name: '弱点揭示' })
  const back = scene.locator('.ah-weakness-reveal-back')
  const resources = page.locator('.ah-pool-resource strong')
  await expect(back).toHaveAttribute('src', /back_player\.webp$/)
  await expect(back).toHaveCount(0)
  await expect(scene.locator('.is-weakness .ah-table-art')).toHaveAttribute('data-image-state', 'displayable')
  await expect(scene.locator('.is-weakness img:not([hidden])')).toBeInViewport()
  await expect(scene).toContainText('妄想症')
  await expect(resources).toHaveText('30')
  await expect(scene.getByRole('button', { name: '跳过演出' })).toBeInViewport()
  expect(await scene.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true)
  if (width === 1440) await expect(scene).toHaveCount(0, { timeout: 8000 })
  else await scene.getByRole('button', { name: '跳过演出' }).click()
  await expect(resources).toHaveText('0')
  await page.getByRole('button', { name: '刷新局势' }).click()
  await expect(scene).toHaveCount(0)
})

test('顶部阶段提示无溢出，遭遇牌堆抽牌翻面，检定来源和逐次混乱抽取可见',async({page})=>{
  await page.setViewportSize({width:1440,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await expect(page.locator('.ah-encounter-deck img')).toBeVisible()
  const source={label:'遭遇检定',name:'腐烂残骸',code:'01163'}
  await f.update(s=>{
    s.state.skillTest={seat:0,skill:'willpower',difficulty:3,printedValue:2,baseValue:3,value:3,stage:'ST.2',committed:[],source}
    s.state.pendingChoice={id:'encounter-test',kind:'commit',seat:0,prompt:'罗兰·班克斯的意志检定：投入手牌后可检定或求助。',options:[{id:'done',label:'开始检定'}]}
    s.state.legalMoves=[{action:'choose',choiceId:'encounter-test',optionId:'done'}]
  })
  await expect(page.locator('.ah-test-context')).toHaveText('遭遇检定 · 腐烂残骸')
  await expect(page.locator('.ah-test-preview strong')).toContainText('意志 2')
  await expect(page.locator('.ah-test-modifier')).toHaveText('+1')
  await expect(page.locator('.ah-test-preview')).toHaveAttribute('aria-label','意志：基础 2，修正 +1，当前 3，难度 3')
  await page.locator('.ah-test-source').click()
  await expect(page.getByRole('dialog',{name:'卡牌详情'})).toBeVisible()
  await page.getByRole('button',{name:'关闭卡牌详情'}).click()
  await page.screenshot({path:output+'encounter-test-context.png',animations:'disabled'})
  await f.update(s=>{
    for(const cue of [
      {kind:'automatic',phase:'upkeep',round:1,effect:'resource',seat:1,delta:1,text:'黛西·沃克获得 1 资源（当前 4）。'},
      {kind:'automatic',phase:'mythos',round:2,effect:'encounter',seat:0,code:'01163',name:'腐烂残骸',text:'罗兰·班克斯遭遇「腐烂残骸」'},
      {kind:'chaos',token:'skull',seat:0,name:'罗兰·班克斯',skill:'willpower',difficulty:3,source},
      {kind:'chaos',token:'-1',seat:0,name:'罗兰·班克斯',skill:'willpower',difficulty:3,source},
      {kind:'test',drawn:['-1'],success:false,name:'罗兰·班克斯',skill:'willpower',difficulty:3,value:2,source},
    ])s.events.push({seq:s.events.length,type:'presentation',...cue})
  })
  const scene=page.locator('.ah-phase-scene')
  await expect(scene).toHaveAttribute('data-phase','upkeep')
  expect((await scene.boundingBox()).y).toBeLessThan(100)
  expect(await scene.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1)).toBe(true)
  expect((await scene.locator('.ah-cinematic-counter').boundingBox()).width).toBeLessThanOrEqual(60)
  await page.screenshot({path:output+'upkeep-top-panel.png',animations:'disabled'})
  await expect(scene).toHaveAttribute('data-phase','mythos')
  await expect(scene.locator('.ah-encounter-reveal-back')).toBeVisible()
  await expect(scene.locator('.ah-encounter-reveal-back')).toHaveCount(0)
  await expect(scene.locator('.is-encounter .ah-table-art')).toHaveAttribute('data-image-state','displayable')
  await expect(scene.locator('.ah-cinematic-detail')).toContainText('腐烂残骸')
  await page.screenshot({path:output+'encounter-draw-reveal.png',animations:'disabled'})
  await page.setViewportSize({width:390,height:844})
  await expect(scene.getByRole('button',{name:'跳过演出',exact:true})).toBeInViewport()
  await expect(scene.locator('.is-encounter img:not([hidden])')).toBeInViewport()
  expect(await scene.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
  await page.screenshot({path:output+'encounter-draw-mobile.png',animations:'disabled'})
  const chaos=page.locator('.ah-chaos-reveal')
  await expect(chaos).toHaveAttribute('data-token','skull')
  await expect(chaos).toHaveAttribute('data-revealed','true')
  await expect(chaos.locator('.ah-chaos-reveal-token')).toHaveAccessibleName('骷髅')
  await expect(chaos.locator('.ah-chaos-reveal-token img')).toHaveAttribute('src',/ct-skull\.webp$/)
  expect(await chaos.locator('.ah-chaos-reveal-token img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true)
  await expect(chaos).toContainText('腐烂残骸')
  await page.screenshot({path:output+'chaos-draw-mobile.png',animations:'disabled'})
  await chaos.getByRole('button',{name:'继续',exact:true}).click()
  await expect(chaos).toHaveAttribute('data-token','-1')
  await expect(chaos).toHaveAttribute('data-revealed','true')
  await chaos.getByRole('button',{name:'继续',exact:true}).click()
  await expect(page.locator('.ah-fx-banner')).toContainText('检定失败')
  await expect(chaos).toHaveCount(0)
})

test('规则代号检定来源（呆若木鸡 frozenInFear）按原卡号加载卡图',async({page})=>{
  await page.setViewportSize({width:1440,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await f.update(s=>{
    // 夜之狂热的威胁卡在引擎里用规则代号 frozenInFear，卡图与详情只认真实卡号 01164。
    s.state.cards['frozenInFear']={code:'frozenInFear',originalCode:'01164',name:'呆若木鸡',nameZh:'呆若木鸡',type:'treachery',
      text:'你每回合第一次执行移动/攻击/躲避需额外 1 行动。回合结束意志（3）检定成功则弃掉。',
      textZh:'显现 - 将呆若木鸡放置入场，放到你的威胁区域。\n你每轮第一次执行以下行动(移动、攻击、或躲避)之一，须支付额外1个行动。\n强制 - 当你的回合结束时：检定[willpower](3)。如果你检定成功，弃掉呆若木鸡。'}
    const inv=s.state.investigators[0]
    inv.threat=[...(inv.threat||[]),{id:'fear',code:'frozenInFear',originalCode:'01164',name:'呆若木鸡'}]
    const source={label:'回合结束',name:'呆若木鸡',code:'frozenInFear'}
    s.state.skillTest={seat:0,skill:'willpower',difficulty:3,printedValue:2,baseValue:3,value:3,stage:'ST.2',committed:[],source}
    s.state.pendingChoice={id:'fear-test',kind:'commit',seat:0,prompt:'罗兰·班克斯的意志检定：投入手牌后可检定或求助。',options:[{id:'done',label:'开始检定'}]}
    s.state.legalMoves=[{action:'choose',choiceId:'fear-test',optionId:'done'}]
  })
  // 威胁区缩略卡与底栏「检定来源」缩略图都必须走真实卡号 01164。
  const threatArt=page.locator('.ah-threat-zone .ah-minicard .ah-table-art').first()
  await expect(threatArt).toHaveAttribute('data-art-code','01164')
  await expect(threatArt).toHaveAttribute('data-image-state','displayable')
  await expect(threatArt.locator('img')).toHaveAttribute('src',/\/01164\.(?:avif|webp)(?:\?|$)/)
  const source=page.locator('.ah-test-source')
  await expect(source).toHaveAttribute('data-card-code','01164')
  const sourceArt=source.locator('.ah-table-art')
  await expect(sourceArt).toHaveAttribute('data-art-code','01164')
  await expect(sourceArt).toHaveAttribute('data-image-state','displayable')
  await expect(sourceArt.locator('img')).toBeVisible()
  await expect(sourceArt.locator('img')).toHaveAttribute('src',/\/01164\.(?:avif|webp)(?:\?|$)/)
  await expect(sourceArt.locator('img')).toHaveJSProperty('complete',true)
  await source.click()
  const detail=page.getByRole('dialog',{name:'卡牌详情'})
  await expect(detail).toBeVisible()
  await expect(detail).toContainText('呆若木鸡')
  await page.getByRole('button',{name:'关闭卡牌详情'}).click()
  await page.screenshot({path:`${output}/test-source-rule-code.png`,animations:'disabled'})
  // 同类规则代号：梦中的拉莱耶（dreamsOfRlyeh → 01171，解除威胁检定）也按原卡号取图。
  await f.update(s=>{
    s.state.cards['dreamsOfRlyeh']={code:'dreamsOfRlyeh',originalCode:'01171',name:'梦中的拉莱耶',nameZh:'梦中的拉莱耶',type:'treachery'}
    s.state.skillTest.source={label:'解除威胁',name:'梦中的拉莱耶',code:'dreamsOfRlyeh'}
  })
  await expect(source).toHaveAttribute('data-card-code','01171')
  await expect(sourceArt).toHaveAttribute('data-art-code','01171')
})


for(const width of [1440,390])test(`enemy attacks use actual table anchors (${width})`,async({page})=>{
  test.setTimeout(90000)
  await page.setViewportSize({width,height:960})
  const f=await fixture(page)
  await page.getByRole('button',{name:'跳过演出'}).click()
  await f.update(s=>{
    const inv=s.state.investigators[0]
    s.state.enemies=[{id:'enemy-fx',code:'ghoulPriest',originalCode:'01116',name:'食尸鬼祭司',health:40,damageTaken:0,fight:4,evade:4,damage:2,horror:2,location:inv.location,engagedSeat:0}]
    inv.engaged=['enemy-fx']
  })
  await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  for(const [family,group,damage,horror,stage] of [['ghoulPriest','claw',1,0,'threat'],['hastur','psychic',0,2,'harm'],['azathoth','psychic',1,1,'threat']]) {
    await page.evaluate(stage=>{
      window.enemyFrozen=false;window.enemyAnimations=[];let frames=0
      const observe=()=>{
        const fx=document.querySelector('.ah-combat-fx[data-stage="'+stage+'"]')
        const mark=fx?.querySelector(stage==='threat'?'.is-signature':'.is-contact')
        if(mark&&Number(getComputedStyle(mark).opacity)>.45) {
          window.enemyAnimations=fx.getAnimations({subtree:true});window.enemyAnimations.forEach(a=>a.pause());window.enemyFrozen=true
        }else if(frames++<600)requestAnimationFrame(observe)
      };requestAnimationFrame(observe)
    },stage)
    await f.update(s=>{
      const before=structuredClone(s.state),inv=s.state.investigators[0]
      if(family==='azathoth'){before.enemies=[];s.state.enemies=[];inv.engaged=[]}
      const base={direction:'incoming',seat:0,name:family,location:inv.location,attackStyle:group,enemyFamily:family,damage,horror,...(family==='azathoth'?{sourceKind:'global'}:{enemyId:'enemy-fx'})}
      s.events.push({seq:s.events.length,type:'presentation',kind:'attack',...base,presentationStage:'threat',tableState:before})
      s.events.push({seq:s.events.length,type:'presentation',kind:'enemyHarm',...base,presentationStage:'harm',targets:[{seat:0,damage,horror}],tableState:before})
      inv.damage+=damage;inv.horror+=horror
      s.events.push({seq:s.events.length,type:'presentation',kind:'checkpoint',tableState:structuredClone(s.state)})
    })
    await expect.poll(()=>page.evaluate(()=>window.enemyFrozen)).toBe(true)
    const fx=page.locator('.ah-combat-fx[data-stage="'+stage+'"]')
    await expect(fx.locator('.ah-combat-caption')).toBeInViewport()
    expect(await fx.locator('.ah-combat-caption').evaluate(el=>Number(getComputedStyle(el).opacity))).toBe(1)
    const mark=fx.locator(stage==='threat'?'.is-signature':'.is-contact')
    expect(await mark.evaluate(el=>Number(getComputedStyle(el).opacity))).toBeGreaterThan(.3)
    if(stage==='harm') {
      await expect(fx.locator('.ah-enemy-harm-number')).toHaveText('−2 ◉')
      const position=await mark.evaluate(el=>({x:parseFloat(el.style.left),y:parseFloat(el.style.top)}))
      const target=await page.locator('.ah-map-investigator[data-seat="0"]').first().boundingBox()
      expect(Math.hypot(position.x-target.x-target.width/2,position.y-target.y-target.height/2)).toBeLessThan(20)
    }
    await page.screenshot({path:`../../artifacts/arkham-enemy-attack-audit/implementation/real-${family}-${width}.png`})
    await page.evaluate(()=>window.enemyAnimations.forEach(a=>a.play()))
    await expect.poll(()=>page.locator('.ah-table').evaluate(el=>el.classList.contains('ah-presenting'))).toBe(false)
  }
})
