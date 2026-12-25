// Follow the public quick start using UI controls and the built-in clock only.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROME_BIN, args: ['--disable-webgl']
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
    const errors = [], requests = [];
    context.on('page', page => page.on('pageerror', e => errors.push(e.message)));
    context.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
    const start = await context.newPage();
    const home = path.resolve(__dirname, '../docs/start.html');
    await start.goto(pathToFileURL(home).href);
    assert(await start.locator('img').evaluate(x => x.naturalWidth > 0));
    await start.locator('input').first().check();
    assert.equal(await start.innerText('#status'), '1 / 4');
    await start.fill('#memo', '本地测试');
    const [note] = await Promise.all([start.waitForEvent('download'), start.click('#save')]);
    const notes = fs.readFileSync(await note.path(), 'utf8');
    assert(notes.includes('[x] 01') && notes.includes('本地测试'));
    await start.setViewportSize({ width: 390, height: 844 });
    assert(await start.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    const [page] = await Promise.all([context.waitForEvent('page'), start.locator('nav a').first().click()]);
    page.setDefaultTimeout(90000);
    await page.selectOption('#speed', { label: '32×' });
    await page.click('#auto');
    await page.locator('#state').filter({ hasText: '本片完成' }).waitFor();
    console.log('PASS notes, launch, single wafer');
    await page.click('#engMode');
    assert(await page.isVisible('#plant'));
    await page.click('#proLaunch');
    await page.click('[data-pro=start]');
    await page.locator('#mrows').filter({ hasText: 'F101 锁定' }).waitFor();
    await page.click('#pmNav [data-pick="1"]');
    await page.click('#teachMode');
    assert(await page.isVisible('#guide'));
    await page.click('#engMode');
    assert.match(await page.innerText('#panel1'), /F101/);
    await page.click('[data-cmp=gas]');
    await page.locator('#mrows').filter({ hasText: '126.0' }).waitFor();
    await page.click('#sections [data-tab=workorder]');
    await page.click('[data-do=ack]');
    await page.selectOption('#diagnosis', 'supply');
    await page.click('[data-ui=propose]');
    await page.click('[data-do=safe]');
    await page.click('#sections [data-tab=repair]');
    await page.selectOption('#branch', '0');
    await page.click('[data-ui=ror]');
    await page.locator('#rep').filter({ hasText: /125\.99|126\.0/ }).waitFor();
    console.log('PASS four-chamber comparison, isolation, pressure-rise check');
    await page.click('[data-fix=supply]');
    await page.click('[data-do=check]');
    await page.click('#teachMode');
    await page.click('#engMode');
    await page.locator('#freePM').waitFor();
    await page.click('#freePM');
    const [csv] = await Promise.all([
      page.waitForEvent('download'), page.click('#matching [data-pro=export]')
    ]);
    const data = fs.readFileSync(await csv.path(), 'utf8');
    assert(data.includes('人工放行') && data.includes('隔离') && data.includes('反算'));
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('PASS repair, verification, release and CSV export, no HTTP requests');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
