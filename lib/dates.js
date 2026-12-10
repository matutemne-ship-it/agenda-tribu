/* Fechas y horas en formato local. Todo se guarda como 'YYYY-MM-DD' + 'HH:mm'
   para evitar problemas de zona horaria. */

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const DIAS_MIN = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

const pad = (n) => String(n).padStart(2, '0');

export function toISO(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromISO(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

export function hoyISO() {
  return toISO(new Date());
}

export function mesActual() {
  const d = new Date();
  return { y: d.getFullYear(), m: d.getMonth() };
}

export function addDias(iso, n) {
  const d = fromISO(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Días de diferencia (b - a). Usa UTC para no romperse con cambios de horario. */
export function difDias(a, b) {
  const da = fromISO(a);
  const db = fromISO(b);
  if (!da || !db) return 0;
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((ub - ua) / 86400000);
}

export function esHoy(iso) { return iso === hoyISO(); }

export function anioDe(iso) { const d = fromISO(iso); return d ? d.getFullYear() : 0; }

export function formatLarga(iso) {
  const d = fromISO(iso);
  if (!d) return '';
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function formatMedia(iso) {
  const d = fromISO(iso);
  if (!d) return '';
  return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

export function formatCorta(iso) {
  const d = fromISO(iso);
  if (!d) return '';
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function labelMes(y, m) {
  const nombre = MESES[m] || '';
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${y}`;
}

export function diasEnMes(y, m) {
  return new Date(y, m + 1, 0).getDate();
}

/** 0 = lunes ... 6 = domingo (semana que empieza el lunes) */
export function diaSemanaLunes(y, m, d) {
  return (new Date(y, m, d).getDay() + 6) % 7;
}

/** Grilla de 6 semanas para el mes, con celdas fuera de mes marcadas. */
export function grillaMes(y, m) {
  const primero = diaSemanaLunes(y, m, 1);
  const total = diasEnMes(y, m);
  const celdas = [];
  for (let i = 0; i < 42; i++) {
    const num = i - primero + 1;
    const fecha = new Date(y, m, num);
    celdas.push({
      iso: toISO(fecha),
      dia: fecha.getDate(),
      enMes: num >= 1 && num <= total,
      otroMes: num < 1 ? -1 : num > total ? 1 : 0,
    });
  }
  // recortar la última semana si sobra
  while (celdas.length > 35 && celdas[celdas.length - 7].otroMes === 1) celdas.splice(celdas.length - 7, 7);
  return celdas;
}

export function rangoHorario(ini, fin) {
  if (!ini && !fin) return 'Todo el día';
  if (ini && fin) return `${ini} – ${fin}`;
  return ini || fin;
}

export function parseFecha(input) {
  if (!input) return '';
  const s = String(input).trim();
  if (!s) return '';

  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;

  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(s);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += y < 70 ? 2000 : 1900;
    return `${y}-${pad(m[2])}-${pad(m[1])}`;
  }

  m = /^(\d{1,2})\s*(?:de\s+)?([a-záéíóú]+)\.?\s*(?:de\s+|del\s+)?(\d{4})?$/i.exec(s);
  if (m) {
    const idx = MESES.findIndex((x) => x.startsWith(m[2].toLowerCase().slice(0, 3)));
    if (idx >= 0) {
      const y = m[3] ? Number(m[3]) : new Date().getFullYear();
      return `${y}-${pad(idx + 1)}-${pad(m[1])}`;
    }
  }
  return '';
}

export function parseHora(input) {
  if (input === null || input === undefined || input === '') return '';
  const raw = String(input).trim().toLowerCase().replace(/\s*(hs?|horas?)\.?$/i, '');
  if (!raw) return '';

  let m = /^(\d{1,2})[:.h](\d{2})$/.exec(raw);
  let h, min;
  if (m) { h = Number(m[1]); min = Number(m[2]); }
  else {
    m = /^(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)?$/.exec(raw);
    if (!m) return '';
    h = Number(m[1]); min = 0;
    const suf = m[2];
    if (suf && suf.startsWith('p') && h < 12) h += 12;
    if (suf && suf.startsWith('a') && h === 12) h = 0;
  }
  if (!(h >= 0 && h <= 23) || !(min >= 0 && min <= 59)) return '';
  return `${pad(h)}:${pad(min)}`;
}

export function aMinutos(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** "hace 3 días", "en 2 días", "hoy", "mañana" */
export function etiquetaRelativa(iso) {
  const d = difDias(hoyISO(), iso);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  if (d > 1) return `en ${d} días`;
  return `hace ${Math.abs(d)} días`;
}
