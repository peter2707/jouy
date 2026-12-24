import './load-env'; // must stay first, so every other module sees the settings
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // TODO(feature): restrict CORS to the website's address once it is deployed.
  app.enableCors();

  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`API listening on port ${port}`);
}

void bootstrap();
