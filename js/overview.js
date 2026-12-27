import { h, page, register, refresh, go, goIn, iconButton, sheet, button, solid } from './ui.js';
import { state, dayKey, addDays, weekStart, week, fmtDay, studied, workoutsDesc, iconOf, taskText,
  chineseStreak, goalWeeks, plural, setCount } from './state.js';
import { DAY_TYPES } from './exercises.js';

let monthsShown = 3;

function dayText(day, workout) {
  const c = state.chinese.get(day);
  const parts = [workout && `${DAY_TYPES[iconOf(workout)] || ''} workout done`.trim(), studied(day) && 'Chinese done', c?.block && 'block completed'].filter(Boolean);
  return `${fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}: ${parts.join(', ') || 'nothing logged'}${c?.words ? `, ${plural(c.words, 'word')}` : ''}`;
}

function openDay(day) {
  const c = state.chinese.get(day);
  const list = workoutsDesc().filter((w) => w.day === day);
  sheet(fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' }), (close) => [
    h('div', { class: 'rows' },
      list.map((w) => h('button', { type: 'button', class: 'row', onclick: () => { close(); goIn('workouts', 'workout', { id: w.id }); } },
        iconOf(w) ? h('span', { class: 'badge' }, solid(iconOf(w))) : h('i', { class: 'key gold' }), h('span', null, w.name, h('small', null, `${plural(w.items.length, 'exercise')}, ${plural(setCount(w), 'set')}`)))),
      !list.length && h('p', { class: 'row static' }, h('i', { class: 'key' }), 'No workout'),
      h('p', { class: 'row static' }, h('i', { class: studied(day) ? 'key red' : 'key' }),
        studied(day)
          ? h('span', null, c.words ? `${plural(c.words, 'word')} revised` : 'No words logged', h('small', null, taskText(c)))
          : 'No Chinese study')),
    button(studied(day) ? 'Edit Chinese for this day' : 'Add Chinese for this day', () => { close(); goIn('chinese', 'chinese-day', { day }); }, 'quiet'),
  ]);
}

const progress = (name, cls, done, goal, note, tab) =>
  h('button', { type: 'button', class: `goal-row ${cls}`, onclick: () => goIn(tab) },
    h('span', { class: 'goal-name' }, name),
    h('span', { class: 'goal-count' }, h('b', null, done), ` of ${goal}`),
    h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: Math.max(goal, done) }, (_, i) => h('i', { class: i < done ? 'on' : '' }))),
    h('small', null, note));

register('overview', () => {
  const today = dayKey();
  const start = weekStart(today);
  const now = week(start);
  const trained = new Map([...workoutsDesc()].reverse().map((w) => [w.day, w])); // latest workout of each day
  const { workoutGoal, chineseGoal } = state.settings;
  const cs = chineseStreak(), gw = goalWeeks();

  const cell = (day) => {
    const w = trained.get(day), c = studied(day);
    const type = w && iconOf(w);
    return h('button', {
      type: 'button', disabled: day > today, onclick: () => openDay(day), 'aria-label': dayText(day, w),
      class: `day${w ? ' w' : ''}${c ? ' c' : ''}${day === today ? ' today' : ''}`,
    }, h('i'), h('i'), type && solid(type), state.chinese.get(day)?.block && solid('crown'));
  };
  // One block per month, newest first. A week belongs to the month of its Monday, so every row has 7 days.
  const block = (first) => {
    const month = first.slice(0, 7);
    const rows = [];
    let monday = weekStart(first);
    if (monday < first) monday = addDays(monday, 7);
    for (; monday.startsWith(month) && monday <= today; monday = addDays(monday, 7)) {
      rows.unshift(h('div', { class: 'week' }, week(monday).days.map(cell)));
    }
    return [h('h2', null, fmtDay(first, { month: 'long', year: month.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })), rows];
  };
  const months = [];
  for (let first = `${start.slice(0, 7)}-01`; months.length < monthsShown; first = `${addDays(first, -1).slice(0, 7)}-01`) months.push(block(first));

  return page({ title: 'Overview', root: true, action: iconButton('gear', 'Settings', () => go('settings')) },
    h('section', { class: 'goals' },
      progress('Workouts', 'gold', now.workouts, workoutGoal,
        gw > 1 ? `Goal reached ${gw} weeks in a row` : now.workouts >= workoutGoal ? 'Goal reached' : 'days this week', 'workouts'),
      progress('Chinese', 'red', now.chinese, chineseGoal,
        cs > 1 ? `${cs} days in a row` : 'days this week', 'chinese')),
    h('section', { class: 'calendar' },
      h('div', { class: 'week head', 'aria-hidden': 'true' }, [...'MTWTFSS'].map((d) => h('span', null, d))),
      months,
      h('div', { class: 'legend' },
        h('span', null, h('i', { class: 'day w' }, h('i'), h('i')), 'Workout'),
        h('span', null, h('i', { class: 'day c' }, h('i'), h('i')), 'Chinese'),
        h('span', null, h('i', { class: 'day w c' }, h('i'), h('i')), 'Both'),
        h('span', null, solid('crown'), 'Block')),
      button('Show earlier months', () => { monthsShown += 3; refresh(); }, 'quiet')));
});
