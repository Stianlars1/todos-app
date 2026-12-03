# TaskBuddy app

The web app behind app.taskbuddy.dev. This branch (`v2`) is the rewrite: Next.js 16 (App Router),
React 19, TypeScript, Tailwind CSS 4 and shadcn/ui. The API is a separate service (`taskbuddy-api`).

## Requirements

Node.js 24 (24.15 or newer) with the npm 11 it ships with. The lockfile is written by npm 11;
npm 10 (Node 22) refuses it on Linux (`npm ci` reports it out of sync).

## Commands

| Command                    | What it does                                                     |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run dev`              | Development server                                               |
| `npm run typecheck`        | Generates the route types, then runs the TypeScript compiler     |
| `npm run lint`             | ESLint                                                           |
| `npm run format:check`     | Prettier, check only (`npm run format` writes)                   |
| `npm test`                 | Unit tests (Vitest)                                              |
| `npm run build`            | Production build                                                 |
| `npm run test:e2e`         | Playwright, against a production build on port 3210 (`E2E_PORT`) |
| `npm run test:integration` | The API calls against a running local API (see below)            |

CI (`.github/workflows/ci.yml`) runs all of them except `dev` and `test:integration` on every pull request
and on every push to `v2`, and scans the new commits for secrets (gitleaks). A push to `v2` is scanned from the branch's first
commit, so a finding on `v2` keeps failing until it is dealt with: rotate the secret, and if the
finding is a false positive, add its fingerprint to a `.gitleaksignore` in a pull request of its own.

## Rules the linter enforces

- `react/button-has-type`: a `<button>` without a type inside a form submits the form.
- `new Date(` and `.toISOString(` are only allowed in `src/lib/date`. A due date is a calendar day and
  must not pass through a time zone.
- `fetch` is only allowed in `src/server/api`, which is the one way to talk to the API.

## Environment

No `.env` file is committed; `.gitignore` allows only `.env.example`. The repository is public.
Copy `.env.example` to `.env.local` for development.

| Variable       | What it is                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_BASE_URL` | Address of `taskbuddy-api`, without `/api`. Read on the server only. Must be `https`, except for `localhost`, `127.0.0.1` and `[::1]`; otherwise the app treats the API as not configured |

## The session

The browser never talks to the API. The app's server does (`src/server/api`), with two tokens it keeps in
http-only cookies for this host only: `tb_access` (an hour) and `tb_refresh` (30 days). In production they are
`Secure` and named `__Host-tb_access` and `__Host-tb_refresh`. Everything about them is in
`src/server/session/cookies.ts`.

- The access cookie ends a minute before its token. A request with only the refresh cookie is refreshed before
  the page is rendered (`src/server/session/gate.ts`).
- The API accepts a refresh token once. Parallel requests share one call, and late ones get the same new pair for
  15 seconds (`src/server/session/refresh.ts`).
- Everything under a locale is protected except `/sign-in` and `/sign-up`. A signed-out visitor is sent to sign-in
  with the address in `next`, which can only be a path in this app (`src/server/session/safe-next.ts`).
- A network error or a 5xx from the API never signs anyone out.
- Known limit: signing out deletes the cookies in this browser, but the API has no sign-out endpoint yet. An access
  token that was copied works until it expires (an hour), and a copied refresh token can be renewed again and again
  until the user signs in the next time, which revokes it. Closing this needs a change in the API.

The gate is not connected yet: `src/proxy.ts` gets it together with the sign-in page.

## Integration test

`npm run test:integration` runs `integration/` against a running `taskbuddy-api`, at `http://localhost:8080` or
the local address in `API_BASE_URL`. It creates a throwaway account (`…@example.test`) and refuses any address
that is not on this machine. It fails when the API is not running. It is not part of `npm test` or CI.

## Before changing framework code

`AGENTS.md` is written by `next dev`. Next.js 16 differs from earlier versions: the documentation for
the installed version is in `node_modules/next/dist/docs/`.
