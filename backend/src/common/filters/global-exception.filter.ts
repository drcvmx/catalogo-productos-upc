import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const errorResponse = exception instanceof HttpException ? exception.getResponse() : undefined;
    const message = this.getMessage(exception, errorResponse);
    const detail = this.getDetail(exception, errorResponse);

    response.status(status).json({
      statusCode: status,
      code: status,
      message,
      detail,
      path: request.url,
      timestamp: new Date().toISOString().replace('.000Z', 'Z'),
    });
  }

  private getMessage(exception: unknown, errorResponse: unknown): string | string[] {
    if (typeof errorResponse === 'string') {
      return errorResponse;
    }
    if (errorResponse && typeof errorResponse === 'object' && 'message' in errorResponse) {
      const { message } = errorResponse as { message: unknown };
      if (typeof message === 'string' || Array.isArray(message)) {
        return message as string | string[];
      }
    }
    return exception instanceof Error ? exception.message : 'Error interno del servidor';
  }

  private getDetail(exception: unknown, errorResponse: unknown): unknown {
    if (exception instanceof Error) {
      return {
        name: exception.name,
        stack: exception.stack,
        cause: exception.cause,
      };
    }
    return errorResponse ?? String(exception);
  }
}