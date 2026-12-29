// A workout in progress: starting it, timing the sets, and finishing.
import { h, page, register, goIn, go, back, replace, button, iconButton, icon, empty, ask, menu, sheet, toast, where, refresh } from './ui.js';
import { state, saveActive, commitActive, saveRoutine, altsOf, uid, clone, dayKey, fmtClock, fmtNum, plural, exercise, records, lastSets, volume, setCount, minutes, iconOf, compareSets, goldWorkout, week, weekStart } from './state.js';
import { itemsEditor, turnDial, cleanItems, kcalField, badge } from './editor.js';
import { visit, maybe, cuantos } from './dog.js';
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
  state.active = {
    id: uid(), name: routine?.name || 'Workout', routineId: routine?.id || null, icon: routine ? iconOf(routine) : undefined, day: dayKey(), start: Date.now(), end: null, notes: '', mark: Date.now(), times: {}, kcal: null, kcalGoal: routine?.kcal ?? null,
    items: clone(routine?.items || []).map((i) => ({ ...i, sets: planned(i) })),
  };
  saveActive();
  goIn('workouts', 'session');
  setTimeout(() => { if (where().name === 'session') maybe('start'); }, 600);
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
    mode: 'live', alts: altsOf(a.routineId), flips: a.flips, onchange: () => { saveActive(); updateCount(); }, clock: setClock(a), oncomplete: (item, name) => cheer(a, item, name), onflip: () => maybe('flip'),
    at: a.at || 0, onmove: (i) => { a.at = i; saveActive(); },
    last: [
      kcalField(a.kcalGoal ? `Cardio calories, goal ${fmtNum(a.kcalGoal)}` : 'Cardio calories', a, saveActive),
      h('label', { class: 'field' }, 'Notes',
        h('textarea', { rows: 2, value: a.notes, maxlength: 1000, oninput: (e) => { a.notes = e.target.value; saveActive(); } })),
      button('Finish workout', finish, 'primary')],
  }));
});

// The dog drops by when an exercise is finished: always if it went better or worse than last time, now and then if not.
const UNITS = { kg: ['kg', 'kg'], km: ['km', 'km'], rep: ['repetición', 'repeticiones'], second: ['segundo'], minute: ['minuto'] };
function cheer(a, item, name) {
  if (a.items.every((i) => i.sets.length && i.sets.every((x) => x.done))) return visit({ mood: 'excited', text: '¡Todas las series hechas! Apunta las calorías y termina.' });
  // The routine holds last time's numbers, for the exercise itself and for its alternative.
  const planned = state.routines.get(a.routineId)?.items.find((i) => i.key === item.key);
  const before = a.flips[item.key]?.on ? altsOf(a.routineId)[item.key]?.sets : lastSets(item.exId).length ? planned?.sets ?? lastSets(item.exId) : null;
  const change = before && compareSets(exercise(item.exId).kind, item.sets, before);
  if (change) return visit({ mood: change.better ? 'excited' : 'sad', text: `${name}: ${cuantos(change.by, ...UNITS[change.unit]).replace('.', ',')} ${change.better ? 'más que la última vez. ¡Genial!' : 'menos que la última vez. ¡Lo recuperaremos!'}` });
  const done = a.items.filter((i) => i.sets.length && i.sets.every((x) => x.done)).length;
  if (a.items.length > 3 && done === Math.ceil(a.items.length / 2) && maybe('halfway')) return;
  maybe('exercise');
}
function finishedLine(w, prs) {
  if (prs.length) return { mood: 'proud', text: prs.length > 1 ? `¡${prs.length} récords nuevos! ¡Qué máquina!` : `¡Nuevo récord! ${exercise(prs[0].exId).name}` };
  if (goldWorkout(w)) return { mood: 'proud', text: '¡Entrenamiento de oro! Todas las series y muchas calorías.' };
  const n = week(weekStart(w.day)).workouts, goal = state.settings.workoutGoal;
  return n >= goal ? { mood: 'excited', text: '¡Objetivo de entrenamientos de la semana cumplido!' } : { mood: 'happy', text: `¡Entrenamiento hecho! Llevas ${n} de ${goal} esta semana.` };
}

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
    for (const key of ['restEnd', 'restTotal', 'mark', 'times']) delete w[key];
    delete w.kcalGoal;
    delete w.at;
    delete w.flips;
    w.end = Date.now();
    w.items = cleanItems(w.items.map((i) => ({ ...i, sets: i.sets.filter((x) => x.done) })));
    const before = state.routines.get(a.routineId);
    const { alternatives, finished, times } = state;
    const originals = originalItems(a);
    const routine = remembered(a, originals);
    const changed = !!routine && JSON.stringify(routine.items.map(planSets)) !== JSON.stringify(before.items.map(planSets));
    if (!(await commitActive(w, routine, rememberedAlts(a), doneCount === sets.length, setTimes(a)))) { // keep it running if saving failed
      state.active = a;
      state.workouts.delete(w.id);
      Object.assign(state, { alternatives, finished, times });
      if (before) state.routines.set(before.id, before);
      return;
    }
    replace('finished', { id: w.id, changed, full: routine && !sameExercises(a, routine) ? clone(originals) : null });
  } finally { finishing = false; }
}

// How long each set takes: from checking the previous set, of any exercise, to checking this one.
// The first set counts from the start of the workout. Nothing runs in between; only the moments of checking are kept.
function setClock(a) {
  // A workout started before the app measured this has no starting point, so it begins now.
  a.mark ??= a.items.some((i) => i.sets.some((x) => x.done)) ? Date.now() : a.start;
  a.times ??= {};
  const of = (item) => (a.times[item.key] ??= {});
  return {
    check(item, i) {
      if (of(item)[i]) return; // checked again after a correction: keep its first time
      const at = Date.now();
      of(item)[i] = { from: a.mark, at };
      a.mark = at;
    },
    uncheck(item, i) { // undoing the latest check puts the clock back to where it was
      const t = of(item)[i];
      if (t?.at !== a.mark) return;
      a.mark = t.from;
      delete of(item)[i];
    },
    running: () => Math.max(0, (Date.now() - a.mark) / 1000), // the set being done now
    forget(item, i) { delete of(item)[i]; },
    seconds(item, i) { const t = of(item)[i]; return t ? Math.max(0, Math.round((t.at - t.from) / 1000)) : null; },
  };
}
function setTimes(a) {
  const clock = setClock(a), all = {};
  for (const item of a.items) {
    item.sets.forEach((x, i) => {
      const sec = x.done ? clock.seconds(item, i) : null;
      if (sec != null) (all[item.exId] ??= []).push([i, sec]);
    });
  }
  return all;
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
  const el = page({ title: 'Workout saved' },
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
  if (!params.greeted) setTimeout(() => { if (el.isConnected) { params.greeted = true; visit(finishedLine(w, prs)); } }, 400);
  return el;
});

// ---------- the bar above the tabs, shown on other screens while a workout is running ----------
export function drawDock() {
  const dock = document.getElementById('dock');
  const a = state.active;
  dock.hidden = !a || where().name === 'session';
  document.body.classList.toggle('docked', !dock.hidden);
  if (dock.hidden) return dock.replaceChildren();
  const open = () => goIn('workouts', 'session');
  dock.replaceChildren(
    h('button', { type: 'button', class: 'dock-main', onclick: open }, h('small', null, a.name), h('b', { class: 'dock-time elapsed' })),
    button('Continue', open, 'primary small'));
  tick();
}

function tick() {
  if (!state.active) return;
  const elapsed = fmtClock((Date.now() - state.active.start) / 1000);
  for (const el of document.querySelectorAll('.elapsed')) el.textContent = elapsed;
  for (const el of document.querySelectorAll('.dial')) turnDial(el, Math.max(0, (Date.now() - state.active.mark) / 1000));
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
