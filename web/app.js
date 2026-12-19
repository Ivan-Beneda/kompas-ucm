import { catalogue, editPlan, readLink, shareLink, validPlan } from './catalogue.js';
import { walkingMap, minutes, paces, cues, buffers, pointAlong } from './walking.js';
import { escape as esc, icon } from './glyphs.js';
import {
  $,
  action,
  tool,
  host,
  syncHeight,
  dialog,
  expandMap,
  localPlan,
  persist,
  announce,
} from './interface.js';
import { panels } from './panels.js';
import { mountMap } from './map.js';
import { lookup } from './search.js';
import { schedule, printPage, deadlineText } from './planner.js';

const lang = Number(new URL(location.href).searchParams.get('lang') === 'en');
const language = lang ? 'en' : 'sk';
document.documentElement.lang = language;
if (lang) {
  document.title = 'Kompas UCM · Buildings and classrooms';
  document.querySelector('meta[name="description"]').content =
    'Independent UCM student guide. Look up a building or room code, compare walks and save your itinerary.';
}
host();

async function resource(path, timeout = 12000) {
  const response = await fetch(path, { credentials: 'omit', signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error('Public resource unavailable');
  return response.json();
}

// The lock serialises writers, but rendering processes may cache Web
// Storage separately. Allow time for other tabs to receive the change
// before the next writer re-reads it. Update this UI without that wait.
// This reduces races. Web Storage is not a transactional database.
function editLocal(storage, write) {
  if (!navigator.locks?.request) return write();
  return new Promise((resolve, reject) => {
    navigator.locks.request(storage, async () => {
      resolve(write());
      await new Promise((release) => setTimeout(release, 100));
    }).catch(reject);
  });
}

async function start() {
  const [index, data] = await Promise.all([
    resource('./api/kompas', 3800)
      .then(catalogue)
      .catch(() => resource('./places.json').then(catalogue)),
    resource('./streets.json', 24000).catch(() => null),
  ]);
  const ui = panels(index, lang);
  const { t, get, name, num, distance, address, warning } = ui;
  const closeLabel = t('Zavrieť', 'Close');
  const storage = 'kompas-ucm.stops/1';
  const imported = readLink(location.hash, index);
  let shared = imported?.plan;
  const loaded = localPlan(storage, validPlan);
  let plan = loaded ?? [],
    saved = loaded !== null,
    toPrint = null;
  let view = imported?.to
    ? imported
    : shared
      ? { from: shared[0], to: shared[1] }
      : { from: 'station', to: 'herdu' };
  const fallback = (from, to) => ({
    from,
    to,
    kind: [from, to].some((id) => get(id).kind === 'regional') ? 'regional' : 'unavailable',
  });
  let cueIndex = null;
  const settings = {
    route: data ? walkingMap(data) : fallback, pace: 4.8, avoidSteps: false,
    arrival: { time: '08:00', reserve: 5, changed: false, open: false },
  };
  const current = () => settings.route(view.from, view.to, settings.avoidSteps);
  const open = (title, body, type) => dialog(title, body, closeLabel, type);
  const close = () => {
    if ($('modal').open) $('modal').close();
  };
  const help = t('O mape', 'About');
  const planLabel = t('Môj plán', 'My plan');
  const printLabel = t('Tlačiť', 'Print'),
    shareLabel = t('Zdieľať', 'Share');
  $('mast').innerHTML =
    '<div class="identity"><img width="46" height="46" src="./mark.svg" alt="">' +
    '<strong>Kompas UCM</strong><span>' +
    t('Nezávislý sprievodca', 'Independent guide') +
    '</span></div>' +
    '<nav aria-label="' +
    t('Nástroje', 'Tools') +
    '">' +
    action('about', help, 'info', 'top-about') +
    '<button data-action="plan">' +
    icon('route', 20) +
    '<span>' +
    planLabel +
    '</span><b id="total"></b></button><div class="language">' +
    ['sk', 'en']
      .map(
        (code) =>
          '<a href="?lang=' +
          code +
          '" hreflang="' +
          code +
          '" lang="' +
          code +
          '" aria-label="' +
          (code === 'sk' ? 'SK · Slovenčina' : 'EN · English') +
          '"' +
          (code === language ? ' aria-current="true"' : '') +
          '>' +
          code.toUpperCase() +
          '</a>'
      )
      .join('') +
    '</div></nav>';
  const footer = document.querySelector('footer');
  footer.innerHTML =
    '<div>' +
    t('Orientačné trasy', 'Indicative routes') +
    '<i></i>' +
    t('Miesto výučby si over v rozvrhu.', 'Confirm classes in your timetable.') +
    '</div>' +
    action('about', t('Zdroje a súkromie', 'Sources and privacy'), '', 'quiet');
  const label = (id, value) => $(id).setAttribute('aria-label', value);
  label('lookup', t('Hľadanie miest', 'Place search'));
  label('directions', t('Štart a cieľ', 'Start and destination'));
  label('estimate', t('Odhad cesty', 'Journey estimate'));
  label('plot', t('Mapa a spojenia', 'Map and transport'));
  label('destination', t('Vybrané miesto', 'Selected place'));

  const map = data
    ? mountMap($('map'), {
        data,
        index,
        lang,
        onPin(id) {
          cueIndex = null;
          if ($('expanded').open) $('expanded').close();
          if (id === view.to || id === view.from) return details(id);
          select({ place: get(id) });
        },
        onExpand: () => expandMap(t('Pešia mapa', 'Walking map'), closeLabel),
      })
    : null;

  function details(id = view.to) {
    const active = id === view.to;
    open(get(id).name[lang], ui.placePanel(id, active ? view.room : null, active && view.inferred));
  }

  const searchClose = lookup(index, ui, select);
  function select({ place, room, inferred }) {
    close();
    searchClose();
    $('query').value = '';
    view = { from: place.id === view.from ? view.to : view.from, to: place.id, room, inferred };
    render(true);
    announce((room ? room.code + ' · ' : '') + name(view.from) + ' → ' + name(view.to));
  }

  function endpoint(id, letter, title) {
    const key = view[id],
      p = get(key),
      room = id === 'to' ? view.room : null;
    return (
      '<div class="endpoint ' +
      id +
      '"><b>' +
      letter +
      '</b><div class="select-place">' +
      '<label for="' +
      id +
      '">' +
      title +
      '</label><strong>' +
      esc(name(key)) +
      (room ? '<span> · ' + esc(room.code) + '</span>' : '') +
      '</strong>' +
      icon('down', 17) +
      '<select id="' +
      id +
      '">' +
      ui.options(p.id) +
      '</select></div></div>'
    );
  }

  function directions() {
    $('directions').innerHTML =
      '<div class="stops">' +
      endpoint('from', 'A', t('Odkiaľ', 'From')) +
      endpoint('to', 'B', t('Kam', 'To')) +
      '</div>' +
      tool('swap', t('Vymeniť štart a cieľ', 'Swap start and destination'), 'swap');
  }

  function arrivalPlanner(route) {
    const arrival = settings.arrival;
    return '<details class="arrival"' + (arrival.open ? ' open' : '') + '>' +
      '<summary><span id="leave-note" aria-live="polite">' +
      deadlineText(ui, settings, route) + '</span>' + icon('down', 16) + '</summary>' +
      '<div class="arrival-fields"><label>' + t('Prísť do', 'Arrive by') +
      '<input type="time" id="arrival-time" step="60" autocomplete="off" value="' +
      esc(arrival.time) + '"></label><label>' + t('Rezerva', 'Buffer') +
      '<select id="arrival-reserve">' +
      buffers.map(n => '<option value="' + n + '"' +
        (n === arrival.reserve ? ' selected' : '') + '>' + n + ' min</option>').join('') +
      '</select></label></div><p>' + t(
        'Počítaj aj s cestou po budove. Čas a rezerva ostanú iba v tomto okne.',
        'Allow time to find the room. Times and buffers stay in this tab.'
      ) + '</p></details>';
  }

  function showWalk() {
    const route = current();
    if (route.kind !== 'walk') return;
    const comparison = settings.route(view.from, view.to, !settings.avoidSteps);
    let alternative = '';
    if (comparison.kind === 'walk' && comparison.steps !== route.steps) {
      alternative = '<p class="alternative">' + (settings.avoidSteps
        ? t('Po schodoch', 'Including steps') : t('Bez označených schodov', 'Without mapped steps')) +
        ' · ' + minutes(comparison.distance, settings.pace) + ' min · ' +
        distance(comparison.distance) + '</p>';
    }
    open(t('Pešia trasa', 'Walking route'),
      deadlineText(ui, settings, route, true) +
      ui.walkPanel(route, settings.pace, data.landmarks, true) + alternative +
      '<div class="actions">' +
      action('print', printLabel, 'print', 'secondary') +
      action('share', shareLabel, 'share', 'secondary') + '</div>');
  }

  function showCue(i) {
    const route = current();
    if (!map || route.kind !== 'walk') return;
    const timeline = cues(route, data.landmarks);
    const item = timeline[i];
    if (!item) return;
    close();
    if (!$('expanded').open) {
      expandMap(t('Orientačné body', 'Route landmarks'), closeLabel);
      const bar = document.createElement('section');
      bar.id = 'cue-bar';
      const expanded = $('expanded');
      expanded.prepend(bar);
      expanded.addEventListener('close', () => {
        const resume = cueIndex;
        cueIndex = null;
        bar.remove();
        if (current() === route) map.pinpoint(null);
        if (resume === null || current() !== route || $('modal').open) return;
        // Put focus back on this row, including when Escape closed the map.
        $('estimate').querySelector('[data-action="route"]').focus({ preventScroll: true });
        showWalk();
        const target = $('modal').querySelector('[data-action="cue"][data-i="' + resume + '"]');
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center' });
      }, { once: true });
    }
    const bar = $('cue-bar');
    if (!bar) return;
    cueIndex = i;
    const remaining = Math.max(0, Math.round(route.distance - item.at));
    const previous = i === 0 ? timeline.length - 1 : i - 1;
    const next = i === timeline.length - 1 ? 0 : i + 1;
    const move = document.activeElement?.dataset.action;
    bar.innerHTML =
      '<div class="cue-title" role="status"><small>' + (i + 1) + ' / ' + timeline.length +
      ' · ' + distance(Math.round(item.at / 10) * 10) + t(' od štartu', ' from start') +
      ' · ' + t('zostáva ', '') + minutes(remaining, settings.pace) + t(' min', ' min left') + '</small>' +
      '<h2 tabindex="-1">' + esc(ui.cue(item)) + '</h2></div><div class="cue-actions">' +
      (timeline.length > 1 ?
        action('prev-cue', t('Predošlý', 'Previous'), 'next', '', { i: previous }) +
        action('next-cue', t('Ďalší', 'Next'), 'next', '', { i: next }) : '') +
      action('fold-map', t('Späť na trasu', 'Back to route'), 'route', 'cue-return') + '</div>';
    map.pinpoint(pointAlong(route, item.at), i + 1);
    const focus = ['next-cue', 'prev-cue'].includes(move)
      ? bar.querySelector('[data-action="' + move + '"]') : bar.querySelector('h2');
    focus?.focus({ preventScroll: true });
  }

  function estimate(r) {
    const walk = r.kind === 'walk',
      remote = r.kind === 'regional';
    const note = r.steps
      ? t('Na trase sú schody', 'Steps on route')
      : settings.avoidSteps
        ? t('Bez označených schodov', 'Mapped steps excluded')
        : t('Pešia trasa', 'Walking route');
    let body;
    if (walk) {
      body =
        '<button class="estimate-button" data-action="route" title="' +
        t('Detail pešej trasy', 'Walking details') +
        '">' +
        '<span class="walking">' +
        icon('walk', 29) +
        '</span>' +
        '<span class="figures"><strong>' +
        minutes(r.distance, settings.pace) +
        ' min</strong><i></i><strong>' +
        distance(r.distance) +
        '</strong><small>' +
        note +
        '</small></span>' +
        icon('next', 22) +
        '</button>' +
        '<div class="preferences"><label class="pace"><span>' +
        t('Tempo', 'Pace') +
        '</span>' +
        '<select id="pace" aria-label="' +
        t('Tempo chôdze', 'Walking pace') +
        '">' +
        paces
          .map(
            (v) =>
              '<option value="' +
              v +
              '"' +
              (v === settings.pace ? ' selected' : '') +
              '>' +
              num(v) +
              ' km/h</option>'
          )
          .join('') +
        '</select>' +
        icon('down', 14) +
        '</label>' +
        '<label class="skip-steps"><input type="checkbox" id="skip"' +
        (settings.avoidSteps ? ' checked' : '') +
        '><span>' +
        t('Vynechať schody', 'Avoid steps') +
        '</span></label></div>';
      if (settings.avoidSteps)
        body +=
          '<small class="access-note">' +
          t('Bezbariérovosť nie je overená.', 'Step-free access is unverified.') +
          '</small>';
      body += arrivalPlanner(r);
    } else {
      body =
        '<div class="elsewhere">' +
        icon(remote ? 'regional' : 'alert', 27) +
        '<div><strong>' +
        (remote
          ? t('Medzimestský presun', 'Regional journey')
          : t('Mapa nie je dostupná', 'Map unavailable')) +
        '</strong><small>' +
        t('Bez odhadu času a vzdialenosti', 'Time and distance unavailable') +
        '</small></div></div>';
    }
    $('estimate').innerHTML = body;
    const times = $('estimate').querySelector('.arrival');
    times?.addEventListener('toggle', () => {
      if (times.isConnected) settings.arrival.open = times.open;
    });
  }

  function saveButton() {
    const added = plan.at(-2) === view.from && plan.at(-1) === view.to;
    return added
      ? action('save', t('Trasa v pláne', 'Route in my plan'), 'check', 'primary')
      : action('save', t('Pridať do plánu', 'Add to my plan'), 'plus', 'primary');
  }
  function destination() {
    const p = get(view.to),
      start = get(view.from);
    $('destination').innerHTML =
      '<button class="detail-button" data-action="details"><span><strong>' +
      esc(p.name[lang]) +
      '</strong><small>' +
      esc(address(p)) +
      '</small></span>' +
      icon('next', 20) +
      '</button>' +
      ui.summary(view) +
      (p.warning || start.warning ? warning((p.warning || start.warning)[lang]) : '') +
      '<p class="about-place">' +
      esc(p.about[lang]) +
      '</p>' +
      '<div class="detail-links">' +
      action('details', t('Detail a zdroje', 'Details and sources'), '', 'quiet') +
      (p.stop && p.stop !== view.from
        ? action('from-stop', t('Zo zastávky', 'From bus stop'), 'bus', 'quiet', { place: p.id })
        : '') +
      '</div><div class="route-actions">' +
      saveButton() +
      tool('share', t('Zdieľať trasu', 'Share route'), 'share') +
      tool('print', t('Tlačiť trasu', 'Print route'), 'print') +
      '</div>';
  }

  function plot(r) {
    const remote = r.kind === 'regional',
      walk = r.kind === 'walk';
    $('map').hidden = !walk;
    $('regional').hidden = walk;
    $('plot').classList.toggle('not-local', !walk);
    if (walk) {
      map.display(r);
      return;
    }
    $('regional').innerHTML = remote
      ? ui.regionalPanel(r)
      : '<div class="journey"><h3>' +
        t('Pešiu mapu sa nepodarilo načítať.', 'Walking map unavailable.') +
        '</h3><p>' +
        t('Adresy a učebne môžeš ďalej vyhľadávať.', 'You can still search locations and rooms.') +
        '</p>' +
        action('retry', t('Skúsiť znova', 'Try again'), '', 'primary') +
        '</div>';
  }

  function render(redraw = true) {
    const r = current();
    $('total').textContent = String(plan.length);
    directions();
    const match = $('match-summary');
    match.innerHTML = ui.summary(view);
    match.hidden = !(view.room || view.inferred);
    $('lookup').classList.toggle('matched', !match.hidden);
    estimate(r);
    destination();
    if (redraw) plot(r);
    for (const a of $('mast').querySelectorAll('[hreflang]')) {
      a.href = shareLink(
        location.href,
        a.hreflang,
        shared && $('modal').open ? { plan: shared } : view,
        index
      );
    }
    requestAnimationFrame(syncHeight);
  }

  function leg(from, to) {
    if (!validPlan([from, to], 2)) return;
    close();
    view = view.to === to ? { ...view, from } : { from, to };
    render();
  }

  function showPlan(preview = false) {
    const ids = preview ? shared : plan;
    open(
      preview ? t('Zdieľaný plán', 'Shared plan') : planLabel,
      schedule(ui, ids, settings, { saved, shared: preview }),
      'plan-dialog'
    );
    const select = $('another');
    if (select && ids.length) {
      select.querySelector('[value="' + ids.at(-1) + '"]').disabled = true;
    }
  }

  let saving = false;
  function setPlan(next) {
    plan = next;
    $('total').textContent = String(plan.length);
    // Keep the original trigger so native dialog focus returns to it.
    const previous = $('destination').querySelector('.route-actions > button');
    const nextButton = document.createElement('template');
    nextButton.innerHTML = saveButton();
    previous.replaceChildren(...nextButton.content.firstElementChild.childNodes);
  }

  function showUpdate(current, conflict = false) {
    const modal = $('modal');
    const ownPlan = modal.classList.contains('plan-dialog') && !modal.querySelector('[data-action="import"]');
    const confirming = modal.querySelector('[data-action="clear-plan"],[data-action="accept"],[data-action="add-target"]');
    const choice = $('another')?.value;
    const choosing = document.activeElement === $('another');
    setPlan(current);
    const message = t(
      'Plán sa zmenil v inej karte. Skontroluj aktuálne poradie miest.',
      'Another tab changed the plan. Review the current order of stops.'
    );
    if (!conflict && !(modal.open && (ownPlan || confirming))) return announce(message);

    // Rebuild an open list or retire a confirmation tied to the old order.
    showPlan();
    const list = modal.querySelector('.dialog-body');
    const retry = shared ? action('preview', t('Zdieľaný plán', 'Shared plan'), '', 'secondary') : '';
    list.insertAdjacentHTML('afterbegin', '<div id="plan-update" role="status">' + warning(message) + retry + '</div>');
    const select = $('another');
    if (select && choice && choice !== plan.at(-1)) select.value = choice;
    if (choosing && select) select.focus({ preventScroll: true });
  }
  function syncPlan() {
    if (!saved || saving) return;
    const current = localPlan(storage, validPlan);
    if (current && JSON.stringify(current) !== JSON.stringify(plan)) showUpdate(current);
  }
  window.addEventListener('storage', (event) => {
    if (event.key === storage || event.key === null) syncPlan();
  });
  window.addEventListener('pageshow', syncPlan);

  async function savePlan(next, focus) {
    if (!validPlan(next) || saving) return false;
    saving = true;
    document.body.dataset.saving = 'true';
    try {
      // Re-read inside the per-plan lock. A storage event can arrive after
      // the click, and a reorder or replacement only applies to its old list.
      const write = () => {
        if (!saved) return null;
        const current = localPlan(storage, validPlan);
        if (current && JSON.stringify(current) !== JSON.stringify(plan)) return current;
        saved = current !== null && persist(storage, next);
        return null;
      };
      let conflict;
      try {
        conflict = await editLocal(storage, write);
      } catch {
        // A sandbox may block both storage and locks. Keep the in-tab copy.
        saved = false;
      }
      if (conflict) {
        showUpdate(conflict, true);
        return false;
      }
      setPlan(next);
      showPlan();
      if (focus) {
        const row = $('modal').querySelector(focus);
        row?.focus({ preventScroll: true });
        row?.scrollIntoView({ block: 'nearest' });
      }
      return true;
    } finally {
      saving = false;
      delete document.body.dataset.saving;
      syncPlan();
    }
  }

  function addCurrent() {
    if (!plan.length || plan.at(-1) === view.from) {
      const next = editPlan(plan, 'append', [view.from, view.to]);
      if (next) savePlan(next, '#another');
      else showPlan();
      return;
    }
    if (plan.at(-1) === view.to) {
      showPlan();
      return;
    }
    const next = editPlan(plan, 'append', [view.to]);
    if (!next) return showPlan();
    open(
      t('Pokračovať v pláne?', 'Continue the plan?'),
      '<p>' +
        t('Ako posledný bod máš', 'Your last stop is') +
        ' <strong>' +
        esc(name(plan.at(-1))) +
        '</strong>. ' +
        t('Vyber, čo chceš pridať.', 'Choose what to add.') +
        '</p><div class="actions">' +
        action('add-target', name(view.to), 'plus', 'primary') +
        (next.length < 12
          ? action('add-both', name(view.from) + ' → ' + name(view.to), 'route', 'secondary')
          : '') +
        '</div>'
    );
  }

  function share(asPlan) {
    const link = shareLink(location.href, language, asPlan ? { plan } : view, index);
    if (!link) return;
    const label = asPlan ? t('Odkaz na plán', 'Plan link') : t('Odkaz na trasu', 'Route link');
    open(
      label,
      '<p>' +
        (asPlan
          ? t(
              'Odkaz obsahuje iba poradie verejných miest. Ktokoľvek s odkazom ho uvidí.',
              'This link contains only the order of public places. Anyone with the link can see it.'
            )
          : t(
              'Odkaz obsahuje štart, cieľ a prípadný kód z verejnej legendy. Tempo a voľba schodov zostanú tu.',
              'This link contains the endpoints and any listed room code. Pace and step preferences stay here.'
            )) +
        '</p><input class="copy-field" id="copy-field" type="text" readonly aria-label="' +
        label +
        '" value="' +
        esc(link) +
        '"><div class="actions">' +
        action('copy', t('Kopírovať odkaz', 'Copy link'), 'copy', 'primary') +
        '</div><p role="status" id="copy-status"></p>'
    );
  }

  async function copy() {
    const field = $('copy-field'),
      response = $('copy-status');
    field.focus();
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      response.textContent = t('Odkaz je v schránke.', 'Link copied to clipboard.');
    } catch {
      response.textContent = t(
        'Skopíruj označený odkaz zo vstupného poľa.',
        'Copy the selected link from the field.'
      );
    }
  }

  function paper(planForPrint) {
    toPrint = planForPrint;
    cueIndex = null;
    close();
    if ($('expanded').open) $('expanded').close();
    $('paper').innerHTML = printPage(ui, settings, view, data, toPrint);
    window.print();
  }
  window.addEventListener('beforeprint', () => {
    $('paper').innerHTML = printPage(ui, settings, view, data, toPrint);
  });
  window.addEventListener('afterprint', () => {
    toPrint = null;
    $('paper').replaceChildren();
  });

  function room(code) {
    const found = index.byCode.get(code);
    if (found) select({ place: get(found.place), room: found });
  }
  function askImport() {
    if (!plan.length) return accept();
    open(
      t('Nahradiť uložený plán?', 'Replace your plan?'),
      '<p>' +
        t(
          'Zdieľaný plán nahradí poradie miest v tomto prehliadači.',
          'The shared plan will replace the places stored in this browser.'
        ) +
        '</p><div class="actions">' +
        action('accept', t('Nahradiť plán', 'Replace plan'), 'check', 'primary') +
        action('preview', t('Späť', 'Back'), '', 'secondary') +
        '</div>'
    );
  }
  async function accept() {
    if (!validPlan(shared, 2) || !(await savePlan([...shared]))) return;
    shared = null;
    history.replaceState(null, '', location.pathname + '?lang=' + language);
  }

  $('estimate').addEventListener('input', (e) => {
    if (!['arrival-time', 'arrival-reserve'].includes(e.target.id)) return;
    const arrival = settings.arrival;
    arrival.time = $('arrival-time').value;
    arrival.reserve = Number($('arrival-reserve').value);
    arrival.changed = true;
    $('leave-note').innerHTML = deadlineText(ui, settings, current());
  });

  $('app').addEventListener('change', (e) => {
    const { id, value, checked } = e.target;
    if (id === 'from') {
      leg(value, value === view.to ? view.from : view.to);
    } else if (id === 'to') {
      select({ place: get(value) });
    } else if (id === 'pace' || id === 'skip') {
      if (id === 'pace') settings.pace = Number(value);
      else settings.avoidSteps = checked;
      render(id === 'skip');
      const r = current();
      announce(minutes(r.distance, settings.pace) + ' min · ' + distance(r.distance));
    } else return;
    $(id)?.focus({ preventScroll: true });
  });

  $('app').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { action: task, place, code, i, from, to } = button.dataset;
    const n = Number(i);
    switch (task) {
      case 'close':
        close();
        break;
      case 'retry':
        location.reload();
        break;
      case 'fold-map':
        $('expanded').close();
        break;
      case 'room':
        room(code);
        break;
      case 'details':
        details();
        break;
      case 'from-stop':
        leg(get(place).stop, place);
        break;
      case 'swap':
        leg(view.to, view.from);
        $('directions').querySelector('[data-action="swap"]').focus({ preventScroll: true });
        announce(name(view.from) + ' → ' + name(view.to));
        break;
      case 'route':
        showWalk();
        break;
      case 'cue':
      case 'next-cue':
      case 'prev-cue':
        showCue(n);
        break;
      case 'about':
        open(t('O Kompase UCM', 'About Kompas UCM'), ui.guide());
        break;
      case 'plan':
        showPlan();
        break;
      case 'save':
        addCurrent();
        break;
      case 'add-target':
        savePlan(editPlan(plan, 'append', [view.to]), '#another');
        break;
      case 'add-both':
        savePlan(editPlan(plan, 'append', [view.from, view.to]), '#another');
        break;
      case 'append': {
        const id = $('another').value;
        const next = editPlan(plan, 'append', [id]);
        if (next && next.length > plan.length) savePlan(next, '#another');
        else {
          $('stop-error').textContent = t('Vyber ďalšie miesto.', 'Choose the next place.');
          $('another').focus();
        }
        break;
      }
      case 'remove':
      case 'earlier':
      case 'later': {
        const next = editPlan(plan, task, n);
        if (!next) return;
        const pos = Math.min(next.length - 1, n + (task === 'later' ? 1 : task === 'earlier' ? -1 : 0));
        savePlan(next, pos >= 0 ? '[data-i="' + pos + '"]' : '#another');
        break;
      }
      case 'leg':
        leg(from, to);
        break;
      case 'ask-clear':
        open(
          t('Vyprázdniť plán?', 'Clear plan?'),
          '<p>' +
            t(
              'Odstrániš poradie všetkých uložených miest v tomto prehliadači.',
              'This will remove every stop from your plan in this browser.'
            ) +
            '</p><div class="actions">' +
            action('clear-plan', t('Áno, vyprázdniť', 'Yes, clear it'), '', 'primary') +
            action('plan', t('Ponechať plán', 'Keep plan'), '', 'secondary') +
            '</div>'
        );
        break;
      case 'clear-plan':
        savePlan([]);
        break;
      case 'preview':
        showPlan(true);
        break;
      case 'import':
        askImport();
        break;
      case 'accept':
        accept();
        break;
      case 'share':
        share(false);
        break;
      case 'share-plan':
        share(true);
        break;
      case 'copy':
        copy();
        break;
      case 'print':
        paper(null);
        break;
      case 'print-plan':
        paper(plan);
        break;
      case 'print-shared':
        paper(shared);
        break;
    }
  });

  for (const modal of [$('modal'), $('expanded')])
    modal.addEventListener('click', (e) => {
      const rect = modal.getBoundingClientRect();
      if (
        e.target === modal &&
        (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      )
        modal.close();
    });
  window.addEventListener('hashchange', () => {
    cueIndex = null;
    if ($('expanded').open) $('expanded').close();
    const destination = readLink(location.hash, index);
    if (destination?.plan) {
      shared = destination.plan;
      showPlan(true);
    } else if (destination?.to) {
      close();
      view = destination;
      render();
    }
  });
  $('loading').hidden = true;
  $('mast').hidden = footer.hidden = $('workspace').hidden = false;
  render();
  if (shared) showPlan(true);
  else if (location.hash && !imported) {
    announce(
      t(
        'Neplatný odkaz. Zobrazuje sa ukážková trasa zo stanice.',
        'Invalid link. Showing the example route from the station.'
      )
    );
  }
  await document.fonts.ready;
  map?.resize();
  document.body.dataset.ready = 'true';
  syncHeight();
}

start().catch(() => {
  $('loading').innerHTML =
    '<p>' +
    (lang
      ? 'The guide could not load. Check the connection and try again.'
      : 'Sprievodcu sa nepodarilo načítať. Skontroluj pripojenie a skús to znova.') +
    '</p><button class="primary">' +
    (lang ? 'Try again' : 'Skúsiť znova') +
    '</button>';
  $('loading').hidden = false;
  $('loading')
    .querySelector('button')
    .addEventListener('click', () => location.reload());
  syncHeight();
});
