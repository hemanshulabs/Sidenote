import { expect, test, type Locator, type Page } from '@playwright/test'

test('launch text fades in place once after startup is ready', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const session = new Promise<null>(resolve => {
      Object.assign(window, { finishRestore: () => resolve(null) })
    })
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (command: string) => command === 'auth_restore' ? session : null,
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  const splash = page.locator('.launch-screen')
  const ring = splash.locator('svg')
  await expect(splash).toHaveAttribute('data-exiting', 'false')
  await expect(splash.locator('canvas')).toHaveCount(0)
  await expect(ring).toHaveCSS('animation-timing-function', 'linear')
  await expect(ring).toHaveCSS('animation-iteration-count', 'infinite')
  expect(await ring.evaluate(el => el.clientWidth === el.clientHeight && el.clientWidth > 0)).toBe(true)

  // Seek through the real CSS fade without depending on the machine's frame rate.
  await page.addStyleTag({ content: '.launch-screen, .launch-content { animation-play-state: paused !important }' })
  await page.evaluate(() => Reflect.get(window, 'finishRestore')())
  await expect(splash).toHaveAttribute('data-exiting', 'true')
  const frames = await splash.locator('.launch-content').evaluate(content => {
    const text = content.querySelector('p')!
    const [fade] = content.getAnimations()
    const duration = Number(fade.effect!.getTiming().duration)
    return [0, 0.25, 0.5, 0.75, 1].map(progress => {
      fade.currentTime = duration * progress
      const { x, y } = text.getBoundingClientRect()
      return { x, y, label: text.textContent, opacity: Number(getComputedStyle(content).opacity) }
    })
  })
  expect(frames[0].opacity).toBe(1)
  expect(frames.at(-1)?.opacity).toBe(0)
  for (const [index, frame] of frames.entries()) {
    expect(frame).toMatchObject({ x: frames[0].x, y: frames[0].y, label: 'Launching Sidenote…' })
    if (index) expect(frame.opacity).toBeLessThan(frames[index - 1].opacity)
  }
  await splash.evaluate(el => el.getAnimations().forEach(animation => animation.play()))
  await expect(splash).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
})

async function openWorkspace(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (command: string) => {
          if (command === 'auth_restore') return 'demo@example.invalid'
          if (command === 'workspace_load') return { meetings: [], preferences: null }
          if (command === 'model_status') return { answers: true, speech: true, running: false, progress: null }
          return null
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()
  await expect(page.locator('.launch-screen')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
}

async function checkPress(page: Page, button: Locator) {
  await button.hover()
  const layout = () => button.evaluate(el => {
    if (!(el instanceof HTMLElement)) throw new Error('Expected an HTML control')
    return [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]
  })
  const resting = await layout()
  const neighbor = page.getByRole('button', { name: 'Grid view' })
  const before = await neighbor.boundingBox()
  await page.mouse.down()
  await button.evaluate(async element => {
    await Promise.allSettled(element.getAnimations().map(animation => animation.finished))
  })
  // The pressed surface scales, but its layout box and the other buttons stay put.
  expect((await button.boundingBox())!.width).toBeLessThan(resting[2])
  expect(await layout()).toEqual(resting)
  expect(await neighbor.boundingBox()).toEqual(before)
  await page.mouse.up()
}

test('sidebar animates in both directions and respects reduced motion', async ({ page }) => {
  await openWorkspace(page)
  const sidebar = page.getByRole('complementary')
  const transitions = await sidebar.evaluateHandle(el => {
    const events: string[] = []
    const backdrop = el.previousElementSibling
    document.addEventListener('transitionrun', event => {
      if (event.target === el && event.propertyName === 'width') events.push('width')
      if (event.target === backdrop && event.propertyName === 'opacity') events.push('backdrop')
    })
    return events
  })
  for (const width of [1120, 740]) {
    await page.setViewportSize({ width, height: 760 })
    await expect(sidebar).toHaveCSS('width', '240px')
    for (const open of [false, true]) {
      await page.keyboard.press('Control+b')
      await expect(sidebar).toHaveCSS('width', open ? '240px' : '56px')
      expect(await transitions.evaluate(events => events.splice(0).sort())).toEqual(
        width < 760 ? ['backdrop', 'width'] : ['width'],
      )
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.keyboard.press('Control+b')
  await expect(sidebar).toHaveCSS('width', '56px')
  expect(await transitions.jsonValue()).toEqual([])
})

test('press animations stay local and pointer focus does not reopen tooltips', async ({ page }) => {
  await openWorkspace(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const theme = button('Switch to light theme')
  await theme.hover()
  await expect(page.getByRole('tooltip')).toBeVisible()
  await expect(page.getByRole('tooltip')).toHaveCSS('animation-name', 'tooltip-in')
  await checkPress(page, theme)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.mouse.move(0, 0)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(button('Switch to dark theme')).toBeFocused()
  await expect(page.getByRole('tooltip')).toBeVisible()
  await checkPress(page, button('List view'))
  await expect(button('List view')).toHaveAttribute('aria-pressed', 'true')
  await checkPress(page, button('New meeting'))
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCSS('animation-name', 'dialog-in')
  await page.keyboard.press('Escape')
  await checkPress(page, button('Prepare meeting'))
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the account menu opens in place and stays anchored across a theme change', async ({ page }) => {
  await openWorkspace(page)
  const account = page.getByRole('button', { name: 'demo@example.invalid' })
  const before = await account.boundingBox()
  const frames = await account.evaluate(async button => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('Expected the account button')
    button.click()
    const samples = []
    for (let frame = 0; frame < 12; frame++) {
      await new Promise(requestAnimationFrame)
      const panel = document.querySelector('[role=dialog]')
      if (!panel) continue
      const { left, bottom } = panel.getBoundingClientRect()
      samples.push({ left, bottom })
    }
    return samples
  })
  const menu = page.getByRole('dialog', { name: 'Sidenote account' })
  await expect(menu).toBeInViewport({ ratio: 1 })
  await expect(menu).toHaveCSS('animation-name', 'surface-in')
  expect(frames.length).toBeGreaterThan(1)
  await menu.getByRole('switch').click()
  const position = (await menu.boundingBox())!
  for (const frame of frames) {
    expect(frame.left).toBeCloseTo(position.x, 2)
    expect(frame.bottom).toBeCloseTo(position.y + position.height, 2)
  }
  expect(await account.boundingBox()).toEqual(before)
})

for (const viewport of [{ width: 1120, height: 760 }, { width: 760, height: 560 }]) {
  test(`search and navigation keep unrelated controls stable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openWorkspace(page)
    if (viewport.width === 760) await page.keyboard.press('Control+b')
    const sidebar = page.getByRole('complementary')
    await expect(sidebar).toHaveCSS('width', '240px')
    const meetings = sidebar.getByRole('button', { name: 'Meetings', exact: true })
    const main = await page.getByRole('main').elementHandle()
    const search = sidebar.getByRole('combobox')
    const field = await search.elementHandle()
    const position = await meetings.boundingBox()
    await search.fill('example')
    await expect(search).toBeFocused()
    await sidebar.getByRole('button', { name: 'Clear search' }).click()
    expect(await field.evaluate(el => el === document.activeElement)).toBe(true)
    expect(await meetings.boundingBox()).toEqual(position)
    await search.press('Escape')
    await meetings.click()
    expect(await page.locator('.top-progress').count()).toBe(0)
    await sidebar.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('tablist')).toBeVisible()
    await expect(page.locator('main .view-enter')).toHaveCSS('animation-name', 'view-in')
    await page.getByRole('tab', { name: 'Shortcuts' }).click()
    await expect(page.getByRole('tabpanel')).toHaveCSS('animation-name', 'results-in')
    expect(await main.evaluate(el => el === document.querySelector('main'))).toBe(true)
    expect(await field.evaluate(el => el.isConnected)).toBe(true)
    expect(await meetings.boundingBox()).toEqual(position)
  })
}
