import { catalogue } from './catalogue.js';

// Uses only Web APIs so the same function can serve a Node or Worker route.
// The UI requests the catalogue once. Free-text searches run entirely in-page.
export function makeEndpoint(raw) {
  const { byId, byCode, version, sources, rooms } = catalogue(raw);
  const headers = {
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  return (request) => {
    const head = request.method === 'HEAD';
    const send = (obj, status = 200) =>
      new Response(head ? null : JSON.stringify(obj), {
        status,
        headers: {
          ...headers,
          'Content-Type': 'application/json;charset=utf-8',
          ...(status !== 200 ? { 'Cache-Control': 'no-store' } : {}),
          ...(status === 405 ? { Allow: 'GET, HEAD' } : {}),
        },
      });
    if (request.method !== 'GET' && !head) return send({ error: 'method' }, 405);
    const url = new URL(request.url),
      params = url.searchParams;
    if (!url.search) return send(raw);
    if (url.search.length > 96 || params.size !== 1 || !(params.has('place') || params.has('room'))) {
      return send({ error: 'parameters' }, 400);
    }
    const room = byCode.get(params.get('room'));
    const place = byId.get(params.get('place') || room?.place);
    if (!place) return send({ error: params.has('place') ? 'place' : 'room' }, 404);
    const selected = room ? [room] : rooms.filter((r) => r.place === place.id);
    const refs = new Set([...place.sources, ...selected.flatMap((r) => [r.source, r.also].filter(Boolean))]);
    return send({
      version,
      place,
      rooms: selected,
      sources: Object.fromEntries([...refs].map((key) => [key, sources[key]])),
    });
  };
}
