/* Modelo de datos de la agenda fotográfica. */

export const TIPOS = [
  { id: 'boda', label: 'Boda', corto: 'Boda', color: '#B05A7A' },
  { id: 'book', label: 'Book / Retrato', corto: 'Book', color: '#3E8E7E' },
  { id: 'evento', label: 'Evento', corto: 'Evento', color: '#C08A2E' },
  { id: 'producto', label: 'Producto', corto: 'Producto', color: '#4A7BB5' },
  { id: 'otro', label: 'Otro', corto: 'Otro', color: '#7A7468' },
];

export const ESTADOS = [
  { id: 'confirmado', label: 'Confirmado' },
  { id: 'a_confirmar', label: 'A confirmar' },
  { id: 'realizado', label: 'Realizado' },
  { id: 'cancelado', label: 'Cancelado' },
];

export const RECORDATORIOS = [
  { id: 'none', label: 'Sin recordatorio', trigger: null },
  { id: '2h', label: '2 horas antes', trigger: '-PT2H' },
  { id: '1d', label: '1 día antes', trigger: '-P1D' },
  { id: '2d', label: '2 días antes', trigger: '-P2D' },
  { id: '3d', label: '3 días antes', trigger: '-P3D' },
  { id: '7d', label: '1 semana antes', trigger: '-P7D' },
];

export function recordatorioInfo(id) {
  return RECORDATORIOS.find((r) => r.id === id) || RECORDATORIOS[2];
}

export function tipoInfo(id) {
  return TIPOS.find((t) => t.id === id) || TIPOS[TIPOS.length - 1];
}

export function estadoLabel(id) {
  const e = ESTADOS.find((x) => x.id === id);
  return e ? e.label : 'Confirmado';
}

export function recordatorioLabel(v) {
  return recordatorioInfo(v).label;
}

export function nuevoId() {
  return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function eventoVacio(fecha) {
  const hoy = new Date();
  const iso = fecha || `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  return {
    id: nuevoId(),
    titulo: '',
    cliente: '',
    tipo: 'boda',
    fecha: iso,
    horaInicio: '',
    horaFin: '',
    lugar: '',
    direccion: '',
    mapsUrl: '',
    estado: 'confirmado',
    precio: 0,
    sena: 0,
    entregado: false,
    fechaEntrega: '',
    recordatorio: '1d',
    telefono: '',
    email: '',
    notas: '',
    links: [],
    equipo: [],
    borrado: false,
    creado: new Date().toISOString(),
    modificado: new Date().toISOString(),
  };
}

const num = (v) => parseNumero(v);

/** Números con formato argentino ($ 12.500), americano (12,500.00) o simple. */
export function parseNumero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  const s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '');
  if (!s) return 0;
  const ultimoPunto = s.lastIndexOf('.');
  const ultimaComa = s.lastIndexOf(',');
  if (ultimoPunto >= 0 && ultimaComa >= 0) {
    if (ultimoPunto > ultimaComa) return Number(s.replace(/,/g, '')) || 0;
    return Number(s.replace(/\./g, '').replace(',', '.')) || 0;
  }
  if (ultimaComa >= 0) {
    const partes = s.split(',');
    if (partes.length === 2 && partes[1].length !== 3) return Number(s.replace(',', '.')) || 0;
    return Number(s.replace(/,/g, '')) || 0;
  }
  if (ultimoPunto >= 0) {
    const partes = s.split('.');
    if (partes.length === 2 && partes[1].length !== 3) return Number(s) || 0;
    return Number(s.replace(/\./g, '')) || 0;
  }
  return Number(s) || 0;
}

export function normalizar(e) {
  const base = eventoVacio();
  const out = { ...base, ...(e || {}) };
  out.id = String(out.id || nuevoId());
  out.titulo = String(out.titulo || '').trim();
  out.cliente = String(out.cliente || '').trim();
  out.tipo = TIPOS.some((t) => t.id === out.tipo) ? out.tipo : 'otro';
  out.estado = ESTADOS.some((s) => s.id === out.estado) ? out.estado : 'confirmado';
  out.fecha = String(out.fecha || base.fecha);
  out.horaInicio = String(out.horaInicio || '');
  out.horaFin = String(out.horaFin || '');
  out.precio = Math.max(0, num(out.precio));
  out.sena = Math.max(0, num(out.sena));
  out.entregado = out.entregado === true || out.entregado === 'true' || out.entregado === 'sí' || out.entregado === 'si';
  out.borrado = out.borrado === true || out.borrado === 'true';
  out.recordatorio = RECORDATORIOS.some((r) => r.id === out.recordatorio) ? out.recordatorio : '1d';
  out.links = Array.isArray(out.links) ? out.links.filter((l) => l && l.url).map((l) => ({ label: String(l.label || 'Link'), url: String(l.url) })) : [];
  out.equipo = Array.isArray(out.equipo)
    ? out.equipo
        .filter((p) => p && (String(p.nombre || '').trim() || num(p.monto) > 0))
        .map((p) => ({
          nombre: String(p.nombre || '').trim(),
          monto: Math.max(0, num(p.monto)),
          pagado: p.pagado === true || p.pagado === 'true' || p.pagado === 'sí' || p.pagado === 'si',
        }))
    : [];
  out.notas = String(out.notas || '');
  out.lugar = String(out.lugar || '').trim();
  out.direccion = String(out.direccion || '').trim();
  out.telefono = String(out.telefono || '').trim();
  out.email = String(out.email || '').trim();
  out.fechaEntrega = String(out.fechaEntrega || '');
  if (!out.titulo) out.titulo = out.cliente ? `Sesión con ${out.cliente}` : 'Sesión sin título';
  return out;
}

export function saldo(e) {
  return Math.max(0, num(e.precio) - num(e.sena));
}

/* --- equipo / asistentes ------------------------------------------------ */

export function totalEquipo(e) {
  return (e.equipo || []).reduce((acc, p) => acc + num(p.monto), 0);
}

export function pagadoEquipo(e) {
  return (e.equipo || []).filter((p) => p.pagado).reduce((acc, p) => acc + num(p.monto), 0);
}

/** Lo que te queda del evento: lo que cobrás menos lo que les pagás. */
export function neto(e) {
  return num(e.precio) - totalEquipo(e);
}

/** Lo que todavía le debés al equipo. */
export function pendienteEquipo(e) {
  return Math.max(0, totalEquipo(e) - pagadoEquipo(e));
}

export function tieneEquipo(e) {
  return (e.equipo || []).length > 0;
}

export function totalNeto(lista) {
  return lista.filter((e) => !esCancelado(e)).reduce((acc, e) => acc + neto(e), 0);
}

export function totalAPagarEquipo(lista) {
  return lista.filter((e) => !esCancelado(e)).reduce((acc, e) => acc + pendienteEquipo(e), 0);
}

export function cobrado(e) {
  return Math.min(num(e.sena), num(e.precio));
}

export function estaPagado(e) {
  return num(e.precio) > 0 && num(e.sena) >= num(e.precio);
}

export function esCancelado(e) {
  return e.estado === 'cancelado';
}

/** Fecha+hora para ordenar; los eventos sin hora van primero del día. */
export function claveOrden(e) {
  return `${e.fecha} ${e.horaInicio || '00:00'}`;
}

export function ordenar(lista) {
  return [...lista].sort((a, b) => claveOrden(a).localeCompare(claveOrden(b)));
}

export function proximos(lista, desdeISO) {
  const hoy = desdeISO || new Date().toISOString().slice(0, 10);
  return ordenar(lista.filter((e) => e.fecha >= hoy && !esCancelado(e)));
}

export function pasados(lista, desdeISO) {
  const hoy = desdeISO || new Date().toISOString().slice(0, 10);
  return ordenar(lista.filter((e) => e.fecha < hoy || esCancelado(e))).reverse();
}

export function totalSaldo(lista) {
  return lista.filter((e) => !esCancelado(e)).reduce((acc, e) => acc + saldo(e), 0);
}

export function entregasPendientes(lista, desdeISO) {
  const hoy = desdeISO || new Date().toISOString().slice(0, 10);
  return lista.filter((e) => !esCancelado(e) && e.fecha <= hoy && !e.entregado);
}

export function mapsLink(e) {
  if (e.mapsUrl) return e.mapsUrl;
  const q = [e.lugar, e.direccion].filter(Boolean).join(', ');
  if (!q) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function waLink(e) {
  const tel = String(e.telefono || '').replace(/[^\d]/g, '');
  if (!tel) return '';
  return `https://wa.me/${tel}`;
}

export function telLink(e) {
  const tel = String(e.telefono || '').replace(/[^\d+]/g, '');
  return tel ? `tel:${tel}` : '';
}

export function mailLink(e) {
  return e.email ? `mailto:${e.email}` : '';
}

export function moneda(v) {
  const n = Number(v) || 0;
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return '$ ' + Math.round(n).toLocaleString('es-AR');
  }
}

/** Validación mínima antes de guardar. Devuelve array de mensajes. */
export function validar(e) {
  const errs = [];
  if (!e.fecha) errs.push('Falta la fecha.');
  if (saldo(e) > 0 && num(e.sena) > num(e.precio) && num(e.precio) > 0) errs.push('La seña no puede ser mayor al precio.');
  return errs;
}
