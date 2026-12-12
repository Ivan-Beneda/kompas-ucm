"""Compile an offline Trnava walking map. Standard library only, Python 3.11+.

Map data © OpenStreetMap contributors, ODbL 1.0.
The compiled geometry and pedestrian network retain this licence.
"""
from pathlib import Path
from collections import defaultdict
from hashlib import sha256
from urllib.parse import urlencode
from urllib.request import urlopen, Request
import argparse
import gzip
import json
import math
import heapq

ROOT=Path(__file__).resolve().parents[1]
ENDPOINT="https://ovp.dresel.systems/api/interpreter"
DIGEST={
 "trnava":"3fe96fcc5df1d4ee22ca01a19636e136867fc10d8be7c36ab5f8d7e821baeca6",
 "places":"dd9b18975e06181e5dc9fbc637a8961f1b3f56c8ca1f9cdf2dd28ad6f376e14e",
 "streets":"8dee3bdaab2aabe6b3a56ec924c340f2ffa758b2f577566ef7495c4f47aef9b1",
 "outlines":"65dc5cbeebe5de8770f8f12224ffff14b874343879d4bf0046d5dc3311760eff",
}
STAMP="2026-12-11T21:21:20Z"
PINS={
 "station":164778402,
 "herdu":169182273,
 "hajdoczyho":169182272,
 "smartlab":164480931,
 "vjame":82278293,
 "bucianska":82278865,
 "skladova":163025175,
}
# Reference points on the street side, expressed as fractions of the building
# extent. Display the entrance side as an approximation, not an actual door.
SIDES={
 "station":(.65,.08),"herdu":(.95,.50),"hajdoczyho":(.98,.57),
 "smartlab":(.45,.95),"vjame":(.55,.88),"bucianska":(.75,.11),
 "skladova":(.92,.54),
}
BLOCK={"no","private","customers","delivery","permit","residents","agricultural","forestry","destination","staff"}
ALLOWED={"yes","designated","permissive","official"}
WALK_TYPES={"pedestrian","footway","steps","path"}
LOW_SPEED={"living_street","residential","service","unclassified"}
WEST,NORTH=17.558,48.397
SCALE=math.pi*6371008.8/180
XUNIT=SCALE*math.cos(math.radians(48.38))


def project(point):
    return round((point['lon']-WEST)*XUNIT), round((NORTH-point['lat'])*SCALE)


def dump(path,data):
    if path.exists() and path.read_bytes()==data:
        return
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(data)
    if path.read_bytes()!=data:
        raise IOError(path)


def source(cache,key,fetch=False):
    path=cache/f"kompas-{key}.json"
    if not path.exists():
        if not fetch:
            raise FileNotFoundError(f"{path} missing. Try --fetch to request the reviewed snapshot.")
        q=(ROOT/'tools'/f"{key}.overpassql").read_text(encoding="utf-8")
        url=ENDPOINT+"?"+urlencode({"data":q})
        with urlopen(Request(url,headers={"Accept-Encoding":"gzip","User-Agent":"KompasUCM/1.0 (independent academic map, github.com/Ivan-Beneda)"}),timeout=65) as r:
            raw=r.read(34_000_000)
        if raw.startswith(b"\x1f\x8b"):
            raw=gzip.decompress(raw)
        if sha256(raw).hexdigest()!=DIGEST[key]:
            raise ValueError(f"{key} changed. Check the new extract, routing and reference points before updating.")
        dump(path,raw)
    raw=path.read_bytes()
    if sha256(raw).hexdigest()!=DIGEST[key]:
        raise ValueError(key)
    data=json.loads(raw)
    if data["osm3s"]["timestamp_osm_base"]!=STAMP or 'remark' in data:
        raise ValueError("Mixed or incomplete extracts")
    return data['elements']


def permitted(tags):
    foot=tags.get('foot')
    if foot in BLOCK or tags.get('access') in BLOCK and foot not in ALLOWED:
        return False
    if tags.get('indoor')=='yes' or tags.get('construction') or tags.get('proposed'):
        return False
    if tags.get('barrier') in {'wall','fence','hedge','retaining_wall','block','gate','lift_gate','turnstile'} and foot not in ALLOWED:
        return False
    return True


def walk(tags):
    if not permitted(tags) or tags.get('area')=='yes':
        return None
    h=tags.get('highway')
    if h=='steps':
        return 2
    if h in WALK_TYPES:
        return 0
    if h in {'cycleway','track'}:
        return 0 if tags.get('foot') in ALLOWED else None
    if h in LOW_SPEED:
        if tags.get('service') in {'driveway','drive-through','parking_aisle','emergency_access'}:
            return None
        if tags.get('sidewalk')=='no' or tags.get('sidewalk')=='separate':
            return None
        return 1
    return None


def geometry_kind(tags):
    if tags.get('waterway'):
        return 'waterway'
    if tags.get('railway')=='rail':
        return 'rail'
    if tags.get('natural')=='water':
        return 'water'
    h=tags.get('highway')
    if h in {'primary','secondary','tertiary'}:
        return 'main'
    if h=='service':
        return 'service'
    if h in {'living_street','residential','unclassified'}:
        return 'street'
    if h=='pedestrian':
        return 'square' if tags.get('area')=='yes' else 'pedestrian'
    if h:
        return 'trail'
    return 'green'


def path(points,closed=False):
    compact=[]
    for p in points:
        if not compact or p!=compact[-1]:
            compact.append(p)
    if len(compact)<2:
        return ''
    return 'M'+' '.join(f'{x},{y}' for x,y in compact)+('Z' if closed else '')


def make_graph(rows):
    nodes={r['id']:project(r) for r in rows if r['type']=='node'}
    allowed={r['id'] for r in rows if r['type']=='node' and permitted(r.get('tags',{}))}
    graph=defaultdict(dict)
    layers=defaultdict(list)
    for way in rows:
        if way['type']!='way':
            continue
        t=way.get('tags',{})
        ids=way['nodes']
        kind=geometry_kind(t)
        if kind!='service' or permitted(t):
            layers[kind].append(path([nodes[i] for i in ids],kind in {'green','water','square'}))
        mode=walk(t)
        if mode is None:
            continue
        if t.get('oneway:foot','no') not in ('no','0','false'):
            continue
        street=t.get('name','') if kind in {'street','pedestrian'} else ''
        for a,b in zip(ids,ids[1:]):
            if a==b or a not in allowed or b not in allowed:
                continue
            d=math.dist(nodes[a],nodes[b])
            if d>360:
                continue
            if b not in graph[a] or graph[a][b][1]>mode:
                graph[a][b]=graph[b][a]=(max(0.1,d),mode,street)
    return nodes,graph,{k:''.join(v) for k,v in sorted(layers.items())}


def components(graph):
    seen=set()
    parts=[]
    for node in graph:
        if node in seen:continue
        queue=[node];part=set(queue)
        while queue:
            for n in graph[queue.pop()]:
                if n not in part:
                    part.add(n)
                    queue.append(n)
        seen.update(part);parts.append(part)
    return sorted(parts,key=len,reverse=True)


def points(buildings):
    indexed={r['id']:r for r in buildings if 'geometry' in r}
    coords={}
    shells={}
    for key,ident in PINS.items():
        poly=[project(p) for p in indexed[ident]['geometry']]
        shells[key]=path(poly,True)
        x,y=zip(*poly)
        u,v=SIDES[key]
        coords[key]=(round(min(x)+(max(x)-min(x))*u),round(min(y)+(max(y)-min(y))*v))
    return coords,shells


def check_path(graph,start,end,no_steps=False):
    queue=[(0,0,start)]
    distance={start:0}
    prev={}
    while queue:
        cost,total,u=heapq.heappop(queue)
        if cost>distance[u]:
            continue
        if u==end:
            path=[u]
            while u in prev:
                u=prev[u];path.append(u)
            return round(total),path[::-1]
        for v,(d,mode,_) in graph[u].items():
            if no_steps and mode==2:continue
            updated=cost+d*(1,1.35,1.8)[mode]
            if updated<distance.get(v,math.inf):
                distance[v]=updated
                prev[v]=u
                heapq.heappush(queue,(updated,total+d,v))
    return None,[]


def snap(nodes,main,p):
    return min(main,key=lambda a:(math.dist(nodes[a],p),a))


STOPS = {"spacinska": 1542194008, "poliklinika": 2975371452}
MARKS = {
    "tower": 164482472, "cathedral": 164481059, "basilica": 164480810,
    "gate": 1019395308, "arena": 746063391, "townhall": 164481109,
}


def landmarks(outlines, city):
    indexed = {r["id"]: r for r in outlines + city if r["type"] == "way"}
    def centre(way):
        b = indexed[way]["bounds"]
        return project({"lon": (b["minlon"] + b["maxlon"]) / 2,
                        "lat": (b["minlat"] + b["maxlat"]) / 2})
    return {key: centre(way) for key, way in MARKS.items()}


def footprints(city):
    """Unlabelled building shells, omitting very small outbuildings."""
    result = []
    for row in city:
        if row["type"] != "way" or not row.get("tags", {}).get("building"):
            continue
        pts = [project(p) for p in row["geometry"]]
        if len(pts) < 4 or pts[0] != pts[-1]:
            continue
        twice_area = abs(sum(x * v - y * u for (x, y), (u, v) in zip(pts, pts[1:])))
        if twice_area >= 80:
            result.append(path(pts[:-1], True))
    return "".join(result)


def label_candidates(streets, nodes):
    """A few real segments per named road. The renderer resolves collisions."""
    by_name = defaultdict(list)
    kinds = ("main", "pedestrian", "street", "waterway")
    for row in streets:
        if row["type"] != "way":
            continue
        t = row.get("tags", {})
        name = t.get("name")
        k = geometry_kind(t)
        if not name or k not in kinds or len(name) > 40:
            continue
        for a, b in zip(row["nodes"], row["nodes"][1:]):
            x1, y1 = nodes[a]
            x2, y2 = nodes[b]
            length = math.hypot(x1-x2, y1-y2)
            x, y = round((x1+x2)/2), round((y1+y2)/2)
            if length < 9 or not 0 <= x <= 3990 or not 0 <= y <= 3670:
                continue
            angle = round(math.degrees(math.atan2(y2-y1, x2-x1)))
            by_name[(kinds.index(k), name)].append((round(length), x, y, (angle+90)%180-90))
    result = []
    for (kind, name), segments in sorted(by_name.items()):
        spread = []
        size = sum(s[0] for s in segments)
        if size < 45:
            continue
        for length, x, y, angle in sorted(segments, reverse=True):
            if all(math.hypot(x-u, y-v) >= 180 for u, v, _ in spread):
                spread.append((x, y, angle))
        result.append((kind, size, name, spread))
    return sorted(result, key=lambda a: (a[0], -a[1], a[2]))


def compile_map(read):
    streets = read("streets")
    outlines = read("outlines")
    city = read("trnava")
    nodes, graph, layers = make_graph(streets)
    main = components(graph)[0]
    pin_xy, shells = points(outlines)
    stops = {r["id"]: project(r) for r in read("places") if r["type"] == "node"}
    pin_xy.update({name: stops[stop] for name, stop in STOPS.items()})
    snapped = {name: snap(nodes, main, xy) for name, xy in pin_xy.items()}
    for name, node in snapped.items():
        if math.dist(nodes[node], pin_xy[name]) > 20:
            raise ValueError(f"{name} needs a new reference point")

    # The browser receives one undirected edge per pair. Its A* implementation
    # works independently of the Dijkstra checks below.
    ordered = sorted(main)
    index = {n: i for i, n in enumerate(ordered)}
    edges = []
    road_names = {}
    for a in ordered:
        for b, (_, mode, road) in sorted(graph[a].items()):
            if b <= a:
                continue
            if road:
                road_names[len(edges) // 3] = road
            edges.extend((index[a], index[b], mode))

    layers["buildings"] = footprints(city)
    data = {
        "credit": "© OpenStreetMap contributors",
        "licence": "ODbL 1.0",
        "copyright": "https://www.openstreetmap.org/copyright",
        "snapshot": STAMP,
        "bounds": [0, 0, 3990, 3670],
        "layers": layers,
        "roads": label_candidates(streets, nodes),
        "landmarks": landmarks(outlines, city),
        "shells": shells,
        "anchors": {name: [*pin_xy[name], index[node]] for name, node in snapped.items()},
        "xy": [v for n in ordered for v in nodes[n]],
        "edges": edges,
        "roadNames": road_names,
    }
    reference = {
        "credit": data["credit"], "licence": data["licence"], "snapshot": STAMP,
        "nodes": len(ordered), "edges": len(edges) // 3,
        "pairs": {
            a: {
                b: [check_path(graph, start, end, skip)[0] for skip in (False, True)]
                for b, end in snapped.items() if b != a
            }
            for a, start in snapped.items()
        },
    }
    if reference["pairs"]["station"]["herdu"] != [1883, 1885]:
        raise ValueError("Check geometry and step handling before releasing this update")
    return {"web/streets.json": data, "tests/distances.json": reference}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, action="append",
                        help="Directory holding kompas-*.json extracts. Repeat to combine directories.")
    parser.add_argument("--fetch", action="store_true", help="Request missing extracts")
    parser.add_argument("--check", action="store_true", help="Verify without rewriting outputs")
    args = parser.parse_args()
    roots = args.cache or [ROOT / ".cache"]

    def read(key):
        where = next((p for p in roots if (p / f"kompas-{key}.json").exists()), roots[0])
        return source(where, key, args.fetch)

    for name, obj in compile_map(read).items():
        target = ROOT / name
        payload = (json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
        if args.check:
            if not target.is_file() or target.read_bytes() != payload:
                raise ValueError(f"{name} differs from the checked extracts")
        else:
            dump(target, payload)
        print(f"{name}: {len(payload):,} bytes, SHA-256 {sha256(payload).hexdigest()}")


if __name__ == "__main__":
    main()
