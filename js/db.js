// Thin wrapper around IndexedDB, the database built into the phone's browser engine.
// Everything the user enters is written here and nowhere else.
const NAME = 'gym';
const STORES = { exercises: 'id', routines: 'id', workouts: 'id', chinese: 'day', settings: 'key' };
let conn;

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = tx.onabort = () => reject(tx.error || new Error('Storage error'));
});

function open() {
  conn ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORES)) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath });
      }
    };
    req.onsuccess = () => {
      // iOS can close the connection while the app is in the background: reopen on next use.
      req.result.onclose = () => { conn = null; };
      resolve(req.result);
    };
    req.onerror = () => { conn = null; reject(req.error); };
  });
  return conn;
}

async function transact(stores, mode, work) {
  let tx;
  try {
    tx = (await open()).transaction(stores, mode);
  } catch {
    conn = null; // stale connection: try once more with a new one
    tx = (await open()).transaction(stores, mode);
  }
  const finished = done(tx);
  const result = work(tx);
  await finished;
  return result;
}

export async function readAll() {
  const names = Object.keys(STORES);
  const reqs = await transact(names, 'readonly', (tx) => names.map((n) => tx.objectStore(n).getAll()));
  return Object.fromEntries(names.map((n, i) => [n, reqs[i].result]));
}

// ops: [['put', store, value] | ['delete', store, key]], applied all together or not at all.
export const write = (ops) => transact([...new Set(ops.map((o) => o[1]))], 'readwrite', (tx) => {
  for (const [op, store, arg] of ops) tx.objectStore(store)[op](arg);
});

export const clearAll = () => transact(Object.keys(STORES), 'readwrite', (tx) => {
  for (const n of Object.keys(STORES)) tx.objectStore(n).clear();
});
