import { DEFAULT_SETTINGS } from '../config/business.js';

// ---------- Utilidades de fecha/hora ----------
export const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISODate(new Date());
export const addDaysISO = (iso, days) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};
export const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const hhmmOf = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
export const fmtDateLong = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
export const fmtDateShort = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', {
    weekday: 'short', day: 'numeric', month: 'short',
  });
export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

export const STATUSES = {
  pendiente: { label: 'Pendiente', cls: 'st-pendiente' },
  confirmada: { label: 'Confirmada', cls: 'st-confirmada' },
  completada: { label: 'Completada', cls: 'st-completada' },
  cancelada: { label: 'Cancelada', cls: 'st-cancelada' },
  no_presentado: { label: 'No presentado', cls: 'st-no' },
};

// Estados que ocupan el hueco en la agenda
export const BLOCKING_STATUSES = ['pendiente', 'confirmada', 'completada'];

// ---------- Datos de ejemplo (negocio ficticio) ----------
function seedState() {
  const t = todayISO();
  const services = [
    { id: 's1', name: 'Corte de pelo', duration: 30, price: 14, desc: 'Lavado, corte y peinado', active: true },
    { id: 's2', name: 'Corte + barba', duration: 45, price: 20, desc: 'Corte completo y arreglo de barba', active: true },
    { id: 's3', name: 'Tinte completo', duration: 90, price: 45, desc: 'Coloración con productos sin amoniaco', active: true },
    { id: 's4', name: 'Mechas / balayage', duration: 120, price: 65, desc: 'Incluye matiz y tratamiento', active: true },
    { id: 's5', name: 'Manicura semipermanente', duration: 45, price: 22, desc: 'Limado, cutícula y esmaltado', active: true },
    { id: 's6', name: 'Tratamiento capilar', duration: 60, price: 35, desc: 'Reconstrucción e hidratación profunda', active: true },
  ];
  const professionals = [
    { id: 'p1', name: 'Lucía Romero', role: 'Estilista', color: '#0f766e', active: true },
    { id: 'p2', name: 'Marco Vidal', role: 'Barbero', color: '#b45309', active: true },
    { id: 'p3', name: 'Sara Campos', role: 'Colorista y estética', color: '#be185d', active: true },
  ];
  const appt = (offset, time, serviceId, professionalId, client, phone, status) => {
    const svc = services.find((s) => s.id === serviceId);
    return {
      id: uid() + offset + time, date: addDaysISO(t, offset), time,
      duration: svc.duration, serviceId, professionalId,
      client, phone, note: '', status, createdAt: new Date().toISOString(),
    };
  };
  const appointments = [
    appt(0, '09:30', 's1', 'p1', 'Carmen Ortiz', '612345678', 'confirmada'),
    appt(0, '10:30', 's3', 'p3', 'Ana Belén Ruiz', '623456789', 'confirmada'),
    appt(0, '11:00', 's2', 'p2', 'Javier Molina', '634567890', 'pendiente'),
    appt(0, '12:30', 's5', 'p3', 'Rocío Peña', '645678901', 'confirmada'),
    appt(0, '17:00', 's1', 'p1', 'Elena Torres', '656789012', 'pendiente'),
    appt(1, '09:00', 's4', 'p3', 'Marta Gil', '667890123', 'confirmada'),
    appt(1, '10:00', 's2', 'p2', 'Diego Fuentes', '678901234', 'confirmada'),
    appt(1, '18:30', 's6', 'p1', 'Pilar Cano', '689012345', 'pendiente'),
    appt(2, '11:30', 's1', 'p2', 'Hugo Serrano', '690123456', 'confirmada'),
    appt(-1, '10:00', 's1', 'p1', 'Nuria Vega', '601234567', 'completada'),
    appt(-1, '12:00', 's5', 'p3', 'Alba Marín', '612987654', 'no_presentado'),
    appt(-2, '17:30', 's2', 'p2', 'Óscar León', '623987654', 'completada'),
    appt(-3, '09:30', 's3', 'p3', 'Irene Soler', '634987654', 'cancelada'),
  ];
  const blocks = [
    { id: uid() + 'b1', date: addDaysISO(t, 1), from: '13:00', to: '14:00', professionalId: 'all', reason: 'Formación del equipo' },
    { id: uid() + 'b2', date: addDaysISO(t, 2), from: '16:00', to: '20:00', professionalId: 'p2', reason: 'Tarde libre de Marco' },
  ];
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    services, professionals, appointments, blocks,
    myAppointmentIds: [],
  };
}

// ---------- Persistencia local (modo demo) ----------
const KEY = 'reservalocal-v1';

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) return parsed;
    }
  } catch { /* datos corruptos: se regenera la demo */ }
  return seedState();
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin espacio */ }
}

export function resetState() {
  localStorage.removeItem(KEY);
  return seedState();
}
