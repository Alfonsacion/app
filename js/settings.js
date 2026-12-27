import { h, page, register, refresh, stepper, toggle, button, ask, menu, toast } from './ui.js';
import { state, savePrefs, saveExercise, deleteExercise, exerciseUsed, eraseAll, fmtClock } from './state.js';
import { exerciseForm } from './editor.js';

register('settings', () => {
  const p = state.settings;
  const custom = [...state.exercises.values()].filter((e) => e.custom).sort((a, b) => a.name.localeCompare(b.name));
  const storage = h('p', { class: 'muted' }, 'Checking storage…');
  navigator.storage?.persisted?.().then((ok) => {
    storage.textContent = ok
      ? 'iOS has marked this storage as protected, so it will not be cleared to free up space.'
      : 'iOS has not marked this storage as protected yet. It may do so after you have used the app for a while.';
  }, () => { storage.textContent = ''; }) ?? (storage.textContent = '');

  return page({ title: 'Settings' },
    h('section', null, h('h2', null, 'Weekly goals'),
      stepper('Workout days', p.workoutGoal, 1, 7, 1, String, (v) => savePrefs({ workoutGoal: v })),
      stepper('Chinese days', p.chineseGoal, 1, 7, 1, String, (v) => savePrefs({ chineseGoal: v }))),
    h('section', null, h('h2', null, 'During a workout'),
      stepper('Rest between sets', p.rest, 0, 600, 15, (v) => (v ? fmtClock(v) : 'Off'), (v) => savePrefs({ rest: v })),
      toggle('Sound when rest ends', p.sound, (v) => savePrefs({ sound: v }), 'Only while the app is on screen'),
      toggle('Keep the screen on', p.awake, (v) => savePrefs({ awake: v }))),
    h('section', null, h('h2', null, 'Your own exercises'),
      custom.length
        ? h('div', { class: 'rows' }, custom.map((e) => h('button', { type: 'button', class: 'row', onclick: () => menu(e.name, [
          ['Edit', async () => { const x = await exerciseForm(e); if (x) { saveExercise(x); refresh(); } }],
          ['Delete', async () => {
            if (exerciseUsed(e.id)) return toast('This exercise is in a routine or workout, so it can’t be deleted');
            if (await ask({ title: `Delete ${e.name}?`, yes: 'Delete exercise', danger: true })) { deleteExercise(e.id); refresh(); }
          }, 'bad'],
        ]) }, h('span', null, e.name, h('small', null, e.group)))))
        : h('p', { class: 'muted' }, 'Exercises you create while building a routine or workout appear here.')),
    h('section', null, h('h2', null, 'Your data'),
      h('p', { class: 'muted' }, 'Everything you log is stored in this app’s database on this phone. The app has no account and sends nothing anywhere. If you delete the app, its data is deleted too.'),
      storage,
      button('Erase all data', async () => {
        if (!(await ask({ title: 'Erase all data?', text: 'This deletes every workout, routine and study day on this phone. It can’t be undone.', yes: 'Continue', danger: true }))) return;
        if (!(await ask({ title: 'Are you sure?', text: 'There is no copy anywhere else.', yes: 'Erase everything', no: 'Keep my data', danger: true }))) return;
        await eraseAll();
        location.reload();
      }, 'danger')));
});
