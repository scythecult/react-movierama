import { DEFAULT_BCRYPT_SALT_ROUNDS } from '../../../common/constants/defaults';
import { readBcryptSaltRounds } from './bcryptSalt';

describe('readBcryptSaltRounds', () => {
  const previous = process.env.BCRYPT_SALT_ROUNDS;

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.BCRYPT_SALT_ROUNDS;

      return;
    }

    process.env.BCRYPT_SALT_ROUNDS = previous;
  });

  test('should use the default when the variable is missing or empty', () => {
    delete process.env.BCRYPT_SALT_ROUNDS;
    expect(readBcryptSaltRounds()).toBe(DEFAULT_BCRYPT_SALT_ROUNDS);

    process.env.BCRYPT_SALT_ROUNDS = '';
    expect(readBcryptSaltRounds()).toBe(DEFAULT_BCRYPT_SALT_ROUNDS);
  });

  test('should read a positive integer', () => {
    process.env.BCRYPT_SALT_ROUNDS = '12';

    expect(readBcryptSaltRounds()).toBe(12);
  });

  test('should reject values bcrypt cannot use as a cost', () => {
    for (const value of ['0', '1.5', '10abc', 'true']) {
      process.env.BCRYPT_SALT_ROUNDS = value;

      expect(() => readBcryptSaltRounds()).toThrow('BCRYPT_SALT_ROUNDS must be a positive integer');
    }
  });
});
