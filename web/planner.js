import { escape as esc, icon } from './glyphs.js';
import { action, tool } from './interface.js';
import { MAX_STOPS } from './catalogue.js';
import { itinerary, minutes, departure } from './walking.js';
import { fit } from './map.js';

export function schedule(ui, plan, options, { shared = false, saved = true, paper = false } = {}) {
  const { t, get, name, num, distance, address, warning } = ui;
  const { route, pace, avoidSteps } = options;
  const { legs, time, distance: metres, other } = itinerary(plan, route, pace, avoidSteps);
  const label = (id, i) => i + 1 + '. ' + name(id);
  const row = (id, i) => {
    const p = get(id),
      stop = label(id, i);
    const move = (direction) =>
      tool(
        direction,
        t('Presunúť ' + (direction === 'earlier' ? 'vyššie' : 'nižšie'), 'Move ' + direction) + ' · ' + stop,
        direction,
        { i }
      );
    const buttons =
      shared || paper
        ? ''
        : '<div class="order-tools">' +
          (i ? move('earlier') : '') +
          (i < plan.length - 1 ? move('later') : '') +
          tool('remove', t('Odobrať', 'Remove') + ' · ' + stop, 'close', { i }) +
          '</div>';
    let html =
      '<li><div class="stop"><b>' +
      (i + 1) +
      '</b><span><strong>' +
      esc(name(id)) +
      '</strong><small>' +
      esc(address(p)) +
      '</small></span>' +
      buttons +
      '</div>';
    if (p.warning) html += '<small class="stop-alert">' + esc(p.warning[ui.lang]) + '</small>';
    const r = legs[i];
    if (!r) return html + '</li>';
    const detail =
      r.kind === 'walk'
        ? minutes(r.distance, pace) +
          ' min · ' +
          distance(r.distance) +
          (r.steps ? t(' · schody', ' · steps') : '')
        : r.kind === 'regional'
          ? t('Mimo Trnavy · over spoj', 'Regional · check timetable')
          : t('Bez odhadu', 'No estimate');
    const glyph = icon(r.kind === 'walk' ? 'walk' : 'regional', 17);
    html += paper
      ? '<div class="leg">' + glyph + detail + '</div>'
      : '<button class="leg" data-action="leg" data-from="' +
        id +
        '" data-to="' +
        r.to +
        '" aria-label="' +
        esc(name(id) + ' → ' + name(r.to) + ' · ' + detail) +
        '">' +
        glyph +
        detail +
        icon('arrow', 15) +
        '</button>';
    return html + '</li>';
  };
  let html = '';
  if (shared)
    html +=
      '<p class="note">' +
      t(
        'Náhľad z odkazu. Tvoj uložený plán zostáva nezmenený.',
        'Preview from a link. Your saved plan is unchanged.'
      ) +
      '</p>';
  if (!paper && !shared && !saved)
    html += warning(
      t(
        'Úložisko prehliadača nie je dostupné. Plán zostane iba do zatvorenia alebo obnovenia stránky.',
        'Storage is unavailable. The plan lasts until you close or reload this page.'
      )
    );
  if (plan.length > 1 && other === legs.length) {
    html +=
      '<p class="note">' +
      t('Pre tieto presuny nemáme odhad pešieho času.', 'Walking estimates are unavailable for these legs.') +
      '</p>';
  } else if (plan.length > 1) {
    html +=
      '<p class="plan-totals"><strong>' +
      time +
      ' min</strong> ' +
      t('pešo', 'walking') +
      ' · ' +
      distance(metres) +
      ' · ' +
      num(pace) +
      ' km/h</p>';
    if (other)
      html +=
        '<p class="note">' +
        t('Presuny bez odhadu', 'Legs without an estimate') +
        ' · ' +
        other +
        '. ' +
        t('Do súčtu sa nezapočítali.', 'These are excluded from the total.') +
        '</p>';
  }
  if (plan.length) html += '<ol class="schedule">' + plan.map(row).join('') + '</ol>';
  if (paper) {
    return (
      html +
      '<p>' +
      t(
        'Over si spoje na CP.sk. Do Špačiniec hľadaj zastávku Špačince, ZŠ.',
        'Check departures on CP.sk. For Špačince, look for the stop Špačince, ZŠ.'
      ) +
      '</p>' +
      ui.restrictions({ avoidSteps })
    );
  }
  if (shared)
    return (
      html +
      '<div class="actions">' +
      action('import', t('Uložiť ako môj plán', 'Use as my plan'), 'check', 'primary') +
      action('print-shared', t('Tlačiť', 'Print'), 'print', 'secondary') +
      '</div>'
    );
  if (!plan.length) {
    html +=
      '<p>' +
      t(
        'Začni aktuálnou trasou alebo si vyber prvé miesto.',
        'Start with the current route or choose your first place.'
      ) +
      '</p>' +
      action('save', t('Pridať aktuálnu trasu', 'Add current route'), 'plus', 'primary');
  }
  if (plan.length < MAX_STOPS) {
    html +=
      '<div class="more-stop"><label for="another">' +
      t('Ďalšie miesto', 'Next place') +
      '</label><div><select id="another"><option value="">' +
      t('Vyber miesto', 'Choose a place') +
      '</option>' +
      ui.options() +
      '</select>' +
      action('append', t('Pridať', 'Add'), 'plus', 'primary') +
      '</div><p role="status" id="stop-error"></p></div>';
  } else {
    html +=
      '<p>' + t('Plán je plný. Maximum je 12 miest.', 'This plan is full. It holds up to 12 stops.') + '</p>';
  }
  html +=
    '<p class="note">' +
    t(
      'V prehliadači zostáva len poradie miest. Učebne sa do plánu neukladajú. Kliknutím na presun ho otvoríš v mape.',
      'Only the sequence of places is stored in this browser. Room codes stay out of plans. Select a leg to view it on the map.'
    ) +
    '</p>';
  if (plan.length)
    html +=
      '<div class="actions">' +
      (plan.length > 1 ? action('share-plan', t('Zdieľať', 'Share'), 'share', 'primary') : '') +
      action('print-plan', t('Tlačiť', 'Print'), 'print', 'secondary') +
      action('ask-clear', t('Vyprázdniť plán', 'Clear plan'), '', 'quiet') +
      '</div>';
  return html;
}

function printedMap(route, data) {
  const width = 660,
    height = 370;
  const { x, y, scale } = fit(route.points, width, height, true);
  const { layers } = data;
  const left = x - width / (2 * scale),
    top = y - height / (2 * scale);
  const xy = ([u, v]) => [Math.round((u - left) * scale), Math.round((v - top) * scale)];
  const tag = (p, label, title) => {
    const [u, v] = xy(p);
    const right = u < width / 2;
    return (
      '<g transform="translate(' +
      u +
      ' ' +
      v +
      ')"><circle r="13" fill="#3d3935"/>' +
      '<text font-size="16" y="6" fill="white" text-anchor="middle">' +
      label +
      '</text>' +
      '<text x="' +
      (right ? 18 : -18) +
      '" y="5" text-anchor="' +
      (right ? 'start' : 'end') +
      '" paint-order="stroke fill" stroke-width="4" stroke="white">' +
      esc(title) +
      '</text></g>'
    );
  };
  const path = route.points.map((p) => xy(p).join(',')).join(' ');
  const metres = [25, 50, 100, 200, 500, 1000].find((n) => n * scale >= 36) || 1000;
  const key =
    '<g transform="translate(15 349)"><path fill="none" stroke="#3d3935" stroke-width="2" d="M0 -5V0h' +
    Math.round(metres * scale) +
    'v-5"/><text y="-9">' +
    metres +
    ' m</text></g>';
  const north =
    '<g transform="translate(626 28)"><text text-anchor="middle">N</text>' +
    '<path d="M0 5-7 23 0 19 7 23Z" fill="#3d3935"/></g>';
  return (a, b) =>
    '<svg viewBox="0 0 660 370" class="paper-map" aria-hidden="true">' +
    '<rect width="660" height="370" fill="#f3f1e8"/><g transform="scale(' +
    scale +
    ') translate(' +
    -left +
    ' ' +
    -top +
    ')"><path fill="#c7e2c6" d="' +
    layers.green +
    '"/><path fill="#dcd8cb" d="' +
    layers.buildings +
    '"/><g fill="none" stroke="white" stroke-width="13"><path d="' +
    layers.main +
    '"/><path stroke-width="8" d="' +
    layers.street +
    layers.pedestrian +
    '"/><path stroke="#80c4d2" d="' +
    layers.waterway +
    '"/></g></g><polyline fill="none" stroke="#3d3935" stroke-width="7" points="' +
    path +
    '"/><polyline fill="none" stroke="#ebd24b" stroke-width="3" points="' +
    path +
    '"/>' +
    tag(route.points[0], 'A', a) +
    tag(route.points.at(-1), 'B', b) +
    key +
    north +
    '</svg>';
}

export function deadlineText(ui, options, route, paper = false) {
  const { t } = ui;
  const { pace, arrival } = options;
  if (!arrival || (paper && !arrival.changed)) return '';
  const result = departure(route, pace, arrival.time, arrival.reserve);
  if (!result) return paper ? '' : t('Doplň čas príchodu', 'Enter an arrival time');
  const when = value => value.time + (value.day < 0 ? t(' deň vopred', ' day before') : '');
  const caption = arrival.changed ? t('Prísť do ', 'Arrive by ') : t('Príklad · do ', 'Example · by ');
  const go = t('Vyraziť ', 'Leave at ') + when(result.leave);
  if (paper) return '<p class="timed-walk"><b>' + go + '</b> · ' + caption + arrival.time +
    ' · ' + t('rezerva ', 'buffer ') + arrival.reserve + ' min</p>';
  return '<span>' + caption + arrival.time + '</span><strong>' + go + '</strong>';
}

export function printPage(ui, options, state, data, plan) {
  const { t, name } = ui;
  const route = options.route(state.from, state.to, options.avoidSteps);
  const title = plan ? t('Môj plán', 'My plan') : name(state.from) + ' → ' + name(state.to);
  let html =
    '<div class="paper-brand">Kompas UCM · ' +
    t('Nezávislý sprievodca', 'Independent guide') +
    '</div><h1>' +
    esc(title) +
    '</h1>';
  if (plan) html += schedule(ui, plan, options, { paper: true });
  else if (route.kind === 'walk') {
    html +=
      ui.summary(state) +
      deadlineText(ui, options, route, true) +
      printedMap(route, data)(name(route.from), name(route.to)) +
      ui.walkPanel(route, options.pace, data.landmarks);
  } else if (route.kind === 'regional') html += ui.summary(state) + ui.regionalPanel(route, true);
  else html += '<p>' + t('Trasa nie je dostupná.', 'This route is unavailable.') + '</p>';
  if (!plan) {
    for (const id of [state.from, state.to]) {
      const alert = ui.get(id).warning;
      if (alert) html += ui.warning(alert[ui.lang]);
    }
  }
  return (
    html +
    '<div class="paper-credit">© OpenStreetMap contributors · ODbL 1.0 · ' +
    'www.openstreetmap.org/copyright · 11. 12. 2026<br>' +
    t(
      'Adresy a učebne podľa podkladov UCM k 12. 12. 2026. Pred cestou si over rozvrh.',
      'UCM locations checked on 12 December 2026. Confirm your timetable before travelling.'
    ) +
    '</div>'
  );
}
