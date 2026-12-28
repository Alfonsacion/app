import { h, page, register, go, back, replace, button, iconButton, empty, ask, menu, sheet, toast, icon } from './ui.js';
import { state, saveRoutine, deleteRoutine, altsOf, uid, clone, plural, fmtNum, exercise, workoutsDesc, niceDay } from './state.js';
import { TEMPLATES, slug } from './exercises.js';
import { itemsEditor, kcalField, iconPicker, badge } from './editor.js';
import { startWorkout } from './session.js';

export const routinesSorted = () => [...state.routines.values()].sort((a, b) => a.name.localeCompare(b.name));
export function routineInfo(r) {
  const last = workoutsDesc().find((w) => w.routineId === r.id);
  return `${plural(r.items.length, 'exercise')}, ${last ? `last done ${niceDay(last.day).replace(/^(Today|Yesterday)$/, (t) => t.toLowerCase())}` : 'not done yet'}`;
}

const create = (draft, alts = {}) => go('routine-edit', { alts, draft: draft || { id: uid(), name: '', items: [] }, isNew: true });
export async function newRoutine() {
  const t = await sheet('New routine', (close) => h('div', { class: 'rows' },
    h('button', { type: 'button', class: 'row', onclick: () => close('blank') },
      h('span', null, 'Start from scratch', h('small', null, 'Pick your own exercises')), icon('next')),
    h('h3', null, 'Or start from an example'),
    TEMPLATES.map((x) => h('button', { type: 'button', class: 'row', onclick: () => close(x) }, badge(x),
      h('span', null, x.name, h('small', null, x.items.map((i) => i[0]).join(', '))), icon('next')))));
  if (!t) return;
  create(t === 'blank' ? null : {
    id: uid(), name: t.name, icon: t.icon, kcal: t.kcal ?? null,
    items: t.items.map(([name, sets, reps, kg, note]) => ({
      key: uid(), exId: slug(name), rest: null, note: note || '', sets: Array.from({ length: sets }, () => ({ w: kg ?? null, r: reps })),
    })),
  });
}

register('routines', () => {
  const list = routinesSorted();
  return page({ title: 'Routines', action: iconButton('plus', 'New routine', newRoutine) },
    list.length
      ? h('div', { class: 'rows' }, list.map((r) => h('button', { type: 'button', class: 'row', onclick: () => go('routine', { id: r.id }) }, badge(r),
        h('span', null, r.name, h('small', null, routineInfo(r))), icon('next'))))
      : empty('No routines yet', 'A routine is a saved list of exercises with the weight, reps and sets you plan to do.',
        button('Create a routine', newRoutine, 'primary')));
});

const span = (values) => {
  const lo = Math.min(...values), hi = Math.max(...values);
  return lo === hi ? fmtNum(lo) : `${fmtNum(lo)}–${fmtNum(hi)}`;
};
function planText(item) {
  const { kind } = exercise(item.exId);
  const reps = item.sets.map((x) => x.r).filter(Boolean);
  const loads = item.sets.map((x) => x.w).filter(Boolean);
  const unit = { weight: 'reps', body: 'reps', time: 'sec', cardio: 'min' }[kind];
  return plural(item.sets.length, 'set')
    + (reps.length ? ` of ${span(reps)} ${unit}` : '')
    + (loads.length ? `, ${span(loads)} ${kind === 'cardio' ? 'km' : 'kg'}` : '');
}

register('routine', ({ id }) => {
  const r = state.routines.get(id);
  if (!r) return page({ title: 'Routine' }, empty('Routine deleted', 'This routine no longer exists.'));
  const edit = () => go('routine-edit', { draft: clone(r), alts: clone(altsOf(id)) });
  return page({
    title: r.name,
    action: iconButton('more', 'Routine options', () => menu(r.name, [
      ['Edit', edit],
      ['Duplicate', () => create({ ...clone(r), id: uid(), name: `${r.name} copy` }, clone(altsOf(id)))],
      ['Delete', async () => {
        if (!(await ask({ title: `Delete ${r.name}?`, text: 'Workouts you already did with it stay in your history.', yes: 'Delete routine', danger: true }))) return;
        deleteRoutine(id);
        back({ force: true });
      }, 'bad'],
    ])),
  },
  h('div', { class: 'rows' }, r.items.map((i) => h('p', { class: 'row static' }, h('span', null, exercise(i.exId).name, h('small', null, planText(i)),
    altsOf(id)[i.key] && h('small', null, `Alternative: ${exercise(altsOf(id)[i.key].exId).name}`), i.note && h('small', { class: 'item-note' }, i.note)))),
    r.kcal && h('p', { class: 'row static' }, h('span', null, 'Cardio', h('small', null, `Goal ${fmtNum(r.kcal)} kcal`)))),
  h('div', { class: 'stack' },
    button('Start this workout', () => startWorkout(r), 'primary', 'play'),
    button('Edit routine', edit, 'quiet')));
});

register('routine-edit', (params) => {
  const { draft, alts, isNew } = params;
  const dirty = () => {
    params.leave = () => ask({ title: 'Discard your changes?', text: 'This routine has changes that aren’t saved.', yes: 'Discard changes', no: 'Keep editing', danger: true });
  };
  if (isNew && draft.items.length) dirty();
  const name = h('input', {
    type: 'text', class: 'title-input', value: draft.name, placeholder: 'Routine name, e.g. Push', 'aria-label': 'Routine name',
    maxlength: 40, autocomplete: 'off', oninput: () => { draft.name = name.value; dirty(); },
  });
  const types = iconPicker(draft, dirty);
  const save = () => {
    draft.name = draft.name.trim();
    if (!draft.name) { toast('Give the routine a name'); return name.focus(); }
    if (!draft.items.length) return toast('Add at least one exercise');
    saveRoutine(clone(draft), clone(alts));
    toast('Routine saved');
    if (isNew) replace('routine', { id: draft.id }); else back({ force: true });
  };
  return page({ title: isNew ? 'New routine' : 'Edit routine', action: button('Save', save, 'text') },
    name, types, itemsEditor(draft.items, { mode: 'plan', alts, onchange: () => { dirty(); types.draw(); } }),
    kcalField('Cardio goal in calories (optional)', draft, dirty, ''),
    button('Save routine', save, 'primary'));
});
