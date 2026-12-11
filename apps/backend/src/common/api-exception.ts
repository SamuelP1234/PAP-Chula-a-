import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Erro de API único (Vol. VII): { code, message, requestId, details? }.
 * O filtro global completa o requestId.
 */
export class ApiException extends HttpException {
  constructor(
    public readonly code: string,
    status: HttpStatus,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super({ code, message, details }, status);
  }
}
