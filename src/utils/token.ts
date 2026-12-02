// Edge-safe JWT inspection. atob works in both Node.js and Edge runtime, so
// this file is safe to import from middleware, server actions, and the DAL.
// jsonwebtoken is intentionally avoided — it pulls Node-only crypto and has
// historically broken Edge Middleware builds.

// Treat a token as expired when it has less than 5 minutes of life left so
// middleware can trigger a proactive refresh before real requests fail.
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

type JwtPayload = { exp?: number };

const decodePayload = (token: string): JwtPayload | null => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    return JSON.parse(atob(payload)) as JwtPayload;
  } catch {
    return null;
  }
};

export const isTokenExpired = (token?: string): boolean => {
  if (!token) return true;
  const payload = decodePayload(token);
  if (!payload?.exp) return true;
  return Date.now() >= payload.exp * 1000 - REFRESH_BUFFER_MS;
};

export const getTokenExpiryTimeInSeconds = (token?: string): number => {
  if (!token) return 0;
  const payload = decodePayload(token);
  if (!payload?.exp) return 0;
  const remainingMs = payload.exp * 1000 - Date.now();
  return Math.max(0, Math.floor(remainingMs / 1000));
};
