import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { AppConfigService } from '../config/app-config.service.js';
import { DATABASE, DATABASE_POOL } from './database.constants.js';
import { type Database, databaseSchema } from './database.js';

@Global()
@Module({
  providers: [
    {
      provide: DATABASE_POOL,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): Pool => {
        const logger = new Logger('Database');
        const pool = new Pool({ connectionString: config.databaseUrl });

        pool.on('error', (error) => {
          logger.error(`Idle database client error: ${error.message}`);
        });

        return pool;
      },
    },
    {
      provide: DATABASE,
      inject: [DATABASE_POOL],
      useFactory: (pool: Pool): Database => drizzle({ client: pool, schema: databaseSchema }),
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
