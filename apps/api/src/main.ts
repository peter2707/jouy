import './load-env'; // must stay first, so every other module sees the settings
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Once deployed, only our website may call the API from a browser. Unset locally: any address.
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? '*' });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`API listening on port ${port}`);
}

void bootstrap();
