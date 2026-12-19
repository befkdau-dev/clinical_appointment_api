import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp, setupSwagger } from './setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  // The interactive docs are for development only.
  if (process.env.NODE_ENV !== 'production') setupSwagger(app);
  app.enableShutdownHooks();
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  Logger.log(
    `API on http://localhost:${port}/api - docs on http://localhost:${port}/docs`,
    'Bootstrap',
  );
}
void bootstrap();
