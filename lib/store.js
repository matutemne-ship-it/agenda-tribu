/* Persistencia local. IndexedDB con respaldo en localStorage. */

const DB_NAME = 'agenda-foto';
const STORE = 'eventos';
const LS_KEY = 'agenda-foto:eventos:v1';
const VERSION = 1;

let dbp = null;
let modo = 'desconocido'; // 'idb' | 'ls'

function abrir() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('sin indexedDB'));
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir la base'));
    req.onblocked = () => reject(new Error('Base bloqueada'));
  }).then((db) => {
    modo = 'idb';
    return db;
  });
  return dbp;
}

function leerLS() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function escribirLS(lista) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(lista));
  } catch (err) {
    console.warn('No se pudo guardar en localStorage', err);
  }
}

function tx(db, mode) {
  return db.transaction(STORE, mode).objectStore(STORE);
}

export async function cargarTodo() {
  try {
    const db = await abrir();
    return await new Promise((resolve, reject) => {
      const req = tx(db, 'readonly').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    modo = 'ls';
    return leerLS();
  }
}

export async function guardar(evento) {
  const e = { ...evento, modificado: new Date().toISOString() };
  try {
    const db = await abrir();
    await new Promise((resolve, reject) => {
      const req = tx(db, 'readwrite').put(e);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return e;
  } catch {
    modo = 'ls';
    const lista = leerLS().filter((x) => x.id !== e.id);
    lista.push(e);
    escribirLS(lista);
    return e;
  }
}

export async function borrar(id) {
  try {
    const db = await abrir();
    await new Promise((resolve, reject) => {
      const req = tx(db, 'readwrite').delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    modo = 'ls';
    escribirLS(leerLS().filter((x) => x.id !== id));
    return true;
  }
}

export async function reemplazarTodo(lista) {
  try {
    const db = await abrir();
    await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      const s = t.objectStore(STORE);
      s.clear();
      lista.forEach((e) => s.put(e));
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
    return true;
  } catch {
    modo = 'ls';
    escribirLS(lista);
    return true;
  }
}

export async function agregarMuchos(lista) {
  try {
    const db = await abrir();
    await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, 'readwrite');
      const s = t.objectStore(STORE);
      lista.forEach((e) => s.put(e));
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
    return true;
  } catch {
    modo = 'ls';
    const actual = leerLS();
    const mapa = new Map(actual.map((e) => [e.id, e]));
    lista.forEach((e) => mapa.set(e.id, e));
    escribirLS([...mapa.values()]);
    return true;
  }
}

export function motor() {
  return modo;
}
