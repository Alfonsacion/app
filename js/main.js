import { h, s, switchTab, setTabs, where, onRender, refresh, toast, empty, button } from './ui.js';
import { load, onSaveError, dayKey } from './state.js';
import { drawDock, keepAwake, startClock } from './session.js';
import { leave } from './dog.js';
import './overview.js';
import './chinese.js';
import './routines.js';
import './workouts.js';
import './stats.js';
import './settings.js';

const TABS = [
  ['overview', 'Overview', () => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' },
    [[4, 4], [13.5, 4], [4, 13.5], [13.5, 13.5]].map(([x, y]) => s('rect', { x, y, width: 6.5, height: 6.5, rx: 1.5 })))],
  ['chinese', 'Chinese', () => h('span', { class: 'glyph', lang: 'zh', 'aria-hidden': 'true' }, '文')],
  ['workouts', 'Workouts', () => s('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' },
    s('path', { d: 'M7 6v12M17 6v12M7 12h10M3.5 9v6M20.5 9v6' }))],
];
const tabs = document.getElementById('tabs');
tabs.append(...TABS.map(([id, label, ico]) =>
  h('button', { type: 'button', 'data-tab': id, onclick: () => switchTab(id) }, ico(), h('span', null, label))));

onSaveError(() => toast('That change couldn’t be saved. Check your iPhone’s free storage.'));
onRender(() => {
  for (const b of tabs.children) {
    if (b.dataset.tab === where().tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  leave();
  drawDock();
  keepAwake();
});

async function start() {
  try {
    await load();
    setTabs(TABS.map((t) => t[0]));
    await switchTab('overview');
    startClock();
    navigator.storage?.persist?.().catch(() => {}); // ask iOS not to clear the data when space is low
  } catch (err) {
    console.error(err);
    tabs.hidden = true;
    document.getElementById('view').replaceChildren(empty('Your data couldn’t be opened',
      'Nothing has been deleted. Close the app completely and open it again.', button('Try again', () => location.reload(), 'primary')));
  }
}
start();

// After midnight, show the new day when the app comes back.
let shown = dayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && dayKey() !== shown) {
    shown = dayKey();
    if (['overview', 'chinese', 'workouts', 'stats'].includes(where().name)) refresh();
  }
});

// Offline support. An update waits until the user accepts it or fully closes the app.
if ('serviceWorker' in navigator) {
  let updating = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
  const offer = (worker) => toast('A new version is ready', 'Update', () => { updating = true; worker.postMessage('update'); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => {});
}
