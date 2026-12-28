// Small helpers for building screens, moving between them, and showing dialogs.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

const ICONS = {
  flip: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', check: 'M5 13l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18', play: 'M8 5.5v13l10.5-6.5z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  chart: 'M4 19h16M6 15l4-5 4 3 5-7', more: 'M5 12h.01M12 12h.01M19 12h.01',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 0 0 0-4.4M9 14.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 0 0 0-4.4',
  history: 'M12 7v5l3.5 2M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16', trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.8 4.7M16 6h3.5c0 3-1.5 4.5-3.8 4.7M12 13v4M8.5 20h7M12 17c-1.5 0-2.5 1-2.5 3M12 17c1.5 0 2.5 1 2.5 3',
};
export const icon = (name) => s('svg', { viewBox: '0 0 24 24', class: `icon i-${name}`, 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));

// Filled icons, small enough to read inside half a day square.
const SOLID = {
  chest: 'M2.5 7.5C5 5 8.500 4.800 11.200 6v9.500c-1.500 3.300-6.500 3.600-8 .3C2.200 13.500 2 10 2.500 7.500zM21.500 7.500C19 5 15.500 4.800 12.800 6v9.500c1.500 3.300 6.500 3.600 8 .3 1-2.300 1.200-5.800.7-8.300z',
  back: 'M2 4.500c3 .2 6.200 1 9.200 3V21H8.500C8 16.500 3 13.500 2 4.500zM22 4.500c-3 .2-6.200 1-9.200 3V21h2.700C16 16.500 21 13.500 22 4.500z',
  shoulders: 'M12 2a3.600 3.600 0 1 1 0 7.200A3.600 3.600 0 0 1 12 2zM8.200 10.800h7.600c4 0 6.700 3.200 6.700 7.700 0 1.700-3.800 2-4.700.2l-1.300-3.200V21h-9v-5.500l-1.300 3.200c-.9 1.800-4.700 1.500-4.700-.2 0-4.500 2.700-7.700 6.700-7.700z',
  legs: 'M5.500 2.500h13l1 19h-5L12 10 9.500 21.500h-5z',
  core: 'M4.500 3h6.300v5.200H4.500zM13.200 3h6.300v5.200h-6.300zM4.500 9.900h6.300v5.200H4.500zM13.200 9.900h6.300v5.200h-6.300zM5.500 16.800h5.300V22C8 21.500 6 19.500 5.500 16.800zM13.200 16.800h5.300c-.5 2.700-2.500 4.700-5.300 5.200z',
  full: 'M12 1.500a2.900 2.900 0 1 1 0 5.800 2.900 2.900 0 0 1 0-5.800zM3 8h18v3.200h-5.500V22.500h-2.700V16h-1.600v6.500H8.500V11.200H3z',
  crown: 'M2.500 7l5 4L12 4l4.500 7 5-4-2 12.500h-15z',
};
export const solid = (name) => s('svg', { viewBox: '0 0 24 24', class: `solid s-${name}`, 'aria-hidden': 'true' }, s('path', { d: SOLID[name] }));

// The character from the Chinese tab, drawn as an icon so it scales with the day square.
export const wen = () => s('svg', { viewBox: '0 0 24 24', class: 'solid s-wen', 'aria-hidden': 'true' }, s('text', { x: 12, y: 20.5, 'text-anchor': 'middle', lang: 'zh' }, '文'));

export const button = (label, onclick, cls = '', ico) =>
  h('button', { type: 'button', class: `btn ${cls}`, onclick }, ico && icon(ico), label);
export const iconButton = (name, label, onclick, cls = '') =>
  h('button', { type: 'button', class: `icon-btn ${cls}`, 'aria-label': label, onclick }, icon(name));

// ---------- navigation: each tab remembers its own screens ----------
const views = {};
const stacks = {};
let tab = null;
let current = null;
let afterRender = () => {};
export const onRender = (fn) => { afterRender = fn; };
export const register = (name, fn) => { views[name] = fn; };
export const setTabs = (names) => { for (const n of names) stacks[n] = [{ name: n, params: {}, scroll: 0 }]; };
export const where = () => ({ tab, name: stacks[tab]?.at(-1).name });
const top = () => stacks[tab].at(-1);

function render(scroll) {
  current?.cleanup?.();
  const { name, params } = top();
  current = views[name](params);
  document.getElementById('view').replaceChildren(current);
  afterRender(); // first, because the bar above the tabs changes the page's height
  window.scrollTo(0, scroll || current.home?.() || 0); // a screen can choose where it opens
}
const remember = () => { if (tab) top().scroll = window.scrollY; };

// A screen can set params.leave to ask before unsaved changes are dropped.
const mayLeave = async () => !top().params.leave || top().params.leave();

export async function switchTab(name) {
  if (name === tab) {
    if (stacks[tab].length > 1 && !(await mayLeave())) return;
    stacks[tab].length = 1;
    return render(0);
  }
  remember();
  tab = name;
  render(top().scroll);
}
export function go(name, params = {}) { remember(); stacks[tab].push({ name, params, scroll: 0 }); render(0); }
export async function goIn(tabName, name, params) {
  remember();
  tab = tabName;
  if (stacks[tab].length > 1 && !(await mayLeave())) return render(top().scroll);
  stacks[tab].length = 1;
  if (name) stacks[tab].push({ name, params: params || {}, scroll: 0 });
  render(0);
}
export async function back({ force } = {}) {
  if (stacks[tab].length < 2 || (!force && !(await mayLeave()))) return;
  stacks[tab].pop();
  render(top().scroll);
}
export function replace(name, params = {}) { stacks[tab].pop(); stacks[tab].push({ name, params, scroll: 0 }); render(0); }
export const refresh = () => render(window.scrollY);

export function page({ title, root, action, cls = '' }, ...kids) {
  return h('div', { class: `page ${cls}` },
    h('header', { class: root ? 'bar root' : 'bar' },
      !root && iconButton('back', 'Back', () => back()),
      h('h1', null, title),
      action || (!root && h('span', { class: 'bar-gap' }))),
    ...kids);
}

export const empty = (title, text, ...actions) =>
  h('div', { class: 'empty' }, h('h2', null, title), h('p', null, text), ...actions);

// ---------- dialogs ----------
export function sheet(title, build, { tall } = {}) {
  let result;
  const dlg = h('dialog', { class: tall ? 'sheet tall' : 'sheet', 'aria-label': title });
  const close = (v) => { result = v; dlg.close(); };
  dlg.append(
    h('div', { class: 'sheet-head' }, h('h2', null, title), iconButton('close', 'Close', () => close())),
    h('div', { class: 'sheet-body' }, build(close)));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.append(dlg);
  dlg.showModal();
  return new Promise((resolve) => dlg.addEventListener('close', () => { dlg.remove(); resolve(result); }));
}
export const ask = ({ title, text, yes, no = 'Cancel', danger }) => sheet(title, (close) => [
  text && h('p', { class: 'muted' }, text),
  h('div', { class: 'stack' },
    button(yes, () => close(true), danger ? 'danger' : 'primary'),
    button(no, () => close(false), 'quiet')),
]);
export const menu = (title, items) => sheet(title, (close) =>
  h('div', { class: 'rows' }, items.filter(Boolean).map(([label, fn, cls]) =>
    h('button', { type: 'button', class: `row ${cls || ''}`, onclick: () => { close(); fn(); } }, label))));

let toastTimer;
export function toast(text, actionLabel, action) {
  const box = document.getElementById('toast');
  const hide = () => { box.replaceChildren(); box.hidden = true; try { box.hidePopover(); } catch { /* not open */ } };
  clearTimeout(toastTimer);
  box.replaceChildren(h('span', null, text), actionLabel ? button(actionLabel, () => { hide(); action(); }, 'text') : '');
  box.hidden = false;
  try { box.hidePopover(); box.showPopover(); } catch { /* older iOS: shown below dialogs */ }
  if (actionLabel !== 'Update') toastTimer = setTimeout(hide, actionLabel ? 6000 : 3000);
}

// ---------- form pieces ----------
export const numField = ({ value, label, int, onvalue, parse, cls = '' }) => {
  const el = h('input', {
    type: 'text', inputmode: int ? 'numeric' : 'decimal', class: `num ${cls}`, 'aria-label': label,
    autocomplete: 'off', enterkeyhint: 'done', placeholder: '–', value: value ?? '',
    onfocus: () => setTimeout(() => el.setSelectionRange(0, 99)),
    oninput: () => onvalue(parse(el.value, { int })),
    onkeydown: (e) => { if (e.key === 'Enter') el.blur(); },
  });
  return el;
};
// A number with buttons that add to it. `unit` names what is added, for VoiceOver.
export function amountField({ value, label, unit, steps, parse, onvalue, cls = 'huge' }) {
  let now = value || 0;
  const field = numField({ value: value || '', label, int: true, parse, cls, onvalue: (v) => { now = v || 0; onvalue(v); } });
  return h('section', { class: cls ? 'amount centered' : 'amount' },
    h('label', { class: 'field' }, label, field),
    h('div', { class: 'chips' }, steps.map((n) => h('button', {
      type: 'button', class: 'chip', 'aria-label': `Add ${n} ${unit}`,
      onclick: () => { now = Math.min(9999, now + n); field.value = now; onvalue(now); },
    }, `+${n}`))));
}
export const segmented = (options, value, onpick, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label },
  options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => onpick(v) }, text)));
export const toggle = (label, checked, onchange, hint) => h('label', { class: 'toggle' },
  h('span', null, label, hint && h('small', null, hint)),
  h('input', { type: 'checkbox', role: 'switch', ...(checked ? { checked: true } : {}), onchange: (e) => onchange(e.target.checked) }));
export const stepper = (label, value, min, max, step, fmt, onchange) => {
  const out = h('output', null, fmt(value));
  const move = (d) => { value = Math.min(max, Math.max(min, value + d)); out.textContent = fmt(value); onchange(value); };
  return h('div', { class: 'stepper' }, h('span', null, label),
    h('div', null,
      h('button', { type: 'button', 'aria-label': `Less: ${label}`, onclick: () => move(-step) }, '−'), out,
      h('button', { type: 'button', 'aria-label': `More: ${label}`, onclick: () => move(step) }, '+')));
};
