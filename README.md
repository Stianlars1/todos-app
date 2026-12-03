# TaskBuddy app

The web app behind app.taskbuddy.dev. This branch (`v2`) is the rewrite: Next.js 16 (App Router),
React 19, TypeScript, Tailwind CSS 4 and shadcn/ui. The API is a separate service (`taskbuddy-api`).

## Requirements

Node.js 24 (24.15 or newer) with the npm 11 it ships with. The lockfile is written by npm 11;
npm 10 (Node 22) refuses it on Linux (`npm ci` reports it out of sync).

## Commands

| Command                | What it does                                                     |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run dev`          | Development server                                               |
| `npm run typecheck`    | Generates the route types, then runs the TypeScript compiler     |
| `npm run lint`         | ESLint                                                           |
| `npm run format:check` | Prettier, check only (`npm run format` writes)                   |
| `npm test`             | Unit tests (Vitest)                                              |
| `npm run build`        | Production build                                                 |
| `npm run test:e2e`     | Playwright, against a production build on port 3210 (`E2E_PORT`) |

CI (`.github/workflows/ci.yml`) runs all of them except `dev` on every pull request and on every push to `v2`,
and scans the new commits for secrets (gitleaks). A push to `v2` is scanned from the branch's first
commit, so a finding on `v2` keeps failing until it is dealt with: rotate the secret, and if the
finding is a false positive, add its fingerprint to a `.gitleaksignore` in a pull request of its own.

## Rules the linter enforces

- `react/button-has-type`: a `<button>` without a type inside a form submits the form.
- `new Date(` and `.toISOString(` are only allowed in `src/lib/date`. A due date is a calendar day and
  must not pass through a time zone.

## Environment

No `.env` file is committed; `.gitignore` allows only `.env.example`. The repository is public.

## Before changing framework code

`AGENTS.md` is written by `next dev`. Next.js 16 differs from earlier versions: the documentation for
the installed version is in `node_modules/next/dist/docs/`.
