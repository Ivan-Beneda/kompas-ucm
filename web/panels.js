import { escape as esc, icon } from './glyphs.js';
import { action, external } from './interface.js';
import { cues, minutes } from './walking.js';
import { landmarks } from './map.js';

const types = {
  meeting: ['Zasadacia miestnosť', 'Meeting room'],
  seminar: ['Seminárna miestnosť', 'Seminar room'],
  lecture: ['Prednášková miestnosť', 'Lecture room'],
  computer: ['Počítačová učebňa', 'Computer room'],
  classroom: ['Učebňa', 'Classroom'],
  lab: ['Laboratórium', 'Laboratory'],
  microbio: ['Mikrobiologické laboratórium', 'Microbiology lab'],
  cinema: ['Prednášková sála', 'Lecture theatre'],
};
export function panels(index, lang) {
  const t = (sk, en) => (lang ? en : sk);
  const get = (id) => index.byId.get(id);
  const local = lang ? 'en-GB' : 'sk-SK';
  const num = (n) => n.toLocaleString(local, { maximumFractionDigits: 2 });
  const distance = (m) => (m >= 1000 ? num(m / 1000) + ' km' : m + ' m');
  const address = (p) => [p.address, p.city].join(', ');
  const name = (id) => get(id).short[lang];
  function roomText(room) {
    const { level, door, kind } = room;
    const floor =
      level === undefined
        ? ''
        : level === 0
          ? t('prízemie', 'ground floor')
          : t(level + '. poschodie', 'floor ' + level);
    return [types[kind][lang], door, floor].filter(Boolean).join(' · ');
  }
  function options(chosen) {
    return [
      [['Budovy v Trnave', 'Trnava buildings'], ['campus']],
      [
        ['Doprava v Trnave', 'Trnava transport'],
        ['train', 'bus'],
      ],
      [['Mimo Trnavy', 'Outside Trnava'], ['regional']],
    ]
      .map(
        ([label, kinds]) =>
          '<optgroup label="' +
          label[lang] +
          '">' +
          index.places
            .filter((p) => kinds.includes(p.kind))
            .map(
              (p) =>
                '<option value="' +
                p.id +
                '"' +
                (chosen === p.id ? ' selected' : '') +
                '>' +
                esc(p.short[lang]) +
                (p.kind === 'bus' ? t(' · MHD', ' · bus') : '') +
                '</option>'
            )
            .join('') +
          '</optgroup>'
      )
      .join('');
  }
  function source(key, title, css = '') {
    const ref = index.sources[key];
    return external(ref.url, title || ref.label[lang], css);
  }
  const sources = (keys) =>
    '<div class="source-links">' +
    [...new Set(keys.filter(Boolean))].map((k) => source(k)).join('') +
    '</div>';
  const warning = (s) => '<div class="warning">' + icon('alert', 18) + '<span>' + esc(s) + '</span></div>';

  function summary({ room, inferred }) {
    if (room) {
      return (
        '<div class="room-name"><strong>' +
        esc(room.code) +
        '</strong> ' +
        esc(roomText(room)) +
        '</div>' +
        (room.warning ? warning(room.warning[lang]) : '')
      );
    }
    if (!inferred) return '';
    return warning(
      t(
        'Budovu naznačuje iba začiatok kódu. Číslo miestnosti ani poschodie nie sú potvrdené.',
        'Only the prefix suggests this building. The room number and floor are unconfirmed.'
      )
    );
  }

  function placePanel(id, activeRoom, inferred) {
    const p = get(id),
      room = activeRoom?.place === id ? activeRoom : null;
    const group = p.kind === 'regional' ? 'regional' : p.kind;
    const rooms = index.rooms.filter((r) => r.place === id);
    const refKeys = [room?.source, room?.also, ...p.sources];
    let html =
      '<div class="address">' +
      icon(group) +
      '<strong>' +
      esc(address(p)) +
      '</strong></div>' +
      summary({ to: id, room, inferred }) +
      (p.warning ? warning(p.warning[lang]) : '') +
      '<p>' +
      esc(p.about[lang]) +
      '</p><p>' +
      esc(p.guide[lang]) +
      '</p>';
    if (rooms.length) {
      html +=
        '<h3>' +
        t('Príklady z podkladov fakúlt', 'Examples from faculty guides') +
        '</h3>' +
        '<div class="room-list">' +
        rooms
          .map(
            (r) =>
              '<button data-action="room" data-code="' +
              esc(r.code) +
              '" ' +
              (r === room ? 'aria-current="true"' : '') +
              '><b>' +
              esc(r.code) +
              '</b><span>' +
              esc(roomText(r)) +
              (r.warning ? icon('alert', 15) : '') +
              '</span>' +
              icon('next', 16) +
              '</button>'
          )
          .join('') +
        '</div>';
      for (const r of rooms) refKeys.push(r.source, r.also);
    }
    if (p.stop) {
      html +=
        '<h3>' +
        t('Posledný úsek pešo', 'Final walk') +
        '</h3>' +
        action('from-stop', name(p.stop) + ' → ' + name(p.id), 'walk', 'secondary', { place: id });
    }
    html += '<h3>' + t('Zdroje a poloha', 'Sources and location') + '</h3>' + sources(refKeys);
    if (p.map) {
      html +=
        '<div class="source-links">' +
        external('https://maps.app.goo.gl/' + p.map, t('Mapa z QR kódu FPV', 'Map from the FPV QR code')) +
        '</div>';
    }
    if (p.osm)
      html +=
        '<div class="source-links">' +
        external(
          'https://www.openstreetmap.org/' + p.osm,
          t('Bod v OpenStreetMap', 'Place in OpenStreetMap')
        ) +
        '</div>';
    return html;
  }

  function restrictions(route) {
    return (
      '<p class="note">' +
      t(
        'Odhad platí medzi bodmi pešej siete pri budovách alebo zastávkach. Nezahŕňa presun po budove, čakanie ani dočasné uzávery.',
        'Estimates run between walking network points near each building or stop. They exclude indoor travel, waiting time and temporary closures.'
      ) +
      '</p>' +
      (route?.avoidSteps
        ? warning(
            t(
              'Vynechané sú len schody označené v mape. Bezbariérovosť nie je overená.',
              'Only mapped steps are excluded. Step-free access has not been verified.'
            )
          )
        : '')
    );
  }

  function cue(item) {
    if (item.kind === 'near') return t('V blízkosti', 'Near') + ' · ' + landmarks[item.id][lang];
    if (item.kind === 'steps') return t('Schody na trase', 'Steps on the route');
    return item.road;
  }

  function walkPanel(route, pace, marks, interactive = false) {
    const timeline = cues(route, marks);
    const stop = (id, letter) =>
      '<li class="timeline-end"><b>' +
      letter +
      '</b><span><strong>' +
      esc(name(id)) +
      '</strong><small>' +
      esc(address(get(id))) +
      '</small></span></li>';
    return (
      '<p class="walk-head">' +
      icon('walk', 24) +
      '<b>' +
      minutes(route.distance, pace) +
      ' min</b> · ' +
      distance(route.distance) +
      ' · ' +
      num(pace) +
      ' km/h</p>' +
      '<h3>' +
      t('Orientačné body od štartu', 'Landmarks from the start') +
      '</h3>' +
      (interactive && timeline.length ? '<p class="cue-help">' +
        t('Vyber bod a priblíž si úsek na mape.', 'Choose a point to inspect it on the map.') +
        '</p>' : '') +
      '<ol class="timeline">' +
      stop(route.from, 'A') +
      timeline
        .map((item, i) => {
          const label = '<span>' + esc(cue(item)) + '</span><small>' +
            distance(Math.round(item.at / 10) * 10) + '</small>';
          if (!interactive) return '<li>' + label + '</li>';
          return '<li class="timeline-cue"><button data-action="cue" data-i="' + i +
            '"><b>' + (i + 1) + '</b>' + label + icon('next', 16) + '</button></li>';
        })
        .join('') +
      stop(route.to, 'B') +
      '</ol>' +
      (route.onStreet > 0
        ? '<p>' +
          t(
            'Približne ' +
              route.onStreet +
              ' m vedie po miestnych uliciach. Nie všade je vyznačený samostatný chodník.',
            'About ' + route.onStreet + ' m follows local streets. A separate pavement may be missing.'
          ) +
          '</p>'
        : '') +
      restrictions(route)
    );
  }

  function regionalNote(id) {
    if (id === 'spacince')
      return t(
        'Na CP.sk hľadaj zastávku Špačince, ZŠ. Pre pracovisko na Hlavnej 418 ju odporúča FPV.',
        'Use Špačince, ZŠ in the regional timetable. The campus address is Hlavná 418.'
      );
    if (id === 'piestany')
      return t(
        'Pri ceste vlakom alebo autobusom si v Piešťanoch over aj presun medzi stanicou a Rázusovou 14.',
        'Check trains or buses serving Piešťany and allow time to get between the station and Rázusova 14.'
      );
    return '';
  }

  function regionalPanel(route, compact = false) {
    const cities = [get(route.from), get(route.to)];
    const note = cities
      .map((p) => regionalNote(p.id))
      .filter(Boolean)
      .map((s) => '<p>' + s + '</p>')
      .join('');
    const heading = cities.map((p) => esc(p.city)).join(' ' + icon('arrow', 26) + ' ');
    const routes =
      '<h3>' +
      heading +
      '</h3><div class="travel-address">' +
      cities.map((p) => esc(p.address)).join(' → ') +
      '</div>';
    return (
      '<div class="journey">' +
      (compact ? '' : '<img src="./regional.svg" alt="" width="580" height="180">') +
      '<div class="overline">' +
      t('Mimo pešej mapy', 'Beyond the walking map') +
      '</div>' +
      routes +
      note +
      '<p class="note">' +
      t(
        'Medzimestské presuny nemajú odhad času ani kilometrov. Pred cestou skontroluj deň, smer a prestupy.',
        'Regional legs have no time or distance estimate. Check the day, direction and transfers before travelling.'
      ) +
      '</p>' +
      source('cp', null, 'primary') +
      '</div>'
    );
  }

  function guide() {
    return (
      '<p class="lead">' +
      t(
        'Kompas UCM je nezávislý študentský sprievodca. Univerzita ho neprevádzkuje. Záväzné miesto výučby nájdeš v aktuálnom rozvrhu.',
        'Kompas UCM is an independent student guide. It is not operated by the university. Your current timetable determines where your class takes place.'
      ) +
      '</p>' +
      '<div class="keys"><div>' +
      icon('campus') +
      t('Budova', 'Building') +
      '</div><div>' +
      icon('bus') +
      t('Zastávka', 'Bus stop') +
      '</div><div>' +
      icon('train') +
      t('Stanica', 'Station') +
      '</div></div><h3>' +
      t('SMS a SMŠ vedú na rôzne miesta', 'SMS and SMŠ point to different places') +
      '</h3><p>' +
      t(
        'SMS35 znamená seminárnu miestnosť S 3.5 na Námestí J. Herdu. SMŠ21 patrí do Špačiniec. Pri kódoch záleží na mäkčeni. Miestnosti mimo zoznamu príkladov treba overiť.',
        'SMS35 is seminar room S 3.5 at Námestie J. Herdu. SMŠ21 is in Špačince. The accent changes the destination. Check any room outside the example list.'
      ) +
      '</p>' +
      '<h3>' +
      t('Ako čítať trasu', 'Reading a route') +
      '</h3><p>' +
      t(
        'Čierna značka A je štart, žltá B je cieľ. Trasa zvýhodňuje chodníky pred ulicami a schodmi. Bod pri budove je orientačný. Presné dvere, otváracie hodiny, bezpečnosť priechodov ani bezbariérovosť neoverujeme.',
        'Black A marks your start and yellow B your destination. Paths take priority over streets and stairs. Building pins are approximate. Entrances, opening hours, crossings and accessibility are unverified.'
      ) +
      '</p>' +
      restrictions() +
      '<p>' +
      t(
        'Na mobile mapu zväčšíš tlačidlom so štyrmi šípkami. Na klávesnici použi / na hľadanie, šípky na výber a Enter na potvrdenie. Po zameraní mapy ju posunieš šípkami, priblížiš cez + alebo − a obnovíš klávesom Home.',
        'On mobile, use the four-arrow button to expand the map. Press / to search, arrows to choose and Enter to confirm. Focus the map to pan with arrows, zoom with + or − and fit the route with Home.'
      ) +
      '</p>' +
      '<h3>' +
      t('Súkromie', 'Privacy') +
      '</h3><p>' +
      t(
        'Vyhľadávanie prebieha v prehliadači. Plán obsahuje iba poradie verejných miest v tomto profile prehliadača. Každý, kto používa rovnaký profil, ho môže vidieť. Zdieľaný odkaz obsahuje zvolené verejné miesta alebo overený kód učebne. Externé weby sa otvoria až po kliknutí.',
        'Search runs in this browser. The plan stores only the order of public places in this browser profile. Anyone sharing it can see the plan. Links contain selected public places or a listed room code. External sites open only when you follow a link.'
      ) +
      '</p><h3>' +
      t('Podklady · 12. 12. 2026', 'Sources · 12 December 2026') +
      '</h3><p>' +
      t(
        'Údaje mapy sú z 11. 12. 2026. Budovy a značky vychádzajú z verejných podkladov. Ilustrácie sú orientačné. Projekt vznikol s pomocou AI.',
        'Map data is dated 11 December 2026. Public sources inform the building locations and markers. Illustrations are schematic. This project was built with AI assistance.'
      ) +
      '</p>' +
      sources(Object.keys(index.sources)) +
      '<div class="source-links">' +
      external('./streets.json', t('Mapové dáta · ODbL 1.0', 'Map data · ODbL 1.0')) +
      '</div>'
    );
  }

  return {
    t,
    lang,
    get,
    name,
    num,
    distance,
    address,
    roomText,
    options,
    source,
    sources,
    warning,
    summary,
    placePanel,
    cue,
    walkPanel,
    regionalPanel,
    guide,
    restrictions,
  };
}
