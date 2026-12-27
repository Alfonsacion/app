import { h, page, register, go, refresh, iconButton, numField, icon, solid } from './ui.js';
import { state, dayKey, addDays, niceDay, fmtDay, saveChinese, parseNum, plural, fmtNum, chineseStreak, studied, taskText, week, weekStart } from './state.js';
import { barChart } from './charts.js';

function inputs(day, changed) {
  const entry = () => state.chinese.get(day) || { words: 0, task: false, block: false };
  const set = (patch) => { saveChinese(day, patch); changed(); };
  const field = numField({
    value: entry().words || '', label: 'Words revised', int: true, parse: parseNum, cls: 'huge',
    onvalue: (v) => set({ words: v || 0 }),
  });
  const add = (n) => h('button', { type: 'button', class: 'chip', 'aria-label': `Add ${n} words`, onclick: () => {
    const words = Math.min(9999, entry().words + n);
    field.value = words;
    set({ words });
  } }, `+${n}`);
  const check = (key, label, hint, mark) => {
    const el = h('button', { type: 'button', class: `task ${key}`, 'aria-pressed': String(!!entry()[key]), onclick: () => {
      set({ [key]: !entry()[key] });
      el.setAttribute('aria-pressed', String(!!entry()[key]));
    } }, h('span', { class: 'tick' }, mark), h('span', null, label, h('small', null, hint)));
    return el;
  };
  return [
    h('section', { class: 'words' },
      h('label', null, 'Words revised', field),
      h('div', { class: 'chips' }, [5, 10, 20, 50].map(add)),
      h('p', { class: 'muted center' }, 'Saved automatically')),
    h('div', { class: 'tasks' },
      check('task', 'Super Chinese task', 'Tap when it is completed', icon('check')),
      check('block', 'Block completed', 'Adds a crown to this day', solid('crown')))];
}

function summary() {
  const today = dayKey();
  const now = week(weekStart(today));
  const total = [...state.chinese.values()].reduce((t, c) => t + c.words, 0);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const recent = [...state.chinese.values()].sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 14);
  return [
    h('dl', { class: 'tiles' },
      [['In a row', plural(chineseStreak(), 'day')], ['Words this week', fmtNum(now.words)], ['Words in total', fmtNum(total)]]
        .map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
    total > 0 && h('section', null, h('h2', null, 'Words per day, last 2 weeks'),
      barChart(days.map((d, i) => ({ v: state.chinese.get(d)?.words || 0, when: niceDay(d), short: (13 - i) % 4 === 1 ? fmtDay(d, { day: 'numeric', month: 'short' }) : '' })),
        { unit: (v) => plural(v, 'word'), label: 'Words revised per day over the last 2 weeks', color: 'red' })),
    recent.length > 0 && h('section', null, h('h2', null, 'Study days'),
      h('div', { class: 'rows' }, recent.map((c) => h('button', { type: 'button', class: 'row', onclick: () => go('chinese-day', { day: c.day }) },
        h('span', null, niceDay(c.day), h('small', null, taskText(c))), h('b', null, plural(c.words, 'word')))))),
  ];
}

register('chinese', () => {
  const below = h('div', { class: 'page-part' }, summary());
  return page({ title: 'Chinese', root: true, action: iconButton('history', 'Add another day', () => go('chinese-day', { day: addDays(dayKey(), -1) })) },
    h('p', { class: 'sub' }, fmtDay(dayKey(), { weekday: 'long', day: 'numeric', month: 'long' })),
    ...inputs(dayKey(), () => below.replaceChildren(...summary().filter(Boolean))),
    below);
});

register('chinese-day', (params) => {
  const { day } = params;
  const move = (n) => { params.day = addDays(day, n); refresh(); };
  const status = h('p', { class: 'sub center' });
  const show = () => { status.textContent = studied(day) ? 'Counts as a study day' : 'Nothing logged for this day'; };
  show();
  return page({ title: 'Study day' },
    h('div', { class: 'day-nav' },
      iconButton('back', 'Previous day', () => move(-1)),
      h('strong', null, fmtDay(day, { weekday: 'long', day: 'numeric', month: 'short' })),
      day < dayKey() ? iconButton('next', 'Next day', () => move(1)) : h('span', { class: 'bar-gap' })),
    status,
    ...inputs(day, show));
});
