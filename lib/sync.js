/* Sincronización con Google Drive a través de un Web App de Apps Script.
   Sin dependencias: fetch + reglas de fusión por evento. */

const CLAVE_CONFIG = 'agenda-foto:sync:v1';

export const SIN_CONFIG = { url: '', token: '', auto: true, ultima: '', resultado: '' };

function almacenPorDefecto() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function cargarConfig(almacen = almacenPorDefecto()) {
  if (!almacen) return { ...SIN_CONFIG };
  try {
    const crudo = almacen.getItem(CLAVE_CONFIG);
    if (!crudo) return { ...SIN_CONFIG };
    const datos = JSON.parse(crudo);
    return { ...SIN_CONFIG, ...datos };
  } catch {
    return { ...SIN_CONFIG };
  }
}

export function guardarConfig(config, almacen = almacenPorDefecto()) {
  if (!almacen) return;
  try {
    almacen.setItem(CLAVE_CONFIG, JSON.stringify(config));
  } catch {
    /* modo privado sin espacio */
  }
}

export function configurada(config) {
  return Boolean(config && limpiarUrl(config.url) && config.token);
}

const aMilisegundos = (valor) => {
  const n = Date.parse(valor || '');
  return Number.isFinite(n) ? n : 0;
};

/**
 * Fusión por evento: gana el que tenga "modificado" más nuevo.
 * - Un evento borrado localmente viaja como lápida (borrado: true) para que no reviva.
 * - Devuelve qué hay que subir y cuántos cambios hubo en cada dirección.
 */
export function fusionar(locales = [], remotos = []) {
  const mapaRemoto = new Map();
  for (const r of remotos) {
    if (r && r.id) mapaRemoto.set(String(r.id), r);
  }

  const resultado = [];
  const aEnviar = [];
  const vistos = new Set();
  let bajados = 0;
  let subidos = 0;

  for (const local of locales) {
    const id = String(local.id);
    vistos.add(id);
    const remoto = mapaRemoto.get(id);

    if (!remoto) {
      aEnviar.push(local);
      resultado.push(local);
      subidos++;
      continue;
    }

    const ml = aMilisegundos(local.modificado);
    const mr = aMilisegundos(remoto.modificado);

    if (mr > ml) {
      resultado.push(remoto);
      bajados++;
    } else if (ml > mr) {
      aEnviar.push(local);
      resultado.push(local);
      subidos++;
    } else {
      resultado.push(local);
    }
  }

  for (const remoto of remotos) {
    if (!remoto || !remoto.id) continue;
    const id = String(remoto.id);
    if (vistos.has(id)) continue;
    resultado.push(remoto);
    bajados++;
  }

  const borrados = resultado.filter((e) => e.borrado).length;
  return { eventos: resultado, aEnviar, bajados, subidos, borrados };
}

/** Eventos que deben verse en pantalla (las lápidas no). */
export function visibles(eventos) {
  return eventos.filter((e) => !e.borrado);
}

/** Saca caracteres invisibles que se cuelan al copiar y pegar direcciones. */
export function limpiarUrl(valor) {
  return String(valor || '')
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function urlConToken(url, token) {
  const limpia = limpiarUrl(url);
  const separador = limpia.includes('?') ? '&' : '?';
  // El "t" evita que Google devuelva una respuesta cacheada (leer datos viejos
  // era lo que hacía que la app dijera "Todo al día" sin sincronizar).
  return `${limpia}${separador}token=${encodeURIComponent(token)}&t=${Date.now()}`;
}

async function pedir(url, { metodo = 'GET', cuerpo = null, timeout = 20000 } = {}) {
  const control = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const temporizador = control ? setTimeout(() => control.abort(), timeout) : null;
  try {
    const respuesta = await fetch(url, {
      method: metodo,
      redirect: 'follow',
      cache: 'no-store',
      // text/plain evita el preflight CORS que Apps Script no responde.
      headers: metodo === 'POST' ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: control ? control.signal : undefined,
    });

    if (!respuesta.ok) throw new Error(`El servidor respondió ${respuesta.status}`);
    const texto = await respuesta.text();

    let datos;
    try {
      datos = JSON.parse(texto);
    } catch {
      throw new Error('La respuesta no es JSON. Revisá que la URL termine en /exec y sea pública.');
    }

    if (datos && datos.error) {
      throw new Error(datos.error === 'token' ? 'La clave no coincide con la del script.' : datos.error);
    }
    return datos;
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('Se agotó el tiempo de espera. Probá de nuevo.');
    if (err instanceof TypeError) {
      throw new Error('No se pudo conectar. Revisá internet y la URL del Web App.');
    }
    throw err;
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}

export async function traer(config) {
  if (!configurada(config)) throw new Error('Falta configurar la nube');
  const datos = await pedir(urlConToken(config.url, config.token.trim()));
  return Array.isArray(datos.eventos) ? datos.eventos : [];
}

/** Parte la lista para que la dirección no quede gigante. */
function trocear(lista, maximo = 2000) {
  const grupos = [];
  let actual = [];
  let peso = 0;
  for (const e of lista) {
    const n = encodeURIComponent(JSON.stringify(e)).length + 3;
    if (actual.length && peso + n > maximo) {
      grupos.push(actual);
      actual = [];
      peso = 0;
    }
    actual.push(e);
    peso += n;
  }
  if (actual.length) grupos.push(actual);
  return grupos;
}

/**
 * El guardado viaja por GET: Google redirige los POST y el navegador pierde
 * el cuerpo de la petición. Con GET la respuesta es legible y confiable.
 */
export async function enviar(config, eventos) {
  if (!configurada(config)) throw new Error('Falta configurar la nube');
  const url = limpiarUrl(config.url);
  const token = encodeURIComponent(config.token.trim());
  const lista = Array.isArray(eventos) ? eventos : [];
  if (!lista.length) return { ok: true, guardados: 0 };

  let guardados = 0;
  for (const grupo of trocear(lista)) {
    const datos = await pedir(`${url}?token=${token}&guardar=${encodeURIComponent(JSON.stringify(grupo))}`);
    guardados += datos.guardados || grupo.length;
  }
  return { ok: true, guardados };
}

export async function probar(config) {
  const eventos = await traer(config);
  return { ok: true, eventos: eventos.length };
}

/**
 * Ciclo completo: traer → fusionar → subir lo que corresponda.
 * Devuelve el estado nuevo y las estadísticas para mostrar.
 */
export async function sincronizar(config, locales) {
  const remotos = await traer(config);
  const fusion = fusionar(locales, remotos);

  let enviados = 0;
  if (fusion.aEnviar.length) {
    const respuesta = await enviar(config, fusion.aEnviar);
    enviados = respuesta.guardados || fusion.aEnviar.length;
  }

  return {
    eventos: fusion.eventos,
    bajados: fusion.bajados,
    subidos: enviados,
    borrados: fusion.borrados,
    remotos: remotos.length,
  };
}

export function describirResultado(r) {
  const partes = [];
  if (r.bajados) partes.push(`${r.bajados} bajaron`);
  if (r.subidos) partes.push(`${r.subidos} subieron`);
  if (!partes.length) return 'Todo al día';
  return partes.join(' · ');
}

export function hace(ts) {
  if (!ts) return 'nunca';
  const ms = Date.now() - aMilisegundos(ts);
  if (!Number.isFinite(ms) || ms < 0) return 'recién';
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const hs = Math.floor(min / 60);
  if (hs < 24) return `hace ${hs} h`;
  const dias = Math.floor(hs / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}
