/* Agenda TRIBU — interfaz 2.0
   Tres pantallas: Hoy · Agenda · Ajustes.
   Base local + sincronización con el servidor de Drive. */

import {
  MESES, MESES_CORTOS, hoyISO, fromISO, difDias,
  formatLarga, labelMes, rangoHorario, etiquetaRelativa,
} from './lib/dates.js';

import {
  TIPOS, ESTADOS, RECORDATORIOS, tipoInfo, estadoLabel,
  nuevoId, eventoVacio, normalizar, saldo, estaPagado, esCancelado,
  ordenar, proximos, pasados, totalSaldo, entregasPendientes, moneda,
  mapsLink, waLink, telLink, mailLink,
  totalEquipo, neto, pendienteEquipo, tieneEquipo, totalNeto, totalAPagarEquipo,
} from './lib/model.js';

import { serializarCSV } from './lib/csv.js';
import { calendarioICS, nombreArchivoICS } from './lib/ics.js';
import * as store from './lib/store.js';
import {
  cargarConfig, guardarConfig, configurada, sincronizar as sincronizarNube,
  visibles as eventosVisibles, describirResultado, hace, limpiarUrl,
} from './lib/sync.js';
import { EVENTOS_INICIALES } from './datos-iniciales.js';

const VERSION = '2.2.0';
const CLAVE_SEMILLA = 'agenda-tribu:datos-v2';

const S = {
  eventos: [],
  tab: 'hoy',
  filtro: 'todos',
  busqueda: '',
  mes: null,
  editandoId: null,
  detalleId: null,
  equipoDraft: [],
  linksDraft: [],
  sync: cargarConfig(),
  sincronizando: false,
};

/* ------------------------------------------------------------------ básicos */

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const porId = (id) => S.eventos.find((e) => e.id === id);

let timerToast = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('toast--visible');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => el.classList.remove('toast--visible'), 2800);
}

function vibrar(ms = 8) {
  try {
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.isActive)) navigator.vibrate(ms);
  } catch { /* sin vibración */ }
}

/* ------------------------------------------------------------------- iconos */

const ico = (d) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

const ICO = {
  mas: ico('<path d="M12 5v14M5 12h14"/>'),
  atras: ico('<path d="M15 5l-7 7 7 7"/>'),
  editar: ico('<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l4 4"/>'),
  reloj: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  lugar: ico('<path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 1 0-13 0C5.5 14.8 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>'),
  tel: ico('<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5z"/>'),
  sobre: ico('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M4 7.5l8 5.5 8-5.5"/>'),
  link: ico('<path d="M10 13.5a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 1 0-5.7-5.7L11 6.8"/><path d="M14 10.5a4 4 0 0 0-5.7 0L6 12.8a4 4 0 1 0 5.7 5.7l1.3-1.3"/>'),
  calendario: ico('<rect x="3" y="5" width="18" height="16" rx="3.5"/><path d="M8 3v4M16 3v4M3 10h18"/>'),
  entrega: ico('<path d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5z"/><path d="M12 12v8M3.5 8.5 12 12l8.5-3.5"/>'),
  copiar: ico('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5H6.5A1.5 1.5 0 0 0 5 7v8"/>'),
  descargar: ico('<path d="M12 4v11M8 11.5l4 4 4-4"/><path d="M4.5 19.5h15"/>'),
  basura: ico('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7"/><path d="M10.5 10.5v6M13.5 10.5v6"/>'),
  duplicar: ico('<rect x="4" y="4" width="11" height="11" rx="2.5"/><path d="M9 20h9a2 2 0 0 0 2-2V9"/>'),
  compartir: ico('<path d="M12 16V4M8 7.5 12 3.5l4 4"/><path d="M5 13v6.5h14V13"/>'),
  check: ico('<path d="M4.5 12.5l5 5 10-11"/>'),
  nube: ico('<path d="M7 18.5h10a3.6 3.6 0 0 0 .5-7.16A5.6 5.6 0 0 0 7.2 9.7 4.25 4.25 0 0 0 7 18.5z"/>'),
  equipo: ico('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><path d="M16.5 6.5a3 3 0 0 1 0 5.6M17 14.2c2 .5 3.5 2.2 3.5 4.8"/>'),
  buscar: ico('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
  lupa: ico('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
};

/* ------------------------------------------------------------------ arranque */

async function cargarDireccionIncluida() {
  if (limpiarUrl(S.sync.url)) return;
  const control = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const corte = control ? setTimeout(() => control.abort(), 3000) : null;
  try {
    const respuesta = await fetch('./config.json', { cache: 'no-store', signal: control ? control.signal : undefined });
    if (!respuesta.ok) return;
    const datos = await respuesta.json();
    const url = limpiarUrl(datos && datos.syncUrl);
    if (!url) return;
    S.sync = { ...S.sync, url };
    guardarConfig(S.sync);
  } catch { /* se puede pegar a mano */ } finally {
    if (corte) clearTimeout(corte);
  }
}

/** La primera vez, la app se carga con los 122 eventos oficiales. */
async function sembrarSiHaceFalta() {
  try {
    if (localStorage.getItem(CLAVE_SEMILLA)) return;
    await store.reemplazarTodo(EVENTOS_INICIALES.map(normalizar));
    localStorage.setItem(CLAVE_SEMILLA, '1');
  } catch (err) {
    console.warn('No se pudo sembrar', err);
  }
}

/* ------------------------------------------------------------------- estado */

function guardarEvento(ev) {
  const norm = normalizar({ ...ev, modificado: new Date().toISOString() });
  const idx = S.eventos.findIndex((e) => e.id === norm.id);
  if (idx >= 0) S.eventos[idx] = norm;
  else S.eventos.push(norm);
  S.eventos = ordenar(S.eventos);
  store.guardar(norm).catch((err) => console.warn(err));
  return norm;
}

function borrarEvento(id) {
  const e = porId(id);
  if (!e) return;
  const idx = S.eventos.findIndex((x) => x.id === id);
  const lapida = { ...e, borrado: true, modificado: new Date().toISOString() };
  if (idx >= 0) S.eventos[idx] = lapida;
  store.guardar(lapida);
  cerrarHoja();
  pintar();
  toast('Evento eliminado');
  sincronizarAuto();
}

/* -------------------------------------------------------------------- vistas */

function pintar({ top = false } = {}) {
  const v = $('#vista');
  if (S.tab === 'hoy') v.innerHTML = vistaHoy();
  else if (S.tab === 'agenda') v.innerHTML = vistaAgenda();
  else v.innerHTML = vistaAjustes();

  $$('.tab').forEach((b) => {
    if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });

  if (top) window.scrollTo({ top: 0 });
  marcarCabecera();
}

function marcarCabecera() {
  const c = $('.cabecera');
  if (c) c.classList.toggle('cabecera--pegada', window.scrollY > 6);
}

function filaEvento(e) {
  const f = fromISO(e.fecha);
  const t = tipoInfo(e.tipo);
  const d = difDias(hoyISO(), e.fecha);
  const clases = ['evento'];
  if (d === 0) clases.push('evento--hoy');
  if (d < 0) clases.push('evento--pasado');
  if (esCancelado(e)) clases.push('evento--cancelado');

  const pagado = estaPagado(e);
  const debe = saldo(e);
  const meta = [e.lugar, esCancelado(e) ? 'Cancelado' : e.estado === 'a_confirmar' ? 'A confirmar' : '']
    .filter(Boolean)
    .join(' · ');

  return `
    <button class="${clases.join(' ')}" data-accion="abrir" data-id="${e.id}" type="button">
      <span class="evento__fecha">
        <b>${f ? f.getDate() : '—'}</b>
        <i>${f ? MESES_CORTOS[f.getMonth()] : ''}</i>
      </span>
      <span class="evento__cuerpo">
        <span class="evento__tipo"><i class="punto" style="background:${t.color}"></i>${esc(t.corto)}${e.horaInicio ? ' · ' + esc(rangoHorario(e.horaInicio, e.horaFin)) : ''}</span>
        <span class="evento__titulo">${esc(e.titulo)}</span>
        ${meta ? `<span class="evento__meta">${esc(meta)}</span>` : ''}
      </span>
      <span class="evento__lado">
        ${pagado ? '<span class="evento__plata evento__plata--ok">Pagado</span>' : debe > 0 ? `<span class="evento__plata">${esc(moneda(debe))}</span>` : ''}
        ${tieneEquipo(e) ? `<span class="evento__neto">neto ${esc(moneda(neto(e)))}</span>` : ''}
      </span>
    </button>`;
}

function vistaHoy() {
  const hoy = hoyISO();
  const lista = eventosVisibles(S.eventos);
  const futuros = proximos(lista, hoy);
  const proximo = futuros[0] || null;
  const resto = proximo ? futuros.slice(1) : futuros;

  const enUnaSemana = resto.filter((e) => difDias(hoy, e.fecha) <= 7);
  const despues = resto.filter((e) => difDias(hoy, e.fecha) > 7).slice(0, 4);

  const porCobrar = totalSaldo(lista);
  const queda = totalNeto(lista);
  const alEquipo = totalAPagarEquipo(lista);

  const hero = proximo ? (() => {
    const d = difDias(hoy, proximo.fecha);
    const cuando = d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`;
    const t = tipoInfo(proximo.tipo);
    return `
      <button class="hero" data-accion="abrir" data-id="${proximo.id}" type="button">
        <span class="hero__ceja"><i class="punto" style="background:${t.color}"></i> Próximo evento · ${esc(t.corto)}</span>
        <span class="hero__fecha">${esc(cuando)} · ${esc(cap(formatLarga(proximo.fecha)))}</span>
        <h2>${esc(proximo.titulo)}</h2>
        <p class="hero__meta">${esc([proximo.horaInicio ? rangoHorario(proximo.horaInicio, proximo.horaFin) : 'Todo el día', proximo.lugar].filter(Boolean).join(' · '))}</p>
        <span class="hero__pie">
          <span class="hero__cuenta">${proximo.cliente && proximo.cliente !== proximo.titulo ? esc(proximo.cliente) : esc(estadoLabel(proximo.estado))}</span>
          <span class="etiqueta ${proximo.estado === 'a_confirmar' ? 'etiqueta--alerta' : 'etiqueta--ok'}">${esc(estadoLabel(proximo.estado))}</span>
        </span>
      </button>`;
  })() : `
      <div class="hero">
        <span class="hero__ceja">Sin eventos próximos</span>
        <h2>Agenda al día</h2>
        <p class="hero__meta">Cuando cargues una sesión nueva, aparece acá.</p>
      </div>`;

  return `
    <header class="cabecera">
      <p class="ceja">Agenda <b>TRIBU</b></p>
      <h1>${esc(labelMes(new Date().getFullYear(), new Date().getMonth()))}</h1>
      <p class="cabecera__sub">${esc(cap(formatLarga(hoy)))}</p>
    </header>

    ${hero}

    <div class="numeros">
      <div><span>Por cobrar</span><b>${esc(moneda(porCobrar))}</b></div>
      <div class="destacado"><span>Te queda</span><b>${esc(moneda(queda))}</b></div>
      <div><span>Al equipo</span><b>${esc(moneda(alEquipo))}</b></div>
    </div>

    <div class="seccion">
      <div class="titulo-seccion">
        <h3>Esta semana</h3>
        <button data-accion="tab" data-tab="agenda" type="button">Ver todo</button>
      </div>
      ${enUnaSemana.length ? enUnaSemana.map(filaEvento).join('') : '<p class="ayuda">Sin eventos en los próximos 7 días.</p>'}

      ${despues.length ? `
        <div class="titulo-seccion"><h3>Después</h3></div>
        ${despues.map(filaEvento).join('')}` : ''}
    </div>

    <button class="fab" data-accion="nuevo" type="button" aria-label="Nuevo evento">${ICO.mas}</button>`;
}

function filtradosAgenda() {
  const lista = eventosVisibles(S.eventos);
  const busqueda = S.busqueda.trim().toLowerCase();

  let filtrados = S.filtro === 'todos'
    ? lista
    : S.filtro === 'realizados'
      ? lista.filter((e) => e.estado === 'realizado')
      : lista.filter((e) => e.tipo === S.filtro);

  if (busqueda) {
    filtrados = filtrados.filter((e) =>
      [e.titulo, e.cliente, e.lugar, e.notas, e.telefono].join(' ').toLowerCase().includes(busqueda));
  }
  return filtrados;
}

function bloqueLista() {
  const ordenados = ordenar(filtradosAgenda());
  const hoy = hoyISO();
  const futuros = ordenados.filter((e) => e.fecha >= hoy);
  const viejos = ordenados.filter((e) => e.fecha < hoy).reverse();

  const gruposDe = (lista) => {
    const grupos = [];
    let actual = null;
    for (const e of lista) {
      const f = fromISO(e.fecha);
      if (!f) continue;
      const clave = `${f.getFullYear()}-${f.getMonth()}`;
      if (!actual || actual.clave !== clave) {
        actual = { clave, titulo: labelMes(f.getFullYear(), f.getMonth()), items: [] };
        grupos.push(actual);
      }
      actual.items.push(e);
    }
    return grupos.map((g) => `
      <div class="mes">${esc(g.titulo)}</div>
      ${g.items.map(filaEvento).join('')}`).join('');
  };

  if (!futuros.length && !viejos.length) {
    return '<div class="vacio"><h2>Sin resultados</h2><p>Probá con otro filtro o con otra palabra.</p></div>';
  }

  return `${gruposDe(futuros)}
    ${viejos.length ? `
      <div style="margin:34px 0 8px;text-align:center">
        <button class="btn btn--chico btn--fantasma" data-accion="ver-pasados" type="button">
          ${S.verPasados ? 'Ocultar anteriores' : `Ver ${viejos.length} anteriores`}
        </button>
      </div>
      ${S.verPasados ? gruposDe(viejos) : ''}` : ''}`;
}

function vistaAgenda() {
  const lista = eventosVisibles(S.eventos);

  const chips = [
    { id: 'todos', label: 'Todos' },
    { id: 'boda', label: 'Bodas' },
    { id: 'evento', label: 'Eventos' },
    { id: 'book', label: 'Books' },
    { id: 'realizados', label: 'Realizados' },
  ];

  return `
    <header class="cabecera">
      <p class="ceja">Agenda <b>TRIBU</b></p>
      <h1>Agenda</h1>
      <p class="cabecera__sub">${lista.length} eventos · ${proximos(lista, hoyISO()).length} por venir</p>
    </header>

    <div class="buscador">
      ${ICO.buscar}
      <input id="buscador" type="search" placeholder="Buscar cliente, lugar, nota…" value="${esc(S.busqueda)}" autocomplete="off">
    </div>

    <div class="filtros">
      ${chips.map((c) => `<button class="chip" data-accion="filtro" data-filtro="${c.id}" aria-pressed="${S.filtro === c.id}" type="button">${c.label}</button>`).join('')}
    </div>

    <div class="seccion" id="lista-agenda">${bloqueLista()}</div>

    <button class="fab" data-accion="nuevo" type="button" aria-label="Nuevo evento">${ICO.mas}</button>`;
}

function vistaAjustes() {
  const lista = eventosVisibles(S.eventos);
  const conectada = configurada(S.sync);
  const estadoTexto = S.sincronizando
    ? 'Sincronizando…'
    : conectada
      ? (S.sync.ultima ? `Sincronizado ${hace(S.sync.ultima)}` : 'Nunca sincronizado')
      : 'Sin conexión configurada';
  const clase = S.sincronizando ? 'estado-nube estado-nube--espera'
    : conectada && S.sync.ultima ? 'estado-nube'
      : 'estado-nube estado-nube--espera';

  const primero = ordenar(lista)[0];
  const ultimo = ordenar(lista)[lista.length - 1];

  return `
    <header class="cabecera">
      <p class="ceja">Agenda <b>TRIBU</b></p>
      <h1>Ajustes</h1>
      <p class="cabecera__sub">Nube, respaldo y datos</p>
    </header>

    <div class="seccion">
      <div class="tarjeta">
        <h2>Nube</h2>
        <div class="${clase}"><i class="punto"></i><span>${esc(estadoTexto)}</span></div>
        <button class="btn btn--claro btn--bloque" data-accion="sync-ahora" type="button">${ICO.nube} Sincronizar</button>
        <p class="mensaje">${esc(S.sync.resultado || 'La agenda se guarda en tu Drive. Lo que cargues en el celular aparece en la compu y al revés.')}</p>

        ${conectada ? '' : `
          <details style="margin-top:16px">
            <summary class="ayuda" style="cursor:pointer">Conectar a mano</summary>
            <label class="campo" style="margin-top:12px">
              <span class="campo__eti">Dirección del Web App</span>
              <input id="sync-url" type="url" value="${esc(S.sync.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false">
            </label>
            <label class="campo">
              <span class="campo__eti">Clave</span>
              <input id="sync-token" type="text" value="${esc(S.sync.token)}" placeholder="tribu-2026-edinger" autocomplete="off" spellcheck="false">
            </label>
          </details>`}
      </div>

      <div class="tarjeta">
        <h2>Tu agenda</h2>
        <div class="dato"><span>Eventos</span><b>${lista.length}</b></div>
        <div class="dato"><span>Por cobrar</span><b>${esc(moneda(totalSaldo(lista)))}</b></div>
        <div class="dato"><span>Ganancia neta</span><b>${esc(moneda(totalNeto(lista)))}</b></div>
        <div class="dato"><span>A pagar al equipo</span><b>${esc(moneda(totalAPagarEquipo(lista)))}</b></div>
        <div class="dato"><span>Entregas pendientes</span><b>${entregasPendientes(lista, hoyISO()).length}</b></div>
        <div class="dato"><span>Período</span><b>${primero ? esc(`${MESES_CORTOS[fromISO(primero.fecha).getMonth()]} ${fromISO(primero.fecha).getFullYear()} → ${MESES_CORTOS[fromISO(ultimo.fecha).getMonth()]} ${fromISO(ultimo.fecha).getFullYear()}`) : '—'}</b></div>
      </div>

      <div class="tarjeta">
        <h2>Respaldo</h2>
        <div class="fila-botones" style="display:flex;gap:9px;flex-wrap:wrap">
          <button class="btn btn--chico" data-accion="exportar-json" type="button">${ICO.descargar} Copia de seguridad</button>
          <button class="btn btn--chico" data-accion="exportar-ics" type="button">${ICO.calendario} Al calendario</button>
        </div>
        <p class="mensaje">La copia de seguridad baja un archivo con todo. El calendario sirve para que el iPhone te avise de cada sesión.</p>
      </div>

      <p class="ayuda" style="text-align:center;margin:26px 0 8px">Agenda TRIBU ${VERSION}</p>
    </div>`;
}

/* ------------------------------------------------------------------ hojas */

function abrirHoja(html) {
  const cont = $('#hojas');
  cont.innerHTML = html;
  document.body.style.overflow = 'hidden';
}

function cerrarHoja() {
  const hoja = $('#hojas .hoja');
  if (!hoja) return;
  hoja.classList.add('hoja--cerrando');
  setTimeout(() => {
    hoja.remove();
    if (!$('#hojas .hoja')) document.body.style.overflow = '';
  }, 200);
}

function cabeceraHoja(titulo, { accionDerecha = '', etiquetaDerecha = 'Guardar' } = {}) {
  return `
    <header class="hoja__cabecera">
      <button class="btn btn--icono" data-accion="cerrar-hoja" type="button" aria-label="Volver">${ICO.atras}</button>
      <h2>${esc(titulo)}</h2>
      ${accionDerecha ? `<button class="btn btn--claro btn--chico" data-accion="${accionDerecha}" type="button">${etiquetaDerecha}</button>` : ''}
    </header>`;
}

/* ---------- ficha --------------------------------------------------------- */

function abrirDetalle(id) {
  const e = porId(id);
  if (!e) return;
  S.detalleId = id;

  const t = tipoInfo(e.tipo);
  const debe = saldo(e);
  const ml = mapsLink(e);

  const filas = [];
  if (e.lugar || e.direccion) {
    const texto = [e.lugar, e.direccion].filter(Boolean).join(' · ');
    filas.push(ml
      ? `<a class="bloque__linea" href="${esc(ml)}" target="_blank" rel="noopener">${ICO.lugar}<span class="valor">${esc(texto)}</span><span class="etiqueta">Mapa</span></a>`
      : `<div class="bloque__linea">${ICO.lugar}<span class="valor">${esc(texto)}</span></div>`);
  }
  if (e.telefono) {
    const wa = waLink(e);
    filas.push(`<div class="bloque__linea">${ICO.tel}<span class="valor">${esc(e.telefono)}</span>
      ${wa ? `<a class="etiqueta etiqueta--ok" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      <a class="etiqueta" href="${esc(telLink(e))}">Llamar</a></div>`);
  }
  if (e.email) {
    filas.push(`<a class="bloque__linea" href="${esc(mailLink(e))}">${ICO.sobre}<span class="valor">${esc(e.email)}</span></a>`);
  }

  const equipo = tieneEquipo(e) ? `
    <div class="bloque">
      ${e.equipo.map((p) => `
        <div class="bloque__linea">
          ${ICO.equipo}
          <span class="valor">${esc(p.nombre || 'Sin nombre')}</span>
          <b>${esc(moneda(p.monto))}</b>
          <span class="etiqueta ${p.pagado ? 'etiqueta--ok' : 'etiqueta--alerta'}">${p.pagado ? 'Pagado' : 'A pagar'}</span>
        </div>`).join('')}
    </div>
    <div class="neto">
      <span>Te queda</span>
      <b>${esc(moneda(neto(e)))}</b>
    </div>` : '';

  const links = (e.links || []).length ? `
    <div class="bloque">
      ${e.links.map((l) => `<a class="bloque__linea" href="${esc(l.url)}" target="_blank" rel="noopener">${ICO.link}<span class="valor">${esc(l.label)}</span></a>`).join('')}
    </div>` : '';

  abrirHoja(`
    <div class="hoja" role="dialog" aria-modal="true">
      ${cabeceraHoja('Evento', { accionDerecha: 'editar', etiquetaDerecha: 'Editar' })}
      <div class="hoja__cuerpo ficha">
        <div class="ficha__estado" style="color:${t.color}">
          <i class="punto" style="background:${t.color}"></i>
          ${esc(t.label)} · ${esc(estadoLabel(e.estado))}
          ${e.fecha < hoyISO() ? '' : ` · ${esc(etiquetaRelativa(e.fecha))}`}
        </div>

        <h1>${esc(e.titulo)}</h1>
        ${e.cliente && e.cliente !== e.titulo ? `<p class="ficha__cliente">${esc(e.cliente)}</p>` : ''}

        <div class="ficha__cuando">
          ${ICO.reloj}
          <div>
            <b>${esc(cap(formatLarga(e.fecha)))}</b>
            <span>${esc(rangoHorario(e.horaInicio, e.horaFin))}</span>
          </div>
        </div>

        ${filas.length ? `<div class="bloque">${filas.join('')}</div>` : ''}

        ${e.precio || e.sena ? `
          <div class="dinero">
            <div><span>Precio</span><b>${esc(moneda(e.precio))}</b></div>
            <div><span>Seña</span><b>${esc(moneda(e.sena))}</b></div>
            <div><span>Saldo</span><b>${esc(moneda(debe))}</b></div>
          </div>` : ''}

        ${equipo}

        ${e.notas ? `<div class="bloque"><p class="notas">${esc(e.notas)}</p></div>` : ''}
        ${links}

        <div class="acciones">
          <button class="btn" data-accion="editar" type="button">${ICO.editar} Editar</button>
          <button class="btn" data-accion="ics-evento" data-id="${e.id}" type="button">${ICO.calendario} Calendario</button>
          <button class="btn" data-accion="compartir" data-id="${e.id}" type="button">${ICO.compartir} Compartir</button>
          <button class="btn" data-accion="duplicar" data-id="${e.id}" type="button">${ICO.duplicar} Duplicar</button>
          <button class="btn btn--peligro" data-accion="borrar" data-id="${e.id}" type="button">${ICO.basura} Eliminar evento</button>
        </div>
      </div>
    </div>`);
}

/* ---------- formulario ---------------------------------------------------- */

function abrirFormulario({ id = null, fecha = null, plantilla = null } = {}) {
  const base = id ? porId(id) : plantilla ? { ...plantilla, id: nuevoId() } : eventoVacio(fecha || hoyISO());
  const e = normalizar(base);
  S.editandoId = id;
  S.equipoDraft = (e.equipo || []).map((p) => ({ ...p }));
  S.linksDraft = (e.links || []).map((l) => ({ ...l }));

  const tipos = TIPOS.map((t) => `
    <button type="button" data-tipo="${t.id}" aria-pressed="${e.tipo === t.id}">
      <i class="punto" style="background:${t.color}"></i>${esc(t.corto)}
    </button>`).join('');

  abrirHoja(`
    <div class="hoja" role="dialog" aria-modal="true">
      <form id="form-evento" novalidate>
        ${cabeceraHoja(id ? 'Editar evento' : 'Nuevo evento')}
        <div class="hoja__cuerpo">

          <div class="grupo">
            <p class="rotulo">La sesión</p>
            <label class="campo">
              <span class="campo__eti">Título</span>
              <input id="f-titulo" type="text" value="${esc(e.titulo === 'Sesión sin título' ? '' : e.titulo)}" placeholder="Boda Ana y Luis" autocomplete="off">
            </label>
            <label class="campo">
              <span class="campo__eti">Cliente</span>
              <input id="f-cliente" type="text" value="${esc(e.cliente)}" placeholder="Ana y Luis" autocomplete="off">
            </label>
            <div class="tipos" id="f-tipos">${tipos}</div>
          </div>

          <div class="grupo">
            <p class="rotulo">Cuándo</p>
            <div class="fila fila--fecha">
              <label class="campo">
                <span class="campo__eti">Fecha</span>
                <input id="f-fecha" type="date" value="${esc(e.fecha)}">
              </label>
              <label class="campo">
                <span class="campo__eti">Desde</span>
                <input id="f-inicio" type="time" value="${esc(e.horaInicio)}">
              </label>
              <label class="campo">
                <span class="campo__eti">Hasta</span>
                <input id="f-fin" type="time" value="${esc(e.horaFin)}">
              </label>
            </div>
            <label class="campo">
              <span class="campo__eti">Recordatorio (al exportar al calendario)</span>
              <select id="f-recordatorio">
                ${RECORDATORIOS.map((r) => `<option value="${r.id}" ${e.recordatorio === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="grupo">
            <p class="rotulo">Dónde</p>
            <label class="campo">
              <span class="campo__eti">Lugar</span>
              <input id="f-lugar" type="text" value="${esc(e.lugar)}" placeholder="Estancia La Paz" autocomplete="off">
            </label>
            <label class="campo">
              <span class="campo__eti">Dirección</span>
              <input id="f-direccion" type="text" value="${esc(e.direccion)}" placeholder="Ruta 8 km 12" autocomplete="off">
            </label>
          </div>

          <div class="grupo">
            <p class="rotulo">Plata</p>
            <div class="fila fila--2">
              <label class="campo">
                <span class="campo__eti">Precio</span>
                <input id="f-precio" type="text" inputmode="decimal" value="${e.precio ? e.precio : ''}" placeholder="850000">
              </label>
              <label class="campo">
                <span class="campo__eti">Seña cobrada</span>
                <input id="f-sena" type="text" inputmode="decimal" value="${e.sena ? e.sena : ''}" placeholder="300000">
              </label>
            </div>
            <label class="campo">
              <span class="campo__eti">Estado</span>
              <select id="f-estado">
                ${ESTADOS.map((s) => `<option value="${s.id}" ${e.estado === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
              </select>
            </label>
            <label class="interruptor">
              <span>Fotos entregadas</span>
              <input type="checkbox" id="f-entregado" ${e.entregado ? 'checked' : ''}><i class="pista"></i>
            </label>
            <label class="campo">
              <span class="campo__eti">Fecha de entrega</span>
              <input id="f-entrega" type="date" value="${esc(e.fechaEntrega)}">
            </label>
          </div>

          <div class="grupo">
            <p class="rotulo">Asistente / colega</p>
            <div id="equipo-lista"></div>
            <button class="btn btn--chico btn--fantasma" data-accion="agregar-equipo" type="button">${ICO.mas} Agregar persona</button>
            <p class="ayuda">Lo que le pagás a cada uno se descuenta de lo que cobrás.</p>
            <div class="total-equipo" id="equipo-total"></div>
          </div>

          <div class="grupo">
            <p class="rotulo">Contacto</p>
            <div class="fila fila--2">
              <label class="campo">
                <span class="campo__eti">Teléfono</span>
                <input id="f-tel" type="tel" value="${esc(e.telefono)}" placeholder="11 5555 5555" autocomplete="off">
              </label>
              <label class="campo">
                <span class="campo__eti">Email</span>
                <input id="f-email" type="email" value="${esc(e.email)}" placeholder="ana@mail.com" autocomplete="off">
              </label>
            </div>
          </div>

          <div class="grupo">
            <p class="rotulo">Notas y links</p>
            <label class="campo">
              <span class="campo__eti">Notas</span>
              <textarea id="f-notas" placeholder="Llevar 2 flashes, baterías. Entrada por el portón de atrás.">${esc(e.notas)}</textarea>
            </label>
            <div id="links-lista"></div>
            <button class="btn btn--chico btn--fantasma" data-accion="agregar-link" type="button">${ICO.mas} Agregar link</button>
          </div>

        </div>
        <div class="hoja__pie">
          <button class="btn btn--fantasma" data-accion="cerrar-hoja" type="button">Cancelar</button>
          <button class="btn btn--claro" data-accion="guardar" type="button">${ICO.check} Guardar</button>
        </div>
      </form>
    </div>`);

  pintarEquipo();
  pintarLinks();

  $('#equipo-lista').addEventListener('input', actualizarTotalEquipo);
  $('#f-precio').addEventListener('input', actualizarTotalEquipo);

  $$('#f-tipos button').forEach((b) => {
    b.addEventListener('click', () => {
      $$('#f-tipos button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      vibrar();
    });
  });

  $('#form-evento').addEventListener('submit', (ev) => { ev.preventDefault(); guardarFormulario(); });

  $('#f-inicio').addEventListener('change', () => {
    const ini = $('#f-inicio').value;
    const fin = $('#f-fin');
    if (ini && !fin.value) {
      const [h, m] = ini.split(':').map(Number);
      const f = new Date(2000, 0, 1, h, m + 180);
      fin.value = `${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`;
    }
  });
}

function pintarEquipo() {
  const cont = $('#equipo-lista');
  if (!cont) return;
  cont.innerHTML = S.equipoDraft.map((p, i) => `
    <div class="fila-equipo" data-i="${i}">
      <input class="eq-nombre" type="text" value="${esc(p.nombre || '')}" placeholder="Franco" autocomplete="off">
      <input class="eq-monto" type="text" inputmode="decimal" value="${p.monto ? p.monto : ''}" placeholder="200000">
      <button type="button" class="eq-pagado" data-accion="toggle-equipo" data-i="${i}" aria-pressed="${p.pagado ? 'true' : 'false'}" aria-label="Le pagué">${ICO.check}</button>
      <button type="button" data-accion="quitar-equipo" data-i="${i}" aria-label="Quitar">${ICO.basura}</button>
    </div>`).join('');
  actualizarTotalEquipo();
}

function leerEquipo() {
  return $$('#equipo-lista .fila-equipo').map((f) => ({
    nombre: f.querySelector('.eq-nombre').value.trim(),
    monto: Number(String(f.querySelector('.eq-monto').value).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0,
    pagado: f.querySelector('.eq-pagado').getAttribute('aria-pressed') === 'true',
  })).filter((p) => p.nombre || p.monto > 0);
}

function actualizarTotalEquipo() {
  const el = $('#equipo-total');
  if (!el) return;
  const filas = leerEquipo();
  if (!filas.length) { el.textContent = ''; return; }
  const total = filas.reduce((a, p) => a + p.monto, 0);
  const precio = Number(String($('#f-precio').value).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
  const queda = precio - total;
  el.innerHTML = `Al equipo: <b>${esc(moneda(total))}</b>` +
    (precio ? ` · Te queda: <b class="${queda < 0 ? 'negativo' : ''}">${esc(moneda(queda))}</b>` : '');
}

function pintarLinks() {
  const cont = $('#links-lista');
  if (!cont) return;
  cont.innerHTML = S.linksDraft.map((l, i) => `
    <div class="fila-link" data-i="${i}">
      <input class="link-nombre" type="text" value="${esc(l.label || '')}" placeholder="Drive" autocomplete="off">
      <input class="link-url" type="url" value="${esc(l.url || '')}" placeholder="https://…" inputmode="url" autocomplete="off">
      <button type="button" data-accion="quitar-link" data-i="${i}" aria-label="Quitar">${ICO.basura}</button>
    </div>`).join('');
}

function leerLinks() {
  return $$('#links-lista .fila-link').map((f) => ({
    label: f.querySelector('.link-nombre').value.trim(),
    url: f.querySelector('.link-url').value.trim(),
  })).filter((l) => l.url);
}

async function guardarFormulario() {
  const val = (id) => ($('#' + id)?.value ?? '').trim();
  const tipoBtn = $('#f-tipos button[aria-pressed="true"]');
  const previo = S.editandoId ? porId(S.editandoId) : null;

  const datos = normalizar({
    ...(previo || eventoVacio()),
    id: S.editandoId || (previo ? previo.id : nuevoId()),
    titulo: val('f-titulo'),
    cliente: val('f-cliente'),
    tipo: tipoBtn ? tipoBtn.dataset.tipo : 'otro',
    fecha: val('f-fecha') || hoyISO(),
    horaInicio: val('f-inicio'),
    horaFin: val('f-fin'),
    lugar: val('f-lugar'),
    direccion: val('f-direccion'),
    estado: val('f-estado') || 'confirmado',
    precio: Number(String(val('f-precio')).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0,
    sena: Number(String(val('f-sena')).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0,
    entregado: $('#f-entregado').checked,
    fechaEntrega: val('f-entrega'),
    recordatorio: val('f-recordatorio') || '1d',
    telefono: val('f-tel'),
    email: val('f-email'),
    notas: $('#f-notas').value,
    equipo: leerEquipo(),
    links: leerLinks(),
  });

  if (datos.horaInicio && datos.horaFin && datos.horaFin < datos.horaInicio) {
    toast('La hora de fin es anterior a la de inicio');
    return;
  }
  if (datos.precio > 0 && datos.sena > datos.precio) {
    toast('La seña no puede superar el precio');
    return;
  }

  guardarEvento(datos);
  S.editandoId = null;
  cerrarHoja();
  vibrar(12);
  pintar();
  toast(previo ? 'Evento actualizado' : 'Evento guardado');
  sincronizarAuto();
}

/* ------------------------------------------------------------------- nube */

let timerSync = null;

function leerConfigDeFormulario() {
  const url = $('#sync-url') ? limpiarUrl($('#sync-url').value) : S.sync.url;
  const token = $('#sync-token') ? $('#sync-token').value.trim() : S.sync.token;
  S.sync = { ...S.sync, url, token };
  guardarConfig(S.sync);
  return S.sync;
}

async function sincronizarAhora({ silencioso = false } = {}) {
  const config = leerConfigDeFormulario();
  if (!configurada(config)) {
    if (!silencioso) toast('Falta conectar la nube');
    return;
  }
  if (S.sincronizando) return;
  S.sincronizando = true;
  if (!silencioso) toast('Sincronizando…');

  try {
    const r = await sincronizarNube(config, S.eventos);
    S.eventos = ordenar(r.eventos.map(normalizar));
    await store.reemplazarTodo(S.eventos);
    S.sync = { ...S.sync, ultima: new Date().toISOString(), resultado: describirResultado(r) };
    guardarConfig(S.sync);
    if (!silencioso) toast(describirResultado(r));
    pintar();
  } catch (err) {
    S.sync = { ...S.sync, resultado: (err && err.message) || 'No se pudo sincronizar' };
    guardarConfig(S.sync);
    if (!silencioso) toast(S.sync.resultado);
    if (S.tab === 'ajustes') pintar();
  } finally {
    S.sincronizando = false;
  }
}

function sincronizarAuto() {
  if (!S.sync.auto || !configurada(S.sync)) return;
  clearTimeout(timerSync);
  timerSync = setTimeout(() => sincronizarAhora({ silencioso: true }), 2500);
}

/* ------------------------------------------------------------- respaldo */

function descargar(nombre, contenido, mime) {
  try {
    const blob = new Blob([contenido], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return true;
  } catch {
    toast('No se pudo generar el archivo');
    return false;
  }
}

function confirmar(titulo, detalle, okLabel) {
  return new Promise((resolve) => {
    const d = document.createElement('div');
    d.className = 'dialogo';
    d.innerHTML = `
      <div class="dialogo__caja" role="dialog" aria-modal="true">
        <h3>${esc(titulo)}</h3>
        <p>${esc(detalle)}</p>
        <div class="dialogo__botones">
          <button class="btn" data-r="0" type="button">Cancelar</button>
          <button class="btn btn--claro" data-r="1" type="button">${esc(okLabel)}</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    const cerrar = (v) => { d.remove(); resolve(v); };
    d.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-r]');
      if (b) cerrar(b.dataset.r === '1');
      else if (ev.target === d) cerrar(false);
    });
  });
}

async function compartirEvento(id) {
  const e = porId(id);
  if (!e) return;
  const texto = [
    e.titulo,
    e.cliente ? `Cliente: ${e.cliente}` : '',
    `${cap(formatLarga(e.fecha))} · ${rangoHorario(e.horaInicio, e.horaFin)}`,
    e.lugar ? `Lugar: ${[e.lugar, e.direccion].filter(Boolean).join(', ')}` : '',
    precioTexto(e),
    mapsLink(e),
  ].filter(Boolean).join('\n');

  if (navigator.share) {
    try { await navigator.share({ title: e.titulo, text: texto }); return; } catch { /* cancelado */ }
  }
  try {
    await navigator.clipboard.writeText(texto);
    toast('Resumen copiado');
  } catch {
    toast('No se pudo compartir');
  }
}

const precioTexto = (e) => (e.precio ? `Precio: ${moneda(e.precio)}` : '');

/* ------------------------------------------------------------------ acciones */

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-accion]');
  if (!el) return;
  const accion = el.dataset.accion;
  const id = el.dataset.id;

  switch (accion) {
    case 'tab':
      S.tab = el.dataset.tab;
      pintar({ top: true });
      break;

    case 'filtro':
      S.filtro = el.dataset.filtro;
      pintar();
      break;

    case 'ver-pasados':
      S.verPasados = !S.verPasados;
      pintar();
      break;

    case 'abrir':
      abrirDetalle(id);
      break;

    case 'nuevo':
      abrirFormulario({ fecha: hoyISO() });
      break;

    case 'editar':
      abrirFormulario({ id: id || S.detalleId || S.editandoId });
      break;

    case 'cerrar-hoja':
      S.editandoId = null;
      S.detalleId = null;
      cerrarHoja();
      break;

    case 'guardar':
      guardarFormulario();
      break;

    case 'borrar':
      confirmar('¿Eliminar este evento?', 'Se borra del teléfono y de la nube. No se puede deshacer.', 'Eliminar')
        .then((ok) => { if (ok) borrarEvento(id); });
      break;

    case 'duplicar': {
      const e = porId(id);
      if (!e) break;
      cerrarHoja();
      setTimeout(() => abrirFormulario({ plantilla: { ...e, titulo: e.titulo + ' (copia)' } }), 240);
      break;
    }

    case 'compartir':
      compartirEvento(id);
      break;

    case 'ics-evento': {
      const e = porId(id);
      if (!e) break;
      const ics = calendarioICS([e], { nombre: e.titulo });
      if (descargar(nombreArchivoICS([e]), ics, 'text/calendar;charset=utf-8')) {
        toast('Archivo .ics listo: abrilo para agregarlo');
      }
      break;
    }

    case 'exportar-ics': {
      const lista = eventosVisibles(S.eventos);
      if (!lista.length) { toast('No hay eventos'); break; }
      if (descargar(nombreArchivoICS(lista), calendarioICS(lista), 'text/calendar;charset=utf-8')) {
        toast(`${lista.length} eventos al calendario`);
      }
      break;
    }

    case 'exportar-json': {
      const lista = eventosVisibles(S.eventos);
      if (!lista.length) { toast('No hay eventos'); break; }
      const datos = JSON.stringify({ version: 2, exportado: new Date().toISOString(), eventos: lista }, null, 2);
      if (descargar(`agenda-tribu_${hoyISO()}.json`, datos, 'application/json')) toast('Copia de seguridad descargada');
      break;
    }

    case 'sync-ahora':
      sincronizarAhora();
      break;

    case 'agregar-equipo': {
      const actuales = leerEquipo();
      S.equipoDraft = [...actuales, { nombre: '', monto: 0, pagado: false }];
      pintarEquipo();
      const ultimo = $('#equipo-lista .fila-equipo:last-child .eq-nombre');
      if (ultimo) ultimo.focus();
      break;
    }

    case 'quitar-equipo': {
      const i = Number(el.dataset.i);
      const actuales = leerEquipo();
      S.equipoDraft = actuales.filter((_, idx) => idx !== i);
      pintarEquipo();
      break;
    }

    case 'toggle-equipo': {
      const pagado = el.getAttribute('aria-pressed') === 'true';
      el.setAttribute('aria-pressed', pagado ? 'false' : 'true');
      vibrar();
      break;
    }

    case 'agregar-link': {
      const actuales = leerLinks();
      S.linksDraft = [...actuales, { label: '', url: '' }];
      pintarLinks();
      const ultimo = $('#links-lista .fila-link:last-child .link-nombre');
      if (ultimo) ultimo.focus();
      break;
    }

    case 'quitar-link': {
      const i = Number(el.dataset.i);
      const actuales = leerLinks();
      S.linksDraft = actuales.filter((_, idx) => idx !== i);
      pintarLinks();
      break;
    }

    default:
      break;
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target && ev.target.id === 'buscador') {
    S.busqueda = ev.target.value;
    const cont = $('#lista-agenda');
    if (cont) cont.innerHTML = bloqueLista();
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('#hojas .hoja')) {
    S.editandoId = null;
    S.detalleId = null;
    cerrarHoja();
  }
});

window.addEventListener('scroll', marcarCabecera, { passive: true });

/* ------------------------------------------------------------------ arranque */

function registrarServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

if (document.readyState === 'complete') registrarServiceWorker();
else window.addEventListener('load', registrarServiceWorker, { once: true });

async function iniciar() {
  await cargarDireccionIncluida();
  await sembrarSiHaceFalta();

  try {
    const crudos = await store.cargarTodo();
    S.eventos = ordenar(crudos.map(normalizar));
  } catch (err) {
    console.warn(err);
    S.eventos = [];
  }

  S.tab = 'hoy';
  pintar();

  if (configurada(S.sync)) {
    setTimeout(() => sincronizarAhora({ silencioso: true }), 1200);
  }
  window.addEventListener('online', sincronizarAuto);
}

iniciar();
