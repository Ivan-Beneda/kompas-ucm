import { search } from './catalogue.js';
import { escape as esc, icon } from './glyphs.js';
import { $, action, tool } from './interface.js';

// A listbox keeps focus in the input for typing, arrow navigation and Escape.
// There is no form submission, no analytics and no network request per query.
export function lookup(index, ui, choose) {
  const { t, name, address, roomText } = ui;
  const label = t('Budova, učebňa alebo zastávka', 'Building, room or stop');
  $('lookup').innerHTML =
    '<h1>' +
    t('Kam ideš?', 'Where to?') +
    '</h1>' +
    '<div class="search-wrap"><div class="search">' +
    icon('search', 22) +
    '<input id="query" type="text" role="combobox" aria-controls="results" aria-expanded="false" ' +
    'aria-autocomplete="list" aria-label="' +
    label +
    '" aria-keyshortcuts="/" ' +
    'placeholder="' +
    label +
    '" maxlength="90" autocomplete="off" spellcheck="false" ' +
    'autocapitalize="off" enterkeyhint="search"><kbd>/</kbd>' +
    tool('clear', t('Vyčistiť hľadanie', 'Clear search'), 'close') +
    '</div>' +
    '<div class="suggestions" hidden><div id="results" role="listbox" aria-label="' +
    t('Výsledky hľadania', 'Search results') +
    '"></div>' +
    '<p role="status" id="matches"></p></div></div>' +
    '<div class="samples"><span>' +
    t('Skús', 'Try') +
    '</span>' +
    ['SMS35', 'SMŠ21', 'JC11'].map((code) => action('room', code, '', 'sample', { code })).join('') +
    '</div><div id="match-summary" hidden></div>';
  const input = $('query'),
    list = $('results'),
    wrap = list.parentElement;
  let choices = [],
    cursor = -1;
  function highlight(i, scroll = false) {
    list.querySelector('[aria-selected=true]')?.setAttribute('aria-selected', 'false');
    cursor = i;
    const row = list.children[i];
    if (!row) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    input.setAttribute('aria-activedescendant', row.id);
    row.setAttribute('aria-selected', 'true');
    if (scroll) {
      const top = row.offsetTop,
        end = top + row.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
    }
  }
  function show() {
    choices = search(index, input.value);
    list.innerHTML = choices
      .map(({ place, room, inferred, variant }, i) => {
        const title = room ? room.code + ' · ' + name(place.id) : name(place.id);
        const hint = inferred
          ? t('Len podľa začiatku kódu', 'Prefix match only')
          : variant
            ? t('Iná diakritika', 'Different spelling')
            : '';
        const subtitle = room ? roomText(room) : address(place);
        return (
          '<div role="option" aria-selected="false" id="match-' +
          i +
          '" data-choice="' +
          i +
          '">' +
          icon(place.kind, 20) +
          '<span><strong>' +
          esc(title) +
          '</strong><small>' +
          esc(subtitle) +
          '</small>' +
          (hint ? '<em>' + hint + '</em>' : '') +
          '</span>' +
          icon('next', 16) +
          '</div>'
        );
      })
      .join('');
    list.hidden = !choices.length;
    wrap.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
    const count = $('matches');
    count.className = choices.length ? 'visually-hidden' : '';
    count.textContent = choices.length
      ? t('Výsledky', 'Results') + ' · ' + choices.length
      : t(
          'Miesto sa nenašlo. Skús názov ulice alebo skontroluj rozdiel medzi SMS a SMŠ.',
          'No match. Try a street name or check the difference between SMS and SMŠ.'
        );
    highlight(choices.length ? 0 : -1);
  }
  function close() {
    wrap.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    highlight(-1);
  }
  function commit(i) {
    const item = choices[i];
    if (!item) return;
    input.value = '';
    close();
    choose(item);
  }
  input.addEventListener('focus', show);
  input.addEventListener('click', show);
  input.addEventListener('input', show);
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Enter' && !wrap.hidden) {
      e.preventDefault();
      commit(cursor);
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    if (wrap.hidden) {
      show();
      return;
    }
    if (choices.length)
      highlight((cursor + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length, true);
  });
  list.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') e.preventDefault();
  });
  list.addEventListener('click', (e) => {
    const target = e.target.closest('[data-choice]');
    if (target) commit(Number(target.dataset.choice));
  });
  $('lookup')
    .querySelector('[data-action="clear"]')
    .addEventListener('click', () => {
      input.value = '';
      input.focus();
      show();
    });
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.search-wrap')) close();
  });
  document.addEventListener('focusin', (e) => {
    if (!e.target.closest('.search-wrap')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (
      e.key !== '/' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest('input,select,dialog') ||
      document.querySelector('dialog[open]')
    )
      return;
    e.preventDefault();
    input.focus();
    show();
  });
  return close;
}
