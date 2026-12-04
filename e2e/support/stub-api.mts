import { randomBytes } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";

// A stand-in for taskbuddy-api in the browser tests, started by Playwright
// (playwright.config.ts): `node e2e/support/stub-api.mts <port>`. It has the
// same answers as the real one for what the app uses, and forgets everything
// when it stops. `npm run test:integration` with its address in API_BASE_URL
// checks the likeness.
//
// What a test cannot make the real API do, it does for these e-mail addresses,
// by their first word: see `misbehave`. And for one account at a time, while it
// is signed in: see `POST /stub/account`.

type Account = {
  id: number;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** The API keeps one: signing in or refreshing ends the one before. */
  refreshToken?: string;
  /** How many times the session was refreshed. */
  refreshes: number;
  /** While true, the API does not answer whoever comes with its tokens. */
  away: boolean;
  /** How many milliseconds the API takes to tell who the user is. */
  late: number;
};

const hour = 60 * 60;
const day = 24 * hour;
// Every field the API requires on sign-up.
const signUpFields = [
  "email",
  "password",
  "username",
  "firstName",
  "lastName",
  "displayName",
];

const accounts = new Map<string, Account>();
const accessTokens = new Map<string, Account>();

/** Looks like the API's JWTs. The signature is noise: nobody can check it. */
function newToken({ id }: Account, lifetime: number): string {
  const encode = (part: unknown) =>
    Buffer.from(JSON.stringify(part)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: String(id), iat: now, exp: now + lifetime };
  const signature = randomBytes(32).toString("base64url");
  return `${encode({ alg: "HS256" })}.${encode(claims)}.${signature}`;
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/** How the API says no, whatever the reason is. */
function refuse(response: ServerResponse): void {
  response.writeHead(403).end();
}

const userOf = ({ id, email, firstName, lastName }: Account) => ({
  id,
  email,
  firstName,
  lastName,
  // On a host that does not exist: nothing may ever ask for it.
  profilePictureUrl: `https://pictures.example/${id}.png`,
});

function openSession(response: ServerResponse, account: Account): void {
  const accessToken = newToken(account, hour);
  account.refreshToken = newToken(account, 30 * day);
  accessTokens.set(accessToken, account);
  json(response, 200, {
    accessToken,
    refreshToken: account.refreshToken,
    user: { ...userOf(account), locale: null },
  });
}

/** True when the address is one of those that make the API fail. */
async function misbehave(
  email: string,
  response: ServerResponse,
): Promise<boolean> {
  switch (email.split("-", 1)[0]) {
    case "unreachable":
      response.destroy();
      return true;
    case "broken":
      json(response, 500, { status: 500, error: "Internal Server Error" });
      return true;
    case "explained":
      json(response, 400, { message: "This address is blocked." });
      return true;
    case "slow":
      // Long enough to look at the form while it waits.
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      return false;
    default:
      return false;
  }
}

async function readBody(
  request: IncomingMessage,
): Promise<Record<string, unknown>> {
  let text = "";
  for await (const chunk of request) text += String(chunk);
  const body: unknown = JSON.parse(text);
  return typeof body === "object" && body !== null ? { ...body } : {};
}

async function answer(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const route = `${request.method} ${request.url}`;

  if (route === "GET /api/user/basic") {
    const token = request.headers.authorization?.replace(/^Bearer /, "");
    const account = accessTokens.get(token ?? "");
    if (!account) return refuse(response);
    if (account.away) return void response.destroy();
    await new Promise((resolve) => setTimeout(resolve, account.late));
    return json(response, 200, {
      ...userOf(account),
      locale: "en",
      updatedAt: "2026-01-01T00:00:00Z",
    });
  }

  if (request.method !== "POST") return refuse(response);
  const body = await readBody(request);

  if (route === "POST /api/auth/refresh") {
    const account = [...accounts.values()].find(
      ({ refreshToken }) => refreshToken && refreshToken === body.refreshToken,
    );
    if (!account) return refuse(response);
    if (account.away) return void response.destroy();
    account.refreshes += 1;
    return openSession(response, account);
  }

  // Not in the API. For the tests alone, which ask about one account each.
  if (route === "POST /stub/account") {
    const account = accounts.get(String(body.email));
    if (!account) return refuse(response);
    if (typeof body.away === "boolean") account.away = body.away;
    if (typeof body.late === "number") account.late = body.late;
    return json(response, 200, { refreshes: account.refreshes });
  }

  const { email, password } = body;
  if (typeof email !== "string" || typeof password !== "string") {
    return refuse(response);
  }
  if (await misbehave(email, response)) return;

  if (route === "POST /api/auth/sign-in") {
    const account = accounts.get(email);
    return account?.password === password
      ? openSession(response, account)
      : refuse(response);
  }

  if (route === "POST /api/auth/sign-up") {
    const complete = signUpFields.every(
      (field) => typeof body[field] === "string" && body[field] !== "",
    );
    if (!complete || accounts.has(email)) return refuse(response);
    const account: Account = {
      id: accounts.size + 1,
      email,
      password,
      firstName: String(body.firstName),
      lastName: String(body.lastName),
      refreshes: 0,
      away: false,
      late: 0,
    };
    accounts.set(email, account);
    return openSession(response, account);
  }

  refuse(response);
}

const port = Number(process.argv[2]);
if (!port) throw new Error("Usage: node e2e/support/stub-api.mts <port>");

createServer((request, response) => {
  answer(request, response).catch(() => refuse(response));
}).listen(port, "127.0.0.1");
