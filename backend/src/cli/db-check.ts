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
      manual_review_items: string;
      analysis_jobs: string;
      duplicate_lab_groups: string;
      duplicate_publication_groups: string;
    }>(`
      select
        current_database() as database_name,
        now() as checked_at,
        (select count(*) from crawl_runs)::text as crawl_runs,
        (select count(*) from crawled_pages)::text as crawled_pages,
        (select count(*) from extracted_labs)::text as extracted_labs,
        (select count(*) from extracted_publications)::text as extracted_publications,
        (select count(*) from manual_review_items)::text as manual_review_items,
        (select count(*) from analysis_jobs)::text as analysis_jobs,
        (
          select count(*)::text
          from (
            select university_code, lab_identity_key
            from extracted_labs
            group by university_code, lab_identity_key
            having count(*) > 1
          ) duplicate_labs
        ) as duplicate_lab_groups,
        (
          select count(*)::text
          from (
            select university_code, publication_identity_key
            from extracted_publications
            where publication_identity_key is not null
            group by university_code, publication_identity_key
            having count(*) > 1
          ) duplicate_publications
        ) as duplicate_publication_groups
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
            manualReviewItems: Number(row?.manual_review_items ?? 0),
            analysisJobs: Number(row?.analysis_jobs ?? 0),
            duplicateLabGroups: Number(row?.duplicate_lab_groups ?? 0),
            duplicatePublicationGroups: Number(
              row?.duplicate_publication_groups ?? 0,
            ),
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
