import { describe, expect, it } from 'vitest';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const passwords = new PasswordService();

  it('hashes with argon2id and never returns the plain password', async () => {
    const passwordHash = await passwords.hash('s3cret-password');

    expect(passwordHash).toMatch(/^\$argon2id\$/);
    expect(passwordHash).not.toContain('s3cret-password');
  });

  it('accepts the password the hash was made from', async () => {
    const passwordHash = await passwords.hash('s3cret-password');

    await expect(passwords.verify(passwordHash, 's3cret-password')).resolves.toBe(true);
  });

  it('rejects a different password', async () => {
    const passwordHash = await passwords.hash('s3cret-password');

    await expect(passwords.verify(passwordHash, 'wrong-password')).resolves.toBe(false);
  });

  it('uses a new salt for every hash', async () => {
    const first = await passwords.hash('s3cret-password');
    const second = await passwords.hash('s3cret-password');

    expect(first).not.toBe(second);
  });
});
