# Local Support Desk

A small local web app for browsing ten synthetic Supabase support cases. Each case includes a concise symptom, redacted configuration, metrics and logs, and read-only diagnostics.

The fixtures do not describe a live incident, account usage, spend, or production system. The app makes no Supabase request on startup. Its optional status check accepts only loopback HTTP URLs and runs only when the button is clicked.

## Run the fixture browser

Requirements: Node.js 20.19 or newer and npm.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite, normally `http://127.0.0.1:5173`. The case browser works without Docker or a running Supabase stack because the JSON fixtures are bundled with the app.

## Optional local Supabase check

Docker is required only for the local status check.

1. Start the local services:

   ```sh
   npm run supabase:start
   ```

2. Copy the environment template:

   ```sh
   cp .env.example .env.local
   ```

3. Copy the local **Publishable key** printed by the Supabase CLI into `VITE_SUPABASE_PUBLISHABLE_KEY`. A local legacy **anon key** also works. Keep the URL as `http://127.0.0.1:54321`; hosted URLs are rejected by the app.
4. Restart `npm run dev` and select **Run read-only check** in the sidebar.

The check performs one `SELECT` against `support.workspace_status` and expects the synthetic seed row. It does not use a service-role key, persist a session, or write data. Stop the local services with `npm run supabase:stop` when finished.

`.env.local`, dependency directories, local Supabase state, and build output are ignored. `.env.example` contains placeholders only.

## Permissions and diagnostics

The local migration enables row-level security on the status table, revokes default table and sequence privileges, and grants only schema usage and `SELECT` to the local `anon` and `authenticated` roles. Its sole policy permits reads of the synthetic status row. There are no write grants or write policies. Only the `support` schema is exposed by the local Data API.

Case diagnostics are displayed as examples; the app never executes them. SQL examples are reads, `supabase status` inspects local service state, and `pg_isready` checks an explicitly supplied endpoint without authenticating. Evidence uses placeholders, example domains, documentation IP addresses, and invented measurements.

## Fixture layout and validation

The ordered files live in `support/cases/`. Each JSON fixture has:

- a stable ID, order, title, area, and `synthetic: true` marker;
- one user symptom;
- one config, one metrics, and one log evidence snapshot;
- at least two read-only diagnostics.

Run the standalone check with:

```sh
npm run check:fixtures
```

It checks the exact ten-case manifest, unique IDs and ordering, required evidence, diagnostic shape, and allowed read-only statement prefixes. It also rejects mutating SQL, JWT-like values, private keys, embedded database passwords, and concrete hosted project URLs in fixture files.

## Checks

```sh
npm run check          # fixture validation and TypeScript
npm run build          # TypeScript and a Vite production build
npm audit              # dependency advisory check
```

Checks run in this workspace:

- `npm run check` — passed: 10 cases, 30 evidence snapshots, and 20 read-only diagnostics; TypeScript passed.
- `npm run build` — passed.
- `npm audit` — passed with 0 vulnerabilities.

The Docker-based Supabase stack was not started during these checks, and no hosted project was contacted.
