import { BadRequestException } from '@nestjs/common';
import type { ValidationIssue } from '@docker-hub/contracts';

export class ValidationException extends BadRequestException {
  constructor(readonly details: ValidationIssue[]) {
    super('Validation failed');
  }
}
