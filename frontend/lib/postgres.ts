import { Pool, type PoolConfig } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var motivistPgPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!globalThis.motivistPgPool) {
    globalThis.motivistPgPool = new Pool(getPostgresConfig());
  }

  return globalThis.motivistPgPool;
}

function getPostgresConfig(): PoolConfig {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      max: parseInteger(process.env.PGPOOL_MAX, 10),
    };
  }

  return {
    host: process.env.PGHOST ?? 'localhost',
    port: parseInteger(process.env.PGPORT, 5432),
    database: process.env.PGDATABASE ?? 'motivIST',
    user: process.env.PGUSER ?? 'postgres',
    password: process.env.PGPASSWORD ?? 'postgres',
    max: parseInteger(process.env.PGPOOL_MAX, 10),
  };
}

function parseInteger(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
