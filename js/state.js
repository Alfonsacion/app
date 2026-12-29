// In-memory copy of the phone's database, plus everything calculated from it.
import * as db from './db.js';
import { BUILT_IN, KINDS } from './exercises.js';

const DEFAULTS = { workoutGoal: 3, chineseGoal: 5, awake: true };
export const state = {
  exercises: new Map(), routines: new Map(), workouts: new Map(), chinese: new Map(),
  settings: { ...DEFAULTS }, active: null,
  times: {}, // workout id → exercise id → [[set index, seconds]]
  dogSeen: '', // the last comment on the overview that was tapped away, with its day
  finished: {}, // workout id → whether every set was ticked (a workout itself only keeps the ticked ones)
  alternatives: {}, // routine id → item key → { exId, sets, note }: what to do when the exercise itself isn't possible
};

let onError = () => {};
export const onSaveError = (fn) => { onError = fn; };
export const uid = () => crypto.randomUUID();
export const clone = (x) => structuredClone(x);

function persist(ops) {
  return db.write(ops).then(() => true, (err) => { console.error(err); onError(); return false; });
}

// ---------- dates (always the phone's local day) ----------
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const weekStart = (k) => addDays(k, -((fromKey(k).getDay() + 6) % 7)); // Monday
export const fmtDay = (k, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => fromKey(k).toLocaleDateString('en-GB', opts);
export function niceDay(k) {
  if (k === dayKey()) return 'Today';
  if (k === addDays(dayKey(), -1)) return 'Yesterday';
  return fmtDay(k, k.slice(0, 4) === dayKey().slice(0, 4) ? undefined : { day: 'numeric', month: 'short', year: 'numeric' });
}

// ---------- numbers ----------
// Accepts "62,5" as well as "62.5": the Spanish iPhone keypad types a comma.
export function parseNum(text, { int = false, max = 9999 } = {}) {
  const t = String(text).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(max, int ? Math.round(n) : Math.round(n * 100) / 100);
}
export const fmtNum = (n, digits = 2) => (n ?? 0).toLocaleString('en-GB', { maximumFractionDigits: digits });
export const plural = (n, one, many = one + 's') => `${fmtNum(n)} ${n === 1 ? one : many}`;
export const fmtClock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  return (h ? `${h}:${pad(Math.floor(s / 60) % 60)}` : `${Math.floor(s / 60)}`) + `:${pad(s % 60)}`;
};

// ---------- loading ----------
export async function load() {
  const all = await db.readAll();
  state.exercises = new Map([...BUILT_IN, ...all.exercises].map((e) => [e.id, e]));
  state.routines = new Map(all.routines.map((r) => [r.id, r]));
  state.workouts = new Map(all.workouts.map((w) => [w.id, w]));
  state.chinese = new Map(all.chinese.map((c) => [c.day, c]));
  const kv = Object.fromEntries(all.settings.map((s) => [s.key, s.value]));
  state.settings = { ...DEFAULTS, ...kv.prefs };
  state.active = kv.active ?? null;
  state.alternatives = kv.alternatives ?? {};
  state.finished = kv.finished ?? {};
  state.times = kv.times ?? {};
  state.dogSeen = kv.dogSeen ?? '';
  if (!kv.migrated) await migrate();
}

// The first version of the app kept a flat list in localStorage. Bring it across once.
async function migrate() {
  let old = [];
  try { old = JSON.parse(localStorage.getItem('gym-log-v1')) || []; } catch { /* nothing usable */ }
  const ops = [];
  const byDay = new Map();
  for (const e of [...old].reverse()) {
    if (!e?.exercise || !e.at) continue;
    let ex = [...state.exercises.values()].find((x) => x.name.toLowerCase() === e.exercise.trim().toLowerCase());
    if (!ex) {
      ex = { id: uid(), name: e.exercise.trim(), group: 'Other', kind: 'weight', custom: true };
      state.exercises.set(ex.id, ex);
      ops.push(['put', 'exercises', ex]);
    }
    const day = dayKey(new Date(e.at));
    if (!byDay.has(day)) byDay.set(day, { id: uid(), name: 'Workout', routineId: null, day, start: e.at, end: null, notes: '', items: [] });
    byDay.get(day).items.push({
      exId: ex.id, rest: null,
      sets: Array.from({ length: Math.min(e.sets || 1, 50) }, () => ({ w: e.weight ?? null, r: e.reps, done: true })),
    });
  }
  for (const w of byDay.values()) {
    state.workouts.set(w.id, w);
    ops.push(['put', 'workouts', w]);
  }
  ops.push(['put', 'settings', { key: 'migrated', value: true }]);
  await db.write(ops);
}

// ---------- saving ----------
const saver = (store) => (item) => { state[store].set(item.id, item); return persist([['put', store, item]]); };
const remover = (store) => (id) => { state[store].delete(id); return persist([['delete', store, id]]); };
// Alternatives are kept beside the routines, as one entry in settings, so the routines themselves stay as they were.
export const altsOf = (routineId) => state.alternatives[routineId] || {};
const routineOps = (r, alts) => {
  const keep = Object.fromEntries(Object.entries(alts).filter(([key]) => r.items.some((i) => i.key === key)));
  state.alternatives = { ...state.alternatives, [r.id]: keep };
  state.routines.set(r.id, r);
  return [['put', 'routines', r], ['put', 'settings', { key: 'alternatives', value: state.alternatives }]];
};
export const saveRoutine = (r, alts = altsOf(r.id)) => persist(routineOps(r, alts));
export function deleteRoutine(id) {
  const { [id]: _, ...others } = state.alternatives;
  state.alternatives = others;
  state.routines.delete(id);
  return persist([['delete', 'routines', id], ['put', 'settings', { key: 'alternatives', value: others }]]);
}
export const saveWorkout = saver('workouts');
export const deleteWorkout = remover('workouts');
export const saveExercise = saver('exercises');
export const deleteExercise = remover('exercises');
export const savePrefs = (patch) => {
  Object.assign(state.settings, patch);
  return persist([['put', 'settings', { key: 'prefs', value: state.settings }]]);
};
export const saveDogSeen = (value) => { state.dogSeen = value; return persist([['put', 'settings', { key: 'dogSeen', value }]]); };
export const saveActive = () => persist([state.active
  ? ['put', 'settings', { key: 'active', value: state.active }]
  : ['delete', 'settings', 'active']]);
export function saveChinese(day, patch) {
  const entry = { day, words: 0, task: false, block: false, ...state.chinese.get(day), ...patch };
  if (!entry.words && !entry.task && !entry.block) {
    state.chinese.delete(day);
    return persist([['delete', 'chinese', day]]);
  }
  state.chinese.set(day, entry);
  return persist([['put', 'chinese', entry]]);
}
// Stores the finished workout, updates its routine and clears the running one in a single step, so neither can be lost.
export function commitActive(workout, routine, alts, everySet, times) {
  state.times = { ...state.times, [workout.id]: times };
  state.finished = { ...state.finished, [workout.id]: everySet };
  state.workouts.set(workout.id, workout);
  state.active = null;
  return persist([['put', 'workouts', workout], ['delete', 'settings', 'active'],
    ['put', 'settings', { key: 'finished', value: state.finished }],
    ['put', 'settings', { key: 'times', value: state.times }], ...(routine ? routineOps(routine, alts) : [])]);
}
export async function eraseAll() {
  await db.clearAll();
  localStorage.removeItem('gym-log-v1');
}

// ---------- calculated ----------
export const exercise = (id) => state.exercises.get(id) || { id, name: 'Deleted exercise', group: '', kind: 'weight' };
export const workoutsDesc = () => [...state.workouts.values()].sort((a, b) => b.start - a.start);
export const studied = (day) => { const c = state.chinese.get(day); return !!c && (c.words > 0 || c.task || !!c.block); };
// Gold days: a workout with every set done and more than 600 kcal, or more than 100 words plus the Super Chinese task.
const GOLD_KCAL = 600, GOLD_WORDS = 100;
const matchesRoutine = (w) => {
  const r = state.routines.get(w.routineId);
  const sets = (x, exId) => sum(x.items.filter((i) => i.exId === exId), (i) => i.sets.length);
  return !!r && r.items.every((i) => sets(w, i.exId) >= sets(r, i.exId));
};
// Workouts from before this was recorded are compared with their routine; without a routine, what was logged is all there was.
const everySetDone = (w) => w.items.length > 0 && (state.finished[w.id] ?? (!w.routineId || matchesRoutine(w)));
export const goldWorkout = (w) => w.kcal > GOLD_KCAL && everySetDone(w);
export const goldChinese = (day) => { const c = state.chinese.get(day); return !!c && c.words > GOLD_WORDS && c.task; };
// Adding the missing sets to a past workout completes it.
export function saveEditedWorkout(w) {
  if (state.finished[w.id] === false && matchesRoutine(w)) {
    state.finished = { ...state.finished, [w.id]: true };
    persist([['put', 'settings', { key: 'finished', value: state.finished }]]);
  }
  return saveWorkout(w);
}

export const taskText = (c) => [c?.task && 'Super Chinese task', c?.block && 'Block completed'].filter(Boolean).join(', ') || 'Task not done';
// The icon the user chose ('' means none). Without a choice, the muscle group with most exercises decides.
const TYPE_OF_GROUP = { Chest: 'chest', Back: 'back', Shoulders: 'shoulders', Legs: 'legs', Core: 'core' };
export function iconOf(x) {
  const chosen = x.icon ?? state.routines.get(x.routineId)?.icon;
  if (chosen != null) return chosen;
  const count = {};
  for (const i of x.items) {
    const type = TYPE_OF_GROUP[exercise(i.exId).group];
    if (type) count[type] = (count[type] || 0) + 1;
  }
  return Object.keys(count).reduce((best, k) => (count[k] > (count[best] || 0) ? k : best), '');
}
// Monday of the first week with anything logged; the overview starts there.
export const firstWeek = () => weekStart([dayKey(), ...workoutDays(), ...state.chinese.keys()].reduce((a, b) => (b < a ? b : a)));
export const workoutDays = () => new Set([...state.workouts.values()].map((w) => w.day));

export const exerciseUsed = (id) =>
  [...state.workouts.values(), ...state.routines.values(), state.active].some((x) => x?.items.some((i) => i.exId === id))
  || Object.values(state.alternatives).some((alts) => Object.values(alts).some((x) => x.exId === id));

// Past sessions of one exercise, oldest first.
export function history(exId, exceptId) {
  return workoutsDesc().reverse().filter((w) => w.id !== exceptId).flatMap((w) => {
    const sets = w.items.filter((i) => i.exId === exId).flatMap((i) => i.sets);
    return sets.length ? [{ workout: w, day: w.day, sets }] : [];
  });
}
export const lastSets = (exId, before = Infinity, exceptId) =>
  history(exId, exceptId).filter((h) => h.workout.start < before).at(-1)?.sets ?? [];

// Average seconds for each set of an exercise, over the workouts still in the history.
export function averageTimes(exId) {
  const all = [];
  for (const [id, byExercise] of Object.entries(state.times)) {
    if (state.workouts.has(id)) for (const [i, sec] of byExercise[exId] || []) (all[i] ??= []).push(sec);
  }
  return Array.from(all, (x) => x && Math.round(x.reduce((a, b) => a + b, 0) / x.length));
}
// What was written under this exercise the last time it was done.
export const lastNote = (exId) => workoutsDesc().flatMap((w) => w.items).find((i) => i.exId === exId)?.note || '';

export function fmtSet(kind, s) {
  const k = KINDS[kind];
  if (kind === 'weight') return s.w ? `${fmtNum(s.w)} kg × ${s.r}` : plural(s.r, 'rep');
  if (kind === 'cardio') return [s.w && `${fmtNum(s.w)} km`, s.r && `${fmtNum(s.r)} min`].filter(Boolean).join(' in ') || '0 min';
  const base = kind === 'time' ? `${s.r} sec` : plural(s.r, 'rep');
  return s.w ? `${base} ${k.w.replace('kg', '')}${fmtNum(s.w)} kg` : base;
}

const max = (sets, f) => Math.max(0, ...sets.map(f));
const sum = (sets, f) => sets.reduce((t, s) => t + f(s), 0);
const oneRm = (s) => (s.r <= 0 ? 0 : s.r === 1 ? s.w || 0 : (s.w || 0) * (1 + s.r / 30)); // Epley

// What can be charted for each kind of exercise. The first one is the default.
export const METRICS = {
  weight: [
    { id: 'top', name: 'Heaviest set', unit: 'kg', of: (s) => max(s, (x) => x.w || 0) },
    { id: 'rm', name: 'Estimated 1RM', unit: 'kg', of: (s) => Math.round(max(s, oneRm) * 10) / 10, help: 'Your estimated one-rep max: the most you could probably lift once, worked out from weight and reps.' },
    { id: 'vol', name: 'Volume', unit: 'kg', of: (s) => sum(s, (x) => (x.w || 0) * x.r), help: 'Weight × reps, added up over every set.' },
  ],
  body: [
    { id: 'reps', name: 'Best set', unit: 'reps', of: (s) => max(s, (x) => x.r) },
    { id: 'total', name: 'Total reps', unit: 'reps', of: (s) => sum(s, (x) => x.r) },
    { id: 'added', name: 'Added weight', unit: 'kg', of: (s) => max(s, (x) => x.w || 0) },
  ],
  time: [
    { id: 'hold', name: 'Longest hold', unit: 'sec', of: (s) => max(s, (x) => x.r) },
    { id: 'total', name: 'Total time', unit: 'sec', of: (s) => sum(s, (x) => x.r) },
  ],
  cardio: [
    { id: 'min', name: 'Minutes', unit: 'min', of: (s) => sum(s, (x) => x.r) },
    { id: 'km', name: 'Distance', unit: 'km', of: (s) => sum(s, (x) => x.w || 0) },
  ],
};

// How today's sets compare with an earlier version of them: heaviest weight first, then reps (or time, or distance).
export function compareSets(kind, sets, before) {
  const say = (d, unit) => ({ better: d > 0, text: `${unit === 'kg' || unit === 'km' ? `${fmtNum(Math.abs(d))} ${unit}` : plural(Math.abs(d), unit)} ${d > 0 ? 'more' : 'less'} than last time` });
  const d = (f) => Math.round((f(sets) - f(before)) * 100) / 100;
  const top = d((x) => max(x, (y) => y.w || 0)), reps = d((x) => sum(x, (y) => y.r || 0)), far = d((x) => sum(x, (y) => y.w || 0));
  if (kind === 'cardio') return reps ? say(reps, 'minute') : far ? say(far, 'km') : null;
  if (top) return say(top, 'kg');
  return reps ? say(reps, kind === 'time' ? 'second' : 'rep') : null;
}
export const volume = (w) => sum(w.items.filter((i) => exercise(i.exId).kind === 'weight').flatMap((i) => i.sets), (s) => (s.w || 0) * s.r);
export const setCount = (w) => sum(w.items, (i) => i.sets.length);
export const minutes = (w) => (w.end ? Math.max(1, Math.round((w.end - w.start) / 60000)) : null);

// Personal records: beats every earlier session. A first-ever session is a baseline, not a record.
export function records(w) {
  return [...new Set(w.items.map((i) => i.exId))].flatMap((exId) => {
    const past = history(exId, w.id).filter((h) => h.workout.start < w.start);
    if (!past.length) return [];
    const now = w.items.filter((i) => i.exId === exId).flatMap((i) => i.sets);
    const kind = exercise(exId).kind;
    return METRICS[kind].filter((m) => m.id !== 'vol' && m.id !== 'total').flatMap((m) => {
      const v = m.of(now);
      const best = Math.max(...past.map((h) => m.of(h.sets)));
      return v > best && best > 0 ? [{ exId, metric: m, value: v, best }] : [];
    }).slice(0, 1);
  });
}

export function chineseStreak() {
  let day = dayKey();
  if (!studied(day)) day = addDays(day, -1); // today still counts as open
  let n = 0;
  while (studied(day)) { n++; day = addDays(day, -1); }
  return n;
}
export const weekDays = (start) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
export function week(start) {
  const wd = workoutDays();
  const days = weekDays(start);
  return {
    days,
    workouts: days.filter((d) => wd.has(d)).length,
    chinese: days.filter(studied).length,
    words: sum(days, (d) => state.chinese.get(d)?.words || 0),
  };
}
// Weekly objectives. A week that reaches them is coloured in full, days off included.
const OBJECTIVES = {
  green: { workouts: 4, words: 500, modules: 1 },
  gold: { workouts: 4, types: 4, kcal: 2500, words: 700, modules: 3 },
};
export function workoutsByDay() {
  const map = new Map();
  for (const w of state.workouts.values()) map.set(w.day, [...(map.get(w.day) || []), w]);
  return map;
}
export function weekLevel(start, byDay = workoutsByDay()) {
  const days = weekDays(start);
  const words = sum(days, (d) => state.chinese.get(d)?.words || 0);
  const list = days.flatMap((d) => byDay.get(d) || []);
  const total = {
    workouts: list.length, words,
    types: new Set(list.map(iconOf).filter(Boolean)).size,
    kcal: sum(list, (w) => w.kcal || 0),
    modules: days.filter((d) => state.chinese.get(d)?.block).length,
  };
  const reached = (goals) => Object.entries(goals).every(([k, n]) => total[k] >= n);
  return reached(OBJECTIVES.gold) ? 'gold' : reached(OBJECTIVES.green) ? 'green' : '';
}
export function goalWeeks() { // weeks in a row that reached the workout goal
  let start = weekStart(dayKey());
  if (week(start).workouts < state.settings.workoutGoal) start = addDays(start, -7);
  let n = 0;
  while (week(start).workouts >= state.settings.workoutGoal) { n++; start = addDays(start, -7); }
  return n;
}
