# Contributing to ReservaLocal

Thanks for your interest! Issues and pull requests are welcome.

## Getting started

```bash
npm install
npm run dev
```

The app runs in local demo mode (data in `localStorage`, demo PIN `1234` for the
business view), so you can explore everything without any backend or accounts.

## Guidelines

- Keep it simple: React + Vite and hand-written CSS, no heavy frameworks.
- The UI language is Spanish; code comments may be in Spanish or English.
- Never commit real personal data, secrets or `.env` files — demo data must stay
  fictional (see `.env.example` for the variables you can set locally).
- If you touch `supabase/schema.sql`, keep it idempotent and preserve the Row
  Level Security model: the public must never see other customers' data.
- Before opening a PR, check that `npm run build` succeeds and try the booking
  flow end to end (book → see it in the dashboard → cancel).

## Reporting bugs / requesting features

Use the issue templates — they ask for the few details that make a report
actionable (what you did, what you expected, what happened, browser/device).
