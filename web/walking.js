// Distances are projected metres. Steps and streets are given a higher
// search cost than footpaths, but reported distances are always unweighted.
const penalties = [1, 1.35, 1.8];
export const paces = [3.6, 4.8, 6];
export const minutes = (m, pace = 4.8) =>
  Number.isFinite(m) && m >= 0 && paces.includes(pace) ? Math.ceil((m * 60) / (pace * 1000)) : null;

class MinQueue {
  items = [];
  push(item) {
    const heap = this.items;
    let i = heap.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].rank <= item.rank) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = item;
  }
  pop() {
    const heap = this.items;
    const first = heap[0],
      last = heap.pop();
    if (!heap.length) return first;
    let i = 0;
    while (i * 2 + 1 < heap.length) {
      let child = i * 2 + 1;
      if (child + 1 < heap.length && heap[child + 1].rank < heap[child].rank) child++;
      if (last.rank <= heap[child].rank) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = last;
    return first;
  }
}

function adjacency(xy, edges) {
  const size = xy.length / 2;
  if (!Number.isInteger(size) || edges.length % 3 || !xy.every(Number.isFinite)) {
    throw new Error('Bad walking data');
  }
  const graph = Array.from({ length: size }, () => []);
  for (let i = 0; i < edges.length; i += 3) {
    const a = edges[i],
      b = edges[i + 1],
      mode = edges[i + 2];
    if (!graph[a] || !graph[b] || a >= b || !penalties[mode]) throw new Error('Bad segment');
    const d = Math.max(0.1, Math.hypot(xy[2 * a] - xy[2 * b], xy[2 * a + 1] - xy[2 * b + 1]));
    graph[a].push({ b, d, mode, edge: i / 3 });
    graph[b].push({ b: a, d, mode, edge: i / 3 });
  }
  return graph;
}

// A* lower bound is the straight-line distance. Each traversal cost is at
// least as large as its geometric length, including co-located rounded nodes.
function findPath(graph, xy, start, end, avoidSteps) {
  const best = new Float64Array(graph.length).fill(Infinity);
  const targetX = xy[end * 2],
    targetY = xy[end * 2 + 1];
  const queue = new MinQueue();
  best[start] = 0;
  queue.push({ node: start, rank: 0, cost: 0 });
  while (queue.items.length) {
    const here = queue.pop();
    if (here.cost !== best[here.node]) continue;
    if (here.node === end) return here;
    for (const link of graph[here.node]) {
      const { b, mode, d } = link;
      if (avoidSteps && mode === 2) continue;
      const cost = here.cost + d * penalties[mode];
      if (cost >= best[b]) continue;
      best[b] = cost;
      const remaining = Math.hypot(xy[b * 2] - targetX, xy[b * 2 + 1] - targetY);
      queue.push({ node: b, cost, rank: cost + remaining, prev: here, link });
    }
  }
  return null;
}

function details(last, data) {
  const nodes = [],
    links = [];
  for (let item = last; item; item = item.prev) {
    nodes.push(item.node);
    if (item.link) links.push(item.link);
  }
  const points = nodes.reverse().map((i) => [data.xy[2 * i], data.xy[2 * i + 1]]);
  links.reverse();
  const lengths = [0, 0, 0],
    sections = [],
    modes = [],
    along = [0];
  let total = 0;
  for (const { d, mode, edge } of links) {
    const road = data.roadNames[edge];
    const current = sections.at(-1);
    if (current && current.road === road && current.mode === mode) current.length += d;
    else sections.push({ mode, road, at: total, length: d });
    lengths[mode] += d;
    total += d;
    along.push(total);
    modes.push(mode);
  }
  return {
    points,
    modes,
    along,
    sections,
    distance: Math.round(total),
    steps: lengths[2] > 0,
    onStreet: Math.round(lengths[1]),
  };
}

export function walkingMap(data) {
  const graph = adjacency(data.xy, data.edges),
    cache = new Map();
  for (const anchor of Object.values(data.anchors)) {
    if (!graph[anchor[2]]) throw new Error('Missing anchor');
  }
  return (from, to, avoidSteps = false) => {
    const key = [from, to, Number(avoidSteps)].join('/');
    if (cache.has(key)) return cache.get(key);
    const base = { from, to, avoidSteps };
    const local = (id) => Object.hasOwn(data.anchors, id);
    const remote = (id) => id === 'spacince' || id === 'piestany';
    if (from === to || ![from, to].every((id) => local(id) || remote(id))) return null;
    if (remote(from) || remote(to)) return { ...base, kind: 'regional' };
    const last = findPath(graph, data.xy, data.anchors[from][2], data.anchors[to][2], avoidSteps);
    const route = last ? { ...base, kind: 'walk', ...details(last, data) } : { ...base, kind: 'unavailable' };
    cache.set(key, route);
    return route;
  };
}

export function itinerary(ids, route, pace, avoidSteps) {
  const legs = ids.slice(1).map((id, i) => route(ids[i], id, avoidSteps));
  const walks = legs.filter((r) => r?.kind === 'walk');
  return {
    legs,
    distance: walks.reduce((sum, r) => sum + r.distance, 0),
    time: walks.reduce((sum, r) => sum + minutes(r.distance, pace), 0),
    other: legs.length - walks.length,
  };
}

// A cue is a named section actually traversed, a nearby landmark or a flight
// of mapped steps. It is not a turn instruction or a claim about entrances.
export function cues(route, landmarks) {
  if (route?.kind !== 'walk') return [];
  const all = [];
  for (const section of route.sections) {
    const { mode, at, length, road } = section;
    if (mode === 2) all.push({ kind: 'steps', at });
    else if (road && length >= 18) all.push({ kind: 'road', road, at });
  }
  for (const [id, [x, y]] of Object.entries(landmarks)) {
    let best = 65,
      along = 0;
    for (let i = 1; i < route.points.length; i++) {
      const [ax, ay] = route.points[i - 1],
        [bx, by] = route.points[i];
      const u = bx - ax,
        v = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1)));
      const d = Math.hypot(ax + t * u - x, ay + t * v - y);
      if (d >= best) continue;
      best = d;
      along = route.along[i - 1] + t * (route.along[i] - route.along[i - 1]);
    }
    if (along > 60 && along < route.distance - 45) {
      all.push({ kind: 'near', id, at: along });
    }
  }
  const kept = [];
  for (const item of all.sort((a, b) => a.at - b.at)) {
    const prev = kept.at(-1);
    if (
      prev &&
      prev.kind === item.kind &&
      prev.road === item.road &&
      prev.id === item.id &&
      item.at - prev.at < (item.kind === 'steps' ? 25 : 250)
    )
      continue;
    kept.push(item);
  }
  return kept;
}

// A walking estimate is a duration in a typical day. No date, class record,
// timetable or GPS position is needed or persisted for this calculation.
export const buffers = [0, 5, 10, 15, 20, 30];
export function departure(route, pace, arrival, reserve) {
  if (route?.kind !== 'walk' || typeof arrival !== 'string' ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(arrival) || !buffers.includes(reserve)) return null;
  const duration = minutes(route.distance, pace);
  if (duration === null) return null;
  const [hours, mins] = arrival.split(':').map(Number);
  const mark = hours * 60 + mins - reserve;
  const fmt = n => {
    const m = ((n % 1440) + 1440) % 1440;
    return {
      time: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'),
      day: Math.floor(n / 1440),
    };
  };
  return { leave: fmt(mark - duration), reach: fmt(mark), duration };
}

// Find the exact place on the walk nearest a cue, not the centroid of its
// building or an invented GPS fix. Edges can be shorter than a metre.
export function pointAlong(route, metre) {
  if (route?.kind !== 'walk' || !Number.isFinite(metre) || !route.points.length) return null;
  const { along, points } = route;
  if (metre <= 0) return [...points[0]];
  if (metre >= along.at(-1)) return [...points.at(-1)];
  let lo = 0, hi = along.length - 1;
  while (hi > lo + 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (along[mid] < metre) lo = mid;
    else hi = mid;
  }
  const fraction = (metre - along[lo]) / (along[hi] - along[lo]);
  return points[lo].map((v, k) => v + (points[hi][k] - v) * fraction);
}
