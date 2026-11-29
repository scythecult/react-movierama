import z from 'zod';
import { DEFAULT_API_URL, DEFAULT_APP_MODE, DEFAULT_SSR_URL } from './constants/defaults.ts';

// Inlined into the Vite client bundle and entryServer.js.
// Keep each read static (`process.env` plus the exact name). Vite `define` does not replace `process.env[name]`.
// Server-only names stay in src/server/env.ts. That module must not be imported from this graph.
// IS_MOCK_GEOLOCATION is defined for the browser MSW helper only. It is not a field of this object,
// so the production client bundle can drop it together with the worker.
export const PUBLIC_ENV_KEYS = ['APP_MODE', 'API_URL', 'SSR_URL', 'IS_MOCK_GEOLOCATION'] as const;

const env = {
  appMode: process.env.APP_MODE,
  apiUrl: process.env.API_URL,
  ssrUrl: process.env.SSR_URL,
} as const;

const envSchema = z.object({
  appMode: z.enum(['local', 'watch', 'prod', 'test']).default(DEFAULT_APP_MODE),
  apiUrl: z.url().default(DEFAULT_API_URL),
  ssrUrl: z.url().default(DEFAULT_SSR_URL),
});

export const Config = envSchema.parse(env);
