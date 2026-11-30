import { test, expect } from '@playwright/test'
import { enemy, fixture, legalMoves, move } from './core-fixture.mjs'
import { viewEvents, viewState } from '../src/integration/observation.js'

async function openTable(page, engine) {
  let session
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addLocatorHandler(page.getByRole('button', { name: '跳过演出' }), button => button.click())
  await page.route('**/mods/arkhamhorror/img/thumbs/zh/cards/510{09,10}.webp*', route => route.fulfill({ status: 404 }))
  await page.route('**/api/start', async route => {
    const response = await route.fetch({ postData: {
      modId: 'arkhamhorror', settings: { legacyAutoStart: true, playerCount: 1, seed: 'acceptance-50-a-dwl' },
    } })
    const body = await response.json()
    session = body.session
    engine.legalMoves = legalMoves(engine, 0)
    session.state = viewState(engine, 0)
    await route.fulfill({ response, json: body })
  })
  await page.route('**/api/session?*', route => route.fulfill({ json: { ok: true, session } }))
  await page.route('**/api/move', async route => {
    const events = viewEvents(move(engine, route.request().postDataJSON().move), 0)
    const firstSeq = Math.max(-1, ...(session.events || []).map(event => event.seq ?? -1)) + 1
    session.events = [...(session.events || []), ...events.map((event, index) => ({ ...event, seq: firstSeq + index }))]
    session.state = viewState(engine, 0)
    await route.fulfill({ json: { ok: true, session } })
  })
  await page.goto('/index.html')
  await page.locator('.bg-card').filter({ hasText: '诡镇奇谈' }).click()
  await page.getByRole('button', { name: '开始新游戏' }).click()
  await expect(page.locator('.ah-table')).toBeVisible()
  return errors
}

const handCard = (page, code) => page.locator(`[data-card-code="${code}"][data-interaction^="hand:0:"]`)
const foeCard = (page, id) => page.locator(`[data-interaction="enemy:${id}"]`).first()

for (const width of [1440, 390]) {
  test(`51009 攻击失败后从手牌打出并在牌桌选择另一个敌人 (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const engine = fixture('01001')
    const inv = engine.investigators[0]
    inv.hand = ['51009']
    const attacked = enemy(engine, { name: '本次攻击目标', fight: inv.combat + 3 })
    const redirected = enemy(engine, { name: '改选的目标', engagedSeat: null })
    const errors = await openTable(page, engine)
    await foeCard(page, attacked.id).press('Enter')
    await page.getByRole('button', { name: '对该目标行动' }).press('Enter')
    await page.getByRole('button', { name: /攻击.*本次攻击目标/ }).first().press('Enter')
    await page.getByRole('button', { name: '开始检定', exact: true }).press('Enter')
    const card = handCard(page, '51009')
    await expect(card).toHaveClass(/ah-choice-option-direct/)
    await card.press('Enter')
    await expect.poll(() => engine.pendingChoice?.source).toBe('51009')
    await page.getByRole('button', { name: '改选的目标', exact: true }).press('Enter')
    await expect.poll(() => engine.enemies.find(item => item.id === redirected.id).damageTaken).toBe(1)
    expect(engine.enemies.find(item => item.id === attacked.id).damageTaken).toBe(0)
    expect(engine.investigators[0].discard).toContain('51009')
    expect(errors).toEqual([])
  })

  test(`51010 从手牌投入高难检定并在牌桌完成结算 (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const engine = fixture('01001')
    const inv = engine.investigators[0]
    inv.hand = ['51010']
    const at = engine.locations.find(location => location.id === inv.location)
    at.shroud = inv.intellect + 3
    at.clues = 1
    const errors = await openTable(page, engine)
    await page.getByRole('button', { name: /调查「书房」/ }).press('Enter')
    const card = handCard(page, '51010')
    await expect(card).toHaveClass(/ah-choice-option-direct/)
    await card.press('Enter')
    await expect.poll(() => engine.skillTest?.committed.some(committed => committed.code === '51010')).toBe(true)
    await page.getByRole('button', { name: '开始检定', exact: true }).press('Enter')
    await expect.poll(() => engine.investigators[0].clues).toBe(1)
    expect(engine.lastTestResult.value).toBe(inv.intellect + 2 + 3)
    expect(engine.investigators[0].discard).toContain('51010')
    expect(errors).toEqual([])
  })
}
