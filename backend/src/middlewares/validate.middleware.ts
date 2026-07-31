import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../errors';

type RequestPart = 'body' | 'params' | 'query';

/**
 * Factory middleware — validates a specific part of the request against a Zod schema.
 * Throws ValidationError with field-level details on failure.
 */
export function validate(schema: ZodSchema, part: RequestPart = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      const details = (result.error as ZodError).errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return next(new ValidationError('Validation failed', details));
    }

    // Attach validated data back onto request
    req[part] = result.data;
    next();
  };
}
