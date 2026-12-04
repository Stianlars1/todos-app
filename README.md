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
| `npm run test:e2e:api`     | One browser flow against a running local API (see below)         |
| `npm run test:integration` | The API calls against a running local API (see below)            |

CI (`.github/workflows/ci.yml`) runs all of them except `dev`, `test:e2e:api` and `test:integration` on every pull request
and on every push to `v2`, and scans the new commits for secrets (gitleaks). A push to `v2` is scanned from the branch's first
commit, so a finding on `v2` keeps failing until it is dealt with: rotate the secret, and if the
finding is a false positive, add its fingerprint to a `.gitleaksignore` in a pull request of its own.

## Rules the linter enforces

- `react/button-has-type`: a `<button>` without a type inside a form submits the form.
- `new Date(` and `.toISOString(` are only allowed in `src/lib/date`. A due date is a calendar day and
  must not pass through a time zone.
- `fetch` is only allowed in `src/server/api`, which is the one way to talk to the API, and in
  `src/server/recaptcha/verify.ts`, which asks Google about a sign-up.

## Environment

No `.env` file is committed; `.gitignore` allows only `.env.example`. The repository is public.
Copy `.env.example` to `.env.local` for development.

| Variable                         | What it is                                                                                                                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_BASE_URL`                   | Address of `taskbuddy-api`, without `/api`. Read on the server only. Must be `https`, except for `localhost`, `127.0.0.1` and `[::1]`; otherwise the app treats the API as not configured |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | The public key of a reCAPTCHA v3 site. Put into the sign-up page when the app is built, so a change needs a new build                                                                     |
| `RECAPTCHA_SECRET_KEY`           | The secret of the same site. Read on the server only: never give it a name that starts with `NEXT_PUBLIC_`. Without it nobody can sign up                                                 |
| `E2E_RECAPTCHA_BYPASS`           | For the browser tests only, which set it themselves: see below                                                                                                                            |

## Signing in and up

The forms are in `src/components/auth`, their rules in `src/lib/auth-forms.ts` and their server actions in
`src/server/auth/actions.ts`. The browser and the action check the same rules; the action trusts nothing.

- Without JavaScript, or before the page has its scripts, the browser posts the form itself. Signing in works that
  way, though `next` is lost. Signing up needs JavaScript, for reCAPTCHA.
- With JavaScript the action answers a success with the page to go to, which it has checked, and the form loads it as a
  new document, also when the visitor has gone to another page in the app meanwhile. Without, it is a redirect.
- Google's script lives as long as the document it is in. So the link from sign-up to sign-in is a plain `<a>`, and a
  success loads a new document. Do not link out of sign-up with `next/link`. Known limit: the browser's Back button
  out of sign-up stays in the document, with the script in it. Locking the page and reloading it was tried and taken
  out again: a visitor could lose what they typed, or be locked out.
- A new password has at most 72 bytes: the API hashes it with bcrypt, which ignores the rest.
- Sign-up asks Google (reCAPTCHA v3) for a token on every submit. The action lets the visitor through when Google
  says `success`, a `score` of at least 0.5, the action `signup` and a `hostname` that is ours. When the check cannot
  be made, nobody gets in.
- Our host names are `app.taskbuddy.dev`, the ones Vercel gives in `VERCEL_URL`, `VERCEL_BRANCH_URL` and
  `VERCEL_PROJECT_PRODUCTION_URL`, and, when `VERCEL` is not set at all, `localhost` and `127.0.0.1`. They are never
  read from the request. At any other address sign-up is refused, also when the site key allows it.
- A build without `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` closes sign-up like a missing secret does, and the log says so.
- The check is left out only when `E2E_RECAPTCHA_BYPASS` is `1`, `VERCEL` is not set at all and `API_BASE_URL` is on
  this machine. When the flag is set and one of the others is not right, the check is made as always and the log says
  so. With the bypass the page loads nothing from Google.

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

`src/proxy.ts` runs the gate before next-intl, on every path but Next's own and the files that exist. **A new file in
`public/` must be added to its matcher**: otherwise the proxy answers 404 for it, and `src/proxy.test.ts` fails. There is
no rule for "paths with a dot", since `/en/boards.rsc` is the data of a page. `/api/…`, `/trpc/…` and unknown files are a
plain 404; a route handler under `/api` needs a change in `src/server/session/paths.ts`.

The gate is not the only lock: it takes an access cookie at its word.

- Whatever shows or changes a user's data calls `getCurrentUser()` (`src/server/session/current-user.ts`), which asks
  the API. It reads cookies, so the component that calls it sits inside a `<Suspense>` boundary. What is outside is made
  when the app is built, and is sent to everyone: no user's data belongs there.
- When the API rejects the token, it goes to sign-in. There the gate asks the API again, renews the session or deletes
  the cookies, and so does not send the user back to the same page in a loop.
- A server action is let through whatever the gate finds. When the API rejected the refresh token, the gate hides the
  session from that one request, so `getCurrentUser("en")` goes to sign-in there too. The browser still has its cookies
  then: Next gets the sign-in page for the action's answer by itself, and nothing the gate decides there reaches the
  browser. They are deleted when the browser itself next asks for an auth page. Until then every action costs one
  refused call to the API.
- When the API is away, it throws, and `src/app/[locale]/(app)/error.tsx` shows an error inside the shell, with a
  button to try again and one to sign out. The session is kept until the user does.

### Signing out

Signing out is a POST that the browser sends by itself, from a form, to `/en/sign-out` or `/nb/sign-out`. The route
handler there (`src/app/[locale]/sign-out/route.ts`, with the work in `src/server/session/sign-out.ts`) deletes both
cookies and answers 303 to sign-in in the same language. With and without JavaScript it is the same request.

- **It is not a server action, and must not become one.** An action that changes cookies makes Next render the page
  again in the action's answer. That render finds no session and goes to sign-in inside the old document, where the
  user's data stays, hidden, until a new document arrives: a race, which a slow network loses. The answer to a form
  the browser posted is a new document, always.
- Only a POST signs out: the route has no other handler. A GET with a session cookie gets 405 from Next; without one
  the gate sends it to sign-in.
- A route handler gets none of the checks Next makes for a server action, so the handler makes its own: the request
  must come from a page of this app (`Sec-Fetch-Site: same-origin`, and the host in `Origin` equal to
  `X-Forwarded-Host` or `Host`). Anything else gets 403 and keeps its cookies. Otherwise a form on another site could
  sign a visitor out.
- The gate asks the API nothing on this address and renews nothing, so no new pair of cookies can come with the answer
  that deletes the old one. Whoever has a session cookie, good or not, is let through to the handler. Whoever has none
  is sent to sign-in by the gate: Next shows the proxy `/en/sign-out.rsc` as `/en/sign-out` and then renders a page
  for it, so letting everyone through would be a way past the gate.
- `SignOutForm` in `src/components/session` is the button: a plain form, which needs no script where it shows. In the
  shell that is in the error page, and in the bar when JavaScript is off (see the limits below).
  `useSignOut()` is for what is not a form, like an item in a menu: `signOut()` posts a form of its own, so it does not
  matter that the menu is gone a moment later. When the post fails, the browser says so. When the browser gives the
  post up (the stop button), the page stays and is not told, so neither remembers that a post is on its way.
- A browser that brings the old document back on Back, from its own memory, gets it hidden and loaded again.

### Known limits

- Signing out deletes the cookies in this browser, but the API has no sign-out endpoint yet. An access token that was
  copied works until it expires (an hour), and a copied refresh token can be renewed again and again until the user
  signs in the next time, which revokes it. Closing this needs a change in the API.
- Only signing out loads a new document. Every other way to sign-in stays in the document: a session that ended in
  another tab or ran out, followed by a move inside the app, or an action that found the session rejected. The page
  the user was on is then still in that document, hidden, with its data, until something loads a new one, as signing in
  does.
- The button that signs out is in the user menu, which opens when the page has its scripts. While they are on their way,
  or when the browser could not load them, a page in the shell has no way to sign out: JavaScript is on, so the button
  for browsers without it does not show either.
- The name in the sidebar can be another user's than the page's. The sidebar is read once, and stays while the user moves
  between pages in the same tab. When someone signs out and another user signs in from a second tab, the first tab goes
  on showing the old name and e-mail address beside the new user's pages, until it is loaded again or the language is
  changed. Everything done there, signing out too, is done as the new user.
- In a server action, an access token the API rejects together with a refresh token that is still good loses the
  session. `getCurrentUser` goes to sign-in, Next gets that page by itself with the browser's cookies, the gate renews
  the session there, and the new cookies never reach the browser. The old refresh token is spent. For 15 seconds the
  same server instance still hands out the new pair; after that the user has to sign in again. No action calls
  `getCurrentUser` yet.

## Browser tests

`npm run test:e2e` builds the app and starts it on port 3210 (`E2E_PORT`), with a stand-in for the API on the port
after it (`e2e/support/stub-api.mts`). It keeps its accounts in memory and has the API's shapes and its empty 403s.

- `existingAccount(request)` in `e2e/support/account.ts` makes an account and `signIn(page, account)` signs in with it.
- The first word of an e-mail address can make the stand-in fail: `newAccount("unreachable")`, `"broken"`,
  `"explained"` or `"slow"`.
- `inStub(request, account, { away: true })` makes it stop answering for one account that is signed in, and tells how
  many times the session was refreshed. With `{ late: 300 }` it takes that many milliseconds to tell who the user is.
- To check the stand-in against what the app expects of the real API, start it and run the integration test on it:
  `node e2e/support/stub-api.mts 3211`, then `API_BASE_URL=http://127.0.0.1:3211 npm run test:integration`.

`npm run test:e2e:api` (`e2e-api/`) signs up, out and in again against a running `taskbuddy-api`, at
`http://localhost:8080` or the local address in `API_BASE_URL`, with the app on port 3212 (`E2E_API_PORT`). It makes a
throwaway account and fails when the API is not running. It builds into the same `.next` as `test:e2e`, so run one at a
time.

## Integration test

`npm run test:integration` runs `integration/` against a running `taskbuddy-api`, at `http://localhost:8080` or
the local address in `API_BASE_URL`. It creates a throwaway account (`…@example.test`) and refuses any address
that is not on this machine. It fails when the API is not running. It is not part of `npm test` or CI.

## The shell of the signed-in pages

`src/app/[locale]/(app)/layout.tsx` is the frame around every page behind sign-in: the sidebar (`src/components/shell`,
a sheet below 768 px), a bar with the button that collapses it, and the page in `<main>`. A page in `(app)` renders its
content, not a `<main>` of its own. The 404 and `(app)/error.tsx` show inside the frame.

- Whether the sidebar is collapsed is kept in `localStorage` (`sidebar`), not in a cookie. The server always sends it
  open; a script inside the sidebar sets the stored choice before anything is painted, and the browser's first render
  starts from the same choice (`sidebar-state.tsx`).
- Nothing in the frame changes state by itself right after hydration. Such a change reaches the parts of the page that
  are still on their way from the server, and React then throws away their HTML and renders them again. Keep it so:
  read what only the browser knows in the first render, or when the user does something.
- `src/components/ui/sidebar.tsx` comes from the shadcn CLI and is changed by hand where a comment says `By hand`:
  no cookie, the sheet and the desktop sidebar are both rendered and CSS picks one, the sheet's name is a prop, the
  focus goes back to what had it before the sheet or else to the button that opens it, and a tooltip opens only beside a
  collapsed sidebar. Carry these over when the file is added again.
- The user at the foot of the sidebar is read behind a `<Suspense>`. The address of a picture that the API gives is
  not used: initials stand in for it.
- Signing out is a line in the user menu, which calls `useSignOut()`. The menu needs scripts, so the bar has a
  `SignOutForm` in a `<noscript>`, which the browser shows only when JavaScript is off.
- When the API does not say who the user is, the menu is shown without the name, and the server logs one line with the
  kind of fault.

## Before changing framework code

`AGENTS.md` is written by `next dev`. Next.js 16 differs from earlier versions: the documentation for
the installed version is in `node_modules/next/dist/docs/`.
