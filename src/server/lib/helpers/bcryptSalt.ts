import { DEFAULT_BCRYPT_SALT_ROUNDS } from '../../../common/constants/defaults.ts';

// Reachable from the browser MSW graph through User.hashPassword.
// Do not import src/server/env.ts from here: that would pull every server variable into the client bundle.
// Vite does not inline BCRYPT_SALT_ROUNDS. The browser has no `process`, so the mock uses the default.
// The API process and node MSW read the real value.
export const readBcryptSaltRounds = () => {
  if (typeof process === 'undefined') {
    return DEFAULT_BCRYPT_SALT_ROUNDS;
  }

  const raw = process.env.BCRYPT_SALT_ROUNDS;

  if (raw === undefined || raw === '') {
    return DEFAULT_BCRYPT_SALT_ROUNDS;
  }

  if (!/^[1-9]\d*$/.test(raw)) {
    throw new Error('BCRYPT_SALT_ROUNDS must be a positive integer');
  }

  return Number(raw);
};
