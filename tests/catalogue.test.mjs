import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../web/places.json' with { type: 'json' };
import {
  catalogue,
  search,
  placeIds,
  editPlan,
  validPlan,
  readLink,
  shareLink,
  MAX_STOPS,
} from '../web/catalogue.js';

const db = catalogue(raw);

test('Eleven public places, 21 example rooms, reviewed links and two languages', () => {
  assert.equal(db.version, '2026-12-12');
  assert.equal(db.byId.size, 11);
  assert.equal(db.byCode.size, 21);
  assert.deepEqual([...db.byId.keys()], placeIds);
  const links = Object.values(db.sources);
  assert.ok(links.every((s) => new URL(s.url).protocol === 'https:'));
  assert.ok(links.every((s) => s.label[0] && s.label[1]));
  assert.equal(db.places.filter((p) => p.map).length, 5);
  for (const p of db.places) {
    for (const value of [p.name, p.short, p.about, p.guide]) assert.ok(value.every((v) => v.length > 1));
    for (const key of p.sources) assert.ok(db.sources[key]);
    assert.ok(!JSON.stringify(p).includes('@'));
  }
  for (const room of db.rooms) {
    assert.ok(db.byId.has(room.place) && db.sources[room.source]);
    const [r] = search(db, room.code);
    assert.deepEqual(r.room, room);
    assert.equal(r.place.id, room.place);
    assert.equal(r.variant, false);
  }
  const bad = structuredClone(raw);
  bad.places[0].map = 'https://invalid.invalid';
  assert.throws(() => catalogue(bad), /Invalid public catalogue/);
  const duplicate = structuredClone(raw);
  duplicate.rooms.push(duplicate.rooms[0]);
  assert.throws(() => catalogue(duplicate), /Invalid public catalogue/);
});

test('Local search folds place names while retaining significant code accents', () => {
  for (const [q, id] of Object.entries({
    hajdoczyho: 'hajdoczyho',
    'smart lab': 'smartlab',
    'hlavna 418': 'spacince',
    'hlavna 5': 'smartlab',
    'kniznica ucm': 'vjame',
    'razusova 14': 'piestany',
    'aula jozefa matu': 'bucianska',
    'digitalne hry': 'skladova',
    vlak: 'station',
    poliklinika: 'poliklinika',
    spacinska: 'spacinska',
  }))
    assert.equal(search(db, q)[0]?.place.id, id, q);
  assert.equal(search(db, '  sms 35  ')[0].place.id, 'herdu');
  assert.equal(search(db, 'SMŠ21'.normalize('NFD'))[0].place.id, 'spacince');
  assert.equal(search(db, 'S 3.5')[0].room.code, 'SMS35');
  assert.equal(search(db, 'S 106')[0].place.id, 'skladova');
  assert.equal(search(db, 'H0.1')[0].room.code, 'PMH01');
  assert.equal(search(db, 'JC 11')[0].room.code, 'JC11');
  assert.ok(search(db, 'H311')[0].room.warning[0].includes('ZMH331'));
  assert.ok(search(db, 'H311')[0].room.warning[1].includes('H311'));
  assert.equal(search(db, 'H311')[0].room.door, undefined);
  const unaccented = search(db, 'sms21');
  assert.equal(unaccented[0].inferred, true);
  assert.equal(unaccented[0].place.id, 'herdu');
  assert.equal(unaccented[1].room.code, 'SMŠ21');
  assert.equal(unaccented[1].variant, true);
  assert.equal(search(db, 'SMŠ35')[0].place.id, 'spacince');
  assert.equal(search(db, 'SMŠ35')[0].room, undefined);
  assert.equal(search(db, 'SMH123')[0].inferred, true);
  assert.equal(search(db, 'UCPC999')[0].room, undefined);
  assert.deepEqual(search(db, '<unexpected-input>'), []);
  assert.deepEqual(search(db, '---'), []);
  assert.equal(search(db, '').length, db.places.length);
});

test('Only reviewed identifiers survive shared URL round-trips', () => {
  const base = 'https://example.test/play/kompas-ucm/?other=ignored#stale';
  for (const room of db.rooms) {
    const value = { from: 'station', to: room.place, room };
    const link = shareLink(base, 'sk', value, db);
    const u = new URL(link);
    assert.ok(!u.href.includes('ignored') && !u.href.includes('stale'));
    assert.equal(u.search, '?lang=sk');
    assert.deepEqual(readLink(u.hash, db), value);
  }
  for (const id of placeIds) {
    const route = readLink('#to=' + id, db);
    assert.equal(route.to, id);
    assert.notEqual(route.from, route.to);
  }
  assert.equal(readLink('#room=SM%C5%A021', db).to, 'spacince');
  assert.equal(readLink('#room=SMS35', db).to, 'herdu');
  for (const bad of [
    '#to=missing',
    '#to=__proto__',
    '#room=SMS21',
    '#room=smš21',
    '#from=herdu&to=herdu',
    '#room=SMS35&to=herdu',
    '#room=SMS35&room=SMS35',
    '#plan=unknown,herdu',
    '#plan=station,station',
    '#plan=station',
    '#plan=station,vjame&to=herdu',
    '#room=<span>',
    '#to=station&to=herdu',
    '#q=hi',
  ]) {
    assert.equal(readLink(bad, db), null, bad);
  }
  const url = shareLink(base, 'en', { plan: ['station', 'spacince', 'vjame'] }, db);
  assert.equal(url, 'https://example.test/play/kompas-ucm/?lang=en#plan=station,spacince,vjame');
  assert.equal(shareLink(base, 'sk', { plan: ['station', 'free text'] }, db), null);
  const others = shareLink(base, 'sk', { from: 'station', to: 'herdu', room: { code: 'unlisted' } }, db);
  assert.equal(others, 'https://example.test/play/kompas-ucm/?lang=sk#from=station&to=herdu');
});

test('Itinerary edits stay bounded, immutable, ordered and free of adjacent duplicates', () => {
  const ids = ['station', 'herdu', 'vjame'];
  assert.deepEqual(editPlan(ids, 'later', 0), ['herdu', 'station', 'vjame']);
  assert.deepEqual(editPlan(ids, 'earlier', 2), ['station', 'vjame', 'herdu']);
  assert.deepEqual(editPlan(ids, 'remove', 1), ['station', 'vjame']);
  assert.deepEqual(editPlan(ids, 'append', ['vjame', 'smartlab']), [...ids, 'smartlab']);
  assert.deepEqual(editPlan(['station', 'herdu', 'station'], 'remove', 1), ['station']);
  assert.deepEqual(ids, ['station', 'herdu', 'vjame']);
  const full = Array.from({ length: MAX_STOPS }, (_, i) => (i % 2 ? 'herdu' : 'station'));
  assert.ok(validPlan(full));
  assert.equal(editPlan(full, 'append', ['vjame']), null);
  for (const invalid of [null, {}, false, ['station', true], ['station', 'station'], ['prototype']]) {
    assert.equal(validPlan(invalid), false);
  }
  for (const [op, val] of [
    ['append', ['unlisted']],
    ['earlier', 0],
    ['later', 2],
    ['remove', -1],
    ['unsafe', 0],
  ]) {
    assert.equal(editPlan(ids, op, val), null);
  }
});
