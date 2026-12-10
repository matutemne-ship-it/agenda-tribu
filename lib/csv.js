/* Importación y exportación: CSV / TSV (lo que exporta Google Sheets o Excel). */

import { parseFecha, parseHora } from './dates.js';
import { TIPOS, ESTADOS, RECORDATORIOS, normalizar, nuevoId, parseNumero } from './model.js';

export { parseNumero };

export const COLUMNAS = [
  { key: 'cliente', header: 'Cliente', aliases: ['cliente', 'nombre', 'nombre cliente', 'contacto'] },
  { key: 'titulo', header: 'Evento', aliases: ['evento', 'sesion', 'sesión', 'titulo', 'título', 'trabajo', 'descripcion', 'descripción'] },
  { key: 'tipo', header: 'Tipo', aliases: ['tipo', 'tipo de sesion', 'tipo de sesión', 'categoria', 'categoría'] },
  { key: 'fecha', header: 'Fecha', aliases: ['fecha', 'dia', 'día', 'fecha evento', 'fecha de sesion'] },
  { key: 'horaInicio', header: 'Hora inicio', aliases: ['hora inicio', 'hora', 'inicio', 'desde', 'hora de inicio', 'horario'] },
  { key: 'horaFin', header: 'Hora fin', aliases: ['hora fin', 'fin', 'hasta', 'hora de fin'] },
  { key: 'lugar', header: 'Lugar', aliases: ['lugar', 'locacion', 'locación', 'salon', 'salón', 'venue', 'ciudad'] },
  { key: 'direccion', header: 'Dirección', aliases: ['direccion', 'dirección', 'domicilio', 'dirección del evento'] },
  { key: 'estado', header: 'Estado', aliases: ['estado', 'status', 'situacion', 'situación'] },
  { key: 'precio', header: 'Precio', aliases: ['precio', 'total', 'importe', 'valor', 'monto', 'presupuesto'] },
  { key: 'sena', header: 'Seña', aliases: ['seña', 'sena', 'anticipo', 'pagado', 'seña cobrada', 'reserva'] },
  { key: 'entregado', header: 'Entregado', aliases: ['entregado', 'entrega', 'entregadas', 'fotos entregadas'] },
  { key: 'fechaEntrega', header: 'Fecha entrega', aliases: ['fecha entrega', 'fecha de entrega', 'entrega el'] },
  { key: 'recordatorio', header: 'Recordatorio', aliases: ['recordatorio', 'aviso', 'alarma', 'alerta'] },
  { key: 'telefono', header: 'Teléfono', aliases: ['telefono', 'teléfono', 'celular', 'whatsapp', 'tel'] },
  { key: 'email', header: 'Email', aliases: ['email', 'mail', 'correo', 'e-mail'] },
  { key: 'notas', header: 'Notas', aliases: ['notas', 'observaciones', 'comentarios', 'detalle', 'detalles'] },
  { key: 'equipo', header: 'Equipo', aliases: ['equipo', 'asistente', 'asistentes', 'colegas', 'colaboradores', 'equipo de trabajo'] },
  { key: 'links', header: 'Links', aliases: ['links', 'enlaces', 'link', 'archivos'] },
];

export const PLANTILLA_HEADERS = COLUMNAS.map((c) => c.header);

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function parseDelimited(text) {
  const src = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!src.trim()) return [];

  const primeraLinea = src.split('\n')[0];
  const tabs = (primeraLinea.match(/\t/g) || []).length;
  const puntoYComa = (primeraLinea.match(/;/g) || []).length;
  const comas = (primeraLinea.match(/,/g) || []).length;
  let delim = ',';
  if (tabs > 0 && tabs >= puntoYComa && tabs >= comas) delim = '\t';
  else if (puntoYComa > comas) delim = ';';

  const filas = [];
  let fila = [];
  let campo = '';
  let enComillas = false;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (enComillas) {
      if (c === '"') {
        if (src[i + 1] === '"') { campo += '"'; i++; }
        else enComillas = false;
      } else campo += c;
      continue;
    }
    if (c === '"' && campo === '') { enComillas = true; continue; }
    if (c === delim) { fila.push(campo); campo = ''; continue; }
    if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; continue; }
    campo += c;
  }
  fila.push(campo);
  filas.push(fila);

  return filas.filter((f) => f.some((c) => String(c).trim() !== ''));
}

const REGLAS = [
  { key: 'fechaEntrega', re: /\bfecha (de )?entrega\b|\bentrega el\b/ },
  { key: 'horaFin', re: /\b(hora )?(fin|hasta|termina)\b/ },
  { key: 'horaInicio', re: /\b(hora de )?(inicio|inicia|empieza|desde)\b|\bhorario\b|\bhora\b/ },
  { key: 'fecha', re: /\bfecha\b|\bdia\b/ },
  { key: 'entregado', re: /\b(entregad[oa]s?|fotos entregadas)\b/ },
  { key: 'cliente', re: /\b(cliente|nombre|contacto|persona)\b/ },
  { key: 'titulo', re: /\b(evento|sesion|titulo|trabajo|descripcion|servicio)\b/ },
  { key: 'tipo', re: /\b(tipo|categoria|rubro)\b/ },
  { key: 'lugar', re: /\b(lugar|locacion|salon|venue|ciudad|zona)\b/ },
  { key: 'direccion', re: /\b(direccion|domicilio|calle)\b/ },
  { key: 'estado', re: /\b(estado|status|situacion)\b/ },
  { key: 'precio', re: /\b(precio|total|importe|valor|monto|presupuesto|costo)\b/ },
  { key: 'sena', re: /\b(sena|anticipo|reserva|pagado)\b/ },
  { key: 'recordatorio', re: /\b(recordatorio|aviso|alarma|alerta)\b/ },
  { key: 'telefono', re: /\b(telefono|celular|whatsapp|tel|movil)\b/ },
  { key: 'email', re: /\b(email|mail|correo)\b/ },
  { key: 'notas', re: /\b(notas?|observaciones|comentarios?|detalles?)\b/ },
  { key: 'equipo', re: /\b(equipo|asistentes?|colegas?|colaborador(es)?)\b/ },
  { key: 'links', re: /\b(links?|enlaces?|archivos?|drive)\b/ },
];

/**
 * Asigna columnas por reglas ordenadas (gana la primera que coincide), así
 * "Fecha del evento" cae en Fecha y no en Evento.
 */
export function detectarMapeo(headers) {
  const mapa = {};
  const usados = new Set();
  headers.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    for (const regla of REGLAS) {
      if (usados.has(regla.key)) continue;
      if (regla.re.test(n)) {
        mapa[regla.key] = i;
        usados.add(regla.key);
        return;
      }
    }
  });
  return mapa;
}

function parseTipo(v) {
  const n = norm(v);
  if (!n) return '';
  if (n.includes('boda') || n.includes('casamiento') || n.includes('wedding')) return 'boda';
  if (n.includes('book') || n.includes('retrato') || n.includes('sesion') || n.includes('cumple') || n.includes('embarazo') || n.includes('familia')) return 'book';
  if (n.includes('evento') || n.includes('fiesta') || n.includes('corporativo') || n.includes('show') || n.includes('conferencia')) return 'evento';
  if (n.includes('producto') || n.includes('catalogo') || n.includes('gastronom') || n.includes('comercial')) return 'producto';
  return 'otro';
}

function parseEstado(v) {
  const n = norm(v);
  if (!n) return '';
  if (n.includes('cancel')) return 'cancelado';
  if (n.includes('realiz') || n.includes('hecho') || n.includes('complet')) return 'realizado';
  if (n.includes('a confirmar') || n.includes('pend') || n.includes('duda') || n.includes('tentativ') || n.includes('sin confirmar')) return 'a_confirmar';
  if (n.includes('confirm')) return 'confirmado';
  return '';
}

function parseBool(v) {
  const n = norm(v);
  return ['si', 'sí', 's', 'yes', 'y', 'true', '1', 'x', 'ok', 'hecho', 'entregado', 'entregadas'].includes(n);
}

function parseRecordatorio(v) {
  const n = norm(v);
  if (!n || n.includes('no') || n.includes('sin') || n === '0') return 'none';
  const m = /(\d+)/.exec(n);
  const dias = m ? Number(m[1]) : 1;
  if (n.includes('hora') || n.includes('hr')) return '2h';
  if (dias >= 7 || n.includes('semana')) return '7d';
  if (dias === 3) return '3d';
  if (dias === 2) return '2d';
  return '1d';
}

function parseLinks(v) {
  const s = String(v || '').trim();
  if (!s) return [];
  return s
    .split(/[\n;]+/)
    .map((parte) => parte.trim())
    .filter(Boolean)
    .map((parte) => {
      const idx = parte.indexOf('|');
      if (idx > 0) return { label: parte.slice(0, idx).trim(), url: parte.slice(idx + 1).trim() };
      if (/^https?:\/\//i.test(parte)) {
        try { return { label: new URL(parte).hostname.replace('www.', ''), url: parte }; }
        catch { return { label: 'Link', url: parte }; }
      }
      return { label: parte, url: '' };
    })
    .filter((l) => l.url);
}

function parseEquipo(v) {
  const s = String(v || '').trim();
  if (!s) return [];
  return s
    .split(/[\n;]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      const partes = t.split('|').map((x) => x.trim());
      if (partes.length >= 2) {
        return {
          nombre: partes[0],
          monto: parseNumero(partes[1]),
          pagado: /^(si|sí|s|1|true|pagado|pago)$/i.test(partes[2] || ''),
        };
      }
      const m = /^(.*?)[\s:]+[$]?\s*([\d.,]+)\s*$/.exec(t);
      if (m) return { nombre: m[1].trim(), monto: parseNumero(m[2]), pagado: false };
      return { nombre: t, monto: 0, pagado: false };
    })
    .filter((p) => p.nombre || p.monto > 0);
}

/**
 * Convierte texto pegado o exportado en eventos.
 * Devuelve { eventos, errores, avisos, mapeadas }
 */
export function importarTexto(text) {
  const filas = parseDelimited(text);
  if (filas.length < 2) return { eventos: [], errores: ['El archivo no tiene filas de datos.'], avisos: [], mapeadas: [] };

  const headers = filas[0];
  const mapa = detectarMapeo(headers);
  const claves = Object.keys(mapa);
  if (claves.length < 2) {
    return {
      eventos: [],
      errores: ['No pude reconocer las columnas. La primera fila debe tener encabezados como: Cliente, Evento, Fecha, Hora inicio…'],
      avisos: [],
      mapeadas: [],
    };
  }

  const eventos = [];
  const errores = [];
  const avisos = [];
  const hoy = new Date();
  const anioActual = hoy.getFullYear();

  for (let i = 1; i < filas.length; i++) {
    const f = filas[i];
    const get = (k) => (mapa[k] !== undefined ? String(f[mapa[k]] == null ? '' : f[mapa[k]]).trim() : '');
    if (f.every((c) => !String(c).trim())) continue;

    let fecha = parseFecha(get('fecha'));
    if (!fecha) {
      const d = parseFecha(get('fechaEntrega'));
      fecha = d || '';
    }
    if (!fecha) {
      // Si no hay fecha legible, probar si la fecha viene como número de serie de Excel
      const crudo = get('fecha');
      const serial = Number(crudo);
      if (crudo && isFinite(serial) && serial > 20000 && serial < 60000) {
        const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
        fecha = d.toISOString().slice(0, 10);
      }
    }
    if (!fecha) {
      fecha = `${anioActual}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
      avisos.push(`Fila ${i + 1}: no reconocí la fecha, se usó hoy.`);
    }

    const ev = normalizar({
      id: nuevoId(),
      cliente: get('cliente'),
      titulo: get('titulo'),
      tipo: parseTipo(get('tipo')) || 'otro',
      fecha,
      horaInicio: parseHora(get('horaInicio')),
      horaFin: parseHora(get('horaFin')),
      lugar: get('lugar'),
      direccion: get('direccion'),
      estado: parseEstado(get('estado')) || (fecha < `${anioActual}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}` ? 'realizado' : 'confirmado'),
      precio: parseNumero(get('precio')),
      sena: parseNumero(get('sena')),
      entregado: parseBool(get('entregado')),
      fechaEntrega: parseFecha(get('fechaEntrega')),
      recordatorio: parseRecordatorio(get('recordatorio')),
      telefono: get('telefono'),
      email: get('email'),
      notas: get('notas'),
      equipo: parseEquipo(get('equipo')),
      links: parseLinks(get('links')),
    });

    if (!ev.cliente && !ev.titulo && !ev.lugar) {
      errores.push(`Fila ${i + 1}: sin cliente, evento ni lugar. Se omitió.`);
      continue;
    }
    eventos.push(ev);
  }

  return { eventos, errores, avisos, mapeadas: claves };
}

export function serializarCSV(eventos, delim = ',') {
  const q = (v) => {
    const s = String(v == null ? '' : v);
    if (s.includes('"') || s.includes(delim) || s.includes('\n') || s.includes('\r')) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const linksTexto = (links) => (links || []).map((l) => `${l.label}|${l.url}`).join('; ');
  const equipoTexto = (equipo) =>
    (equipo || []).map((p) => `${p.nombre}|${p.monto}${p.pagado ? '|si' : ''}`).join('; ');

  const filas = [PLANTILLA_HEADERS.map(q).join(delim)];
  for (const e of eventos) {
    filas.push(
      [
        e.cliente,
        e.titulo,
        (TIPOS.find((t) => t.id === e.tipo) || {}).label || '',
        e.fecha,
        e.horaInicio,
        e.horaFin,
        e.lugar,
        e.direccion,
        (ESTADOS.find((x) => x.id === e.estado) || {}).label || '',
        e.precio,
        e.sena,
        e.entregado ? 'Sí' : 'No',
        e.fechaEntrega,
        (RECORDATORIOS.find((r) => r.id === e.recordatorio) || {}).label || '',
        e.telefono,
        e.email,
        e.notas,
        equipoTexto(e.equipo),
        linksTexto(e.links),
      ].map(q).join(delim)
    );
  }
  return '\uFEFF' + filas.join('\n') + '\n';
}

/** Tabla TSV para pegar directo en Google Sheets / Excel. */
export function serializarTSV(eventos) {
  return serializarCSV(eventos, '\t').replace(/^\uFEFF/, '');
}
