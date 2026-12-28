// A workout in progress: starting it, the rest timer, and finishing.
import { h, page, register, goIn, go, back, replace, button, iconButton, icon, empty, ask, menu, sheet, toast, where, refresh } from './ui.js';
import { state, saveActive, commitActive, saveRoutine, altsOf, uid, clone, dayKey, fmtClock, fmtNum, plural, exercise, records, lastSets, volume, setCount, minutes, iconOf } from './state.js';
import { itemsEditor, cleanItems, kcalField, badge } from './editor.js';
import { routinesSorted, routineInfo, newRoutine } from './routines.js';

// Sets come from the routine; a weight left blank there is filled in from last time.
function planned(item) {
  const last = lastSets(item.exId);
  return item.sets.map((x, i) => ({ w: x.w ?? (last[i] ?? last.at(-1))?.w ?? null, r: x.r, done: false }));
}

export async function startWorkout(routine) {
  if (state.active) {
    if (await ask({ title: 'A workout is already running', text: `${state.active.name} hasn’t been finished yet.`, yes: 'Go to that workout' })) goIn('workouts', 'session');
    return;
  }
  unlockSound();
  state.active = {
    id: uid(), name: routine?.name || 'Workout', routineId: routine?.id || null, icon: routine ? iconOf(routine) : undefined, day: dayKey(), start: Date.now(), end: null, notes: '', restEnd: null, kcal: null, kcalGoal: routine?.kcal ?? null,
    items: clone(routine?.items || []).map((i) => ({ ...i, sets: planned(i) })),
  };
  saveActive();
  goIn('workouts', 'session');
}

register('start', () => {
  const list = routinesSorted();
  return page({ title: 'Start a workout' },
    list.length
      ? [h('p', { class: 'sub' }, 'Which routine are you doing today?'),
        h('div', { class: 'rows' }, list.map((r) => h('button', { type: 'button', class: 'row', onclick: () => startWorkout(r) }, badge(r),
          h('span', null, r.name, h('small', null, routineInfo(r))), icon('play'))))]
      : empty('No routines yet', 'Create one to have your exercises, weights and reps ready every time.', button('Create a routine', newRoutine, 'primary')),
    button('Start without a routine', () => startWorkout(null), 'quiet'));
});

register('session', () => {
  const a = state.active;
  if (!a) return page({ title: 'Workout' }, empty('No workout running', 'Start one from the Workouts tab.'));
  const count = h('span');
  const updateCount = () => {
    const sets = a.items.flatMap((i) => i.sets);
    count.textContent = `${sets.filter((x) => x.done).length} of ${plural(sets.length, 'set')} done`;
  };
  updateCount();
  a.flips ??= {};
  return page({
    title: a.name,
    action: iconButton('more', 'Workout options', () => menu(a.name, [
      ['Rename', () => rename(a)],
      ['Discard workout', discard, 'bad'],
    ])),
  },
  h('p', { class: 'sub session-sub' }, h('b', { class: 'elapsed' }, fmtClock((Date.now() - a.start) / 1000)), count),
  itemsEditor(a.items, {
    mode: 'live', alts: altsOf(a.routineId), flips: a.flips, onchange: () => { saveActive(); updateCount(); }, ondone: startRest,
    at: a.at || 0, onmove: (i) => { a.at = i; saveActive(); },
    last: [
      kcalField(a.kcalGoal ? `Cardio calories, goal ${fmtNum(a.kcalGoal)}` : 'Cardio calories', a, saveActive),
      h('label', { class: 'field' }, 'Notes',
        h('textarea', { rows: 2, value: a.notes, maxlength: 1000, oninput: (e) => { a.notes = e.target.value; saveActive(); } })),
      button('Finish workout', finish, 'primary')],
  }));
});

const rename = (a) => sheet('Rename workout', (close) => {
  const input = h('input', { type: 'text', value: a.name, maxlength: 40, 'aria-label': 'Workout name', autocomplete: 'off' });
  return [input, button('Save name', () => { a.name = input.value.trim() || a.name; saveActive(); close(); refresh(); }, 'primary')];
});

async function discard() {
  if (!(await ask({ title: 'Discard this workout?', text: 'The sets you ticked and the notes you changed won’t be saved.', yes: 'Discard workout', no: 'Keep going', danger: true }))) return;
  state.active = null;
  saveActive();
  back({ force: true });
}

let finishing = false;
async function finish() {
  if (finishing) return;
  finishing = true;
  try {
    const a = state.active;
    const sets = a.items.flatMap((i) => i.sets);
    const doneCount = sets.filter((x) => x.done && x.r).length;
    if (!doneCount && !a.kcal) return toast('Tick a set or add your cardio calories first');
    const left = sets.length - doneCount;
    if (left && !(await ask({ title: 'Finish workout?', text: `${plural(left, 'set')} not ticked. Only ticked sets are saved.`, yes: 'Finish workout', no: 'Keep going' }))) return;
    const w = clone(a);
    delete w.restEnd;
    delete w.restTotal;
    delete w.kcalGoal;
    delete w.at;
    delete w.flips;
    w.end = Date.now();
    w.items = cleanItems(w.items.map((i) => ({ ...i, sets: i.sets.filter((x) => x.done) })));
    const before = state.routines.get(a.routineId);
    const { alternatives, finished } = state;
    const originals = originalItems(a);
    const routine = remembered(a, originals);
    const changed = !!routine && JSON.stringify(routine.items.map(planSets)) !== JSON.stringify(before.items.map(planSets));
    if (!(await commitActive(w, routine, rememberedAlts(a), doneCount === sets.length))) { // keep it running if saving failed
      state.active = a;
      state.workouts.delete(w.id);
      Object.assign(state, { alternatives, finished });
      if (before) state.routines.set(before.id, before);
      return;
    }
    replace('finished', { id: w.id, changed, full: routine && !sameExercises(a, routine) ? clone(originals) : null });
  } finally { finishing = false; }
}

// The routine as it should be next time: this workout's weights, reps and sets, exercise by exercise.
// Sets that weren't ticked stay in the plan, so a short day doesn't shrink the routine.
const planSets = (item) => item.sets.map((x) => ({ w: x.w, r: x.r }));
function remembered(a, items) {
  const r = state.routines.get(a.routineId);
  if (!r) return null;
  const next = clone(r);
  for (const item of next.items) {
    const now = items.find((i) => i.key === item.key && i.exId === item.exId);
    if (now) Object.assign(item, { sets: planSets(now), rest: now.rest ?? null, note: now.note || '' });
  }
  return next;
}
// The items without their alternatives: a flipped exercise goes back to its own weights, reps and note.
function originalItems(a) {
  const plan = state.routines.get(a.routineId)?.items || [];
  return a.items.map((item) => {
    const f = a.flips?.[item.key];
    if (!f) return item;
    const { sets, note } = f.on ? f : item;
    const planned = plan.find((i) => i.key === item.key)?.sets || [];
    return { ...item, note, sets: sets.map((x, i) => (f.byAlt.includes(i) ? planned[i] ?? { w: null, r: x.r } : x)) };
  });
}
// Alternatives remember their own weights, reps and note for the next time they are used.
function rememberedAlts(a) {
  const alts = clone(altsOf(a.routineId));
  for (const item of a.items) {
    const f = a.flips?.[item.key], alt = alts[item.key];
    if (!f?.on || alt?.exId !== f.exId) continue;
    alt.note = item.note || '';
    const own = (i) => !f.sets[i]?.done; // the others were done with the original before flipping
    if (item.sets.some((x, i) => x.done && own(i))) {
      alt.sets = item.sets.map((x, i) => (own(i) ? { w: x.w, r: x.r } : alt.sets?.[i] ?? { w: null, r: x.r }));
    }
  }
  return alts;
}
const sameExercises = (a, r) => a.items.map((i) => i.key).join() === r.items.map((i) => i.key).join();

register('finished', (params) => {
  const { id, changed, full } = params;
  const w = state.workouts.get(id);
  if (!w) return page({ title: 'Workout' }, empty('Workout deleted', 'This workout no longer exists.'));
  const prs = records(w);
  const routine = state.routines.get(w.routineId);
  const update = routine && full && h('section', { class: 'note' },
    h('p', null, `You changed which exercises are in ${routine.name}. Keep these exercises for next time?`),
    button('Update exercises', () => {
      saveRoutine({ ...routine, items: full.map((i) => ({ key: i.key, exId: i.exId, rest: i.rest ?? null, note: i.note || '', sets: planSets(i) })) });
      params.full = null;
      update.replaceChildren(h('p', null, `${routine.name} updated.`));
    }, 'quiet'));
  return page({ title: 'Workout saved' },
    h('dl', { class: 'tiles' }, [['Time', `${minutes(w)} min`], ['Sets', setCount(w)], ['Volume', `${fmtNum(volume(w), 0)} kg`]]
      .map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
    w.kcal && h('p', null, `${fmtNum(w.kcal)} kcal of cardio`),
    prs.length > 0 && h('section', null, h('h2', null, plural(prs.length, 'new record')),
      h('div', { class: 'rows' }, prs.map((p) => h('p', { class: 'row static' }, icon('trophy'),
        h('span', null, exercise(p.exId).name, h('small', null, `${p.metric.name}, was ${fmtNum(p.best)} ${p.metric.unit}`)),
        h('b', null, `${fmtNum(p.value)} ${p.metric.unit}`))))),
    routine && changed && h('p', { class: 'muted' }, `${routine.name} will start from today’s numbers next time.`),
    update,
    h('div', { class: 'stack' },
      button('Done', async () => { await back({ force: true }); goIn('overview'); }, 'primary'),
      button('See workout', () => go('workout', { id }), 'quiet')));
});

// ---------- rest timer and the bar above the tabs ----------
let audio;
function unlockSound() { // iOS only allows sound that was set up by a tap
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // mix with music instead of pausing it
    audio ??= new AudioContext();
    audio.resume();
  } catch { audio = null; }
}
function beep() {
  if (!audio || !state.settings.sound) return;
  [0, 0.25, 0.5].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    const at = audio.currentTime + t;
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.3, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    o.connect(g).connect(audio.destination);
    o.start(at);
    o.stop(at + 0.2);
  });
}

function startRest(seconds) {
  if (!seconds) return;
  if (state.settings.sound) unlockSound();
  Object.assign(state.active, { restEnd: Date.now() + seconds * 1000, restTotal: seconds });
  saveActive();
  drawDock();
}
function shiftRest(sec) {
  const a = state.active;
  if (!a?.restEnd) return;
  a.restEnd = Math.max(Date.now(), a.restEnd + sec * 1000);
  a.restTotal = Math.max(a.restTotal + sec, 1);
  saveActive();
  tick();
}
function stopRest() {
  if (state.active) { state.active.restEnd = null; saveActive(); }
  drawDock();
}

let ui = {};
export function drawDock() {
  const dock = document.getElementById('dock');
  const a = state.active;
  const inSession = where().name === 'session';
  const resting = !!a?.restEnd;
  ui = {};
  dock.hidden = !a || (inSession && !resting);
  document.body.classList.toggle('docked', !dock.hidden);
  if (dock.hidden) return dock.replaceChildren();
  const open = () => goIn('workouts', 'session');
  ui.time = h('b', { class: 'dock-time' });
  if (resting) ui.fill = h('i', { class: 'dock-fill' });
  dock.replaceChildren(...[
    ui.fill,
    inSession
      ? h('span', { class: 'dock-main' }, h('small', null, 'Rest'), ui.time)
      : h('button', { type: 'button', class: 'dock-main', onclick: open }, h('small', null, resting ? `Rest, ${a.name}` : a.name), ui.time),
    ...(resting
      ? [h('button', { type: 'button', class: 'chip', 'aria-label': '15 seconds less', onclick: () => shiftRest(-15) }, '−15'),
        h('button', { type: 'button', class: 'chip', 'aria-label': '15 seconds more', onclick: () => shiftRest(15) }, '+15'),
        h('button', { type: 'button', class: 'chip', onclick: stopRest }, 'Skip')]
      : [button('Continue', open, 'primary small')]),
  ].filter(Boolean));
  tick();
}

function tick() {
  const a = state.active;
  if (!a) return;
  const elapsed = fmtClock((Date.now() - a.start) / 1000);
  for (const el of document.querySelectorAll('.elapsed')) el.textContent = elapsed;
  if (a.restEnd) {
    const left = (a.restEnd - Date.now()) / 1000;
    if (left <= 0) {
      if (left > -3) { beep(); toast('Rest is over, next set'); } // stay quiet if the app was asleep when it ended
      return stopRest();
    }
    if (ui.time) ui.time.textContent = fmtClock(Math.ceil(left));
    ui.fill?.style.setProperty('transform', `scaleX(${Math.min(1, left / a.restTotal)})`);
  } else if (ui.time) ui.time.textContent = elapsed;
}

let lock = null;
export async function keepAwake() {
  const want = !!state.active && state.settings.awake && document.visibilityState === 'visible';
  try {
    if (want && !lock) {
      lock = await navigator.wakeLock?.request('screen');
      lock?.addEventListener('release', () => { lock = null; });
    } else if (!want && lock) await lock.release();
  } catch { lock = null; } // refused, e.g. in Low Power Mode
}
export function startClock() {
  setInterval(tick, 500);
  document.addEventListener('visibilitychange', () => { keepAwake(); tick(); });
}
