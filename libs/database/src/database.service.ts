import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private pool: Pool;
  private db: NodePgDatabase<typeof schema>;

  constructor() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not set. Add it to the .env file at the repository root.',
      );
    }

    this.pool = new Pool({ connectionString });
    this.db = drizzle(this.pool, { schema });
    console.log('Database connected');
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
  get schema() {
    return schema;
  }
  get dbClient() {
    return this.db;
  }
}

//// Sample for production grade

// import {
//   Inject,
//   Injectable,
//   Logger,
//   OnApplicationShutdown,
//   OnModuleInit,
// } from '@nestjs/common';
// import { ConfigService } from '@nestjs/config';
// import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
// import { Pool } from 'pg';
// import * as schema from './schema';

// @Injectable()
// export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
//   private readonly logger = new Logger(DatabaseService.name);
//   private readonly pool: Pool;
//   public readonly db: NodePgDatabase<typeof schema>;
//   public readonly schema = schema;

//   constructor(
//     @Inject(ConfigService) private readonly configService: ConfigService,
//   ) {
//     const connectionString = this.configService.get<string>('DATABASE_URL');
//     if (!connectionString) {
//       throw new Error('DATABASE_URL is not configured');
//     }

//     const useSsl = this.configService.get<string>('DB_SSL') === 'true';

//     this.pool = new Pool({
//       connectionString,
//       max: Number(this.configService.get<string>('DB_POOL_MAX') ?? 10),
//       idleTimeoutMillis: 30_000,
//       connectionTimeoutMillis: 5_000,
//       ssl: useSsl ? { rejectUnauthorized: false } : undefined,
//     });

//     this.db = drizzle(this.pool, { schema });
//   }

//   async onModuleInit() {
//     await this.pool.query('SELECT 1');
//     this.logger.log('Database pool initialized and verified');
//   }

//   async onApplicationShutdown() {
//     await this.pool.end();
//     this.logger.log('Database pool closed');
//   }
// }
