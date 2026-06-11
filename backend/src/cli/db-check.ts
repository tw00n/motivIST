import { Pool } from 'pg';
import { getPostgresConfig } from '../database/postgres.config';

async function main() {
  const pool = new Pool(getPostgresConfig());

  try {
    const result = await pool.query<{
      database_name: string;
      checked_at: Date;
      crawl_runs: string;
      crawled_pages: string;
      extracted_labs: string;
      extracted_publications: string;
    }>(`
      select
        current_database() as database_name,
        now() as checked_at,
        (select count(*) from crawl_runs)::text as crawl_runs,
        (select count(*) from crawled_pages)::text as crawled_pages,
        (select count(*) from extracted_labs)::text as extracted_labs,
        (select count(*) from extracted_publications)::text as extracted_publications
    `);

    const row = result.rows[0];
    console.log(
      JSON.stringify(
        {
          database: row?.database_name,
          checkedAt: row?.checked_at,
          counts: {
            crawlRuns: Number(row?.crawl_runs ?? 0),
            crawledPages: Number(row?.crawled_pages ?? 0),
            extractedLabs: Number(row?.extracted_labs ?? 0),
            extractedPublications: Number(row?.extracted_publications ?? 0),
          },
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
