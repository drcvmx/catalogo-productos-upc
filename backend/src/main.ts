import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';
import { UpcSerializationInterceptor } from './common/interceptors/upc-serialization.interceptor';

loadEnv({ path: resolve(process.cwd(), '../.env') });

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.enableCors({ origin: true });
  app.useGlobalInterceptors(new UpcSerializationInterceptor());
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
