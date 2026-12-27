// The exercise-and-sets editor shared by routines, running workouts and past workouts.
import { h, icon, button, iconButton, sheet, menu, toast, numField } from './ui.js';
import { state, exercise, lastSets, fmtSet, parseNum, uid, saveExercise, workoutsDesc, fmtClock, clone } from './state.js';
import { KINDS, GROUPS } from './exercises.js';

export function exerciseForm(existing, name = '') {
  const draft = existing ? { ...existing } : { id: uid(), name, group: 'Chest', kind: 'weight', custom: true };
  const locked = !!existing && [...state.workouts.values(), ...state.routines.values(), state.active]
    .some((w) => w?.items.some((i) => i.exId === existing.id));
  return sheet(existing ? 'Edit exercise' : 'New exercise', (close) => {
    const select = (label, options, key, disabled) => h('label', { class: 'field' }, label,
      h('select', { disabled, onchange: (e) => { draft[key] = e.target.value; } },
        options.map(([v, t]) => h('option', { value: v, selected: draft[key] === v }, t))));
    return [
      h('label', { class: 'field' }, 'Name',
        h('input', { type: 'text', value: draft.name, maxlength: 60, autocomplete: 'off', oninput: (e) => { draft.name = e.target.value; } })),
      select('Muscle group', GROUPS.map((g) => [g, g]), 'group'),
      select('What to log', Object.entries(KINDS).map(([k, v]) => [k, v.label]), 'kind', locked),
      locked && h('p', { class: 'muted' }, 'What to log can’t change once the exercise is in use.'),
      button('Save exercise', () => {
        draft.name = draft.name.trim();
        if (!draft.name) return toast('Give the exercise a name');
        const same = [...state.exercises.values()].find((e) => e.id !== draft.id && e.name.toLowerCase() === draft.name.toLowerCase());
        if (same) return toast(`${same.name} already exists`);
        close(draft);
      }, 'primary')];
  });
}

// Resolves with an exercise id, or undefined if closed.
export function pickExercise() {
  let query = '', group = '';
  const recent = [...new Set(workoutsDesc().slice(0, 30).flatMap((w) => w.items.map((i) => i.exId)))];
  return sheet('Choose an exercise', (close) => {
    const list = h('div', { class: 'rows' });
    const row = (e) => h('button', { type: 'button', class: 'row', onclick: () => close(e.id) },
      h('span', null, e.name, h('small', null, e.group)), icon('plus'));
    const create = async () => {
      const x = await exerciseForm(null, query.trim());
      if (x) { saveExercise(x); close(x.id); }
    };
    const draw = () => {
      const q = query.trim().toLowerCase();
      const all = [...state.exercises.values()]
        .filter((e) => (!group || e.group === group) && q.split(/\s+/).every((t) => e.name.toLowerCase().includes(t)))
        .sort((a, b) => a.name.localeCompare(b.name));
      const used = q ? [] : recent.map((id) => all.find((e) => e.id === id)).filter(Boolean).slice(0, 6);
      const rest = all.filter((e) => !used.includes(e));
      list.replaceChildren(
        ...(used.length ? [h('h3', null, 'Recent'), ...used.map(row), h('h3', null, 'All exercises')] : []),
        ...rest.map(row),
        h('button', { type: 'button', class: 'row create', onclick: create },
          query.trim() ? `Create “${query.trim()}”` : 'Create your own exercise', icon('plus')));
    };
    draw();
    return [
      h('div', { class: 'picker-top' },
        h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search exercises', autocomplete: 'off', oninput: (e) => { query = e.target.value; draw(); } }),
        h('select', { 'aria-label': 'Muscle group', onchange: (e) => { group = e.target.value; draw(); } },
          h('option', { value: '' }, 'All muscles'), GROUPS.map((g) => h('option', { value: g }, g)))),
      list];
  }, { tall: true });
}

export const newItem = (exId, mode) => {
  const done = mode === 'edit';
  const last = lastSets(exId).map((x) => ({ w: x.w, r: x.r, done }));
  const count = exercise(exId).kind === 'cardio' ? 1 : 3;
  return { key: uid(), exId, rest: null, sets: last.length ? last : Array.from({ length: count }, () => ({ w: null, r: null, done })) };
};

// mode: 'plan' (routine), 'live' (workout in progress) or 'edit' (past workout)
export function itemsEditor(items, { mode, onchange, ondone, before, exceptId }) {
  const root = h('div', { class: 'items' });
  const restOf = (item) => item.rest ?? state.settings.rest;

  function card(item) {
    const ex = exercise(item.exId);
    const kind = KINDS[ex.kind];
    const last = mode === 'edit' ? lastSets(item.exId, before, exceptId) : lastSets(item.exId);
    const changed = () => { onchange(); draw(); };
    const at = () => items.indexOf(item);
    const move = (d) => {
      const i = at();
      items.splice(i, 1);
      items.splice(i + d, 0, item);
      changed();
    };
    const options = () => menu(ex.name, [
      at() > 0 && ['Move up', () => move(-1)],
      at() < items.length - 1 && ['Move down', () => move(1)],
      mode !== 'edit' && ['Rest time', () => sheet('Rest time', (close) => h('div', { class: 'rows' },
        [null, 0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map((v) => h('button', {
          type: 'button', class: item.rest === v ? 'row chosen' : 'row', onclick: () => { item.rest = v; close(); changed(); },
        }, v === null ? `Default (${state.settings.rest ? fmtClock(state.settings.rest) : 'off'})` : v ? fmtClock(v) : 'No rest timer'))))],
      [item.note ? 'Edit note' : 'Add note', () => sheet(`Note for ${ex.name}`, (close) => {
        const input = h('input', { type: 'text', value: item.note || '', maxlength: 80, placeholder: 'e.g. Position 4', 'aria-label': 'Note', autocomplete: 'off' });
        return [input, button('Save note', () => { item.note = input.value.trim(); close(); changed(); }, 'primary')];
      })],
      ['Swap for another exercise', async () => {
        const id = await pickExercise();
        if (!id || id === item.exId) return;
        const i = at();
        items[i] = newItem(id, mode);
        changed();
        toast(`Swapped for ${exercise(id).name}`, 'Undo', () => { items[i] = item; changed(); });
      }],
      ['Remove exercise', () => {
        const i = at();
        items.splice(i, 1);
        changed();
        toast(`${ex.name} removed`, 'Undo', () => { items.splice(i, 0, item); changed(); });
      }, 'bad'],
    ]);

    const setRow = (x, i) => {
      const input = (key, label, int) => numField({
        value: x[key], int, parse: parseNum, label: `${label}, set ${i + 1}, ${ex.name}`,
        onvalue: (v) => { x[key] = v; onchange(); },
      });
      const w = input('w', kind.w, false), r = input('r', kind.r, ex.kind !== 'cardio');
      const row = h('div', { class: `set${x.done && mode === 'live' ? ' done' : ''}` },
        h('span', { class: 'n' }, i + 1),
        h('span', { class: 'last' }, last[i] ? fmtSet(ex.kind, last[i]) : '–'),
        w, r,
        mode === 'live' && h('button', {
          type: 'button', class: 'check', 'aria-pressed': String(!!x.done), 'aria-label': `Set ${i + 1} done, ${ex.name}`,
          onclick: (e) => {
            if (!x.done && !x.r) {
              toast(`Add the ${{ Reps: 'reps', Sec: 'seconds', Min: 'minutes' }[kind.r]} first`);
              return r.focus();
            }
            x.done = !x.done;
            row.classList.toggle('done', x.done);
            e.currentTarget.setAttribute('aria-pressed', String(x.done));
            onchange();
            if (x.done) ondone?.(restOf(item));
          },
        }, icon('check')));
      return row;
    };

    return h('section', { class: `item ${mode}` },
      h('div', { class: 'item-head' },
        h('div', null, h('h2', null, ex.name),
          h('small', null, mode === 'edit' ? ex.group : `${ex.group}, ${restOf(item) ? `rest ${fmtClock(restOf(item))}` : 'no rest timer'}`)),
        iconButton('more', `Options for ${ex.name}`, options)),
      item.note && h('p', { class: 'item-note' }, item.note),
      h('div', { class: 'set head', 'aria-hidden': 'true' },
        h('span', null, 'Set'), h('span', null, 'Last time'), h('span', null, kind.w), h('span', null, kind.r), mode === 'live' && h('span')),
      item.sets.map(setRow),
      h('div', { class: 'item-foot' },
        button('Add set', () => {
          const p = item.sets.at(-1);
          item.sets.push({ w: p?.w ?? null, r: p?.r ?? null, done: mode === 'edit' });
          changed();
        }, 'text', 'plus'),
        item.sets.length > 1 && button('Remove set', () => {
          const gone = item.sets.pop();
          changed();
          toast('Set removed', 'Undo', () => { item.sets.push(gone); changed(); });
        }, 'text')));
  }

  const draw = () => {
    const y = window.scrollY;
    root.replaceChildren(...items.map(card), button('Add exercise', async () => {
      const id = await pickExercise();
      if (!id) return;
      items.push(newItem(id, mode));
      onchange();
      draw();
      root.lastElementChild.previousElementSibling.scrollIntoView({ block: 'center' });
    }, 'dashed', 'plus'));
    if (root.isConnected) window.scrollTo(0, y);
  };
  draw();
  return root;
}

// The calories live on the workout (or the routine, as a goal), not in a set.
export const kcalField = (label, target, onchange) => h('label', { class: 'field' }, label,
  numField({ value: target.kcal, label, int: true, parse: parseNum, onvalue: (v) => { target.kcal = v; onchange(); } }));

export const cleanItems = (items) => clone(items).map((i) => ({ ...i, sets: i.sets.filter((x) => x.r) })).filter((i) => i.sets.length);
