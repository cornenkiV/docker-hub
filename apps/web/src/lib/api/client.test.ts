import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiRequestError, apiRequest } from './client';

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function catchError(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the request to fail');
}

describe('apiRequest', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('sends a GET request under /api and returns the body parsed by the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 'nginx', pulls: 3 }));

    const result = await apiRequest('/repositories/nginx', {
      schema: z.object({ name: z.string(), pulls: z.number() }),
    });

    expect(result).toEqual({ name: 'nginx', pulls: 3 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/repositories/nginx',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin', body: undefined }),
    );
  });

  it('sends the body as JSON with a JSON content type', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await apiRequest('/repositories', { method: 'POST', body: { name: 'nginx' } });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe('{"name":"nginx"}');
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });
  });

  it('resolves to undefined when no schema is given', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(apiRequest('/repositories/nginx', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws ApiRequestError with the parsed ApiError body', async () => {
    const apiError = {
      statusCode: 409,
      error: 'Conflict',
      message: 'Repository already exists',
      path: '/api/repositories',
      timestamp: '2026-12-19T10:00:00.000Z',
    };
    fetchMock.mockResolvedValue(jsonResponse(apiError, 409));

    const error = await catchError(apiRequest('/repositories', { method: 'POST', body: {} }));

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      status: 409,
      body: apiError,
      message: 'Repository already exists',
    });
  });

  it('throws ApiRequestError without a body when the error is not an ApiError', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = await catchError(apiRequest('/health'));

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      status: 502,
      body: null,
      message: 'Request failed with status 502',
    });
  });

  it('rejects a response that does not match the schema', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: 42 }));

    await expect(apiRequest('/x', { schema: z.object({ name: z.string() }) })).rejects.toThrow(
      z.ZodError,
    );
  });
});
