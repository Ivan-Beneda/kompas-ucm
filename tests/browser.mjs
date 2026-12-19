import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { listen } from '../server.mjs';

const remote = process.env.QA_BASE?.replace(/\/+$/, '');
let browser, server, base;

before(async () => {
  if (!remote) server = await listen();
  base = remote ? remote + '/play/kompas-ucm/' : 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({ channel: process.env.CHANNEL || undefined });
});

after(async () => {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
});

async function withPage(run) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 880 }, reducedMotion: 'reduce' });
  if (!remote) await context.route('**/*', (r) =>
    new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort()
  );
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [],
    requests = [];
  const privateProbe = /ZZDEVICE7312|unlisted-input-check/iu;
  context.on('weberror', (e) => errors.push(e.error().message));
  context.on('request', (r) =>
    requests.push({
      method: r.method(),
      url: r.url(),
      probe:
        privateProbe.test(r.url()) ||
        privateProbe.test(r.postData() || '') ||
        privateProbe.test(JSON.stringify(r.headers())),
    })
  );
  const q = (sel) => page.locator(sel);
  const act = async (key, selector = '') => {
    await q(selector + '[data-action="' + key + '"]:visible').first().click();
    await page.waitForFunction(() => !document.body.dataset.saving);
  };
  const go = async (tail = '?lang=sk') => {
    await page.goto(base + tail, { waitUntil: 'domcontentloaded' });
    await q('body[data-ready=true]').waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const check = async () => {
    const facts = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      const dialog = document.querySelector('dialog[open]');
      const pins = [...document.querySelectorAll('.pin:not([hidden])')];
      const controls = [...document.querySelectorAll('.map-tool')];
      const collision = (p, b) => {
        const a = p.getBoundingClientRect(),
          c = b.getBoundingClientRect();
        return a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
      };
      return {
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        duplicates: ids.filter((s, i) => ids.indexOf(s) !== i),
        dialogOverflow: Boolean(dialog && dialog.scrollWidth > dialog.clientWidth + 1),
        pinCollisions: pins
          .filter(
            (p, i) => pins.slice(i + 1).some((b) => collision(p, b)) || controls.some((b) => collision(p, b))
          )
          .map((p) => p.dataset.place),
      };
    });
    assert.deepEqual(facts, { overflow: false, duplicates: [], dialogOverflow: false, pinCollisions: [] });
  };
  try {
    await run({ page, q, act, go, check, requests });
    assert.deepEqual(errors, []);
    const withinHost = new URL(base).origin;
    for (const { method, url, probe } of requests) {
      const target = new URL(url);
      const managed =
        remote && target.origin === withinHost && target.pathname.startsWith('/cdn-cgi/challenge-platform/');
      assert.ok(method === 'GET' || (managed && method === 'POST'));
      assert.equal(probe, false, 'Do not send free-text queries to any endpoint');
      assert.ok(
        target.origin === withinHost ||
          target.protocol === 'data:' ||
          (remote && target.hostname.endsWith('.cloudflare.com')),
        target.hostname
      );
    }
  } finally {
    await context.close();
  }
}

test('Room key, conflicting references, local queries and regional guidance', () =>
  withPage(async ({ page, q, go, act, check, requests }) => {
    await go();
    assert.equal(await q('html').getAttribute('lang'), 'sk');
    assert.match(await q('#estimate').innerText(), /24 min/);
    assert.match(await q('#estimate').innerText(), /1,88 km/);
    assert.ok(requests.some((r) => r.url.includes('/api/kompas')));
    await page.keyboard.press('/');
    assert.ok(await q('#query').evaluate((el) => el === document.activeElement));
    await q('#query').fill('ZZDEVICE7312');
    assert.match(await q('#matches').innerText(), /nenašlo/);
    await q('#query').fill('sms21');
    const choices = await q('[role="option"]').allInnerTexts();
    assert.equal(choices.length, 2);
    assert.match(choices[0], /Nám. J. Herdu/);
    assert.match(choices[1], /SMŠ21/);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await q('#to').inputValue(), 'spacince');
    assert.ok(await q('#map').isHidden());
    assert.match(await q('#regional').innerText(), /Špačince, ZŠ/);
    assert.match(await q('#regional a').getAttribute('href'), /^https:\/\/cp\.sk\//);
    await q('#query').fill('H311');
    await page.keyboard.press('Enter');
    assert.equal(await q('#to').inputValue(), 'hajdoczyho');
    assert.match(await q('#destination').innerText(), /ZMH331/);
    assert.match(await q('#destination').innerText(), /H311/);
    await act('details');
    assert.ok(await q('#modal a[href*="legenda_k_rozvrhom"]').count());
    assert.ok(await q('#modal a[href*="rekonstrukcie"]').count());
    await check();
    await page.keyboard.press('Escape');
    await q('#query').fill('SMS35');
    await page.keyboard.press('Enter');
    assert.match(await q('#destination').innerText(), /3. poschodie/);
    await act('from-stop');
    assert.equal(await q('#from').inputValue(), 'spacinska');
    assert.match(await q('#destination').innerText(), /SMS35/);
    await act('share');
    const link = new URL(await q('#copy-field').inputValue());
    assert.equal(link.hash, '#from=spacinska&room=SMS35');
    assert.equal(link.search, '?lang=sk');
    assert.ok(!JSON.stringify(await page.evaluate(() => ({ ...localStorage }))).includes('ZZDEVICE7312'));
  }));

test('Keyboard map movement, step mode, pace and location pins', () =>
  withPage(async ({ page, q, go, act, check }) => {
    await go('?lang=en');
    assert.equal(await q('html').getAttribute('lang'), 'en');
    await q('#pace').selectOption('6');
    assert.match(await q('#estimate').innerText(), /19 min/);
    await q('#skip').check();
    assert.match(await q('#estimate').innerText(), /Step-free access is unverified/);
    await act('route');
    assert.match(await q('.timeline').innerText(), /Trojičné námestie/);
    await act('close');
    const map = q('.surface'),
      svg = q('.geometry');
    const view = await svg.getAttribute('viewBox');
    await map.focus();
    await map.press('ArrowRight');
    await page.waitForFunction(
      (v) => document.querySelector('.geometry').getAttribute('viewBox') !== v,
      view
    );
    await map.press('Home');
    assert.equal(await svg.getAttribute('viewBox'), view);
    await q('[data-map="in"]').click();
    await page.waitForFunction(
      (v) => document.querySelector('.geometry').getAttribute('viewBox') !== v,
      view
    );
    await q('[data-map="overview"]').click();
    assert.equal(await q('.pin:visible').count(), 9);
    await check();
    await q('[data-place="skladova"]').click();
    assert.equal(await q('#to').inputValue(), 'skladova');
    await act('swap');
    assert.equal(await q('#from').inputValue(), 'skladova');
    assert.equal(await q('#to').inputValue(), 'station');
    await q('[data-map="expand"]').click();
    assert.ok(await q('#expanded[open] .surface').isVisible());
    await page.keyboard.press('Escape');
    await q('#plot .surface').waitFor();
    await check();
  }));

test('Plans save public place IDs only. Shared previews require an explicit import', () =>
  withPage(async ({ page, q, go, act, check }) => {
    await go('?lang=en#room=SMS35');
    await act('save');
    assert.equal(await q('.schedule li').count(), 2);
    await q('#another').selectOption('vjame');
    await act('append');
    await q('#another').selectOption('spacince');
    await act('append');
    assert.equal(await q('.schedule li').count(), 4);
    assert.match(await q('.plan-totals + p').innerText(), /excluded/);
    await act('earlier', '[data-i="2"]');
    await act('remove', '[data-i="3"]');
    assert.equal(await q('.schedule li').count(), 3);
    const stored = () => page.evaluate(() => localStorage.getItem('kompas-ucm.stops/1'));
    const expected = '["station","vjame","herdu"]';
    assert.equal(await stored(), expected);
    await act('share-plan');
    assert.equal(new URL(await q('#copy-field').inputValue()).hash, '#plan=station,vjame,herdu');
    await go('?lang=en#plan=herdu,smartlab');
    assert.equal(await stored(), expected);
    assert.match(await q('#modal-title').innerText(), /Shared plan/);
    await act('import');
    assert.equal(await stored(), expected);
    await act('accept');
    assert.equal(await stored(), '["herdu","smartlab"]');
    await page.reload();
    await q('body[data-ready=true]').waitFor();
    await act('plan');
    assert.equal(await q('.schedule li').count(), 2);
    await act('leg');
    assert.equal(await q('#from').inputValue(), 'herdu');
    assert.equal(await q('#to').inputValue(), 'smartlab');
    await act('plan');
    await act('ask-clear');
    await act('clear-plan');
    assert.equal(await stored(), '[]');
    await check();
  }));

test('Two tabs share new stops without replacing pending edits or a newer itinerary', () =>
  withPage(async ({ page, q, act, go, check }) => {
    await go('?lang=sk');
    const other = await page.context().newPage();
    await other.goto(base + '?lang=en');
    await other.locator('body[data-ready=true]').waitFor();
    const pick = (p, key) => p.locator('[data-action="' + key + '"]:visible').first().click();
    const waitForTotal = (p, count) => p.waitForFunction(
      (n) => document.querySelector('#total').textContent === String(n) && !document.body.dataset.saving,
      count
    );
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('kompas-ucm.stops/1')));
    await act('save');
    await waitForTotal(other, 2);
    await q('#another').selectOption('vjame');
    await other.locator('#to').selectOption('smartlab');
    await pick(other, 'save');
    await pick(other, 'add-target');
    await waitForTotal(page, 3);
    assert.equal(await q('#another').inputValue(), 'vjame');
    await act('append');
    await waitForTotal(other, 4);
    assert.deepEqual(await read(), ['station', 'herdu', 'smartlab', 'vjame']);

    // An open confirmation must never apply to a different sequence.
    await act('ask-clear');
    await other.locator('#another').selectOption('skladova');
    await pick(other, 'append');
    await waitForTotal(page, 5);
    assert.equal(await q('[data-action=clear-plan]').count(), 0);
    assert.match(await q('#plan-update').innerText(), /inej karte/);
    await page.setViewportSize({ width: 288, height: 720 });
    await check();

    // Hold the lock until both tabs have started a write from the same five stops.
    if (await page.evaluate(() => Boolean(navigator.locks?.request))) {
      await q('#another').selectOption('hajdoczyho');
      await other.locator('#another').selectOption('bucianska');
      // A converged screen alone can hide a lost update. Count real writes.
      const tabs = [page, other];
      for (const tab of tabs) {
        await tab.evaluate(() => {
          window.commitCount = 0;
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (key === 'kompas-ucm.stops/1') window.commitCount++;
            return original.call(this, key, value);
          };
        });
      }
      await page.evaluate(() => new Promise((ok) => {
        navigator.locks.request('kompas-ucm.stops/1', () => new Promise((release) => {
          window.releaseTestLock = release;
          ok();
        }));
      }));
      try {
        await pick(page, 'append');
        await pick(other, 'append');
        assert.equal((await read()).length, 5);
      } finally {
        await page.evaluate(() => window.releaseTestLock());
      }
      await Promise.all(tabs.map((tab) => waitForTotal(tab, 6)));
      const counts = await Promise.all(tabs.map((tab) => tab.evaluate(() => window.commitCount)));
      assert.deepEqual(counts.sort(), [0, 1], 'Only one tab can commit the shared draft');
      const winner = (await read()).at(-1);
      assert.ok(['hajdoczyho', 'bucianska'].includes(winner));
      const retry = winner === 'hajdoczyho' ? other : page;
      const pending = winner === 'hajdoczyho' ? 'bucianska' : 'hajdoczyho';
      assert.match(await retry.locator('#plan-update').innerText(), /Another tab|inej karte/);
      assert.equal(await retry.locator('#another').inputValue(), pending);
      await pick(retry, 'append');
      await waitForTotal(page, 7);
      await waitForTotal(other, 7);
      assert.deepEqual((await read()).slice(-2), [winner, pending]);
    }
  }));

test('Bilingual phone, tablet and desktop layouts keep pins, dialogs and controls apart', () =>
  withPage(async ({ page, q, go, act, check }) => {
    for (const language of ['sk', 'en']) {
      await go('?lang=' + language);
      for (const width of [1440, 1120, 960, 860, 815, 781, 780, 560, 418, 390, 360, 320]) {
        await page.setViewportSize({ width, height: 810 });
        await page.evaluate(
          () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
        );
        assert.equal(await q('.pin.end:visible').count(), 2);
        await check();
      }
      await q('[data-map="overview"]').click();
      assert.equal(await q('.pin:visible').count(), 9);
      await check();
      await q('#query').fill('SMH329');
      await page.keyboard.press('Enter');
      await q('#match-summary').waitFor();
      await act('details');
      await check();
      await act('close');
      await act('save');
      await check();
      await act('close');
      await q('#to').selectOption('piestany');
      await check();
    }
  }));

test('Read-only API fallback, blocked storage and local print layouts', () =>
  withPage(async ({ page, q, go, act, check, requests }) => {
    await page.route('**/api/kompas', (r) => r.abort());
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Unavailable', 'SecurityError');
        },
      });
      window.print = () => window.dispatchEvent(new Event('beforeprint'));
    });
    await go('?lang=en#room=UCPC611');
    assert.ok(requests.some((r) => r.url.endsWith('/places.json')));
    await act('save');
    assert.equal(await q('.schedule li').count(), 2);
    assert.match(await q('#modal .warning').innerText(), /Storage is unavailable/);
    await act('print-plan');
    await page.emulateMedia({ media: 'print' });
    assert.equal(await q('#paper .schedule li').count(), 2);
    assert.ok(await q('#paper').isVisible());
    assert.match(await q('#paper').innerText(), /OpenStreetMap/);
    await page.emulateMedia({ media: 'screen' });
    await act('print');
    await page.emulateMedia({ media: 'print' });
    assert.ok(await q('#paper .paper-map').isVisible());
    assert.match(await q('#paper').innerText(), /UCPC611/);
    await page.emulateMedia({ media: 'screen' });
    await check();
  }));

test('The guide remains searchable when the walking extract is unavailable', () =>
  withPage(async ({ page, q, go, act }) => {
    await page.route('**/streets.json', (r) => r.abort());
    await go('?lang=sk#room=SMS35');
    assert.equal(await q('#to').inputValue(), 'herdu');
    assert.match(await q('#estimate').innerText(), /nie je dostupná/);
    await q('#query').fill('hlavna 5');
    await page.keyboard.press('Enter');
    assert.equal(await q('#to').inputValue(), 'smartlab');
    await act('details');
    assert.ok(await q('#modal a[href*="maps.app.goo.gl"]').count());
  }));

test(
  'A same-origin portfolio frame receives measured height and keeps dialogs in view',
  { skip: Boolean(remote) },
  () =>
    withPage(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 760 });
      const frameURL = base + 'frame-check';
      await page.route(frameURL, (r) =>
        r.fulfill({
          contentType: 'text/html',
          body:
            '<!doctype html><style>body{margin:0}iframe{display:block;width:100%;border:0}</style>' +
            '<div style="height:380px"></div><iframe title="Test"></iframe><div style="height:400px"></div>' +
            '<script>const f=document.querySelector("iframe");' +
            'addEventListener("message",e=>{if(e.origin===location.origin&&e.data.kind==="lab-height"){' +
            'f.height=e.data.value;window.latestHeight=e.data.value;}});' +
            'f.src="/?lang=sk";</script>',
        })
      );
      await page.goto(frameURL);
      const frame = page.frameLocator('iframe');
      await frame.locator('body[data-ready=true]').waitFor();
      await page.waitForFunction(() => window.latestHeight > 850);
      const height = await frame
        .locator('#app')
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().height));
      assert.equal(await page.evaluate(() => window.latestHeight), height);
      await frame.locator('button.quiet[data-action="details"]').click();
      const modal = frame.locator('#modal');
      await modal.waitFor();
      const box = await modal.boundingBox();
      assert.ok(box.y >= -1 && box.y + box.height <= 761, JSON.stringify(box));
      await frame.locator('#modal [data-action="close"]').click();
      await page.setViewportSize({ width: 1060, height: 760 });
      await page.waitForFunction((before) => window.latestHeight < before, height);
    })
);

test('Arrival stays private and the keyboard returns to the highlighted route cue', () =>
  withPage(async ({ page, q, go, check, requests }) => {
    for (const [width, lang] of [[288, 'sk'], [375, 'en'], [1366, 'sk']]) {
      await page.setViewportSize({ width, height: 820 });
      await go('?lang=' + lang + '#room=SMS35');
      const original = page.url();
      const net = requests.length;
      await q('.arrival summary').press('Enter');
      await q('#arrival-time').fill('09:20');
      await q('#arrival-reserve').selectOption('10');
      assert.match(await q('#leave-note').innerText(), /08:46/);
      await q('#pace').selectOption('6');
      assert.match(await q('#leave-note').innerText(), /08:51/);
      assert.equal(page.url(), original);
      assert.equal(await page.evaluate(() => localStorage.getItem('kompas-ucm.stops/1')), null);
      const route = q('[data-action="route"]:visible').first();
      await route.press('Enter');
      const rows = q('.timeline-cue button');
      await rows.nth(1).press('Enter');
      await q('#expanded[open] .waypoint').waitFor();
      assert.equal(await q('.waypoint text').textContent(), '2');
      await q('[data-action="next-cue"]').press('Enter');
      assert.equal(await q('.waypoint text').textContent(), '3');
      assert.match(await q('#cue-bar h2').innerText(), /Trojičné námestie/);
      await check();
      await page.keyboard.press('Escape');
      await rows.nth(2).waitFor();
      assert.ok(await rows.nth(2).evaluate(e => document.activeElement === e));
      await page.keyboard.press('Escape');
      assert.ok(await route.evaluate(e => document.activeElement === e));
      await check();
      assert.ok(requests.slice(net).every(r => !/09(?::|%3A)20/.test(r.url)));
      await page.emulateMedia({media:'print'});
      const pdf = await page.pdf({preferCSSPageSize:true, printBackground:true});
      assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1);
      await page.emulateMedia({media:'screen'});
      await go('?lang=' + lang + '#room=SM%C5%A021');
      assert.equal(await q('#arrival-time').count(), 0);
    }
  }));
