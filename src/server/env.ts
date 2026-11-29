import z from 'zod';
import {
  DEFAULT_API_PORT,
  DEFAULT_BASE_URL,
  DEFAULT_NODE_ENV,
  DEFAULT_SSR_PORT,
} from '../common/constants/defaults.ts';
import { Config as publicConfig } from '../common/env.ts';
import { validateBoolean } from '../common/schemas/boolean.ts';
import { readBcryptSaltRounds } from './lib/helpers/bcryptSalt.ts';

// Read at process start by the API and SSR servers. Not imported from the Vite graph.
const env = {
  nodeEnv: process.env.NODE_ENV,
  baseUrl: process.env.BASE_URL,
  apiPort: process.env.API_PORT,
  ssrPort: process.env.SSR_PORT,
  logLevel: process.env.LOG_LEVEL || undefined,
  isMockGeolocation: process.env.IS_MOCK_GEOLOCATION,
} as const;

const envSchema = z.object({
  nodeEnv: z.enum(['development', 'test', 'production']).default(DEFAULT_NODE_ENV),
  apiPort: z.coerce.number().default(DEFAULT_API_PORT),
  ssrPort: z.coerce.number().default(DEFAULT_SSR_PORT),
  baseUrl: z
    .string()
    .regex(/^\/(?:.*\/)?$/, 'BASE_URL must be a path that starts and ends with /')
    .default(DEFAULT_BASE_URL),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  isMockGeolocation: validateBoolean().default(false),
});

const serverConfig = envSchema.parse(env);

export const Config = {
  ...publicConfig,
  ...serverConfig,
  bCryptSaltRounds: readBcryptSaltRounds(),
};
