import { escape as esc, icon, landmark } from './glyphs.js';

export const landmarks = {
  tower: ['Mestská veža', 'Town tower'],
  basilica: ['Bazilika sv. Mikuláša', 'St Nicholas Basilica'],
  cathedral: ['Katedrála sv. Jána', 'St John’s Cathedral'],
  gate: ['Dolná brána', 'Lower Gate'],
  arena: ['City Arena', 'City Arena'],
  townhall: ['Radnica', 'Town hall'],
};
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const pointOnMap = (view, [x, y]) => [
  (x - view.x) * view.scale + view.w / 2,
  (y - view.y) * view.scale + view.h / 2,
];
const local = 'http://www.w3.org/2000/svg';
const line = (points) => 'M' + points.map((p) => p.join(',')).join(' ');
const paths = [
  'green',
  'trees',
  'water',
  'buildings',
  'rail',
  'track',
  'service',
  'street',
  'edge',
  'main',
  'square',
  'pedestrian',
  'trail',
  'waterway',
  'campuses',
];

export function fit(points, w, h, overview = false) {
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]);
  const left = Math.min(...x),
    top = Math.min(...y);
  const right = Math.max(...x),
    bottom = Math.max(...y);
  const padX = Math.min(w * 0.24, overview ? 124 : 128);
  const padY = Math.min(h * 0.22, overview ? 74 : 92);
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    scale: Math.min(
      1.95,
      (w - padX * 2) / Math.max(100, right - left),
      (h - padY * 2) / Math.max(100, bottom - top)
    ),
  };
}

function buildMap(svg, data) {
  svg.innerHTML =
    '<defs><pattern id="trees" width="47" height="43" patternUnits="userSpaceOnUse">' +
    '<g fill="#a2c99e"><circle cx="7" cy="12" r="4.8"/><circle cx="30" cy="35" r="4.2"/>' +
    '<circle cx="20" cy="6" r="2.9"/></g></pattern></defs>';
  for (const kind of paths) {
    const d =
      kind === 'trees'
        ? data.layers.green
        : kind === 'track'
          ? data.layers.rail
          : kind === 'edge'
            ? data.layers.main
            : kind === 'campuses'
              ? Object.values(data.shells).join('')
              : data.layers[kind];
    const path = document.createElementNS(local, 'path');
    path.setAttribute('class', 'geo-' + kind);
    path.setAttribute('d', d);
    svg.append(path);
  }
  for (const c of ['halo', 'rim', 'line']) {
    const path = document.createElementNS(local, 'path');
    path.setAttribute('class', 'trip trip-' + c);
    svg.append(path);
  }
}

// Never stack a label over a more important pin. Boxes are in screen pixels,
// so text remains the same size as the visitor zooms the vector geometry.
function ledger({ w, h }, route, controls) {
  const boxes = [...controls];
  const touches = ([left, top, right, bottom], [x, y, x2, y2], gap = 3) =>
    left <= x2 + gap && right >= x - gap && top <= y2 + gap && bottom >= y - gap;
  function free(box, avoidLine = true) {
    const [left, top, right, bottom] = box;
    if (left < 4 || top < 4 || right > w - 4 || bottom > h - 4) return false;
    if (boxes.some((r) => touches(box, r))) return false;
    return !avoidLine || !route.some(([x, y]) => touches(box, [x, y, x, y], 7));
  }
  function place(x, y, width, height, choices, avoidLine = true) {
    for (const [dx, dy] of choices) {
      const l = Math.round(x + dx - width / 2),
        t = Math.round(y + dy - height / 2);
      const box = [l, t, l + width, t + height];
      if (!free(box, avoidLine)) continue;
      boxes.push(box);
      return box;
    }
  }
  return { place, boxes };
}

function shiftedSizes(w, h, side, gap) {
  const dx = (w / 2 + gap) * side;
  return [
    [dx, 0],
    [-dx, 0],
    [dx, -h],
    [dx, h],
    [-dx, -h],
    [-dx, h],
    [0, -h / 2 - gap],
    [0, h / 2 + gap],
    [dx, -h * 2],
    [dx, h * 2],
  ];
}
const midpoint = ([x, y, x2, y2]) => [(x + x2) / 2, (y + y2) / 2];
function leader([x, y], box, strong = false) {
  const [l, t, r, b] = box;
  const tx = clamp(x, l + 5, r - 5),
    ty = clamp(y, t + 5, b - 5);
  const radius = strong ? 5.2 : 3.2;
  return (
    '<path d="M' +
    x +
    ',' +
    y +
    'L' +
    tx +
    ',' +
    ty +
    '"/>' +
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    radius +
    '"/>'
  );
}

function arrows(points) {
  let total = 0,
    result = '',
    next = 55;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      dx = points[i][0] - x,
      dy = points[i][1] - y;
    const d = Math.hypot(dx, dy);
    for (; next <= total + d; next += 96) {
      const fraction = (next - total) / d,
        angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      result +=
        '<path transform="translate(' +
        (x + dx * fraction) +
        ' ' +
        (y + dy * fraction) +
        ') rotate(' +
        angle +
        ')" d="m-4-4 5 4-5 4"/>';
    }
    total += d;
  }
  return result;
}

function guideText(view, grid, data, locale) {
  const { w, h, scale } = view;
  let html = '',
    stems = '';
  const position = ([l, t]) => 'left:' + l + 'px;top:' + t + 'px;';
  const mobile = w < 500 || h < 450;
  const dot = (id, x, y, artSize, caption) => {
    const labelWidth = Math.max(artSize, caption.length * 6.3 + 10);
    const height = artSize + 14;
    const shortest = scale < 0.28 ? 15 : 23;
    const side = ['tower', 'station', 'cathedral', 'grove'].includes(id) ? -1 : 1;
    const offsets = [
      [0, -artSize * 0.4],
      [side * shortest, -artSize * 0.4],
      [0, 0],
      [side * artSize * 0.65, -artSize * 0.42],
      [side * artSize * 0.65, 0],
      [-side * artSize * 0.58, 0],
    ];
    if (['tower', 'cathedral', 'station', 'grove'].includes(id)) {
      const shift = side * (labelWidth / 2 + 5);
      offsets.push(
        [0, -height * 0.68],
        [shift / 2, -height * 0.7],
        [shift, -height * 0.6],
        [shift, -height * 0.8],
        [shift, -height * 0.3],
        [shift * 1.25, 0]
      );
    }
    let box = grid.place(x, y, labelWidth, height, offsets);
    if (!box && ['tower', 'basilica', 'arena'].includes(id)) {
      caption = '';
      box = grid.place(x, y, artSize, artSize, offsets);
    }
    if (!box) return;
    const baseX = (box[0] + box[2]) / 2,
      baseY = box[1] + artSize - 5;
    if (Math.hypot(baseX - x, baseY - y) > 16 && id !== 'station' && id !== 'grove') {
      stems +=
        '<path d="M' +
        baseX +
        ',' +
        baseY +
        'L' +
        x +
        ',' +
        y +
        '"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="2.6"/>';
    }
    html +=
      '<div class="city-art" style="' +
      position(box) +
      'width:' +
      (box[2] - box[0]) +
      'px">' +
      landmark(id, artSize) +
      '<span>' +
      esc(caption) +
      '</span></div>';
  };
  if (scale > 0.125) {
    for (const [id, size] of [
      ['tower', 84],
      ['basilica', 72],
      ['arena', 77],
      ['station', 72],
      ['cathedral', 58],
      ['gate', 48],
    ]) {
      if (mobile && !['tower', 'basilica', 'arena'].includes(id)) continue;
      const [x, y] = pointOnMap(view, data.landmarks[id] || data.anchors[id]);
      const caption = landmarks[id]?.[locale] || '';
      dot(id, x, y, Math.round(size * clamp(scale / 0.4, mobile ? 0.56 : 0.77, 1.2)), caption);
    }
  }
  const parks = [
    [1510, 3080, 'Park Janka Kráľa', -24],
    [1784, 2039, 'Bernolákov sad', 74],
    [2296, 2646, 'Ružový park', -20],
    [1408, 1314, 'Kalvária', 0],
  ];
  if (!mobile && scale > 0.24) {
    const [x, y] = pointOnMap(view, [1784, 2039]);
    dot('grove', x, y, 52, 'Bernolákov sad');
  }
  const streetText = (name, x, y, angle, css, width) => {
    const radians = (angle * Math.PI) / 180;
    const box = grid.place(
      x,
      y,
      Math.abs(Math.cos(radians)) * width + 10,
      Math.abs(Math.sin(radians)) * width + 13,
      [[0, 0]]
    );
    if (!box) return false;
    html +=
      '<span class="road-name ' +
      css +
      '" style="' +
      position([x, y]) +
      'transform:translate(-50%,-50%) rotate(' +
      angle +
      'deg)">' +
      esc(name) +
      '</span>';
    return true;
  };
  for (const [x, y, label, angle] of parks) {
    const [u, v] = pointOnMap(view, [x, y]);
    if (scale > 0.3 && (mobile || !label.startsWith('Bernolákov')))
      streetText(label, u, v, angle, 'park', label.length * 6.1);
  }
  let count = 0;
  const max = Math.min(32, (w * h) / 25500);
  for (const [type, metres, name, candidates] of data.roads) {
    if (count > max || metres * scale < name.length * 6 + 25) continue;
    const css = ['high', 'pedestrian', '', 'river'][type];
    for (const [x, y, angle] of candidates) {
      const [u, v] = pointOnMap(view, [x, y]);
      if (u < 8 || v < 8 || u > w - 8 || v > h - 8) continue;
      if (streetText(name, u, v, angle, css, name.length * 6.8 + 4)) {
        count++;
        break;
      }
    }
  }
  return { html, stems };
}

function pinText(view, grid, pins, route, data, index, lang, overview, measure) {
  let lines = '';
  const compact = view.w < 560 || view.h < 450;
  const ends = [route.from, route.to];
  const order = new Set([...ends, ...Object.keys(data.anchors)]);
  for (const key of order) {
    const el = pins.get(key),
      place = index.byId.get(key);
    const which = ends.indexOf(key),
      active = which >= 0;
    const target = active ? route.points[which ? route.points.length - 1 : 0] : data.anchors[key];
    const coords = pointOnMap(view, target),
      [x, y] = coords;
    if (x < -3 || y < -3 || x > view.w + 3 || y > view.h + 3) {
      el.hidden = true;
      continue;
    }
    const transit = place.kind === 'bus';
    const title = compact && key === 'station' ? ['Stanica', 'Station'][lang] : place.short[lang];
    const side = key === 'herdu' || key === 'smartlab' || key === 'bucianska' ? -1 : 1;
    const height = active ? 39 : 36;
    const pad = active ? (compact ? 12 : 18) : 9;
    measure.font = (active ? '700' : '770') + ' ' + (compact ? 12 : 14) + 'px "Encode Sans"';
    const width = Math.ceil(measure.measureText(title).width) + (active ? 59 : 38);
    const show = active || (!transit && (!compact || view.scale > 0.22)) || view.scale > 0.7;
    let box;
    if (show) {
      const choices = shiftedSizes(width, height, side, pad);
      if (active && compact) {
        const sign = y < view.h / 2 ? -1 : 1;
        choices.splice(2, 0, [0, sign * (height / 2 + 11)], [side * width * 0.3, sign * (height / 2 + 11)]);
      }
      box = grid.place(x, y, width, height, choices);
    }
    const hasText = Boolean(box);
    if (!box) {
      const d = active ? 38 : 32;
      const choices = [
        [0, 0],
        ...shiftedSizes(d, d, side, 7),
        [0, -d * 2],
        [0, d * 2],
        [side * d * 2, 0],
        [-side * d * 2, 0],
      ];
      box = grid.place(x, y, d, d, choices, !active);
      if (!box && (active || overview)) {
        // A whole-city view can put several buildings in a 30 px cluster.
        // Keep a leader to the exact anchor and test wider rings of positions.
        for (const radius of [44, 66, 88, 110]) {
          for (let i = 0; i < 12; i++) {
            choices.push([Math.cos((i * Math.PI) / 6) * radius, Math.sin((i * Math.PI) / 6) * radius]);
          }
        }
        box = grid.place(x, y, d, d, choices, false);
      }
    }
    if (!box) {
      el.hidden = true;
      continue;
    }
    const [mx, my] = midpoint(box),
      left = mx < x;
    const badge = active ? (which ? 'B' : 'A') : icon(place.kind, 17);
    el.className =
      'pin ' +
      place.kind +
      (active ? ' end ' + (which ? 'arrive' : 'depart') : '') +
      (left ? ' before' : '') +
      (hasText ? ' titled' : '');
    el.style.cssText = 'left:' + mx + 'px;top:' + my + 'px;width:' + (box[2] - box[0]) + 'px';
    el.innerHTML = '<b>' + badge + '</b> ' + (hasText ? '<span>' + esc(title) + '</span>' : '');
    const purpose = active
      ? [which ? 'Cieľ' : 'Štart', which ? 'Destination' : 'Start'][lang]
      : ['Nastaviť ako cieľ', 'Set destination'][lang];
    // Preserve the visible badge and place as the native button name.
    // Label only the compact pins whose place name is hidden.
    if (hasText) el.removeAttribute('aria-label');
    else el.setAttribute('aria-label', (active ? badge + ' ' : '') + title);
    el.setAttribute('aria-description', purpose);
    el.title = place.name[lang] + ' · ' + place.address;
    el.hidden = false;
    if (Math.hypot(mx - x, my - y) > 10) lines += leader(coords, box, active);
  }
  return lines;
}

function controls(t) {
  const tool = (id, symbol, label, text = '') =>
    '<button type="button" class="map-tool" data-map="' +
    id +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    '">' +
    icon(symbol) +
    text +
    '</button>';
  return (
    '<div class="map-corner">' +
    tool(
      'overview',
      'layers',
      t('Celá Trnava · zobraziť všetky miesta', 'City view · show all places in Trnava'),
      '<span>' + t('Celá Trnava', 'City view') + '</span>'
    ) +
    '</div>' +
    '<div class="north" aria-hidden="true"><span>' +
    t('S', 'N') +
    '</span>' +
    '<svg width="26" height="28" viewBox="0 0 26 28"><path d="M13 2 3 26l10-6 10 6Z" fill="#3d3935"/>' +
    '<path d="M13 7v11l6 4Z" fill="#fffdf3"/></svg></div>' +
    '<div class="map-controls">' +
    tool('expand', 'expand', t('Zväčšiť mapu', 'Expand map')) +
    tool('fit', 'fit', t('Celá trasa', 'Fit route')) +
    '<div>' +
    tool('in', 'plus', t('Priblížiť', 'Zoom in')) +
    tool('out', 'minus', t('Oddialiť', 'Zoom out')) +
    '</div></div>' +
    '<div class="map-scale" aria-hidden="true"><span></span><i></i></div>' +
    '<a class="attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">' +
    '© OpenStreetMap contributors · ODbL</a>'
  );
}

export function mountMap(root, { data, index, lang, onPin, onExpand }) {
  const t = (sk, en) => (lang ? en : sk);
  const view = { x: 0, y: 0, w: 0, h: 0, scale: 1 };
  let controlBoxes = [], marker = null;
  let route,
    overview = false,
    autoFit = true,
    pending = false;
  const title = t('Pešia mapa Trnavy', 'Trnava walking map');
  const help = t(
    'Šípky posúvajú mapu. Znakmi plus a mínus zmeníš mierku. Kláves Home zobrazí celú trasu.',
    'Arrow keys move the map. Plus and minus change its scale. Home fits the route.'
  );
  root.innerHTML =
    '<div class="surface" tabindex="0" role="group" aria-label="' +
    title +
    '" aria-describedby="map-guide"><svg class="geometry" aria-hidden="true"></svg>' +
    '<svg class="map-lines" aria-hidden="true"></svg><div class="cartography" aria-hidden="true"></div>' +
    '<div class="pin-layer"></div></div>' +
    controls(t) +
    '<span class="visually-hidden" id="map-guide">' +
    help +
    '</span>';
  const get = (q) => root.querySelector(q);
  const surface = get('.surface'),
    svg = get('.geometry'),
    pins = new Map();
  buildMap(svg, data);
  const measure = document.createElement('canvas').getContext('2d');
  for (const key of Object.keys(data.anchors)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.place = key;
    button.addEventListener('click', () => onPin(key));
    get('.pin-layer').append(button);
    pins.set(key, button);
  }
  function draw() {
    pending = false;
    if (!route || !view.w || !view.h || !root.clientWidth) return;
    const { w, h, scale } = view;
    const [left, top, right, bottom] = data.bounds;
    const center = (v, min, max, size) =>
      size > max - min ? (max + min) / 2 : clamp(v, min + size / 2, max - size / 2);
    view.x = center(view.x, left, right, w / scale);
    view.y = center(view.y, top, bottom, h / scale);
    svg.setAttribute(
      'viewBox',
      [view.x - w / (2 * scale), view.y - h / (2 * scale), w / scale, h / scale].join(' ')
    );
    svg.style.setProperty('--weight', clamp(0.52 + scale, 0.68, 2.4));
    const pixels = route.points.map((p) => pointOnMap(view, p));
    const grid = ledger(view, pixels, controlBoxes);
    let selected = '';
    if (marker) {
      const [x, y] = pointOnMap(view, marker.point);
      grid.boxes.push([x - 22, y - 22, x + 22, y + 22]);
      selected = `<g class="waypoint" transform="translate(${x} ${y})">
        <circle r="19" fill="#fffefa" stroke="#3d3935" stroke-width="2"/>
        <circle r="15" fill="#3d3935"/>
        <text fill="white" text-anchor="middle" y="5">${marker.n}</text></g>`;
    }
    const leaders = pinText(view, grid, pins, route, data, index, lang, overview, measure);
    const { html, stems } = guideText(view, grid, data, lang);
    get('.map-lines').innerHTML =
      '<g class="art-stems">' +
      stems +
      '</g><g class="chevrons">' +
      arrows(pixels) +
      '</g><g class="leaders">' +
      leaders +
      '</g>' + selected;
    get('.cartography').innerHTML = html;
    const step = [10, 20, 50, 100, 200, 500, 1000].find((x) => x * scale > 42) || 1000;
    get('.map-scale i').style.width = step * scale + 'px';
    get('.map-scale span').textContent = step + ' m';
    get('[data-map="overview"]').setAttribute('aria-pressed', String(overview));
    get('[data-map="in"]').disabled = scale >= 3;
    get('[data-map="out"]').disabled = scale <= minimum() + 0.00001;
  }
  function queue() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  function targets() {
    return overview
      ? Object.values(data.anchors)
      : [...route.points, data.anchors[route.from], data.anchors[route.to]];
  }
  function minimum() {
    return Math.min(
      fit(Object.values(data.anchors), view.w, view.h, true).scale,
      Math.max(view.w / 3990, view.h / 3670)
    );
  }
  function frame(all) {
    overview = all;
    autoFit = true;
    resize();
  }
  function resize() {
    if (!route || !root.clientWidth || !root.clientHeight) return;
    view.w = root.clientWidth;
    view.h = root.clientHeight;
    surface.classList.toggle('compact', view.w < 560 || view.h < 450);
    const bounds = root.getBoundingClientRect();
    controlBoxes = [...root.querySelectorAll('.map-corner, .north, .map-controls, .attribution')]
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width && b.height)
      .map((b) => [
        b.left - bounds.left - 3,
        b.top - bounds.top - 3,
        b.right - bounds.left + 3,
        b.bottom - bounds.top + 3,
      ]);
    controlBoxes.push([0, view.h - 63, 134, view.h]);
    if (autoFit) Object.assign(view, fit(targets(), view.w, view.h, overview));
    else view.scale = clamp(view.scale, minimum(), 3);
    draw();
  }
  function zoom(factor, x = view.w / 2, y = view.h / 2) {
    const scale = clamp(view.scale * factor, minimum(), 3);
    view.x += (x - view.w / 2) * (1 / view.scale - 1 / scale);
    view.y += (y - view.h / 2) * (1 / view.scale - 1 / scale);
    view.scale = scale;
    autoFit = overview = false;
    queue();
  }
  root.addEventListener('click', (e) => {
    const tool = e.target.closest('[data-map]')?.dataset.map;
    if (tool === 'overview') frame(!overview);
    if (tool === 'fit') frame(false);
    if (tool === 'in') zoom(1.55);
    if (tool === 'out') zoom(1 / 1.55);
    if (tool === 'expand') onExpand();
  });
  const held = new Map();
  function midpointHeld() {
    const [a, b = a] = held.values();
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y)];
  }
  surface.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button !== 0 || held.size >= 2) return;
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    surface.setPointerCapture(e.pointerId);
    surface.classList.add('dragging');
  });
  surface.addEventListener('pointermove', (e) => {
    if (!held.has(e.pointerId)) return;
    const [x, y, gap] = midpointHeld();
    held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [nextX, nextY, distance] = midpointHeld();
    view.x -= (nextX - x) / view.scale;
    view.y -= (nextY - y) / view.scale;
    if (gap && distance) {
      const rect = surface.getBoundingClientRect();
      zoom(distance / gap, nextX - rect.left, nextY - rect.top);
    }
    autoFit = overview = false;
    queue();
  });
  const release = (e) => {
    held.delete(e.pointerId);
    if (!held.size) surface.classList.remove('dragging');
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(event, release);
  }
  surface.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    const b = surface.getBoundingClientRect();
    zoom(1.5, e.clientX - b.left, e.clientY - b.top);
  });
  surface.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || document.activeElement !== surface) return;
      const b = surface.getBoundingClientRect();
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - b.left, e.clientY - b.top);
    },
    { passive: false }
  );
  surface.addEventListener('keydown', (e) => {
    if (e.target !== surface || e.metaKey || e.ctrlKey || e.altKey) return;
    const pan = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (pan) {
      view.x += (pan[0] * 78) / view.scale;
      view.y += (pan[1] * 78) / view.scale;
      autoFit = overview = false;
      queue();
    } else if (['=', '+', '-'].includes(e.key)) zoom(e.key === '-' ? 1 / 1.5 : 1.5);
    else if (e.key === 'Home') frame(false);
    else return;
    e.preventDefault();
  });
  new ResizeObserver(resize).observe(root);
  return {
    pinpoint(point, n) {
      marker = point ? { point, n } : null;
      if (!marker) return frame(false);
      autoFit = overview = false;
      [view.x, view.y] = point;
      view.scale = clamp(root.clientWidth / 245, 1.15, 2.45);
      resize();
    },
    display(next) {
      marker = null;
      route = next;
      for (const path of svg.querySelectorAll('.trip')) path.setAttribute('d', line(route.points));
      frame(false);
    },
    resize,
    frame,
  };
}
