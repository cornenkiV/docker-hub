import {
  type ArgumentsHost,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { apiErrorSchema } from '@docker-hub/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationException } from '../exceptions/validation.exception.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function createHost(originalUrl = '/api/repositories?page=2') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', originalUrl }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let loggerError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    loggerError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats an HttpException with its status and message', () => {
    const { host, status, json } = createHost();

    filter.catch(new ConflictException('Repository already exists'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      error: 'Conflict',
      message: 'Repository already exists',
      path: '/api/repositories',
      timestamp: expect.any(String),
    });
  });

  it('uses the default message of an HttpException thrown without one', () => {
    const { host, json } = createHost();

    filter.catch(new NotFoundException(), host);

    expect(json.mock.calls[0]?.[0]).toMatchObject({ statusCode: 404, message: 'Not Found' });
  });

  it('accepts an HttpException created with a plain string response', () => {
    const { host, json } = createHost();

    filter.catch(new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS), host);

    expect(json.mock.calls[0]?.[0]).toMatchObject({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'Too many requests',
    });
  });

  it('joins array messages into one string', () => {
    const { host, json } = createHost();

    filter.catch(new BadRequestException(['name is required', 'name is too long']), host);

    expect(json.mock.calls[0]?.[0]).toMatchObject({
      message: 'name is required, name is too long',
    });
  });

  it('includes details for a ValidationException', () => {
    const { host, status, json } = createHost();
    const details = [{ path: 'name', message: 'Required' }];

    filter.catch(new ValidationException(details), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json.mock.calls[0]?.[0]).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      details,
    });
  });

  it('hides unknown errors behind a generic 500 and logs the stack', () => {
    const { host, status, json } = createHost();
    const error = new Error('connection refused at db:5432');

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json.mock.calls[0]?.[0]).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
    expect(JSON.stringify(json.mock.calls[0]?.[0])).not.toContain('connection refused');
    expect(loggerError).toHaveBeenCalledWith('GET /api/repositories failed', error.stack);
  });

  it('does not log client errors', () => {
    const { host } = createHost();

    filter.catch(new NotFoundException(), host);

    expect(loggerError).not.toHaveBeenCalled();
  });

  it('produces a body that matches the shared ApiError contract', () => {
    const { host, json } = createHost();

    filter.catch(new ValidationException([{ path: 'name', message: 'Required' }]), host);

    expect(apiErrorSchema.safeParse(json.mock.calls[0]?.[0]).success).toBe(true);
  });
});
