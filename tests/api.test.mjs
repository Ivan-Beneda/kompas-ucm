import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../web/places.json' with { type: 'json' };
import { makeEndpoint } from '../web/api.js';
import { listen } from '../server.mjs';

const api = makeEndpoint(raw);
const request = (params = '', method = 'GET') =>
  api(new Request('https://example.test/api/kompas' + params, { method }));

test('Public read-only catalogue, single-place and exact-code lookups', async () => {
  const all = request();
  assert.equal(all.status, 200);
  assert.deepEqual(await all.json(), raw);
  const one = await request('?place=herdu').json();
  assert.equal(one.place.id, 'herdu');
  assert.deepEqual(
    one.rooms.map((r) => r.code),
    ['SMS35', 'UCPC605', 'UCPC611', 'OKO']
  );
  assert.ok(one.sources.legend && one.sources.legend2 && one.sources.rooms);
  for (const room of raw.rooms) {
    const selected = await request('?room=' + encodeURIComponent(room.code)).json();
    assert.equal(selected.place.id, room.place);
    assert.deepEqual(selected.rooms, [room]);
    assert.ok(selected.sources[room.source]);
    assert.equal(selected.sources.design, undefined);
  }
  assert.equal((await request('?room=SM%C5%A021').json()).place.id, 'spacince');
  assert.equal(await request('', 'HEAD').text(), '');
  assert.equal(request('', 'POST').status, 405);
  assert.match(request('', 'PATCH').headers.get('Allow'), /GET/);
});

test('Reject mixed keys, duplicate inputs and fuzzy public queries without echoes', async () => {
  for (const q of [
    '?q=probe-only',
    '?place=vjame&place=station',
    '?room=SMS35&place=herdu',
    '?name=probe-only',
    '?room=' + 'x'.repeat(120),
  ]) {
    const res = request(q);
    assert.equal(res.status, 400);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.ok(!(await res.text()).includes('probe-only'));
  }
  for (const q of ['?room=sms35', '?room=SMS21', '?place=__proto__', '?room=H311', '?room=']) {
    assert.equal(request(q).status, 404);
  }
});

test('Standalone server serves only the public root, JSON and local assets', async (t) => {
  const server = await listen();
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = (path, method = 'GET') => fetch(base + path, { method });
  const main = await get('/');
  assert.equal(main.status, 200);
  assert.equal(main.headers.get('Referrer-Policy'), 'no-referrer');
  assert.match(await main.text(), /<main id="app">/);
  const catalogue = await get('/api/kompas?place=station');
  assert.equal((await catalogue.json()).place.id, 'station');
  assert.equal((await get('/api/kompas', 'PUT')).status, 405);
  assert.equal(await (await get('/api/kompas', 'HEAD')).text(), '');
  assert.equal((await get('/app.js')).status, 200);
  assert.equal((await get('/encode-sans-latin-wght-normal.woff2')).headers.get('Content-Type'), 'font/woff2');
  for (const privatePath of [
    '/.git/config',
    '/package.json',
    '/tools/campus.py',
    '/tests/distances.json',
    '/server.mjs',
  ]) {
    assert.equal((await get(privatePath)).status, 404);
  }
});
