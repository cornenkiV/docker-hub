import { describe, expect, it } from 'vitest';
import { ApiRequestError } from './client';
import { shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409])('does not retry client error %i', (status) => {
    expect(shouldRetry(0, new ApiRequestError(status, null))).toBe(false);
  });

  it('retries server errors up to two times', () => {
    const error = new ApiRequestError(503, null);

    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });

  it('retries network errors up to two times', () => {
    const error = new TypeError('Failed to fetch');

    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });
});
