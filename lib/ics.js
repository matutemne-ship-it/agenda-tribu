/* Exportación a calendario (.ics) para que iPhone/Android avisen con alarma nativa. */

import { recordatorioInfo, totalEquipo } from './model.js';

const CRLF = '\r\n';

function esc(texto) {
  return String(texto == null ? '' : texto)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Pliega líneas a 75 octetos como pide el estándar iCalendar. */
function plegar(linea) {
  const bytes = new TextEncoder();
  if (bytes.encode(linea).length <= 75) return linea;
  const partes = [];
  let actual = '';
  let largo = 0;
  for (const ch of linea) {
    const n = bytes.encode(ch).length;
    if (largo + n > 74) {
      partes.push(actual);
      actual = ' ' + ch;
      largo = 1 + n;
    } else {
      actual += ch;
      largo += n;
    }
  }
  partes.push(actual);
  return partes.join(CRLF);
}

const pad = (n) => String(n).padStart(2, '0');

function dtStamp(fecha = new Date()) {
  return (
    fecha.getUTCFullYear() +
    pad(fecha.getUTCMonth() + 1) +
    pad(fecha.getUTCDate()) +
    'T' +
    pad(fecha.getUTCHours()) +
    pad(fecha.getUTCMinutes()) +
    pad(fecha.getUTCSeconds()) +
    'Z'
  );
}

function sumarDia(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const f = new Date(y, m - 1, d);
  f.setDate(f.getDate() + 1);
  return `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`;
}

const sinGuiones = (iso) => String(iso || '').replace(/-/g, '');
const hhmmss = (hora) => String(hora || '09:00').replace(':', '') + '00';

function descripcion(e) {
  const l = [];
  if (e.cliente && e.cliente !== e.titulo) l.push(`Cliente: ${e.cliente}`);
  if (e.tipo) l.push(`Tipo: ${e.tipo}`);
  if (e.lugar) l.push(`Lugar: ${e.lugar}`);
  if (e.direccion) l.push(`Dirección: ${e.direccion}`);
  if (e.precio) l.push(`Precio: ${e.precio}`);
  if (e.sena) l.push(`Seña: ${e.sena}`);
  if (e.telefono) l.push(`Teléfono: ${e.telefono}`);
  if (e.equipo && e.equipo.length) {
    l.push(`Equipo: ${e.equipo.map((p) => `${p.nombre || 'sin nombre'} (${p.monto || 0})`).join(', ')}`);
    l.push(`Costo equipo: ${totalEquipo(e)}`);
  }
  if (e.notas) l.push(`Notas: ${e.notas}`);
  (e.links || []).forEach((link) => l.push(`${link.label}: ${link.url}`));
  l.push('— Generado con Agenda Foto');
  return l.join('\n');
}

export function eventoICS(e, ahora = new Date()) {
  const info = recordatorioInfo(e.recordatorio);
  const lineas = ['BEGIN:VEVENT'];
  lineas.push(plegar(`UID:${e.id}@agenda-foto`));
  lineas.push(plegar(`DTSTAMP:${dtStamp(ahora)}`));

  if (e.horaInicio) {
    lineas.push(plegar(`DTSTART:${sinGuiones(e.fecha)}T${hhmmss(e.horaInicio)}`));
    if (e.horaFin) lineas.push(plegar(`DTEND:${sinGuiones(e.fecha)}T${hhmmss(e.horaFin)}`));
    else {
      const [h, m] = e.horaInicio.split(':').map(Number);
      const fin = new Date(2000, 0, 1, h, m + 60);
      lineas.push(plegar(`DTEND:${sinGuiones(e.fecha)}T${pad(fin.getHours())}${pad(fin.getMinutes())}00`));
    }
  } else {
    lineas.push(`DTSTART;VALUE=DATE:${sinGuiones(e.fecha)}`);
    lineas.push(`DTEND;VALUE=DATE:${sinGuiones(sumarDia(e.fecha))}`);
  }

  lineas.push(plegar(`SUMMARY:${esc(e.titulo)}`));
  const loc = [e.lugar, e.direccion].filter(Boolean).join(', ');
  if (loc) lineas.push(plegar(`LOCATION:${esc(loc)}`));
  lineas.push(plegar(`DESCRIPTION:${esc(descripcion(e))}`));

  if (e.estado === 'confirmado') lineas.push('STATUS:CONFIRMED');
  else if (e.estado === 'a_confirmar') lineas.push('STATUS:TENTATIVE');
  else if (e.estado === 'cancelado') lineas.push('STATUS:CANCELLED');

  if (e.tipo) lineas.push(plegar(`CATEGORIES:${esc(e.tipo)}`));

  if (info.trigger) {
    lineas.push('BEGIN:VALARM');
    lineas.push('ACTION:DISPLAY');
    lineas.push(plegar(`DESCRIPTION:${esc('Recordatorio: ' + e.titulo)}`));
    lineas.push(`TRIGGER:${info.trigger}`);
    lineas.push('END:VALARM');
  }
  lineas.push('END:VEVENT');
  return lineas.join(CRLF);
}

export function calendarioICS(eventos, { nombre = 'Agenda fotográfica', ahora = new Date() } = {}) {
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Agenda Foto//Agenda fotografica//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    plegar(`X-WR-CALNAME:${esc(nombre)}`),
  ];
  for (const e of eventos) lineas.push(eventoICS(e, ahora));
  lineas.push('END:VCALENDAR');
  return lineas.join(CRLF) + CRLF;
}

export function nombreArchivoICS(eventos) {
  if (eventos.length === 1) {
    const e = eventos[0];
    const base = `${e.fecha}_${(e.titulo || 'evento').slice(0, 30)}`;
    return base.replace(/[^\w\-]+/g, '_').replace(/_+/g, '_') + '.ics';
  }
  return `agenda-foto_${new Date().toISOString().slice(0, 10)}.ics`;
}
