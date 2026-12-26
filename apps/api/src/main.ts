import './load-env'; // must stay first, so every other module sees the settings
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Behind our own proxy the visitor's address arrives in a header. Only private addresses, such as
  // the proxy's, are believed, so a visitor can't pretend to be someone else.
  app.set('trust proxy', ['loopback', 'uniquelocal']);

  // Once deployed, only our website may call the API from a browser. Unset locally: any address.
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? '*' });

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`API listening on port ${port}`);
}

void bootstrap();
