import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { getPostgresConfig } from '../database/postgres.config';

async function main() {
  const schemaPath = join(process.cwd(), 'database', 'schema.sql');
  const schemaSql = await readFile(schemaPath, 'utf8');
  const pool = new Pool(getPostgresConfig());

  try {
    await pool.query(schemaSql);
    const result = await pool.query<{
      database_name: string;
      applied_at: Date;
    }>('select current_database() as database_name, now() as applied_at');

    console.log(
      JSON.stringify(
        {
          database: result.rows[0]?.database_name,
          schemaPath,
          appliedAt: result.rows[0]?.applied_at,
        },
        null,
        2,
      ),
    );
  } finally {
    await pool.end();
  }
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
