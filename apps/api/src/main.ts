import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { AppConfigService } from './config/app-config.service.js';
import { DATABASE } from './database/database.constants.js';
import type { Database } from './database/database.js';
import { runMigrations } from './database/migrate.js';
import { SuperadminSetupService } from './setup/superadmin-setup.service.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configureApp(app);

  await runMigrations(app.get<Database>(DATABASE));
  Logger.log('Database migrations applied', 'Database');

  await app.get(SuperadminSetupService).ensureSuperadmin();

  const config = app.get(AppConfigService);
  await app.listen(config.port);
}

await bootstrap();
