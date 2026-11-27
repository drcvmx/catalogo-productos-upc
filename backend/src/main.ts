import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';
import { UpcSerializationInterceptor } from './common/interceptors/upc-serialization.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.useGlobalInterceptors(new UpcSerializationInterceptor());
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
