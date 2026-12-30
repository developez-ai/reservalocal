# ReservaLocal 📅

**Online bookings and appointments for local businesses** — hair salons, clinics,
physiotherapists, workshops, beauty centres and any business that runs on a diary.
Customers book in 30 seconds from their phone, no phone calls and no waiting;
the business sees a tidy schedule and stops losing appointments to a busy line
or out-of-hours calls.

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-18-61dafb.svg?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646cff.svg?logo=vite&logoColor=white)](https://vitejs.dev)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> 🌐 **Live demo:** https://developez-ai.github.io/reservalocal/
> (fictional business «Estudio Brisa», demo data only — no real personal data, no secrets)
>
> 🇪🇸 [Versión en español](README.es.md)

## Screenshots

<!-- Screenshots coming soon. Drop images in docs/screenshots/ and uncomment:
![Customer booking flow](docs/screenshots/booking.png)
![Business dashboard](docs/screenshots/dashboard.png)
-->

📸 *Screenshots coming soon — meanwhile, try the [live demo](https://developez-ai.github.io/reservalocal/).*

## Features

### Customer view (what people booking see)
- Pick a **service** (with duration and price), a **professional** or "anyone",
  a **day** (21 days ahead, closed on Sundays) and a genuinely **free time slot**:
  taken, blocked or past slots simply don't appear.
- Book with name and phone, plus an optional note for the business.
- A clear **confirmation** screen and a **"My appointments"** section to view and
  **cancel** a booking (also by searching with your phone number).

### Business view (owner dashboard, protected)
- In demo mode it asks for a **demo PIN** (1234 by default, configurable);
  in production, the business's **email and password** (Supabase Auth).
- A **Help** tab with a quick guide to the diary, statuses and blocks.
- **Weekly stats**: appointments, occupancy, expected revenue,
  cancellations/no-shows and bookings pending confirmation.
- **Day and week diary** with a status per appointment:
  pending → confirmed → completed, or cancelled / no-show.
- **Block time slots** (holidays, training…) for the whole business or per professional.
- **Editable services and team**: add, change duration/price, hide.
- **Business settings**: name, slogan, sector, brand colour, phone and address,
  with instant preview.

### Per-client customisation
Each business is adapted in minutes, without touching code:
- Via **environment variables** at deploy time (see `.env.example`): name, slogan,
  sector, colour, phone and address.
- Or from **Business → Settings** inside the app itself.
- Ready-made sectors: hairdressing/barber, beauty, clinic/health, physiotherapy,
  workshop/automotive and generic, each with its own colour and icon.
- Opening hours configurable in `src/config/business.js`.

## Quick start

Requirements: Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).
The app runs in **local demo mode**: sample data lives in the browser's
`localStorage`, no backend and no accounts. The "Reset demo" button in the
footer restores the initial data.

Production build:

```bash
npm run build   # outputs dist/, ready for any static hosting
```

## Demo mode vs production (Supabase)

The app has two modes depending on environment variables:

- **Demo** (no Supabase variables): data in `localStorage`, demo PIN on the
  business view. Great for showing it off, not for real data. This is what the
  [GitHub Pages demo](https://developez-ai.github.io/reservalocal/) runs.
- **Production** (with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and
  `VITE_BUSINESS_SLUG`): appointments shared across devices, customers book/cancel
  through secure functions and the business signs in with email and password.
  Security comes from Row Level Security and the functions in
  [`supabase/schema.sql`](supabase/schema.sql): the public only sees busy slots,
  never other customers' names or phone numbers.

### Going live with a real business

1. Create a free project at [supabase.com](https://supabase.com), open the
   **SQL Editor**, paste all of `supabase/schema.sql` and press **Run**
   (idempotent — safe to re-run without losing data).
2. In **Authentication → Users → Add user**, create the business user with its
   email and a strong password, and copy its **UUID**.
3. In the **SQL Editor**, run the sign-up template at the end of `schema.sql`
   with that UUID, the slug and the business details, and add its services and
   professionals (or create them later from the dashboard).
4. In **Project Settings → API**, copy the **Project URL** and the
   **anon public key**. Never put the `service_role` key in the website.
5. Deploy `dist/` to any static host (GitHub Pages via the included workflow,
   Cloudflare Pages, Vercel, Netlify…) with the three `VITE_SUPABASE_*` /
   `VITE_BUSINESS_SLUG` variables set, plus any `VITE_BUSINESS_*` branding.
   One deployment per business: isolated data and its own brand.

Before handing it over, check: book from a phone and see it as pending in the
dashboard; cancel from "My appointments" and see the slot free up; sign in to
the business view and change a status, a service and a block, then reload;
open the site in a private window and confirm no other customer's data shows.

Notes: Supabase's free plan pauses a project after a week without use (it can be
reactivated from the dashboard); with real bookings that shouldn't happen.
Export the tables from the **Table Editor** now and then as a backup, or move
to the Pro plan once paying clients arrive.

> ⚠️ The Supabase layer is implemented and documented but has not yet been
> exercised against a real Supabase project — the first production launch
> should pass the checklist above.

## Architecture

- **React 18 + Vite**, hand-written CSS (no frameworks), mobile-first responsive design.
- `src/App.jsx` — customer booking flow and business dashboard UI.
- `src/lib/data.js` — data layer with two backends behind one API:
  local demo (`localStorage`) or Supabase (REST + Auth + RPC functions).
- `src/lib/store.js` — demo seed data (fictional business, services, team, appointments).
- `src/config/business.js` — branding, sector presets and opening hours.
- `supabase/schema.sql` — tables, Row Level Security policies and the secure
  booking/cancellation/availability functions.
- No paid dependencies: infrastructure cost is close to zero in the demo phase,
  and one deployment per business keeps every client's data isolated.

## Roadmap

Done: complete local demo plus the **Supabase** production layer (schema with
RLS, secure booking/cancellation, password sign-in for the business and
dashboard sync), ready to deploy on free accounts following the steps above.

Planned, **not implemented yet**:

- [ ] **WhatsApp/email reminders** and automatic booking confirmation.
- [ ] Payments/deposit to reduce no-shows (Stripe/Bizum).
- [ ] Multi-business dashboard for selling to several clients from one install
      (the schema already supports it: each business has its owner and slug).
- [ ] Screenshots and a short demo video in this README.

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © Antonio Jesus Lopez Hidalgo
