import { h, page, register, go, goIn, iconButton, sheet, button, solid, wen } from './ui.js';
import { state, dayKey, addDays, weekStart, week, weekDays, workoutsByDay, fmtDay, studied, workoutsDesc, iconOf, taskText, goldWorkout, goldChinese, goldRule, weekLevel, weekRules,
  chineseStreak, goalWeeks, firstWeek, plural, setCount } from './state.js';
import { DAY_TYPES } from './exercises.js';

function dayText(day, workout, gold) {
  const c = state.chinese.get(day);
  const parts = [workout && `${DAY_TYPES[iconOf(workout)] || ''} workout done${gold ? ', gold' : ''}`.trim(), studied(day) && `Chinese done${goldChinese(day) ? ', gold' : ''}`, c?.block && 'block completed'].filter(Boolean);
  return `${fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${parts.join(', ') || 'nothing logged'}${c?.words ? `, ${plural(c.words, 'word')}` : ''}`;
}

function openDay(day) {
  const c = state.chinese.get(day);
  const list = workoutsDesc().filter((w) => w.day === day);
  sheet(fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' }), (close) => [
    h('div', { class: 'rows' },
      list.map((w) => h('button', { type: 'button', class: 'row', onclick: () => { close(); goIn('workouts', 'workout', { id: w.id }); } },
        iconOf(w) ? h('span', { class: `badge ${goldWorkout(w) ? 'full' : 'done'}` }, solid(iconOf(w))) : h('i', { class: `key ${goldWorkout(w) ? 'full' : 'done'}` }), h('span', null, w.name, h('small', null, `${plural(w.items.length, 'exercise')}, ${plural(setCount(w), 'set')}`)))),
      !list.length && h('p', { class: 'row static' }, h('i', { class: 'key' }), 'No workout'),
      h('p', { class: 'row static' }, h('i', { class: `key ${goldChinese(day) ? 'full' : studied(day) ? 'done' : ''}` }),
        studied(day)
          ? h('span', null, c.words ? `${plural(c.words, 'word')} revised` : 'No words logged', h('small', null, taskText(c)))
          : 'No Chinese study')),
    button(studied(day) ? 'Edit Chinese for this day' : 'Add Chinese for this day', () => { close(); goIn('chinese', 'chinese-day', { day }); }, 'quiet'),
  ]);
}

const progress = (name, done, goal, note, tab) =>
  h('button', { type: 'button', class: 'goal-row', onclick: () => goIn(tab) },
    h('span', { class: 'goal-name' }, name),
    h('span', { class: 'goal-count' }, h('b', null, done), ` of ${goal}`),
    h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: Math.max(goal, done) }, (_, i) => h('i', { class: i < done ? 'on' : '' }))),
    h('small', null, note));

register('overview', () => {
  const today = dayKey();
  const start = weekStart(today);
  const now = week(start);
  const trained = new Map([...workoutsDesc()].reverse().map((w) => [w.day, w])); // latest workout of each day
  const golden = new Set(workoutsDesc().filter(goldWorkout).map((w) => w.day));
  const { workoutGoal, chineseGoal } = state.settings;
  const cs = chineseStreak(), gw = goalWeeks();

  const cell = (day, level) => {
    const w = trained.get(day), c = studied(day);
    const type = w && iconOf(w);
    return h('button', {
      type: 'button', disabled: day > today, onclick: () => openDay(day), 'aria-label': `${dayText(day, w, golden.has(day))}${level ? `, ${level} week` : ''}`,
      class: `day${w ? ' w' : ''}${golden.has(day) ? ' w-full' : ''}${c ? ' c' : ''}${goldChinese(day) ? ' c-full' : ''}${day === today ? ' today' : ''}`,
    }, h('i'), h('i'), type && solid(type), c && (state.chinese.get(day).block ? solid('crown') : wen()));
  };
  // First week at the top, next week at the bottom. A week belongs to the month of its Monday, so every row has 7 days.
  const rows = [], byDay = workoutsByDay();
  let month = '', next;
  for (let monday = firstWeek(); monday <= addDays(start, 7); monday = addDays(monday, 7)) {
    if (monday.slice(0, 7) !== month) {
      month = monday.slice(0, 7);
      rows.push(h('h2', null, fmtDay(monday, { month: 'long', year: month.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })));
    }
    const { level } = weekLevel(monday, byDay);
    next = h('div', { class: `week ${level && `week-${level}`}` }, weekDays(monday).map((d) => cell(d, level)));
    rows.push(next);
  }

  const objective = weekLevel(start);
  const el = page({ title: 'Overview', root: true, action: iconButton('gear', 'Settings', () => go('settings')) },
    h('div', { class: 'overview-top' }, h('section', { class: 'goals' },
      progress('Workouts', now.workouts, workoutGoal,
        gw > 1 ? `Goal reached ${gw} weeks in a row` : now.workouts >= workoutGoal ? 'Goal reached' : 'days this week', 'workouts'),
      progress('Chinese', now.chinese, chineseGoal,
        cs > 1 ? `${cs} days in a row` : 'days this week', 'chinese')),
    h('p', { class: 'objective' }, objective.level && h('b', null, objective.level === 'gold' ? 'Gold week! ' : 'Green week! '), objective.next || 'Every objective is done.'),
    h('div', { class: 'week head', 'aria-hidden': 'true' }, [...'MTWTFSS'].map((d) => h('span', null, d)))),
    h('section', { class: 'calendar' },
      rows,
      h('div', { class: 'legend' },
        h('span', null, h('i', { class: 'day w' }, h('i'), h('i')), 'Workout'),
        h('span', null, h('i', { class: 'day c' }, h('i'), h('i')), 'Chinese'),
        h('span', null, h('i', { class: 'day w c w-full c-full' }, h('i'), h('i')), 'Gold'),
        h('span', null, solid('crown'), 'Block')),
      h('p', { class: 'muted center legend-rule' }, goldRule),
      weekRules.map((r) => h('p', { class: 'muted center legend-rule' }, r))));
  // Opens with this week and the next one in view, once there are too many weeks for one screen.
  el.home = () => {
    const free = document.getElementById('tabs').getBoundingClientRect().top - (state.active ? 76 : 0) - 12;
    return Math.max(0, next.getBoundingClientRect().bottom + window.scrollY - free);
  };
  // Only the gold weeks on screen are animated, to save battery.
  const watcher = new IntersectionObserver((list) => { for (const x of list) x.target.classList.toggle('moving', x.isIntersecting); });
  el.querySelectorAll('.week-gold').forEach((x) => watcher.observe(x));
  el.cleanup = () => watcher.disconnect();
  return el;
});
