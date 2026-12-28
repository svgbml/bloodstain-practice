// node look.js    (needs Playwright, which is not part of the tool)
// Does both exercises in a real browser, with mouse and keyboard, and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1600, 900], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 2 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.waitForTimeout(80);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: width < 900 });
    };
    const load = async (code) => { await page.fill('#code', code); await page.press('#code', 'Enter'); await page.waitForFunction((c) => ex.code === c, code); await page.waitForTimeout(80); };
    const px = (view, p) => page.evaluate(([v, q]) => { const o = { photo: photoView, wall: wallView }[v]; o.canvas.scrollIntoView({ block: 'center' }); const r = o.canvas.getBoundingClientRect(), [x, y] = o.at(q); return [r.x + x, r.y + y]; }, [view, p]);
    const drag = async (from, to) => { // both read just before use, because the first drag moves the other points
      await page.mouse.move(...await px('photo', from)); await page.mouse.down();
      await page.mouse.move(...await px('photo', to), { steps: 6 }); await page.mouse.up();
    };
    // Fits the ellipse with the mouse, the way a person does: back, front, then the width.
    const fit = async () => {
      const real = await page.evaluate(() => { const s = spot(); return ends({ x: s.photo.x, y: s.photo.y, width: s.stain.width, length: s.stain.length, dir: s.stain.dir }); });
      for (const k of ['back', 'front', 'back', 'left']) await drag(await page.evaluate((h) => ends(mine())[h], k), real[k]);
    };
    const answer = async (n) => { await page.fill('#answer', String(n).replace('.', locale === 'nl-NL' ? ',' : '.')); await page.press('#answer', 'Enter'); };

    await load('V2-0014');
    await shot('stain');
    await answer(30);
    check(await page.evaluate(() => !done && message?.[0] === 'needEllipse'), 'an untouched ellipse was accepted');
    await fit();
    await answer((await page.evaluate(() => Exercise.angle(mine().width, mine().length))).toFixed(1));
    check(await page.evaluate(() => done?.angleRight && done.dirRight && done.sizeRight), 'stain: a good answer was marked wrong');
    await shot('stain-done');

    for (const [level, code] of [[1, 'V1-0003'], [2, 'V2-0101'], [3, 'V3-0005'], [3, 'V3-0008']]) { await load(code); if (width === 1600) await shot(`stain-${code}`); check(await page.evaluate((l) => ex.level === l, level), code); }
    await page.focus('#photoView');
    for (const k of ['ArrowRight', 'Shift+ArrowRight', 'Shift+ArrowUp', 'r', 'f', '+']) await page.keyboard.press(k);
    check(await page.evaluate(() => mine().touched && Math.round(mine().dir) === 179), 'keyboard: the ellipse did not change');

    await load('W2-0002');
    const list = await page.evaluate(() => ex.wall.stains.filter((s) => s.kind !== 'steep').map((s) => ({ nr: s.nr, x: label(s)[0], y: label(s)[1], kind: s.kind })));
    for (const s of [...list.filter((q) => q.kind === 'good').slice(0, 5), list.find((q) => q.kind === 'other')]) {
      await page.mouse.click(...await px('wall', s));
      check(await page.evaluate((n) => nr === n, s.nr), `clicking marker ${s.nr} did not open it`);
      await fit();
    }
    const other = list.find((q) => q.kind === 'other').nr;
    await page.locator('.tick input').nth(await page.evaluate((n) => Object.keys(measured).filter((k) => measured[k].touched).indexOf(String(n)), other)).uncheck();
    const o = await page.evaluate(() => Exercise.cross(used()));
    await page.mouse.click(...await px('wall', o));
    check(await page.evaluate(() => !!point), 'no point placed');
    await shot('wall');
    await answer((await page.evaluate(() => { const r = Exercise.heights(used(), point); return r.reduce((s, q) => s + q.z, 0) / r.length; })).toFixed(1));
    check(await page.evaluate(() => done?.pointRight && done.wallRight && done.summed && !done.other.length), 'wall: a good answer was marked wrong');
    await shot('wall-done');
    await page.click('#help');
    check(await page.locator('#results tr').count() >= 6, 'results are missing');
    await shot('help');
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
