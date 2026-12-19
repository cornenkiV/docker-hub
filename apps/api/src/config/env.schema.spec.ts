import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.schema.js';

describe('validateEnv', () => {
  it('applies defaults when variables are missing', () => {
    expect(validateEnv({})).toEqual({ NODE_ENV: 'development', PORT: 3000, APP_VERSION: 'dev' });
  });

  it('coerces PORT from string to number', () => {
    expect(validateEnv({ NODE_ENV: 'production', PORT: '8080', APP_VERSION: '1.0.0' })).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      APP_VERSION: '1.0.0',
    });
  });

  it('returns only the validated variables', () => {
    expect(validateEnv({ PORT: '3000', PATH: '/usr/bin' })).not.toHaveProperty('PATH');
  });

  it.each(['abc', '0', '65536', '3000.5'])('rejects invalid PORT %s', (port) => {
    expect(() => validateEnv({ PORT: port })).toThrow(/PORT/);
  });

  it('rejects unknown NODE_ENV', () => {
    expect(() => validateEnv({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('rejects empty APP_VERSION', () => {
    expect(() => validateEnv({ APP_VERSION: '' })).toThrow(/APP_VERSION/);
  });
});
