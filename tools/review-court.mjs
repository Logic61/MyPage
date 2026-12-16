// Run against the built site. Camera landmarks use the same stored pose as a
// returning visitor. The touch route always starts from the real landing.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const [, , address = 'http://127.0.0.1:4321/MyPage/', ...selection] = process.argv;
const entry = new URL(address);
const folder = process.env.COURT_SCREENSHOTS || '.astro/court-views';
const base = entry.pathname.replace(/\/$/, '').replace(/\/en$/, '');
const views = {
  // [metres east, metres south, yaw, pitch, local hour]
  bank: [-14.4, 5.64, 1.58, -.46, 12],
  stairs: [-23, 5.52, 0, .18, 12],
  eaves: [-23, 1.83, 0, .18, 17.9],
  front: [-23, -3.2, 0, .09, 12],
  roof: [-23, -6.3, .02, 1.15, 12],
  desk: [-23, -5.65, 0, -.11, 22],
  wheel: [-23, -7.24, -.092, -.39, 12],
  reverse: [-24.71, -9.69, -2.13, -.29, 17.9],
  corner: [-19.85, -10.98, 2.18, -.13, 17.9],
  outside: [-23, -11.04, Math.PI, -.05, 12],
  east: [-19.88, -8.49, -1.69, -.19, 12],
  moon: [25, 5, -1.33, .25, 22],
};
const names = selection.length ? selection : [...Object.keys(views), 'touch'];
for (const name of names) assert.ok(name === 'touch' || Object.hasOwn(views, name), 'Unknown view ' + name);
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: process.env.COURT_BROWSER || 'chrome', headless: true });
const failures = [];
try {
  for (const name of names) {
    const touch = name === 'touch';
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 740 } : { width: 1280, height: 800 },
      hasTouch: touch, isMobile: touch, deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(120_000);
    page.on('pageerror', err => failures.push([name, err.message]));
    page.on('console', msg => {
      if (msg.type() === 'error') failures.push([name, msg.text().slice(0, 400)]);
    });
    const shot = async label => {
      await page.waitForTimeout(500);
      const path = join(folder, label + '.jpg');
      await page.screenshot({ path, quality: 94 });
      console.log(path);
    };
    try {
      await page.addInitScript(({ base, view, detailed }) => {
        const [x, z, yaw, pitch, hour] = view || [0, 0, 0, 0, 17.9];
        localStorage.setItem('mountain-first-person:welcome-seen', '1');
        localStorage.setItem('mountain-study:music', 'off');
        localStorage.setItem('mountain-first-person:preferences', JSON.stringify({
          guideLabels: false, immersive: !!view, quality: detailed ? 'detail' : 'smooth', hour: String(hour),
        }));
        if (view) sessionStorage.setItem('mountain-first-person-v5-cloud-pass:' + base, JSON.stringify({ x, z, yaw, pitch }));
      }, { base, view: views[name], detailed: name === 'desk' });
      await page.goto(entry.href, { waitUntil: 'domcontentloaded' });
      if (touch) await page.tap('[data-world-load]');
      else await page.click('[data-world-load]');
      const root = page.locator('[data-mountain-world]');
      await page.waitForFunction(() => ['ready','failed'].includes(document.querySelector('[data-mountain-world]').dataset.state));
      assert.equal(await root.getAttribute('data-state'), 'ready', await root.getAttribute('data-failure') || name);
      await page.waitForTimeout(2500);
      await shot(name);
      if (touch) {
        await page.tap('a[data-world-action=directory]');
        await page.tap('button[data-section-link=map]');
        await shot('map');
        await page.tap('button[data-world-destination=instrument]');
        await page.waitForFunction(() => document.querySelector('[data-mountain-world]').dataset.guided === 'true');
        await page.waitForFunction(() => !document.querySelector('[data-mountain-world]').dataset.guided, null, { timeout: 240_000 });
        await page.waitForSelector('.mw-interact:visible');
        await shot('instrument');
        await page.tap('.mw-interact');
        await page.waitForSelector('.ridge-instrument[open]');
        const box = await page.locator('.ridge-paper canvas').boundingBox();
        const cdp = await page.context().newCDPSession(page);
        for (let i = 0; i < 19; i++) {
          const x = box.x + box.width * (i + 1) / 20;
          const y = box.y + box.height * (.54 + .26 * Math.sin(i / 2) + .1 * Math.cos(i));
          await cdp.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y, id: 1 }],
          });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
        await page.waitForSelector('.ridge-instrument [data-undo]:enabled');
        const slider = await page.locator('#ridge-terms').boundingBox();
        await page.touchscreen.tap(slider.x + slider.width * .62, slider.y + slider.height / 2);
        await page.tap('.ridge-controls [data-play]');
        await shot('curve');
        const terms = Number(await page.inputValue('#ridge-terms'));
        assert.ok(terms > 4);
        await page.tap('.ridge-instrument footer a');
        await page.waitForSelector('#folio[open] #folio-body mjx-container');
        await shot('fourier');
        for (const tab of ['projects', 'cv']) {
          await page.tap('.folio-bar [data-section-link=' + tab + ']');
          await page.waitForSelector('#folio[data-tab=' + tab + '] #folio-body > *');
          await shot(tab);
        }
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mountain-study:ridge-v1')).terms), terms);
        await page.tap('#close');
        if (await page.isVisible('[data-world-enter]')) await page.tap('[data-world-enter]');
        await page.waitForFunction(() => document.querySelector('[data-mountain-world]').dataset.mode === 'exploring');
        await shot('return');
      }
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
