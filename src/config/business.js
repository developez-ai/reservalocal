// Configuración por defecto del negocio. Cada cliente se personaliza con
// variables de entorno (ver .env.example) o desde Negocio → Ajustes en la app.
const env = import.meta.env;

export const SECTORS = {
  peluqueria: { label: 'Peluquería y barbería', emoji: '✂️', color: '#0f766e' },
  estetica: { label: 'Estética y belleza', emoji: '🌿', color: '#be185d' },
  clinica: { label: 'Clínica / salud', emoji: '🩺', color: '#0369a1' },
  fisio: { label: 'Fisioterapia', emoji: '💪', color: '#7c3aed' },
  taller: { label: 'Taller / automoción', emoji: '🔧', color: '#b45309' },
  otro: { label: 'Otro negocio local', emoji: '📅', color: '#334155' },
};

export const DEFAULT_SETTINGS = {
  name: env.VITE_BUSINESS_NAME || 'Estudio Brisa',
  slogan: env.VITE_BUSINESS_SLOGAN || 'Peluquería y estética — reserva tu cita en 30 segundos',
  sector: env.VITE_BUSINESS_SECTOR || 'peluqueria',
  color: env.VITE_BUSINESS_COLOR || '#0f766e',
  phone: env.VITE_BUSINESS_PHONE || '600 123 456',
  address: env.VITE_BUSINESS_ADDRESS || 'Calle Mayor 12, La Carlota',
};

// Horario de apertura por día de la semana (0 = domingo). null = cerrado.
// Cada tramo es [apertura, cierre] en formato "HH:MM".
export const OPENING_HOURS = {
  0: null,
  1: [['09:00', '14:00'], ['16:00', '20:00']],
  2: [['09:00', '14:00'], ['16:00', '20:00']],
  3: [['09:00', '14:00'], ['16:00', '20:00']],
  4: [['09:00', '14:00'], ['16:00', '20:00']],
  5: [['09:00', '14:00'], ['16:00', '20:00']],
  6: [['09:00', '14:00']],
};

export const SLOT_STEP_MIN = 30; // cada cuánto empieza una cita posible
export const BOOKING_DAYS_AHEAD = 21; // días que el cliente puede reservar
