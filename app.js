// Data is stored on the phone itself (localStorage), so it works offline.
const KEY = 'gym-log-v1';
const load = () => JSON.parse(localStorage.getItem(KEY) || '[]');
const save = (entries) => localStorage.setItem(KEY, JSON.stringify(entries));

const $ = (id) => document.getElementById(id);
$('today').textContent = new Date().toLocaleDateString(undefined, {
  weekday: 'long', day: 'numeric', month: 'long',
});

function render() {
  const entries = load();
  $('empty').hidden = entries.length > 0;
  $('log').innerHTML = '';
  for (const e of entries) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = e.exercise;
    const detail = document.createElement('span');
    detail.className = 'date';
    detail.textContent = `${e.sets} × ${e.reps}${e.weight ? ` @ ${e.weight} kg` : ''} · ${new Date(e.at).toLocaleDateString()}`;
    info.append(title, detail);

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '✕';
    del.setAttribute('aria-label', 'Delete');
    del.onclick = () => { save(load().filter((x) => x.at !== e.at)); render(); };

    li.append(info, del);
    $('log').append(li);
  }
}

$('log-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const entries = load();
  entries.unshift({
    exercise: $('exercise').value.trim(),
    sets: +$('sets').value,
    reps: +$('reps').value,
    weight: $('weight').value ? +$('weight').value : null,
    at: Date.now(),
  });
  save(entries);
  ev.target.reset();
  render();
});

render();

// Register the service worker that caches the app for offline use.
// "Offline ready" only appears once everything has actually been cached.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    $('status').textContent = 'Online only';
  });
  navigator.serviceWorker.ready.then(() => {
    $('status').textContent = 'Offline ready';
  });
} else {
  $('status').textContent = 'Online only';
}
