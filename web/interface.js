import { escape as esc, icon } from './glyphs.js';

export const $ = (id) => document.getElementById(id);
export const external = (url, label, cls = '') =>
  '<a target="_blank" rel="noopener noreferrer" class="' +
  cls +
  '" href="' +
  esc(url) +
  '">' +
  esc(label) +
  icon('external', 15) +
  '</a>';

export function action(key, text, glyph, cls = '', values = {}) {
  const data = Object.entries(values)
    .map(([k, v]) => ' data-' + k + '="' + esc(v) + '"')
    .join('');
  return (
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    key +
    '"' +
    data +
    '>' +
    (glyph ? icon(glyph, 19) : '') +
    '<span>' +
    esc(text) +
    '</span></button>'
  );
}

export function tool(key, label, glyph, values = {}) {
  return action(key, label, glyph, 'icon-btn', values).replace(
    'type="button"',
    'type="button" title="' + esc(label) + '"'
  );
}

export function announce(text) {
  $('status').textContent = text;
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => {
    $('status').textContent = '';
  }, 4500);
}

export function syncHeight() {
  if (window.parent === window) return;
  window.parent.postMessage(
    {
      kind: 'lab-height',
      value: Math.ceil($('app').getBoundingClientRect().height),
    },
    location.origin
  );
}

// In the portfolio a content-sized iframe can be taller than the viewport.
// Keep each native modal inside its visible slice, including while scrolling.
function positionDialog(el, reveal = false) {
  const frame = window.frameElement;
  if (!frame || !el.open) return;
  const viewport = window.parent.innerHeight;
  let rect = frame.getBoundingClientRect();
  const target = Math.min(viewport - 30, innerHeight - 30, el.id === 'expanded' ? Infinity : el.scrollHeight);
  if (reveal) {
    const shift = Math.max(0, rect.top + target + 15 - viewport);
    const back = Math.max(0, target + 15 - rect.bottom);
    if (shift || back) {
      window.parent.scrollBy({ top: shift - back, behavior: 'instant' });
      rect = frame.getBoundingClientRect();
    }
  }
  const visibleTop = Math.max(0, -rect.top);
  const visibleBottom = Math.min(innerHeight, viewport - rect.top);
  const room = Math.max(180, visibleBottom - visibleTop - 24);
  el.style.maxHeight = Math.min(innerHeight - 24, room) + 'px';
  const center = (visibleTop + visibleBottom - el.offsetHeight) / 2;
  el.style.inset = Math.max(10, Math.min(innerHeight - el.offsetHeight - 10, center)) + 'px 0 auto';
  el.style.margin = '0 auto';
}

export function host() {
  const embedded = window.parent !== window;
  document.documentElement.classList.toggle('embedded', embedded);
  if (!embedded) return;
  new ResizeObserver(syncHeight).observe($('app'));
  window.addEventListener('resize', syncHeight);
  window.addEventListener('load', syncHeight);
  if (!window.frameElement) return;
  let waiting = false;
  const update = () => {
    if (waiting || !document.querySelector('dialog[open]')) return;
    waiting = true;
    requestAnimationFrame(() => {
      for (const dialog of document.querySelectorAll('dialog[open]')) positionDialog(dialog);
      waiting = false;
    });
  };
  window.parent.addEventListener('resize', update);
  window.parent.addEventListener('scroll', update, { passive: true });
  const observer = new ResizeObserver(update);
  observer.observe($('modal'));
  observer.observe($('expanded'));
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    window.parent.removeEventListener('resize', update);
    window.parent.removeEventListener('scroll', update);
    observer.disconnect();
  });
}

export function dialog(title, html, closeLabel, type = '') {
  const modal = $('modal');
  modal.className = type;
  modal.innerHTML =
    '<header class="dialog-head"><h2 id="modal-title">' +
    esc(title) +
    '</h2>' +
    tool('close', closeLabel, 'close') +
    '</header><div class="dialog-body">' +
    html +
    '</div>';
  if (!modal.open) modal.showModal();
  else modal.querySelector('[data-action="close"]').focus({ preventScroll: true });
  modal.scrollTop = 0;
  positionDialog(modal, true);
}

export function expandMap(label, closeLabel) {
  const modal = $('expanded'),
    map = $('map');
  modal.setAttribute('aria-label', label);
  modal.innerHTML = tool('fold-map', closeLabel, 'close');
  modal.prepend(map);
  modal.addEventListener(
    'close',
    () => {
      $('plot').prepend(map);
      map.querySelector('[data-map="expand"]').focus({ preventScroll: true });
    },
    { once: true }
  );
  modal.showModal();
  positionDialog(modal, true);
}

export function localPlan(key, valid) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '[]');
    return valid(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function persist(key, plan) {
  try {
    const encoded = JSON.stringify(plan);
    localStorage.setItem(key, encoded);
    return localStorage.getItem(key) === encoded;
  } catch {
    return false;
  }
}
