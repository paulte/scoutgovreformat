import assert from 'node:assert/strict'

const sample =
  '<table><thead><tr><th>Number</th><th>Name</th><th>Role</th><th>Start Date</th><th>Declaration</th></tr></thead>' +
  '<tbody><tr><td>019</td><td>Keyboard Example</td><td>Member</td><td>01/12/2026</td><td>❌</td></tr></tbody></table>'

export async function checkKeyboardJourney(browser, url, offline) {
  const context = await browser.newContext({ offline, serviceWorkers: 'block' })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(url)
    await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'))
    const paste = page.getByRole('textbox', { name: 'Paste your data here' })
    const clear = page.getByRole('button', { name: 'Clear data' })
    const status = page.getByRole('status')
    const error = page.getByRole('alert')
    const focused = (control) =>
      control.evaluate((element) => element === document.activeElement)
    async function visibleFocus(control) {
      assert.equal(
        await focused(control),
        true,
        'A11Y-1: expected keyboard focus',
      )
      const ring = await control.evaluate((element) => {
        const style = getComputedStyle(element)
        return {
          width: parseFloat(style.outlineWidth),
          style: style.outlineStyle,
          color: style.outlineColor,
        }
      })
      const opaque = /^rgb\(\d+,\s*\d+,\s*\d+\)$/.test(ring.color)
      const alpha = Number(ring.color.match(/^rgba\([^)]+,\s*([\d.]+)\)$/)?.[1])
      assert.ok(
        ring.width >= 2 && ring.style !== 'none' && (opaque || alpha >= 0.8),
        'A11Y-1: missing visible outline',
      )
    }
    async function syntheticPaste(input) {
      // Keep the real OS clipboard untouched. Only synthetic fixture bytes
      // enter the production paste event on the currently focused control.
      const accepted = await paste.evaluate((target, html) => {
        if (document.activeElement !== target)
          throw Error('Paste control not focused')
        const data = new DataTransfer()
        data.setData('text/html', html)
        data.setData('text/plain', html)
        return target.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        )
      }, input)
      assert.equal(
        accepted,
        false,
        'A11Y-1: accepted native clipboard insertion',
      )
    }
    let tabKey = 'Tab'
    async function reachPaste() {
      for (let tab = 0; tab < 7 && !(await focused(paste)); tab++)
        await page.keyboard.press(tabKey)
      await visibleFocus(paste)
    }
    // macOS WebKit may skip buttons with ordinary Tab when the host's
    // keyboard navigation preference is off. Probe without changing it;
    // Option+Tab selects full navigation on that configuration.
    if (
      process.platform === 'darwin' &&
      browser.browserType().name() === 'webkit'
    ) {
      await reachPaste()
      await page.keyboard.press(tabKey)
      if (!(await focused(clear))) tabKey = 'Alt+Tab'
      await page.reload()
    }
    await reachPaste()
    await syntheticPaste(sample)
    await status
      .filter({ hasText: /validated: 1 row and 5 columns/ })
      .waitFor({ state: 'visible' })
    await visibleFocus(paste)
    await page
      .getByRole('cell', { name: 'Keyboard Example' })
      .waitFor({ state: 'visible' })
    await page.keyboard.press(tabKey)
    await visibleFocus(clear)
    await page.keyboard.press('Enter')
    await visibleFocus(paste)
    await status
      .filter({ hasText: 'Data cleared.' })
      .waitFor({ state: 'visible' })
    assert.equal(
      await page.locator('#workspace').isVisible(),
      false,
      'A11Y-2: Clear left workspace visible',
    )
    assert.equal(
      await page.getByRole('cell', { name: 'Keyboard Example' }).count(),
      0,
      'A11Y-2: Clear left evidence in DOM',
    )

    const rejectedSource = 'Not a Scouts table: REJECTED-KEYBOARD-FIXTURE'
    await syntheticPaste(rejectedSource)
    await error
      .filter({ hasText: /No HTML table/ })
      .waitFor({ state: 'visible' })
    await visibleFocus(paste)
    assert.equal(
      await page.locator('#workspace').isVisible(),
      false,
      'A11Y-2: invalid data visible',
    )
    assert.ok(
      !(await page.content()).includes(rejectedSource),
      'A11Y-2: rejected source appeared in page',
    )
    if (offline) {
      await syntheticPaste(sample)
      const table = page.getByRole('table', { name: 'Timeline' })
      const dueWindow = table.getByRole('cell', { name: 'Within the month' })
      await dueWindow.waitFor()
      assert.equal(
        await table.locator('th[aria-sort="ascending"] button').textContent(),
        'How far away',
        'TIMELINE-A11Y-1: initial sort',
      )
      async function tabTo(control) {
        for (let tab = 0; tab < 32 && !(await focused(control)); tab++)
          await page.keyboard.press(tabKey)
        await visibleFocus(control)
      }
      await page.setViewportSize({ width: 390, height: 780 })
      const scroll = page.getByLabel('Timeline scroll area', { exact: true })
      await tabTo(scroll)
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction(
        () =>
          document.querySelector('[aria-label="Timeline scroll area"]')
            .scrollLeft > 0,
      )
      await visibleFocus(scroll)
      const sort = table.getByRole('button', { name: 'Name', exact: true })
      await tabTo(sort)
      await page.keyboard.press('Enter')
      assert.equal(
        await sort.locator('..').getAttribute('aria-sort'),
        'ascending',
      )
      await page.keyboard.press('Space')
      await visibleFocus(sort)
      assert.equal(
        await sort.locator('..').getAttribute('aria-sort'),
        'descending',
      )
      assert.equal(await table.locator('th[aria-sort]').count(), 1)
      assert.equal(await sort.locator('[aria-hidden="true"]').count(), 1)

      const picker = table.getByRole('combobox', { name: 'Filter Name' })
      await tabTo(picker)
      await picker.selectOption('search')
      const filter = table.getByRole('searchbox', { name: 'Search Name' })
      await visibleFocus(filter)
      await page.keyboard.type('no synthetic match')
      const count = page.locator(
        '#count[aria-live="polite"][aria-atomic="true"]',
      )
      await count.filter({ hasText: '0–0 of 0 timeline entries' }).waitFor()
      const reset = page.getByRole('button', { name: 'Clear filters' })
      await tabTo(reset)
      await page.keyboard.press('Enter')
      await visibleFocus(reset)
      await count.filter({ hasText: 'Filters cleared. 1–1 of 1' }).waitFor()
      await dueWindow.waitFor()
      assert.equal(await picker.inputValue(), '')
      assert.equal(await filter.count(), 0)
      assert.equal(
        await sort.locator('..').getAttribute('aria-sort'),
        'descending',
      )
      console.log('TIMELINE-A11Y-1/2/3 passed:', browser.browserType().name())
    }
    console.log(
      'A11Y-1/2 passed:',
      browser.browserType().name(),
      offline ? 'disconnected HTML' : 'local HTTP',
    )
  } finally {
    await context.close()
  }
}
