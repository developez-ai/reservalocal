# ReservaLocal 📅

**Reservas y citas online para negocios locales**, listo para personalizar y vender a
peluquerías, clínicas, fisioterapeutas, talleres, centros de estética y cualquier
negocio que trabaje con agenda. El cliente reserva en 30 segundos desde el móvil,
sin llamar y sin esperas; el negocio ve su agenda ordenada y deja de perder citas
por teléfono ocupado o fuera de horario.

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-18-61dafb.svg?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646cff.svg?logo=vite&logoColor=white)](https://vitejs.dev)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> 🌐 **Demo en vivo:** https://developez-ai.github.io/reservalocal/
> (negocio ficticio «Estudio Brisa», solo datos de demostración)
>
> 🇬🇧 [English version](README.md)

> Demo con datos ficticios («Estudio Brisa»). Sin datos personales reales ni secretos.

## Capturas

<!-- Capturas próximamente. Guarda las imágenes en docs/screenshots/ y descomenta:
![Flujo de reserva del cliente](docs/screenshots/booking.png)
![Panel del negocio](docs/screenshots/dashboard.png)
-->

📸 *Capturas próximamente — mientras tanto, prueba la [demo en vivo](https://developez-ai.github.io/reservalocal/).*

## Qué incluye

### Vista cliente (lo que ve quien reserva)
- Elegir **servicio** (con duración y precio), **profesional** o «cualquiera»,
  **día** (21 días vista, domingos cerrado) y **hora libre** real: los huecos
  ocupados, bloqueados o ya pasados no aparecen.
- Reservar con nombre y teléfono, con nota opcional para el negocio.
- Pantalla de **confirmación** clara y sección **«Mis citas»** para ver y
  **cancelar** la cita (también buscando por teléfono).

### Vista negocio (panel del dueño, protegida)
- En demo pide un **PIN de demostración** (1234 por defecto, configurable);
  en producción, **email y contraseña** del negocio (Supabase Auth).
- Pestaña **Ayuda** con guía rápida de agenda, estados y bloqueos.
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

## Puesta en producción (Supabase + hosting gratuito)

La app tiene dos modos según variables de entorno:

- **Demo** (sin variables de Supabase): datos en `localStorage`, PIN de
  demostración en la vista negocio. Ideal para enseñar, no para datos reales.
- **Producción** (con `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y
  `VITE_BUSINESS_SLUG`): citas compartidas entre dispositivos, el cliente
  reserva/cancela con funciones seguras y el negocio entra con email y
  contraseña. La seguridad la ponen Row Level Security y las funciones de
  [`supabase/schema.sql`](supabase/schema.sql): el público solo ve huecos
  ocupados, nunca nombres ni teléfonos de otros clientes.

### Paso 1 — Crear el proyecto Supabase (gratis)

1. Entra en [supabase.com](https://supabase.com) y crea un proyecto
   (plan Free; elige región cercana, p. ej. West EU).
2. Ve a **SQL Editor**, pega todo el contenido de `supabase/schema.sql`
   y pulsa **Run**. Es idempotente: puedes repetirlo sin borrar datos.
3. Ve a **Authentication → Users → Add user** y crea el usuario del negocio
   con su email y una contraseña fuerte. Copia su **UUID**.
4. En **SQL Editor**, ejecuta la plantilla de alta del final de
   `schema.sql` sustituyendo el UUID, el slug y los datos del negocio,
   y añade sus servicios y profesionales (o créalos luego desde el panel).
5. En **Project Settings → API** copia la **Project URL** y la
   **anon public key**. Nunca uses la `service_role` key en la web.

### Paso 2 — Desplegar la web (Cloudflare Pages, gratis)

1. En [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages
   → Create → Pages → Connect to Git**, elige el repositorio `reservalocal`.
2. Ajustes de build: framework **Vite**, comando `npm run build`,
   carpeta de salida `dist`.
3. En **Settings → Environment variables** añade:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BUSINESS_SLUG`
   (el slug creado en el paso 1.4) y, si quieres, las `VITE_BUSINESS_*`
   de marca. Vuelve a desplegar para que se apliquen.
4. (Opcional) En **Custom domains** conecta el dominio del negocio.

Alternativa equivalente en **Vercel**: Import Project desde GitHub,
framework Vite, mismas variables de entorno en Settings → Environment
Variables, y Deploy.

### Paso 3 — Comprobar antes de entregar

- [ ] Reserva una cita desde el móvil: aparece como pendiente en el panel.
- [ ] Cancélala desde «Mis citas»: el hueco vuelve a quedar libre.
- [ ] Entra en «Vista negocio» con el email/contraseña creados y cambia
      un estado, un servicio y un bloqueo; recarga y comprueba que persisten.
- [ ] Abre la web en ventana privada: no se ven datos de otros clientes.
- [ ] Deja servicios, equipo, horario y marca definitivos del negocio.

Notas: el plan gratuito de Supabase pausa el proyecto tras una semana sin
uso (se reactiva desde el panel); con reservas reales no debería pausarse.
Haz copia de seguridad exportando las tablas desde **Table Editor** de vez
en cuando, o pasa al plan Pro cuando haya clientes pagando.

## Modelo comercial orientativo

- **Instalación y puesta en marcha**: 199–299 € (personalización, servicios,
  equipo, formación de 30 minutos).
- **Cuota mensual**: 29–49 €/mes (alojamiento, soporte y pequeñas mejoras).
- Argumento de venta: cada cita que entra fuera de horario o sin interrumpir el
  trabajo ya paga la cuota; y las cancelaciones a tiempo liberan huecos vendibles.

## Roadmap honesto

Hecho: demo local completa y capa de producción con **Supabase** (esquema con
RLS, reserva/cancelación seguras, acceso del negocio con contraseña y
sincronización del panel), lista para desplegar con las cuentas gratuitas
del negocio siguiendo los pasos de arriba. Aún no probado contra un proyecto
Supabase real: la primera puesta en producción debe pasar la lista de
comprobación del Paso 3.

Pendiente, **aún no implementado**:

- [ ] **Recordatorios por WhatsApp/email** y confirmación automática de la cita.
- [ ] Pagos/señal para reducir no presentados (Stripe/Bizum).
- [ ] Panel multi-negocio si se vende a varios clientes desde una sola instalación
      (el esquema ya lo admite: cada negocio tiene su dueño y su slug).

## Tecnología

React 18 + Vite, CSS propio sin frameworks, diseño responsive pensado para móvil.
Sin dependencias de pago: coste de infraestructura cercano a cero en la fase demo.

## Contribuir

Issues y pull requests bienvenidos — ver [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

[MIT](LICENSE) © Antonio Jesus Lopez Hidalgo
