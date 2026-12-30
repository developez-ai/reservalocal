# ReservaLocal 📅

**Reservas y citas online para negocios locales**, listo para personalizar y vender a
peluquerías, clínicas, fisioterapeutas, talleres, centros de estética y cualquier
negocio que trabaje con agenda. El cliente reserva en 30 segundos desde el móvil,
sin llamar y sin esperas; el negocio ve su agenda ordenada y deja de perder citas
por teléfono ocupado o fuera de horario.

> Demo con datos ficticios («Estudio Brisa»). Sin datos personales reales ni secretos.

## Qué incluye

### Vista cliente (lo que ve quien reserva)
- Elegir **servicio** (con duración y precio), **profesional** o «cualquiera»,
  **día** (21 días vista, domingos cerrado) y **hora libre** real: los huecos
  ocupados, bloqueados o ya pasados no aparecen.
- Reservar con nombre y teléfono, con nota opcional para el negocio.
- Pantalla de **confirmación** clara y sección **«Mis citas»** para ver y
  **cancelar** la cita (también buscando por teléfono).

### Vista negocio (panel del dueño)
- **Estadísticas de la semana**: citas, ocupación, ingresos previstos,
  cancelaciones/no presentados y pendientes de confirmar.
- **Agenda del día y de la semana** con estado por cita:
  pendiente → confirmada → completada, o cancelada / no presentado.
- **Bloquear huecos** (vacaciones, formación…) para todo el negocio o por profesional.
- **Servicios y equipo editables**: añadir, cambiar duración/precio, ocultar.
- **Ajustes del negocio**: nombre, eslogan, sector, color de marca, teléfono y
  dirección, con vista previa al instante.

### Personalización por cliente
Cada negocio se adapta en minutos, sin tocar código:
- Por **variables de entorno** al desplegar (ver `.env.example`): nombre, eslogan,
  sector, color, teléfono y dirección.
- O desde **Negocio → Ajustes** en la propia app.
- Sectores preparados: peluquería/barbería, estética, clínica/salud, fisioterapia,
  taller/automoción y genérico, cada uno con su color e icono.
- Horario de apertura configurable en `src/config/business.js`.

## Cómo probarlo en local

Requisitos: Node.js 18 o superior.

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite (normalmente `http://localhost:5173`).
La app funciona en **modo demo local**: los datos de ejemplo se guardan en el
`localStorage` del navegador, sin backend ni cuentas. El botón «Restablecer demo»
del pie vuelve a los datos iniciales.

Para generar la versión de producción:

```bash
npm run build   # genera dist/, listo para cualquier hosting estático
```

## Cómo personalizarlo para un cliente

1. Copia `.env.example` como `.env` y pon nombre, eslogan, sector y color del negocio.
2. Ajusta servicios, equipo y horario (desde el panel o en `src/lib/store.js` /
   `src/config/business.js` para la semilla inicial).
3. `npm run build` y despliega `dist/` (Cloudflare Pages, Vercel, Netlify…).
   Un despliegue por negocio: datos aislados y marca propia.

## Modelo comercial orientativo

- **Instalación y puesta en marcha**: 199–299 € (personalización, servicios,
  equipo, formación de 30 minutos).
- **Cuota mensual**: 29–49 €/mes (alojamiento, soporte y pequeñas mejoras).
- Argumento de venta: cada cita que entra fuera de horario o sin interrumpir el
  trabajo ya paga la cuota; y las cancelaciones a tiempo liberan huecos vendibles.

## Roadmap honesto

Esto es un producto demo vendible como escaparate y base de trabajo. Para cobrar
a un cliente real con datos de verdad falta la fase siguiente, **aún no implementada**:

- [ ] Backend con **Supabase** (Postgres + Row Level Security): citas compartidas
      entre dispositivos, no solo en un navegador.
- [ ] **Autenticación** del negocio (la vista «Negocio» hoy es abierta en la demo).
- [ ] **Recordatorios por WhatsApp/email** y confirmación automática de la cita.
- [ ] Pagos/señal para reducir no presentados (Stripe/Bizum).
- [ ] Panel multi-negocio si se vende a varios clientes desde una sola instalación.

## Tecnología

React 18 + Vite, CSS propio sin frameworks, diseño responsive pensado para móvil.
Sin dependencias de pago: coste de infraestructura cercano a cero en la fase demo.
