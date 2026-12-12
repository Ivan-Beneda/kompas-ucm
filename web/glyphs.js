// Small-purpose wayfinding marks, drawn on a common 24-unit grid.
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  map: '<path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21ZM9 3v15.5M15 5.5V21"/>',
  route:
    '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a3.5 3.5 0 0 1 0 7H8a3.5 3.5 0 0 0 0 7h9"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M11 11h1v5m-1 0h2m-1-9v.25"/>',
  pin: '<path d="M12 22S4.5 15 4.5 9.5a7.5 7.5 0 1 1 15 0C19.5 15 12 22 12 22Z"/><circle cx="12" cy="9.5" r="2.8"/>',
  train:
    '<rect x="5" y="2.8" width="14" height="15" rx="3"/><path d="M5 11h14M5 21l3-3m11 3-3-3M8 6h8m-8 8h.1m7.9 0h.1"/>',
  bus: '<rect x="4" y="4" width="16" height="15" rx="2.5"/><path d="M4 13h16M8 7h8M7 16h1m8 0h1M6.5 19v2m11-2v2"/>',
  campus: '<path d="m2 8 10-5 10 5H2Zm2 11h16m-18 2h20M6 11v5m4-5v5m4-5v5m4-5v5"/>',
  book: '<path d="M4 3h16v16H6a2 2 0 0 0-2 2V3Zm0 17a2 2 0 0 0 2 2h14M9 3v9l3-2 3 2V3"/>',
  regional: '<path d="M12 21V3m-7 18h14M3 6h15l3 3-3 3H3z"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  swap: '<path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
  walk: '<circle cx="14" cy="3.5" r="1.7" fill="currentColor"/><path d="m4 12 2-4 5-2 4 5 5 1M11 6l-2 8 5 2 1 5m-6-7-1 3-5 4"/>',
  steps: '<path d="M2 19h5v-5h5V9h5V4h5"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  fit: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M4 4l5 5m11-5-5 5m-6 6-5 5m11-5 5 5"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  share:
    '<circle cx="18" cy="5" r="2.7"/><circle cx="18" cy="19" r="2.7"/><circle cx="6" cy="12" r="2.7"/><path d="m8 10.6 7.5-4.3M8 13.4l7.5 4.3"/>',
  link: '<path d="m10 14 4-4m-3-3 2.8-2.8a4.25 4.25 0 1 1 6 6L17 13m-4 4-2.8 2.8a4.25 4.25 0 1 1-6-6L7 11"/>',
  external: '<path d="M13 4h7v7m0-7L10 14M9 5H4v15h15v-5"/>',
  print: '<path d="M7 7V3h10v4M7 17H3V8h18v9h-4M7 14h10v7H7zm11-3h.1"/>',
  list: '<path d="M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1"/>',
  earlier: '<path d="m5 12 7-7 7 7M12 5v15"/>',
  later: '<path d="m5 12 7 7 7-7M12 4v15"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  alert: '<path d="m12 3 10 17H2ZM12 9v4m0 3v.2"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zm0 4 10 5 10-5M2 16l10 5 10-5"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="1"/><path d="M16 5V3H3v13h2"/>',
};

export function icon(name, size = 20) {
  return (
    '<svg class="icon" aria-hidden="true" focusable="false" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  );
}

export function escape(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]
  );
}

// Small, original spot illustrations. The map uses anchors from OSM, rather
// than treating the drawn proportions as a scale representation of a building.
const art = {
  grove:
    '<path d="M4 64h70" stroke-width="2"/><path d="M20 53C2 53 5 31 12 25q-2-9 10-13 12 6 9 16c10 9 5 25-11 25Z" fill="#9ad1a9"/>' +
    '<path d="M38 52C19 52 24 24 30 18Q29 5 40 4q10 3 10 17c10 14 5 31-12 31Z" fill="#72c593"/>' +
    '<path d="M58 54c-18 0-13-19-9-23q-1-11 9-14c8 2 9 8 9 14 5 7 9 23-9 23Z" fill="#acd9ad"/>' +
    '<path d="M20 64V33m0 9-6-4m26 25V19m0 18-8-7m8 13 7-6m10 26V38m0 9 5-6" stroke-width="2.3"/>',
  tower:
    '<path d="M6 72h67M17 70h40" stroke-width="2"/>' +
    '<path fill="#fffdf3" d="M27 70V29h22v41Z"/><path fill="#f3bd70" d="M49 29l8-5v42l-8 4Z"/>' +
    '<path fill="#ffe478" d="M25 29V17h26v12Zm-2 5v-5h30v5Z"/><path fill="#f3bd70" d="m51 17 7 3v7l-7 2Z"/>' +
    '<path fill="#71ad95" d="M24 17c7-4 9-5 10-8l4-7 4 7c1 3 3 4 10 8Z"/>' +
    '<path d="M38 1v5m-3 0h6M27 39h22m-22 8h22M27 56h22m-22 8h22" stroke-width="1"/>' +
    '<circle cx="38" cy="23" r="5" fill="#fffffc"/><path d="M38 19v4l3 1"/>' +
    '<path d="M34 70v-6a4 4 0 0 1 8 0v6M37 50h2v3h-2zm0-9h2v3h-2z" fill="#3d3935"/>' +
    '<path d="M30 30v3m5-3v3m6-3v3m5-3v3m-15 7v5m13 5v5M19 54l-1 4m45-18 3-3" stroke-width="1"/>',
  basilica:
    '<path d="M3 69h72"/><path fill="#fff9dd" d="M17 67v-35l15-14 17 14v35Z"/>' +
    '<path d="m32 18 27 3 14 18H48Z" fill="#e88656"/><path d="M49 39h24v23l-24 5Z" fill="#e8b665"/>' +
    '<path d="M8 67V28h14v39Zm33 0V28h14v39Z" fill="#fffdf6"/>' +
    '<path d="m7 28 8-20 8 20Zm33 0 8-20 8 20Z" fill="#74b797"/>' +
    '<path d="M15 3v8m-3-4h6m30-4v8m-3-4h6M8 45h14m19 0h14M8 49h14m19 0h14"/>' +
    '<path d="M13 39v-5a2 2 0 1 1 4 0v5Zm33 0v-5a2 2 0 1 1 4 0v5ZM27 67V56l5-6 5 6v11Zm34-12v-8l2-3 2 3v8Z" fill="#3d3935"/>' +
    '<circle cx="32" cy="39" r="5" fill="#eBD24B"/><path d="M32 34v10m-5-5h10M15 54v4m33-4v4" stroke-width="1"/>',
  cathedral:
    '<path d="M5 69h68"/><path fill="#fffdf5" d="M9 67V26h14v13l14-15 14 15V26h14v41Z"/>' +
    '<path fill="#efb87c" d="M9 26h14v14H9Zm42 0h14v14H51ZM23 43h28v6H23Z"/>' +
    '<path d="M8 26q0-5 4-8t4-9q0 6 4 9t4 8Zm42 0q0-5 4-8t4-9q0 6 4 9t4 8Z" fill="#68b295"/>' +
    '<path d="M16 5v9M13 8h6m39-3v9m-3-6h6M6 41h20m22 0h20M12 51h8m34 0h8M25 40l12-12 12 12"/>' +
    '<path fill="#3d3935" d="M14 37v-5q2-4 4 0v5Zm42 0v-5q2-4 4 0v5ZM32 67v-9a5 5 0 1 1 10 0v9Z"/>' +
    '<circle cx="37" cy="37" r="3" fill="#ebd24b"/><path d="M28 52v13m18-13v13M16 55v5m42-5v5"/>',
  arena:
    '<path d="M3 62h72"/><path d="m7 50-2-22 27-9 40 6-1 24-29 12Z" fill="#fffdf5"/>' +
    '<path d="m5 28 27-9 40 6-32 13Z" fill="#f29f71"/><path d="m19 28 14-4 24 3-17 6Z" fill="#72c593"/>' +
    '<path d="M7 42 39 52l31-12v10L40 61 7 51Z" fill="#ebd24b"/>' +
    '<path d="m5 28 35 10 32-13-2 13-30 12L7 40Zm7 3q2 5 9 13l6-9 7 13 7-9 9 6 6-12 7 6 4-12M40 38v23" stroke-width="1.8"/>' +
    '<path d="M11 26V13h9v4h-9m53 7V12h-9v4h9" fill="#fffdf5"/>',
  gate:
    '<path d="M4 67h68"/><path d="M7 66V44h6v5h5v-5h5V30h32v14h5v5h5v-5h5v22Z" fill="#f0b37c"/>' +
    '<path d="M18 30 39 9l21 21Z" fill="#df794a"/><path d="M22 30h34v36H22Z" fill="#f8d3ad"/>' +
    '<path d="M31 66V52a8 8 0 1 1 16 0v14Z" fill="#3d3935"/><path d="M28 36h23M13 54h4m45 3h4M25 60h3m12-21h7"/>',
  herdu:
    '<path d="M3 65h70"/><path d="M12 63V15l46-4v50Z" fill="#fffefa"/>' +
    '<path d="m58 11 11 6v41l-11 3Z" fill="#e6c974"/>' +
    '<path d="m28 12 7-1V5h11v7" fill="#e9dfa8"/>' +
    '<path d="m7 27 51-4v5L7 33Zm0 12 51-4v5L7 45Zm0 12 51-4v5L7 57Z" fill="#ebd24b"/>' +
    '<path d="m17 20 34-3M17 35l34-3m-34 15 34-3" stroke-dasharray="3 3" stroke-width="3"/>' +
    '<path d="M30 62v-7l13-1v8M36 55v7" fill="#72c593"/><path d="M63 21v29" stroke-dasharray="3 3"/>',
  station:
    '<path d="M2 62h72M7 68h62"/><path d="M8 61V29h58v32Z" fill="#fffdf3"/>' +
    '<path d="M5 28V18h65v10Z" fill="#eBD24B"/><path d="M9 35h57v14H9Z" fill="#b3dacc"/>' +
    '<path d="M14 35v14m7-14v14m7-14v14m7-14v14m7-14v14m7-14v14m7-14v14m7-14v14M15 62v-8h8v8m23 0v-8h8v8"/>' +
    '<circle cx="37" cy="22" r="9" fill="#fffdf3"/><path d="M37 16v6l4 2m-9 38V52h11v10m-6-9v9"/>',
};

export function landmark(id, width) {
  return art[id]
    ? '<svg aria-hidden="true" class="spot-art" width="' +
        width +
        '" height="' +
        width +
        '" viewBox="0 0 76 76" fill="none" stroke="#3d3935" stroke-width="1.85" ' +
        'stroke-linecap="round" stroke-linejoin="round">' +
        art[id] +
        '</svg>'
    : '';
}
