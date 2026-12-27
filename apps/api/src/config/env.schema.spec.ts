import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.schema.js';

const DATABASE_URL = 'postgres://user:secret@localhost:5432/app';

describe('validateEnv', () => {
  it('applies defaults when optional variables are missing', () => {
    expect(validateEnv({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      APP_VERSION: 'dev',
      DATABASE_URL,
      SUPERADMIN_PASSWORD_FILE: 'secrets/superadmin-password.txt',
    });
  });

  it('coerces PORT from string to number', () => {
    expect(
      validateEnv({ NODE_ENV: 'production', PORT: '8080', APP_VERSION: '1.0.0', DATABASE_URL }),
    ).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      APP_VERSION: '1.0.0',
      DATABASE_URL,
      SUPERADMIN_PASSWORD_FILE: 'secrets/superadmin-password.txt',
    });
  });

  it('returns only the validated variables', () => {
    expect(validateEnv({ PORT: '3000', PATH: '/usr/bin', DATABASE_URL })).not.toHaveProperty(
      'PATH',
    );
  });

  it.each(['abc', '0', '65536', '3000.5'])('rejects invalid PORT %s', (port) => {
    expect(() => validateEnv({ PORT: port, DATABASE_URL })).toThrow(/PORT/);
  });

  it('rejects unknown NODE_ENV', () => {
    expect(() => validateEnv({ NODE_ENV: 'staging', DATABASE_URL })).toThrow(/NODE_ENV/);
  });

  it('rejects empty APP_VERSION', () => {
    expect(() => validateEnv({ APP_VERSION: '', DATABASE_URL })).toThrow(/APP_VERSION/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('accepts the postgresql:// scheme', () => {
    const url = 'postgresql://user:secret@db:5432/app';

    expect(validateEnv({ DATABASE_URL: url })).toMatchObject({ DATABASE_URL: url });
  });

  it.each(['not-a-url', 'mysql://user:secret@localhost:3306/app', 'http://localhost:5432/app'])(
    'rejects invalid DATABASE_URL %s',
    (url) => {
      expect(() => validateEnv({ DATABASE_URL: url })).toThrow(/DATABASE_URL/);
    },
  );

  it('accepts a custom SUPERADMIN_PASSWORD_FILE', () => {
    const file = '/app/secrets/superadmin-password.txt';

    expect(validateEnv({ SUPERADMIN_PASSWORD_FILE: file, DATABASE_URL })).toMatchObject({
      SUPERADMIN_PASSWORD_FILE: file,
    });
  });

  it('rejects empty SUPERADMIN_PASSWORD_FILE', () => {
    expect(() => validateEnv({ SUPERADMIN_PASSWORD_FILE: '', DATABASE_URL })).toThrow(
      /SUPERADMIN_PASSWORD_FILE/,
    );
  });
});
