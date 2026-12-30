// Capa de datos de ReservaLocal.
//
// Dos modos, según variables de entorno (ver .env.example):
//  - DEMO (por defecto): todo en localStorage, sin cuentas ni backend.
//  - SUPABASE: si están VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY y
//    VITE_BUSINESS_SLUG, los datos viven en Supabase (ver supabase/schema.sql).
//    El cliente reserva/cancela con funciones RPC seguras; el negocio entra
//    con email y contraseña (Supabase Auth) y gestiona su agenda con RLS.
//
// Se usa la API REST de Supabase con fetch, sin dependencias extra.
// La anon key es pública por diseño: la seguridad la ponen las políticas
// RLS y las funciones del esquema, nunca esta clave.

const env = import.meta.env;

export const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || '';
export const BUSINESS_SLUG = env.VITE_BUSINESS_SLUG || '';
export const IS_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && BUSINESS_SLUG);

// PIN de la vista negocio SOLO en modo demo. No es seguridad real:
// cualquiera puede leerlo en el código. En producción se usa Supabase Auth.
export const DEMO_ADMIN_PIN = env.VITE_DEMO_ADMIN_PIN || '1234';

const SESSION_KEY = 'reservalocal-supabase-session';
const MY_TOKENS_KEY = 'reservalocal-my-tokens';

async function rest(path, { method = 'GET', body, token, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = data?.message || data?.msg || data?.error_description || `Error ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

// ---------- Sesión del negocio (Supabase Auth) ----------
export function savedSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; }
}

export async function signInBusiness(email, password) {
  const data = await rest('/auth/v1/token?grant_type=password', {
    method: 'POST', body: { email, password },
  });
  const session = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    email: data.user?.email || email,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function signOutBusiness() {
  sessionStorage.removeItem(SESSION_KEY);
}

// ---------- Tokens de cancelación del cliente (este navegador) ----------
export function loadMyTokens() {
  try { return JSON.parse(localStorage.getItem(MY_TOKENS_KEY)) || {}; } catch { return {}; }
}
export function saveMyToken(citaId, token, phone, details = null) {
  const all = loadMyTokens();
  all[citaId] = { token, phone, details };
  try { localStorage.setItem(MY_TOKENS_KEY, JSON.stringify(all)); } catch { /* sin espacio */ }
}

// ---------- Mapeo filas Supabase → estado de la app ----------
const mapService = (r) => ({
  id: r.id, name: r.nombre, desc: r.descripcion || '',
  duration: r.duracion_min, price: Number(r.precio), active: r.activo,
});
const mapPro = (r) => ({
  id: r.id, name: r.nombre, role: r.puesto || '', color: r.color, active: r.activo,
});
const hhmm = (t) => (t || '').slice(0, 5);
const mapAppointment = (r) => ({
  id: r.id, date: r.fecha, time: hhmm(r.hora), duration: r.duracion_min,
  serviceId: r.servicio_id, professionalId: r.profesional_id,
  client: r.cliente_nombre, phone: r.cliente_telefono, note: r.nota || '',
  status: r.estado, createdAt: r.created_at,
});
const mapBlock = (r) => ({
  id: r.id, date: r.fecha, from: hhmm(r.hora_desde), to: hhmm(r.hora_hasta),
  professionalId: r.profesional_id || 'all', reason: r.motivo || '',
});

// Horario jsonb {"1":[["09:00","14:00"]]} → OPENING_HOURS {1:[...],0:null}
export function mapOpeningHours(horario) {
  const out = {};
  for (let d = 0; d <= 6; d += 1) {
    const tramos = horario?.[String(d)];
    out[d] = Array.isArray(tramos) && tramos.length ? tramos : null;
  }
  return out;
}

// Carga pública: negocio + servicios + profesionales + disponibilidad
// (huecos ocupados sin datos personales). Devuelve un estado con la misma
// forma que la demo para que la UI no cambie.
export async function loadPublicState(today, aheadISO) {
  const [negocios, servicios, profesionales, ocupados] = await Promise.all([
    rest(`/rest/v1/negocios?slug=eq.${encodeURIComponent(BUSINESS_SLUG)}&select=*`),
    rest('/rest/v1/servicios?select=*&order=orden.asc'),
    rest('/rest/v1/profesionales?select=*&order=orden.asc'),
    rest('/rest/v1/rpc/disponibilidad', {
      method: 'POST',
      body: { p_slug: BUSINESS_SLUG, p_desde: today, p_hasta: aheadISO },
    }),
  ]);
  const negocio = negocios?.[0];
  if (!negocio) throw new Error(`No existe un negocio activo con slug «${BUSINESS_SLUG}»`);
  const mine = (rows) => (rows || []).filter((r) => r.negocio_id === negocio.id);

  const appointments = [];
  const blocks = [];
  for (const o of ocupados || []) {
    if (o.tipo === 'cita') {
      appointments.push({
        id: `ocupado-${o.profesional_id}-${o.fecha}-${o.hora}`,
        date: o.fecha, time: hhmm(o.hora), duration: o.duracion_min,
        serviceId: null, professionalId: o.profesional_id,
        client: 'Reservado', phone: '', note: '', status: 'confirmada',
        occupiedOnly: true,
      });
    } else {
      const endMin = Number(o.hora.slice(0, 2)) * 60 + Number(o.hora.slice(3, 5)) + o.duracion_min;
      blocks.push({
        id: `bloqueo-${o.profesional_id || 'all'}-${o.fecha}-${o.hora}`,
        date: o.fecha, from: hhmm(o.hora),
        to: `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`,
        professionalId: o.profesional_id || 'all', reason: '', occupiedOnly: true,
      });
    }
  }

  // Mis citas de este navegador (detalles guardados localmente al reservar;
  // en el servidor siguen protegidas y no se exponen a nadie más)
  for (const [id, mine] of Object.entries(loadMyTokens())) {
    if (mine.details) {
      appointments.push({ id, ...mine.details, status: 'pendiente', mine: true });
    }
  }

  return {
    version: 1,
    negocioId: negocio.id,
    openingHours: mapOpeningHours(negocio.horario),
    settings: {
      name: negocio.nombre, slogan: negocio.eslogan, sector: negocio.sector,
      color: negocio.color, phone: negocio.telefono, address: negocio.direccion,
    },
    services: mine(servicios).map(mapService),
    professionals: mine(profesionales).map(mapPro),
    appointments,
    blocks,
    myAppointmentIds: Object.keys(loadMyTokens()),
  };
}

// ---------- Cliente: reservar y cancelar vía RPC ----------
export async function bookRemote({ serviceId, professionalId, date, time, name, phone, note, duration }) {
  const rows = await rest('/rest/v1/rpc/reservar_cita', {
    method: 'POST',
    body: {
      p_slug: BUSINESS_SLUG, p_servicio_id: serviceId,
      p_profesional_id: professionalId, p_fecha: date, p_hora: time,
      p_cliente_nombre: name, p_cliente_telefono: phone, p_nota: note || '',
    },
  });
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row?.cita_id) throw new Error('La reserva no se pudo completar');
  saveMyToken(row.cita_id, row.cancel_token, phone, {
    date, time, duration, serviceId, professionalId, client: name, phone, note: note || '',
  });
  return row.cita_id;
}

export async function cancelRemote(citaId) {
  const mine = loadMyTokens()[citaId];
  if (!mine) throw new Error('Esta cita se reservó desde otro navegador; llama al negocio para cancelarla');
  const ok = await rest('/rest/v1/rpc/cancelar_cita', {
    method: 'POST',
    body: { p_cita_id: citaId, p_cancel_token: mine.token, p_cliente_telefono: mine.phone },
  });
  if (!ok) throw new Error('No se pudo cancelar (quizá ya estaba cancelada o es hoy)');
  return true;
}

// ---------- Negocio autenticado: agenda completa y gestión ----------
export async function loadOwnerData(session, negocioId) {
  const [citas, bloqueos, servicios, profesionales] = await Promise.all([
    rest(`/rest/v1/citas?negocio_id=eq.${negocioId}&select=*&order=fecha.asc,hora.asc`, { token: session.accessToken }),
    rest(`/rest/v1/bloqueos?negocio_id=eq.${negocioId}&select=*&order=fecha.asc`, { token: session.accessToken }),
    rest(`/rest/v1/servicios?negocio_id=eq.${negocioId}&select=*&order=orden.asc`, { token: session.accessToken }),
    rest(`/rest/v1/profesionales?negocio_id=eq.${negocioId}&select=*&order=orden.asc`, { token: session.accessToken }),
  ]);
  return {
    appointments: (citas || []).map(mapAppointment),
    blocks: (bloqueos || []).map(mapBlock),
    services: (servicios || []).map(mapService),
    professionals: (profesionales || []).map(mapPro),
  };
}

const upsert = (table, rows, token) => (rows.length
  ? rest(`/rest/v1/${table}?on_conflict=id`, {
      method: 'POST', body: rows, token,
      prefer: 'resolution=merge-duplicates,return=minimal',
    })
  : Promise.resolve());

// Sincroniza los cambios del panel (servicios, equipo, bloqueos, ajustes y
// estados de citas) con Supabase. Solo con sesión del negocio; RLS impide
// tocar datos de otro negocio aunque se manipule la petición.
export async function syncOwnerState(session, state, prev) {
  const token = session.accessToken;
  const negocioId = state.negocioId;
  await Promise.all([
    upsert('servicios', state.services.map((s, i) => ({
      id: s.id, negocio_id: negocioId, nombre: s.name, descripcion: s.desc || '',
      duracion_min: s.duration, precio: s.price, activo: s.active, orden: i,
    })), token),
    upsert('profesionales', state.professionals.map((p, i) => ({
      id: p.id, negocio_id: negocioId, nombre: p.name, puesto: p.role || '',
      color: p.color, activo: p.active, orden: i,
    })), token),
    upsert('bloqueos', state.blocks.filter((b) => !b.occupiedOnly).map((b) => ({
      id: b.id, negocio_id: negocioId,
      profesional_id: b.professionalId === 'all' ? null : b.professionalId,
      fecha: b.date, hora_desde: b.from, hora_hasta: b.to, motivo: b.reason || '',
    })), token),
    rest(`/rest/v1/negocios?id=eq.${negocioId}`, {
      method: 'PATCH', token, prefer: 'return=minimal',
      body: {
        nombre: state.settings.name, eslogan: state.settings.slogan,
        sector: state.settings.sector, color: state.settings.color,
        telefono: state.settings.phone, direccion: state.settings.address,
      },
    }),
  ]);

  // Bloqueos borrados en el panel
  const removedBlocks = (prev?.blocks || [])
    .filter((b) => !b.occupiedOnly && !state.blocks.some((x) => x.id === b.id));
  for (const b of removedBlocks) {
    await rest(`/rest/v1/bloqueos?id=eq.${b.id}`, { method: 'DELETE', token });
  }

  // Estados de citas cambiados en el panel
  const changed = state.appointments.filter((a) => !a.occupiedOnly
    && prev?.appointments?.some((p) => p.id === a.id && p.status !== a.status));
  for (const a of changed) {
    await rest(`/rest/v1/citas?id=eq.${a.id}`, {
      method: 'PATCH', token, prefer: 'return=minimal', body: { estado: a.status },
    });
  }
}
