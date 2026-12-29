// The exercise-and-sets editor shared by routines, running workouts and past workouts.
import { h, s, icon, solid, button, iconButton, sheet, ask, menu, toast, numField, amountField } from './ui.js';
import { state, exercise, lastSets, lastNote, averageTimes, fmtSet, parseNum, uid, saveExercise, exerciseUsed, workoutsDesc, iconOf, fmtClock, clone } from './state.js';
import { KINDS, GROUPS, DAY_TYPES } from './exercises.js';

export function exerciseForm(existing, name = '', kind) {
  const draft = existing ? { ...existing } : { id: uid(), name, group: 'Chest', kind: kind || 'weight', custom: true };
  const locked = !!existing && exerciseUsed(existing.id);
  return sheet(existing ? 'Edit exercise' : 'New exercise', (close) => {
    const select = (label, options, key, disabled) => h('label', { class: 'field' }, label,
      h('select', { disabled, onchange: (e) => { draft[key] = e.target.value; } },
        options.map(([v, t]) => h('option', { value: v, selected: draft[key] === v }, t))));
    return [
      h('label', { class: 'field' }, 'Name',
        h('input', { type: 'text', value: draft.name, maxlength: 60, autocomplete: 'off', oninput: (e) => { draft.name = e.target.value; } })),
      select('Muscle group', GROUPS.map((g) => [g, g]), 'group'),
      select('What to log', Object.entries(KINDS).map(([k, v]) => [k, v.label]), 'kind', locked || !!kind),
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

// Resolves with an exercise id, or undefined if closed. `insteadOf` limits it to exercises logged the same way.
export function pickExercise(insteadOf) {
  let query = '', group = '';
  const recent = [...new Set(workoutsDesc().slice(0, 30).flatMap((w) => w.items.map((i) => i.exId)))];
  return sheet(insteadOf ? `Alternative to ${insteadOf.name}` : 'Choose an exercise', (close) => {
    const list = h('div', { class: 'rows' });
    const row = (e) => h('button', { type: 'button', class: 'row', onclick: () => close(e.id) },
      h('span', null, e.name, h('small', null, e.group)), icon('plus'));
    const create = async () => {
      const x = await exerciseForm(null, query.trim(), insteadOf?.kind);
      if (x) { saveExercise(x); close(x.id); }
    };
    const draw = () => {
      const q = query.trim().toLowerCase();
      const all = [...state.exercises.values()]
        .filter((e) => (!insteadOf || (e.kind === insteadOf.kind && e.id !== insteadOf.id)) && (!group || e.group === group) && q.split(/\s+/).every((t) => e.name.toLowerCase().includes(t)))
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

const NOTE_MAX = 1000;
const NOTE_HINT = 'e.g. Seat in position 4, elbows close';

export const newItem = (exId, mode) => {
  const done = mode === 'edit';
  const last = lastSets(exId).map((x) => ({ w: x.w, r: x.r, done }));
  const count = exercise(exId).kind === 'cardio' ? 1 : 3;
  return { key: uid(), exId, rest: null, note: mode === 'live' ? lastNote(exId) : '', sets: last.length ? last : Array.from({ length: count }, () => ({ w: null, r: null, done })) };
};

// Changes an exercise for its alternative or back. The item keeps its own exId, so everything counts as the original.
function flipItem(item, flips, alt) {
  const before = flips[item.key];
  const on = !before?.on;
  const blank = item.sets.map((x) => ({ w: null, r: x.r }));
  const next = before && (!on || before.exId === alt.exId) ? before : {
    sets: alt.sets || (lastSets(alt.exId).length ? lastSets(alt.exId) : blank),
    note: alt.note ?? lastNote(alt.exId),
  };
  const byAlt = on ? before?.byAlt || [] // which sets were done with the alternative, so they don't change the original's plan
    : item.sets.flatMap((x, i) => (x.done && (before.byAlt.includes(i) || !before.sets[i]?.done) ? [i] : []));
  flips[item.key] = { on, exId: on ? alt.exId : before.exId, byAlt, sets: clone(item.sets), note: item.note || '' };
  const count = Math.max(next.sets.length, item.sets.findLastIndex((x) => x.done) + 1);
  item.sets = Array.from({ length: count }, (_, i) => {
    if (item.sets[i]?.done) return item.sets[i];
    const { w, r } = next.sets[i] ?? next.sets.at(-1);
    return { w, r, done: false };
  });
  item.note = next.note;
}

// Moves a set clock to this many seconds. Called for every clock on screen while a workout is running.
export function turnDial(el, sec) {
  const avg = Number(el.dataset.average) || null;
  el.querySelector('b').textContent = fmtClock(sec);
  el.querySelector('.dial-note').textContent = avg ? `average ${fmtClock(avg)}` : '';
  el.querySelector('.dial-fill').style.strokeDashoffset = 1 - (avg ? Math.min(1, sec / avg) : (sec % 60) / 60);
  el.classList.toggle('within', !!avg && sec <= avg);
  el.classList.toggle('over', !!avg && sec > avg);
}

// mode: 'plan' (routine), 'live' (workout in progress) or 'edit' (past workout)
// `alts` holds the alternatives by item key; `flips` the exercises flipped in this workout, with the side that isn't showing.
// 'live' shows one card at a time, side by side: `at` is the open card, `last` the contents of the closing card.
export function itemsEditor(items, { mode, onchange, clock, oncomplete, onflip, before, exceptId, alts = {}, flips = {}, at: open = 0, onmove, last: closing }) {
  const live = mode === 'live';
  const track = live && h('div', { class: 'track' });
  const pips = live && h('nav', { class: 'cards-nav', 'aria-label': 'Exercises' });
  const root = live ? h('div', { class: 'cards' }, pips, track) : h('div', { class: 'items' });
  const complete = (item) => item.sets.length > 0 && item.sets.every((x) => x.done);
  const shown = (item) => exercise(flips[item.key]?.on ? flips[item.key].exId : item.exId);

  function card(item) {
    const ex = shown(item);
    const kind = KINDS[ex.kind];
    const alt = alts[item.key];
    const flipped = !!flips[item.key]?.on;
    const last = flipped ? (alt?.sets || []).map((x) => (x.w || ex.kind !== 'weight' ? x : null)) : mode === 'edit' ? lastSets(item.exId, before, exceptId) : lastSets(item.exId);
    const changed = () => { onchange(); draw(); };
    const at = () => items.indexOf(item);
    const move = (d) => {
      const i = at();
      open = i + d;
      items.splice(i, 1);
      items.splice(i + d, 0, item);
      changed();
    };
    const chooseAlt = async () => {
      const id = await pickExercise(ex);
      if (!id || id === alt?.exId) return;
      alts[item.key] = { exId: id, sets: null, note: null };
      changed();
    };
    const altMenu = () => (alt ? menu(`Alternative to ${ex.name}`, [
      ['Choose another', chooseAlt],
      ['Remove alternative', () => { delete alts[item.key]; changed(); }, 'bad'],
    ]) : chooseAlt());
    const original = exercise(item.exId);
    const other = flipped ? original : alt && exercise(alt.exId);
    const flip = async () => {
      if (!(await ask({
        title: `Are you sure you want to flip${flipped ? ' back' : ''} to ${other.name}?`,
        text: `${flipped ? '' : `It will count as ${original.name} in your history and stats. `}Sets you already ticked stay as they are.`,
        yes: `Flip to ${other.name}`,
      }))) return;
      flipItem(item, flips, alt);
      if (flips[item.key].on) onflip?.();
      changed();
    };
    const options = () => menu(ex.name, [
      at() > 0 && ['Move earlier', () => move(-1)],
      at() < items.length - 1 && ['Move later', () => move(1)],
      !live && [item.note ? 'Edit note' : 'Add note', () => sheet(`Note for ${ex.name}`, (close) => {
        const input = h('textarea', { rows: 4, value: item.note || '', maxlength: NOTE_MAX, placeholder: NOTE_HINT, 'aria-label': 'Note' });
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
      const tick = () => {
        if (!x.done && !x.r) {
          toast(`Add the ${{ Reps: 'reps', Sec: 'seconds', Min: 'minutes' }[kind.r]} first`);
          return r.focus();
        }
        x.done = !x.done;
        document.activeElement?.blur();
        row.classList.toggle('done', x.done);
        row.querySelector('.check').setAttribute('aria-pressed', String(x.done));
        el.classList.toggle('complete', complete(item));
        drawPips();
        clock[x.done ? 'check' : 'uncheck'](item, i);
        onchange();
        el.parentElement.querySelector('.times').replaceWith(times(item));
        drawDials();
        if (!x.done) return;
        // Leave the green card and the time of the last set in view for a moment, then move on.
        if (complete(item)) {
          setTimeout(() => {
            if (!root.isConnected || !complete(item)) return;
            if (open === at() && !document.activeElement?.closest('.pad')) show(open + 1);
            oncomplete(item, ex.name);
          }, 1500);
        }
      };
      const row = h('div', {
        class: `set${x.done && live ? ' done' : ''}`,
        onclick: live && ((e) => { if (!e.target.closest('input')) tick(); }),
      },
        h('span', { class: 'n' }, i + 1),
        h('span', { class: 'last' }, last[i]?.r ? fmtSet(ex.kind, last[i]) : '–'),
        w, r,
        mode === 'live' && h('button', {
          type: 'button', class: 'check', 'aria-pressed': String(!!x.done), 'aria-label': `Set ${i + 1} done, ${ex.name}`,
        }, icon('check')));
      return row;
    };

    const el = h('section', { class: `item ${mode}${live && complete(item) ? ' complete' : ''}` },
      h('div', { class: 'item-head' },
        h('div', null, h('h2', null, ex.name),
          h('small', null, flipped ? `Instead of ${original.name}` : ex.group)),
        iconButton('more', `Options for ${ex.name}`, options)),
      mode === 'plan' && h('div', { class: 'alt' }, button(alt ? `Alternative: ${exercise(alt.exId).name}` : 'Add alternative', altMenu, 'text', 'flip')),
      live && other && h('div', { class: 'alt' }, button(`Flip${flipped ? ' back' : ''} to ${other.name}`, flip, 'text', 'flip')),
      !live && item.note && h('p', { class: 'item-note' }, item.note),
      h('div', { class: 'set head', 'aria-hidden': 'true' },
        h('span', null, 'Set'), h('span', null, 'Last time'), h('span', null, kind.w), h('span', null, kind.r), mode === 'live' && h('span')),
      item.sets.map(setRow),
      h('div', { class: 'item-foot' },
        button('Add set', () => {
          const p = item.sets.at(-1);
          item.sets.push({ w: p?.w ?? null, r: p?.r ?? null, done: mode === 'edit' });
          clock?.forget(item, item.sets.length - 1);
          changed();
        }, 'text', 'plus'),
        item.sets.length > 1 && button('Remove set', () => {
          const gone = item.sets.pop();
          changed();
          toast('Set removed', 'Undo', () => { item.sets.push(gone); changed(); });
        }, 'text')));
    return el;
  }

  // One block per set: the usual time, and once the set is checked, today's time against it.
  function times(item) {
    const averages = averageTimes(item.exId);
    return h('div', { class: 'times', role: 'group', 'aria-label': `Set times for ${shown(item).name}` }, item.sets.map((x, i) => {
      const avg = averages[i];
      const now = x.done ? clock.seconds(item, i) : null;
      const diff = now != null && avg != null ? now - avg : null;
      return h('div', { class: diff ? (diff < 0 ? 'faster' : 'slower') : '' },
        h('small', null, `Set ${i + 1}`),
        h('b', null, now != null ? fmtClock(now) : avg != null ? fmtClock(avg) : '–'),
        h('small', null, now == null ? (avg != null ? 'average' : 'no average yet')
          : avg == null ? 'first time' : `${diff ? `${fmtClock(Math.abs(diff))} ${diff < 0 ? 'faster' : 'slower'}` : 'same as average'}`),
        diff != null && h('small', null, `average ${fmtClock(avg)}`));
    }));
  }

  // The set being done now, running since the previous check. The ring fills up to the usual time of that set, or once a minute without one.
  function dial(item) {
    const i = item.sets.findIndex((x) => !x.done);
    const avg = i < 0 ? null : averageTimes(item.exId)[i];
    const ring = (cls) => s('circle', { class: cls, cx: 50, cy: 50, r: 44, pathLength: 1 });
    const el = h('div', { class: 'dial', role: 'timer', 'data-average': avg, hidden: items.every(complete) },
      s('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, ring('dial-track'), ring('dial-fill')),
      h('div', null, h('small', null, i < 0 ? 'Next set' : `Set ${i + 1}`), h('b'), h('small', { class: 'dial-note' })));
    turnDial(el, clock.running());
    return el;
  }
  const drawDials = () => track.querySelectorAll('.dial').forEach((el, i) => el.replaceWith(dial(items[i])));

  // The notes pad under each card. It grows with the text, so nothing is hidden inside it.
  function pad(item) {
    const area = h('textarea', {
      'aria-label': `Notes for ${shown(item).name}`, rows: 3, value: item.note || '', maxlength: NOTE_MAX, placeholder: NOTE_HINT,
      oninput: () => { item.note = area.value; grow(area); onchange(); },
      onchange: () => { item.note = area.value.trim(); onchange(); },
    });
    return h('label', { class: 'field pad' }, 'Notes', area);
  }
  function grow(area) {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`; // 2px of border
  }

  // ---------- one card at a time ----------
  const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
  const place = () => {
    track.querySelectorAll('.pad textarea').forEach(grow);
    track.scrollTo({ left: open * track.clientWidth, behavior: 'instant' });
  };
  function show(i) {
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth() });
    window.scrollTo({ top: 0, behavior: smooth() });
  }
  function drawPips() {
    pips.replaceChildren(...items.map((item, i) => h('button', {
      type: 'button', class: complete(item) ? 'complete' : '', 'aria-current': open === i && 'true',
      'aria-label': `Go to ${shown(item).name}${complete(item) ? ', done' : ''}`, onclick: () => show(i),
    }, h('span', null, i + 1))),
    h('button', { type: 'button', class: 'end', 'aria-current': open === items.length && 'true', 'aria-label': 'Go to finish', onclick: () => show(items.length) }, h('span', null, 'Finish')));
  }
  if (live) {
    track.addEventListener('scroll', () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (!root.isConnected || !(i >= 0) || i === open) return;
      open = i;
      drawPips();
      onmove(i);
    });
    requestAnimationFrame(place); // the screen has no size until it is on the page
  }

  const addButton = () => button('Add exercise', async () => {
    const id = await pickExercise();
    if (!id) return;
    items.push(newItem(id, mode));
    if (live) open = items.length - 1;
    onchange();
    draw();
    if (live) onmove(open);
    else root.lastElementChild.previousElementSibling.scrollIntoView({ block: 'center' });
  }, 'dashed', 'plus');

  function draw() {
    const y = window.scrollY;
    if (live) {
      open = Math.min(open, items.length);
      const slide = (content) => h('div', { class: 'slide' }, content);
      track.replaceChildren(...items.map((i) => slide([card(i), pad(i), times(i), dial(i)])),
        slide(h('section', { class: 'item live closing' }, h('h2', null, items.length ? 'Finish up' : 'Add your first exercise'), addButton(), closing)));
      drawPips();
      if (root.isConnected) place();
    } else root.replaceChildren(...items.map(card), addButton());
    if (root.isConnected) window.scrollTo(0, y);
  }
  draw();
  return root;
}

// Choose the icon of a routine or workout. Tapping the chosen one again removes it.
export function iconPicker(target, onchange) {
  const root = h('div', { class: 'types', role: 'group', 'aria-label': 'Icon' });
  root.draw = () => root.replaceChildren(...Object.entries(DAY_TYPES).map(([k, label]) => h('button', {
    type: 'button', 'aria-pressed': String(iconOf(target) === k),
    onclick: () => { target.icon = iconOf(target) === k ? '' : k; onchange(); root.draw(); },
  }, solid(k), h('span', null, label))));
  root.draw();
  return root;
}
export const badge = (x) => iconOf(x) && h('span', { class: 'badge' }, solid(iconOf(x)));

// The calories live on the workout (or the routine, as a goal), not in a set.
export const kcalField = (label, target, onchange, cls) => amountField({
  value: target.kcal, label, unit: 'calories', steps: [10, 50, 100, 200], parse: parseNum, cls, onvalue: (v) => { target.kcal = v; onchange(); },
});

export const cleanItems = (items) => clone(items).map((i) => ({ ...i, sets: i.sets.filter((x) => x.r) })).filter((i) => i.sets.length);
