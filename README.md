# Rooista frontend

The frontend is a React, TypeScript, and Vite application. It runs locally from
this directory and deploys as a static site; production build output is written
to `dist/`.

## Requirements and commands

Use Node.js `^20.19.0` or `>=22.12.0` and npm. From this directory:

```sh
npm ci
npm run dev
npm audit
npm run lint
npm run build
```

There is no frontend automated test runner configured yet. Run lint and build
before deployment, then smoke-test authentication, browsing, booking, payments,
and owner listing flows in the deployed environment.

## Environment configuration

Copy `.env.example` to `.env` for local work and set `VITE_API_BASE_URL` to the
backend API root (including its API prefix, such as `/api/`). Production builds
require this value to be HTTPS (or a same-origin path) and require
`VITE_CASHFREE_MODE=production`. Local development uses the sandbox mode from
`.env.example`; for a local sandbox build, use
`npm run build -- --mode development`. Do not commit `.env` or put private
credentials in any `VITE_*` variable: Vite embeds those values in public browser
assets.

`VITE_CASHFREE_MODE` controls the payment environment. Use `sandbox` for
development and `production` only when the live payment configuration is ready.
`VITE_GOOGLE_MAPS_API_KEY` is optional; map configuration can also be supplied
by the backend. Restrict any browser API key by allowed origins and API.
The Render static-site configuration adds standard transport, framing, MIME,
referrer, and browser-permission headers.

## Render deployment

`render.yaml` configures a static site that runs `npm ci` and `npm run build`,
publishes `dist/`, and rewrites client-side routes to `index.html`. Set the
`VITE_API_BASE_URL` environment variable in Render before deploying. The backend
must allow the deployed frontend origin through CORS and be reachable over HTTPS.

Preserved unused code and placeholder notes are kept outside the app in the
repository-level `frontend-archive/` folder; they are not included in builds.
# frontend
# frontend
# Rooista_frontend
