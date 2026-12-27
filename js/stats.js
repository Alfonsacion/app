import { h, page, register, go, refresh, button, empty, icon, segmented } from './ui.js';
import { state, dayKey, addDays, weekStart, week, fmtDay, niceDay, plural, fmtNum, fmtSet, exercise, history, METRICS, workoutsDesc, volume, fromKey } from './state.js';
import { lineChart, barChart } from './charts.js';
import { GROUPS } from './exercises.js';

const signed = (n, unit) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNum(Math.abs(n), 1)} ${unit}`;
// A lift that has never had a weight logged is charted by reps instead of as 0 kg.
const metricsFor = (ex, past) =>
  (ex.kind === 'weight' && !past.some((x) => x.sets.some((y) => y.w)) ? METRICS.body.slice(0, 2) : METRICS[ex.kind]);
const tiles = (list) => h('dl', { class: 'tiles' }, list.map(([k, v, note]) =>
  h('div', null, h('dt', null, k), h('dd', null, v), note && h('dd', { class: 'tile-note' }, note))));

register('stats', (params) => {
  const all = workoutsDesc();
  if (!all.length) return page({ title: 'Stats' }, empty('Nothing to show yet', 'Finish a workout and your progress for each exercise appears here.'));
  const start = weekStart(dayKey());
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(start, 7 * (i - 11)));
  const short = (d) => fmtDay(d, { day: 'numeric', month: 'short' });
  const thisMonth = all.filter((w) => w.day.startsWith(dayKey().slice(0, 7)));

  const used = [...new Set(all.flatMap((w) => w.items.map((i) => i.exId)))].map(exercise).sort((a, b) => a.name.localeCompare(b.name));
  const list = h('div', { class: 'rows' });
  const draw = () => {
    const q = (params.q || '').trim().toLowerCase();
    const shown = used.filter((e) => (!params.group || e.group === params.group) && e.name.toLowerCase().includes(q));
    list.replaceChildren(...shown.map((e) => {
      const past = history(e.id);
      const m = metricsFor(e, past)[0];
      const now = m.of(past.at(-1).sets), change = now - m.of(past[0].sets);
      return h('button', { type: 'button', class: 'row', onclick: () => go('exercise', { id: e.id }) },
        h('span', null, e.name, h('small', null, past.length > 1 ? `${change ? signed(change, m.unit) : 'Same'} since you started, ${past.length} sessions` : '1 session so far')),
        h('b', null, `${fmtNum(now)} ${m.unit}`), icon('next'));
    }), ...(shown.length ? [] : [h('p', { class: 'muted' }, 'You haven’t trained an exercise that matches.')]));
  };
  draw();
  return page({ title: 'Stats' },
    h('section', null, h('h2', null, 'Progress by exercise'),
      h('div', { class: 'picker-top' },
        h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search exercises', value: params.q || '', autocomplete: 'off', oninput: (e) => { params.q = e.target.value; draw(); } }),
        h('select', { 'aria-label': 'Muscle group', onchange: (e) => { params.group = e.target.value; draw(); } },
          h('option', { value: '' }, 'All muscles'),
          GROUPS.filter((g) => used.some((e) => e.group === g)).map((g) => h('option', { value: g, selected: params.group === g }, g)))),
      list),
    h('section', null, h('h2', null, `Workout days per week, goal ${state.settings.workoutGoal}`),
      barChart(weeks.map((w, i) => ({ v: week(w).workouts, when: `Week of ${short(w)}`, short: (11 - i) % 4 === 1 ? short(w) : '' })),
        { unit: (v) => plural(v, 'day'), label: 'Workout days per week over the last 12 weeks', target: state.settings.workoutGoal })),
    tiles([
      ['Workouts this month', thisMonth.length],
      ['Volume this month', `${fmtNum(thisMonth.reduce((t, w) => t + volume(w), 0), 0)} kg`],
      ['Workouts in total', all.length]]));
});

register('exercise', (params) => {
  const ex = exercise(params.id);
  const all = history(params.id);
  if (!all.length) return page({ title: ex.name }, empty('No history yet', 'Do this exercise in a workout to see your progress.'));
  const metrics = metricsFor(ex, all);
  const m = metrics.find((x) => x.id === params.metric) || metrics[0];
  const range = params.range ?? 0;
  const from = range ? addDays(dayKey(), -range) : '';
  const thisYear = dayKey().slice(0, 4);
  // Two workouts on one day count as one point.
  const days = new Map();
  for (const x of all) if (x.day >= from) days.set(x.day, [...(days.get(x.day) || []), ...x.sets]);
  const points = [...days].map(([day, sets]) => ({
    t: fromKey(day).getTime(), v: m.of(sets),
    when: fmtDay(day, { day: 'numeric', month: 'short', year: day.startsWith(thisYear) ? undefined : 'numeric' }),
  }));
  const best = all.reduce((b, x) => (m.of(x.sets) > m.of(b.sets) ? x : b));
  const set = (patch) => { Object.assign(params, patch); refresh(); };

  return page({ title: ex.name },
    segmented(metrics.map((x) => [x.id, x.name]), m.id, (metric) => set({ metric }), 'What to show'),
    points.length
      ? lineChart(points, { unit: m.unit, label: `${m.name} for ${ex.name}, from ${fmtNum(points[0].v)} to ${fmtNum(points.at(-1).v)} ${m.unit}` })
      : h('p', { class: 'muted center' }, 'No sessions in this period.'),
    segmented([[30, '1 month'], [91, '3 months'], [365, '1 year'], [0, 'All']], range, (r) => set({ range: r }), 'Period'),
    m.help && h('p', { class: 'muted' }, m.help),
    tiles([
      ['Best', `${fmtNum(m.of(best.sets))} ${m.unit}`, niceDay(best.day)],
      ['Change', points.length > 1 ? signed(points.at(-1).v - points[0].v, m.unit) : '–', 'in this period'],
      ['Sessions', all.length, `last: ${niceDay(all.at(-1).day)}`]]),
    h('section', null, h('h2', null, 'Every session'),
      h('div', { class: 'rows' }, [...all].reverse().slice(0, params.more ? undefined : 20).map((x) =>
        h('button', { type: 'button', class: 'row', onclick: () => go('workout', { id: x.workout.id }) },
          h('span', null, niceDay(x.day), h('small', null, x.sets.map((y) => fmtSet(ex.kind, y)).join(', '))),
          h('b', null, `${fmtNum(m.of(x.sets))} ${m.unit}`)))),
      !params.more && all.length > 20 && button('Show all sessions', () => set({ more: true }), 'quiet')));
});
