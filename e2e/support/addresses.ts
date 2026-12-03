// Port 3000 is often taken by another project on a developer machine.
export const port = Number(process.env.E2E_PORT ?? 3210);
export const baseURL = `http://localhost:${port}`;

/** The stand-in for the API (stub-api.mts), on the port after the app's. */
export const stubPort = port + 1;
export const stubURL = `http://127.0.0.1:${stubPort}`;
