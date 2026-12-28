import { h, page, register, go, back, button, iconButton, icon, empty, ask, menu, toast, refresh } from './ui.js';
import { state, workoutsDesc, niceDay, fmtDay, dayKey, fromKey, plural, setCount, minutes, volume, fmtNum, fmtSet, exercise, records,
  saveWorkout, saveEditedWorkout, deleteWorkout, uid, clone } from './state.js';
import { itemsEditor, cleanItems, kcalField, iconPicker, badge } from './editor.js';

const info = (w) => [w.items.length && plural(w.items.length, 'exercise'), w.items.length && plural(setCount(w), 'set'), w.kcal && `${fmtNum(w.kcal)} kcal`, minutes(w) && `${minutes(w)} min`].filter(Boolean).join(', ');
const row = (w) => h('button', { type: 'button', class: 'row', onclick: () => go('workout', { id: w.id }) }, badge(w),
  h('span', null, w.name, h('small', null, info(w))), h('span', { class: 'when' }, niceDay(w.day)));
const big = (label, hint, ico, onclick, cls = '') =>
  h('button', { type: 'button', class: `big ${cls}`, onclick }, icon(ico), h('span', null, label, h('small', null, hint)));
const addPast = () => go('workout-edit', {
  isNew: true,
  draft: { id: uid(), name: 'Workout', routineId: null, day: dayKey(), start: Date.now(), end: null, notes: '', items: [] },
});

register('workouts', () => {
  const recent = workoutsDesc();
  const n = state.routines.size;
  return page({ title: 'Workouts', root: true },
    h('div', { class: 'bigs' },
      state.active
        ? big('Continue workout', state.active.name, 'play', () => go('session'), 'main')
        : big('Start a workout', 'Follow one of your routines', 'play', () => go('start'), 'main'),
      big('Routines', n ? `${n} saved` : 'Create your first', 'list', () => go('routines')),
      big('Stats', 'See your progress', 'chart', () => go('stats'))),
    h('section', null, h('h2', null, 'Recent workouts'),
      recent.length
        ? [h('div', { class: 'rows' }, recent.slice(0, 5).map(row)), button('All workouts', () => go('history'), 'quiet')]
        : [h('p', { class: 'muted' }, 'Finished workouts appear here.'), button('Add a past workout', addPast, 'quiet')]));
});

register('history', () => {
  const months = new Map();
  for (const w of workoutsDesc()) {
    const m = w.day.slice(0, 7);
    if (!months.has(m)) months.set(m, []);
    months.get(m).push(w);
  }
  return page({ title: 'All workouts', action: iconButton('plus', 'Add a past workout', addPast) },
    months.size
      ? [...months].map(([m, list]) => h('section', null,
        h('h2', null, fmtDay(`${m}-01`, { month: 'long', year: 'numeric' })),
        h('div', { class: 'rows' }, list.map(row))))
      : empty('No workouts yet', 'Finished workouts appear here.'));
});

register('workout', ({ id }) => {
  const w = state.workouts.get(id);
  if (!w) return page({ title: 'Workout' }, empty('Workout deleted', 'This workout no longer exists.'));
  const best = new Set(records(w).map((r) => r.exId));
  return page({
    title: w.name,
    action: iconButton('more', 'Workout options', () => menu(w.name, [
      ['Edit', () => go('workout-edit', { draft: clone(w) })],
      ['Delete', async () => {
        if (!(await ask({ title: 'Delete this workout?', text: 'It will also disappear from your stats and overview.', yes: 'Delete workout', danger: true }))) return;
        deleteWorkout(id);
        await back({ force: true });
        toast('Workout deleted', 'Undo', () => { saveWorkout(w); refresh(); });
      }, 'bad'],
    ])),
  },
  h('p', { class: 'sub center' }, fmtDay(w.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
  h('dl', { class: 'tiles' }, [['Time', minutes(w) ? `${minutes(w)} min` : '–'], ['Sets', setCount(w)], ['Volume', `${fmtNum(volume(w), 0)} kg`]]
    .map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
  w.kcal && h('p', null, `${fmtNum(w.kcal)} kcal of cardio`),
  w.notes && h('p', { class: 'note' }, w.notes),
  w.items.map((i) => {
    const ex = exercise(i.exId);
    return h('section', { class: 'done-item' },
      h('button', { type: 'button', class: 'link-head', onclick: () => go('exercise', { id: i.exId }) },
        h('h2', null, ex.name), best.has(i.exId) && h('span', { class: 'pr' }, icon('trophy'), 'Record'), icon('next')),
      h('ol', { class: 'sets' }, i.sets.map((x) => h('li', null, fmtSet(ex.kind, x)))),
      i.note && h('p', { class: 'item-note' }, i.note));
  }));
});

register('workout-edit', (params) => {
  const { draft, isNew } = params;
  const dirty = () => {
    params.leave = () => ask({ title: 'Discard your changes?', text: 'This workout has changes that aren’t saved.', yes: 'Discard changes', no: 'Keep editing', danger: true });
  };
  const types = iconPicker(draft, dirty);
  const save = async () => {
    const items = cleanItems(draft.items);
    if (!items.length && !draft.kcal) return toast('Add a set with reps or your cardio calories');
    // Moving the workout to another day keeps its time of day and length.
    let { start, end } = draft;
    if (dayKey(new Date(start)) !== draft.day) {
      const from = new Date(start), to = fromKey(draft.day);
      to.setHours(from.getHours(), from.getMinutes(), from.getSeconds());
      end = end && end + (to - start);
      start = to.getTime();
    }
    saveEditedWorkout({ ...draft, name: draft.name.trim() || 'Workout', items, start, end });
    await back({ force: true });
    toast('Workout saved');
  };
  return page({ title: isNew ? 'Past workout' : 'Edit workout', action: button('Save', save, 'text') },
    h('label', { class: 'field' }, 'Name',
      h('input', { type: 'text', value: draft.name, maxlength: 40, autocomplete: 'off', oninput: (e) => { draft.name = e.target.value; dirty(); } })),
    h('label', { class: 'field' }, 'Date',
      h('input', { type: 'date', value: draft.day, max: dayKey(), onchange: (e) => {
        if (!e.target.value || e.target.value > dayKey()) { e.target.value = draft.day; return toast('Choose today or an earlier day'); }
        draft.day = e.target.value;
        dirty();
      } })),
    types,
    itemsEditor(draft.items, { mode: 'edit', onchange: () => { dirty(); types.draw(); }, before: draft.start, exceptId: draft.id }),
    kcalField('Cardio calories', draft, dirty),
    h('label', { class: 'field' }, 'Notes',
      h('textarea', { rows: 2, value: draft.notes, maxlength: 1000, oninput: (e) => { draft.notes = e.target.value; dirty(); } })),
    button('Save workout', save, 'primary'));
});
