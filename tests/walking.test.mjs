import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../web/streets.json' with { type: 'json' };
import reference from './distances.json' with { type: 'json' };
import { walkingMap, minutes, cues, itinerary, departure, pointAlong } from '../web/walking.js';
import { fit } from '../web/map.js';

const route = walkingMap(data);
const xy = (i) => data.xy.slice(i * 2, i * 2 + 2);

test('Projected geometry, labelled OSM extraction and street-side snapping', () => {
  assert.equal(reference.snapshot, '2026-12-11T21:21:20Z');
  assert.equal(data.snapshot, reference.snapshot);
  assert.equal(data.licence, 'ODbL 1.0');
  assert.equal(data.credit, '© OpenStreetMap contributors');
  assert.equal(data.xy.length / 2, 22190);
  assert.equal(data.edges.length / 3, 25466);
  assert.equal(data.edges.length / 3, reference.edges);
  assert.equal(data.xy.length / 2, reference.nodes);
  assert.equal(Object.keys(data.anchors).length, 9);
  for (const [x, y, node] of Object.values(data.anchors)) {
    const [u, v] = xy(node);
    assert.ok(Math.hypot(u - x, v - y) < 20);
  }
  for (const path of Object.values(data.layers)) assert.match(path, /^[MZ\d, -]+$/);
  for (const [type, metres, name, positions] of data.roads) {
    assert.ok(type >= 0 && type <= 3 && metres > 0 && name && positions.length);
  }
});

test('All 72 ordered pairs in both step modes agree with independent Python Dijkstra distances', () => {
  let total = 0;
  for (const [a, destinations] of Object.entries(reference.pairs)) {
    for (const [b, checks] of Object.entries(destinations)) {
      for (const [index, metres] of checks.entries()) {
        const r = route(a, b, Boolean(index));
        const key = [a, b, index].join(' → ');
        assert.equal(r.kind, 'walk', key);
        assert.equal(r.distance, metres, key);
        assert.equal(r.modes.length, r.points.length - 1, key);
        assert.equal(r.along[0], 0);
        assert.equal(Math.round(r.along.at(-1)), r.distance);
        assert.equal(Math.round(r.sections.reduce((sum, segment) => sum + segment.length, 0)), metres);
        assert.deepEqual(r.points[0], xy(data.anchors[a][2]));
        assert.deepEqual(r.points.at(-1), xy(data.anchors[b][2]));
        assert.ok(r.modes.every((mode) => [0, 1, 2].includes(mode)));
        if (index) {
          assert.equal(r.steps, false, key);
          assert.equal(r.modes.includes(2), false, key);
          assert.equal(
            cues(r, data.landmarks).some((c) => c.kind === 'steps'),
            false
          );
        }
        for (const { at } of cues(r, data.landmarks)) {
          const pin = pointAlong(r, at);
          assert.ok(pin.every(Number.isFinite));
          const end = r.along.findIndex(m => m >= at);
          assert.ok(end >= 0);
          const a = r.points[Math.max(0, end - 1)], b = r.points[end];
          const delta = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
          assert.ok(Math.abs(delta(a, pin) + delta(pin, b) - delta(a, b)) < 1e-8);
        }
        total++;
      }
    }
  }
  assert.equal(total, 144);
});

test('Different routes, times and selected city landmarks', () => {
  const ordinary = route('station', 'herdu'),
    skip = route('station', 'herdu', true);
  assert.equal(ordinary.distance, 1883);
  assert.equal(ordinary.steps, true);
  assert.equal(skip.distance, 1885);
  assert.equal(skip.steps, false);
  assert.equal(route('station', 'vjame').distance, 2006);
  assert.equal(route('station', 'vjame', true).distance, 2103);
  assert.equal(route('herdu', 'hajdoczyho').distance, 161);
  assert.equal(minutes(ordinary.distance, 3.6), 32);
  assert.equal(minutes(ordinary.distance, 4.8), 24);
  assert.equal(minutes(ordinary.distance, 6), 19);
  assert.equal(minutes(1200, 4.8), 15);
  assert.equal(minutes(-1, 4.8), null);
  assert.equal(minutes(1, 0), null);
  const items = cues(ordinary, data.landmarks);
  assert.ok(items.some((c) => c.kind === 'near' && c.id === 'tower'));
  assert.ok(items.some((c) => c.kind === 'road' && c.road === 'Trojičné námestie'));
  assert.ok(items.some((c) => c.kind === 'steps'));
  assert.ok(items.every((c, i) => !i || c.at >= items[i - 1].at));
});

test('Only supported Trnava walks have distances. Regional legs never receive invented times.', () => {
  assert.equal(route('station', 'station'), null);
  assert.equal(route('constructor', 'herdu'), null);
  for (const [a, b] of [
    ['piestany', 'spacince'],
    ['herdu', 'spacince'],
    ['piestany', 'station'],
  ]) {
    const r = route(a, b, true);
    assert.equal(r.kind, 'regional');
    assert.equal(r.distance, undefined);
    assert.equal(r.points, undefined);
  }
  const summary = itinerary(['station', 'herdu', 'spacince', 'vjame', 'station'], route, 4.8, false);
  assert.equal(summary.other, 2);
  assert.equal(summary.legs.length, 4);
  assert.equal(summary.time, 24 + 26);
  assert.equal(summary.distance, 1883 + 2006);
});

test('Disconnected step-free path returns a clear unavailable state', () => {
  const tiny = {
    anchors: { left: [0, 0, 0], right: [5, 0, 1] },
    xy: [0, 0, 5, 0],
    edges: [0, 1, 2],
    roadNames: {},
  };
  const walk = walkingMap(tiny);
  assert.equal(walk('left', 'right').distance, 5);
  assert.equal(walk('left', 'right', true).kind, 'unavailable');
  assert.throws(() => walkingMap({ ...tiny, edges: [0, 2, 0] }));
  assert.throws(() => walkingMap({ ...tiny, edges: [0, 1, 5] }));
  assert.throws(() => walkingMap({ ...tiny, xy: [0, 1, 2] }));
});

test('Fitting each path covers its geometry on narrow and desktop viewports', () => {
  for (const [a, destinations] of Object.entries(reference.pairs)) {
    for (const b of Object.keys(destinations)) {
      const { points } = route(a, b);
      for (const [w, h] of [
        [320, 370],
        [390, 420],
        [948, 720],
        [1540, 900],
      ]) {
        const { x, y, scale } = fit(points, w, h);
        assert.ok(scale > 0 && scale <= 1.95);
        assert.ok(
          points.every(([u, v]) => Math.abs(u - x) * scale < w / 2 && Math.abs(v - y) * scale < h / 2)
        );
      }
    }
  }
});

test('A cue highlights a point along the path and clamps beyond either end', () => {
  const walk = { kind: 'walk', points: [[0, 0], [3, 4], [3, 12]], along: [0, 5, 13] };
  assert.deepEqual(pointAlong(walk, -8), [0, 0]);
  assert.deepEqual(pointAlong(walk, 2.5), [1.5, 2]);
  assert.deepEqual(pointAlong(walk, 7), [3, 6]);
  assert.deepEqual(pointAlong(walk, 25), [3, 12]);
  assert.equal(pointAlong(walk, NaN), null);
  assert.equal(pointAlong(route('station', 'spacince'), 0), null);
});

test('Leave-by times use the chosen pace, whole minutes, day offsets and an explicit buffer', () => {
  const walk = route('station', 'herdu');
  assert.deepEqual(departure(walk, 4.8, '08:00', 5), {
    leave: { time: '07:31', day: 0 }, reach: { time: '07:55', day: 0 }, duration: 24,
  });
  assert.deepEqual(departure(walk, 6, '00:05', 10), {
    leave: { time: '23:36', day: -1 }, reach: { time: '23:55', day: -1 }, duration: 19,
  });
  assert.equal(departure(walk, 4.8, '00:05', 5).reach.day, 0);
  for (const t of ['07:60', '', '24:00', 'foo', null]) assert.equal(departure(walk, 6, t, 5), null);
  assert.equal(departure(walk, 10, '08:00', 5), null);
  assert.equal(departure(walk, 6, '08:00', -5), null);
  assert.equal(departure(route('station', 'spacince'), 6, '08:00', 5), null);
});
