import { readFileSync } from 'node:fs';
import { PUBLIC_ENV_KEYS } from './env';

describe('public env', () => {
  test('should read only the keys Vite is allowed to inline', () => {
    const source = readFileSync(new URL('./env.ts', import.meta.url), 'utf8');
    const reads = [...source.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((match) => match[1]);
    const helper = readFileSync(new URL('../../mocks/helpers/geolocation.ts', import.meta.url), 'utf8');
    const helperReads = [...helper.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((match) => match[1]);

    expect([...reads, ...helperReads].sort()).toEqual([...PUBLIC_ENV_KEYS].sort());
  });
});
