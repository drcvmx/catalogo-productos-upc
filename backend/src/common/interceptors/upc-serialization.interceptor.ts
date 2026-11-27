import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';

function serialize(value: unknown, key?: string): unknown {
  if (typeof value === 'bigint') {
    const digits = value.toString();
    return key === 'upcCode' ? digits.padStart(12, '0') : digits;
  }
  if (value instanceof Date) {
    return value.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
  if (Array.isArray(value)) {
    return value.map((item) => serialize(item));
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([property, item]) => [property, serialize(item, property)]),
    );
  }
  return value;
}

@Injectable()
export class UpcSerializationInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((value: unknown) => serialize(value)));
  }
}