import { h, page, register, go, goIn, iconButton, sheet, button, solid, wen } from './ui.js';
import { state, dayKey, fromKey, addDays, weekStart, week, weekDays, workoutsByDay, fmtDay, studied, workoutsDesc, iconOf, taskText, goldWorkout, goldChinese, weekLevel,
  chineseStreak, goalWeeks, firstWeek, plural, setCount } from './state.js';
import { says } from './dog.js';
import { DAY_TYPES } from './exercises.js';

const WEEKS_AHEAD = 6;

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

const progress = (name, done, goal, tab) =>
  h('button', { type: 'button', class: 'goal-row', onclick: () => goIn(tab) },
    h('span', { class: 'goal-name' }, name),
    h('span', { class: 'goal-count' }, h('b', null, done), ` of ${goal} days`),
    h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: Math.max(goal, done) }, (_, i) => h('i', { class: i < done ? 'on' : '' }))));

// What the dog has to say about the week, most important first. Tapping it goes through the list.
function dogLines(now, trained) {
  const today = dayKey(), hour = new Date().getHours();
  const { workoutGoal, chineseGoal } = state.settings;
  const level = weekLevel(weekStart(today));
  const gym = trained.has(today), chinese = studied(today);
  const toGym = workoutGoal - now.workouts, toStudy = chineseGoal - now.chinese;
  const streak = chineseStreak(), weeks = goalWeeks();
  const last = [...trained.keys(), ...[...state.chinese.keys()].filter(studied)].reduce((a, b) => (b > a ? b : a), '');
  const away = last ? Math.round((fromKey(today) - fromKey(last)) / 86400000) : 0;
  return [
    level === 'gold' && ['proud', 'A gold week! I’m so proud of you.'],
    level === 'green' && ['excited', 'A green week! Shall we go for gold?'],
    toGym <= 0 && toStudy <= 0 && ['excited', 'Both goals reached this week!'],
    gym && chinese && ['loving', 'Gym and Chinese today. I love it!'],
    gym && toGym > 0 && ['happy', `Good workout! ${toGym} more to reach your goal.`],
    chinese && toStudy > 0 && ['happy', `Good studying! ${plural(toStudy, 'more day', 'more days')} to reach your goal.`],
    away > 2 && ['sad', `${away} days without you. I miss our workouts!`],
    !gym && !chinese && (hour >= 23 || hour < 6) && ['sleepy', 'It’s late. Tomorrow we go again.'],
    toGym <= 0 && ['happy', weeks > 1 ? `Workout goal reached ${weeks} weeks in a row!` : 'Workout goal reached this week!'],
    toStudy <= 0 && ['happy', 'Chinese goal reached this week!'],
    streak > 1 && ['content', `${streak} days of Chinese in a row.`],
    !now.workouts && !now.chinese && ['curious', 'A new week! What do we do first?'],
    !gym && toGym > 0 && ['standby', `${plural(toGym, 'workout')} to go this week. Ready when you are.`],
    !chinese && toStudy > 0 && ['curious', `${plural(toStudy, 'day')} of Chinese to go. Some words today?`],
    ['loving', 'Woof!'],
  ].filter(Boolean).map(([mood, text]) => ({ mood, text }));
}
function dogRow(lines) {
  let at = 0;
  const row = h('button', { type: 'button', class: 'dog-row', onclick: () => { at = (at + 1) % lines.length; row.replaceChildren(...says(lines[at])); } }, says(lines[0]));
  return row;
}

register('overview', () => {
  const today = dayKey();
  const start = weekStart(today);
  const now = week(start);
  const trained = new Map([...workoutsDesc()].reverse().map((w) => [w.day, w])); // latest workout of each day
  const golden = new Set(workoutsDesc().filter(goldWorkout).map((w) => w.day));
  const { workoutGoal, chineseGoal } = state.settings;

  const cell = (day, level) => {
    const w = trained.get(day), c = studied(day);
    const type = w && iconOf(w);
    return h('button', {
      type: 'button', disabled: day > today, onclick: () => openDay(day), 'aria-label': `${dayText(day, w, golden.has(day))}${level ? `, ${level} week` : ''}`,
      class: `day${w ? ' w' : ''}${golden.has(day) ? ' w-full' : ''}${c ? ' c' : ''}${goldChinese(day) ? ' c-full' : ''}${day === today ? ' today' : ''}`,
    }, h('i'), h('i'), type && solid(type), c && (state.chinese.get(day).block ? solid('crown') : wen()));
  };
  // First week at the top, the coming weeks at the bottom. A week belongs to the month of its Monday, so every row has 7 days.
  const rows = [], byDay = workoutsByDay();
  let month = '', last, thisWeek;
  for (let monday = firstWeek(); monday <= addDays(start, 7 * WEEKS_AHEAD); monday = addDays(monday, 7)) {
    if (monday.slice(0, 7) !== month) {
      month = monday.slice(0, 7);
      rows.push(h('h2', null, fmtDay(monday, { month: 'long', year: month.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' })));
    }
    const level = weekLevel(monday, byDay);
    last = h('div', { class: `week ${level && `week-${level}`}` }, weekDays(monday).map((d) => cell(d, level)));
    if (monday === start) thisWeek = last;
    rows.push(last);
  }

  const el = page({ title: 'Overview', root: true, action: iconButton('gear', 'Settings', () => go('settings')) },
    h('div', { class: 'overview-top' }, h('section', { class: 'goals' },
      progress('Workouts', now.workouts, workoutGoal, 'workouts'),
      progress('Chinese', now.chinese, chineseGoal, 'chinese')),
    dogRow(dogLines(now, trained)),
    h('div', { class: 'week head', 'aria-hidden': 'true' }, [...'MTWTFSS'].map((d) => h('span', null, d)))),
    h('section', { class: 'calendar' }, rows));
  // Opens with this week and the coming ones in view. If they don't all fit, this week goes first.
  el.home = () => {
    const y = window.scrollY;
    const free = document.getElementById('tabs').getBoundingClientRect().top - (state.active ? 76 : 0) - 12;
    const head = el.querySelector('.overview-top').offsetHeight + el.querySelector('.bar').offsetHeight;
    return Math.max(0, Math.min(last.getBoundingClientRect().bottom + y - free, thisWeek.getBoundingClientRect().top + y - head - 60));
  };
  // Only the gold weeks on screen are animated, to save battery.
  const watcher = new IntersectionObserver((list) => { for (const x of list) x.target.classList.toggle('moving', x.isIntersecting); });
  el.querySelectorAll('.week-gold').forEach((x) => watcher.observe(x));
  el.cleanup = () => watcher.disconnect();
  return el;
});
