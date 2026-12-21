import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ValidationException } from '../exceptions/validation.exception.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

function validationDetails(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationException);
    return (error as ValidationException).details;
  }
  throw new Error('Expected a ValidationException');
}

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(
    z.object({
      name: z.string().min(2),
      page: z.coerce.number().int().default(1),
      owner: z.object({ username: z.string() }).optional(),
    }),
  );

  it('returns the parsed value with coercion and defaults applied', () => {
    expect(pipe.transform({ name: 'nginx', page: '3' })).toEqual({ name: 'nginx', page: 3 });
    expect(pipe.transform({ name: 'nginx' })).toEqual({ name: 'nginx', page: 1 });
  });

  it('reports one detail per invalid field, with nested paths joined by dots', () => {
    expect(validationDetails(() => pipe.transform({ name: 'x', owner: { username: 42 } }))).toEqual(
      [
        { path: 'name', message: expect.any(String) },
        { path: 'owner.username', message: expect.any(String) },
      ],
    );
  });

  it('reports an empty path when the whole value is invalid', () => {
    expect(validationDetails(() => pipe.transform('not an object'))).toEqual([
      { path: '', message: expect.any(String) },
    ]);
  });
});
