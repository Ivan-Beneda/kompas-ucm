// Public identifiers only. No user-provided strings are persisted or shared.
export const placeIds = Object.freeze([
  'herdu',
  'vjame',
  'smartlab',
  'hajdoczyho',
  'bucianska',
  'skladova',
  'spacince',
  'piestany',
  'station',
  'spacinska',
  'poliklinika',
]);
export const MAX_STOPS = 12;
const allowed = new Set(placeIds);
const pair = (v) => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string' && x);
const assert = (ok) => {
  if (!ok) throw new Error('Invalid public catalogue');
};
export const codeKey = (s) =>
  s
    .normalize('NFC')
    .trim()
    .toUpperCase()
    .replace(/[\s.]+/gu, '');
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const words = (s) => fold(s).match(/[\p{Letter}\p{Number}]+/gu) || [];

export function catalogue(data) {
  const byId = new Map(),
    byCode = new Map(),
    { sources, places, rooms } = data;
  assert(/^\d{4}-\d\d-\d\d$/.test(data.version));
  for (const { url, label } of Object.values(sources)) {
    assert(pair(label) && new URL(url).protocol === 'https:');
  }
  for (const p of places) {
    assert(allowed.has(p.id) && !byId.has(p.id));
    assert(pair(p.name) && pair(p.short) && pair(p.about) && pair(p.guide));
    assert(p.city && p.address && p.sources.every((s) => Object.hasOwn(sources, s)));
    assert(!p.map || /^[A-Za-z0-9]+$/.test(p.map));
    assert(!p.osm || /^(node|way)\/\d+$/.test(p.osm));
    assert(!p.stop || allowed.has(p.stop));
    byId.set(p.id, p);
  }
  assert(byId.size === allowed.size);
  for (const r of rooms) {
    assert(/^[A-ZŠ0-9]{2,12}$/u.test(r.code) && !byCode.has(r.code));
    assert(byId.has(r.place) && Object.hasOwn(sources, r.source));
    assert(!r.also || Object.hasOwn(sources, r.also));
    assert(r.level == null || (Number.isInteger(r.level) && r.level >= 0));
    byCode.set(r.code, r);
  }
  return { ...data, byId, byCode };
}

// These patterns point to a building only. A matching prefix does not confirm
// any individual room, floor or class. A plain SMS is different from SMŠ.
const families = [
  [/^(SMS\d{2}|UCPC\d{3})$/, 'herdu'],
  [/^((SMH|PMH)\d{2,3}|(ZMH|UCPCH|LABH)\d{3})$/, 'hajdoczyho'],
  [/^([PSZ]MŠ\d{2}|UCPCŠPC\d)$/, 'spacince'],
  [/^JC\d{1,2}$/, 'vjame'],
  [/^S\d{3}$/, 'skladova'],
];

export function search(index, value) {
  const raw = value.slice(0, 90),
    key = codeKey(raw),
    tokens = words(raw);
  if (!raw.trim()) return index.places.map((place) => ({ place }));
  if (!tokens.length) return [];
  const matches = [];
  for (const room of index.rooms) {
    const direct = room.code === key;
    const alias = [room.door, room.alias].some((v) => v && codeKey(v) === key);
    const prefix = room.code.startsWith(key);
    // Present other spellings explicitly. Never silently remove a typed Š.
    const variant = !/[Š]/.test(key) && fold(room.code).startsWith(fold(key));
    if (direct || alias || prefix || variant) {
      matches.push({
        place: index.byId.get(room.place),
        room,
        score: direct ? 0 : alias ? 1 : prefix ? 3 : 6,
        variant: !(direct || alias || prefix),
      });
    }
  }
  if (!index.byCode.has(key)) {
    const id = families.find(([pattern]) => pattern.test(key))?.[1];
    if (id) matches.push({ place: index.byId.get(id), inferred: true, score: 2 });
  }
  for (const p of index.places) {
    const title = words([...p.short, ...p.name, p.address, p.city].join(' '));
    const all = [...title, ...words(p.aliases)];
    // Do not match street number 5 to 577 on a different street.
    const matchesAll = (set) =>
      tokens.every((t) => set.some((word) => (/^\d+$/.test(t) ? word === t : word.startsWith(t))));
    if (!matchesAll(all)) continue;
    const exact = [...p.short, p.address].some((name) => words(name).join(' ') === tokens.join(' '));
    const main = matchesAll(title);
    matches.push({ place: p, score: exact ? 1 : main ? 4 : 5 });
  }
  return matches.sort((a, b) => a.score - b.score);
}

export const validPlan = (ids, minimum = 0) =>
  Array.isArray(ids) &&
  ids.length >= minimum &&
  ids.length <= MAX_STOPS &&
  ids.every((id, i) => allowed.has(id) && id !== ids[i - 1]);

// Plans are simple sequences of public place IDs. Returning to a previous
// building is allowed. Stop coalescing prevents zero-length legs after edits.
export function editPlan(plan, operation, value) {
  if (!validPlan(plan)) return null;
  let next = [...plan];
  if (operation === 'append') {
    if (!validPlan(value, 1)) return null;
    next.push(...value);
  } else {
    if (!Number.isInteger(value) || value < 0 || value >= plan.length) return null;
    if (operation === 'remove') next.splice(value, 1);
    else {
      const offset = operation === 'earlier' ? -1 : operation === 'later' ? 1 : 0;
      const to = value + offset;
      if (!offset || !next[to]) return null;
      [next[value], next[to]] = [next[to], next[value]];
    }
  }
  next = next.filter((id, i) => id !== next[i - 1]);
  return validPlan(next) ? next : null;
}

export function readLink(hash, index) {
  if (!hash || hash.length > 420 || !hash.startsWith('#')) return null;
  const p = new URLSearchParams(hash.slice(1));
  if (p.size !== new Set(p.keys()).size) return null;
  if (p.size === 1 && p.has('plan')) {
    const plan = p.get('plan').split(',');
    return validPlan(plan, 2) ? { plan } : null;
  }
  if (p.size !== 1 + Number(p.has('from'))) return null;
  const room = index.byCode.get(p.get('room'));
  const to = room?.place || p.get('to');
  if (!allowed.has(to)) return null;
  const from = p.has('from') ? p.get('from') : to === 'station' ? 'herdu' : 'station';
  return validPlan([from, to], 2) ? { from, to, room } : null;
}

export function shareLink(base, lang, view, index) {
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  url.search = lang === 'en' ? '?lang=en' : '?lang=sk';
  if (view.plan) {
    if (!validPlan(view.plan, 2)) return null;
    url.hash = 'plan=' + view.plan.join(',');
  } else {
    const { from, to, room } = view;
    if (!validPlan([from, to], 2)) return null;
    const key =
      room && index.byCode.get(room.code)?.place === to
        ? 'room=' + encodeURIComponent(room.code)
        : 'to=' + to;
    url.hash = 'from=' + from + '&' + key;
  }
  return url.href;
}
