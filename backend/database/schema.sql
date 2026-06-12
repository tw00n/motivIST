CREATE TABLE IF NOT EXISTS crawl_runs (
  id UUID PRIMARY KEY,
  university_code TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  crawl_status TEXT NOT NULL,
  total_sources INTEGER NOT NULL DEFAULT 0,
  total_fetched_pages INTEGER NOT NULL DEFAULT 0,
  total_extracted_labs INTEGER NOT NULL DEFAULT 0,
  total_extracted_publications INTEGER NOT NULL DEFAULT 0,
  total_manual_review_items INTEGER NOT NULL DEFAULT 0,
  total_analysis_jobs INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE crawl_runs
  ADD COLUMN IF NOT EXISTS total_extracted_publications INTEGER NOT NULL DEFAULT 0;

ALTER TABLE crawl_runs
  ADD COLUMN IF NOT EXISTS total_manual_review_items INTEGER NOT NULL DEFAULT 0;

ALTER TABLE crawl_runs
  ADD COLUMN IF NOT EXISTS total_analysis_jobs INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS crawl_runs_university_started_idx
  ON crawl_runs (university_code, started_at DESC);

CREATE TABLE IF NOT EXISTS crawled_pages (
  id UUID PRIMARY KEY,
  crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  url TEXT NOT NULL,
  final_url TEXT NOT NULL,
  title TEXT,
  html TEXT NOT NULL,
  text_content TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  content_type TEXT,
  checksum TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL,
  parsed_at TIMESTAMPTZ,
  source_category TEXT NOT NULL,
  crawl_status TEXT NOT NULL,
  collection_automation TEXT NOT NULL DEFAULT 'AUTO_CRAWL',
  analysis_requirement TEXT NOT NULL DEFAULT 'STRUCTURED_PARSE',
  human_review_status TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
  policy_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE crawled_pages
  ADD COLUMN IF NOT EXISTS crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL;

ALTER TABLE crawled_pages
  ADD COLUMN IF NOT EXISTS collection_automation TEXT NOT NULL DEFAULT 'AUTO_CRAWL';

ALTER TABLE crawled_pages
  ADD COLUMN IF NOT EXISTS analysis_requirement TEXT NOT NULL DEFAULT 'STRUCTURED_PARSE';

ALTER TABLE crawled_pages
  ADD COLUMN IF NOT EXISTS human_review_status TEXT NOT NULL DEFAULT 'NOT_REQUIRED';

ALTER TABLE crawled_pages
  ADD COLUMN IF NOT EXISTS policy_reason TEXT;

DROP INDEX IF EXISTS crawled_pages_university_checksum_idx;

CREATE INDEX IF NOT EXISTS crawled_pages_university_url_idx
  ON crawled_pages (university_code, url, fetched_at DESC);

CREATE INDEX IF NOT EXISTS crawled_pages_university_checksum_idx
  ON crawled_pages (university_code, checksum);

CREATE INDEX IF NOT EXISTS crawled_pages_crawl_run_idx
  ON crawled_pages (crawl_run_id);

CREATE INDEX IF NOT EXISTS crawled_pages_policy_idx
  ON crawled_pages (collection_automation, analysis_requirement, human_review_status);

CREATE TABLE IF NOT EXISTS extracted_labs (
  id UUID PRIMARY KEY,
  crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL,
  crawled_page_id UUID REFERENCES crawled_pages(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  department_name TEXT,
  lab_name_ko TEXT,
  lab_name_en TEXT,
  professor_name TEXT,
  research_topics TEXT[] NOT NULL DEFAULT '{}',
  lab_identity_key TEXT,
  lab_url TEXT,
  source_url TEXT NOT NULL,
  extracted_at TIMESTAMPTZ NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE extracted_labs
  ADD COLUMN IF NOT EXISTS crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL;

ALTER TABLE extracted_labs
  ADD COLUMN IF NOT EXISTS lab_identity_key TEXT;

ALTER TABLE extracted_labs
  ADD COLUMN IF NOT EXISTS first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE extracted_labs
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE extracted_labs
SET lab_identity_key = md5(
  concat_ws(
    '|',
    upper(trim(university_code)),
    lower(trim(coalesce(professor_name, ''))),
    array_to_string(
      ARRAY(
        SELECT DISTINCT lower(trim(regexp_replace(topic, '\s+', ' ', 'g')))
        FROM unnest(research_topics) AS topic
        WHERE trim(topic) <> ''
        ORDER BY 1
      ),
      chr(31)
    )
  )
)
WHERE lab_identity_key IS NULL;

WITH ranked_labs AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY university_code, lab_identity_key
      ORDER BY first_seen_at ASC, extracted_at ASC, created_at ASC, id ASC
    ) AS row_number
  FROM extracted_labs
)
DELETE FROM extracted_labs
USING ranked_labs
WHERE extracted_labs.id = ranked_labs.id
  AND ranked_labs.row_number > 1;

ALTER TABLE extracted_labs
  ALTER COLUMN lab_identity_key SET NOT NULL;

CREATE INDEX IF NOT EXISTS extracted_labs_university_professor_idx
  ON extracted_labs (university_code, professor_name);

CREATE INDEX IF NOT EXISTS extracted_labs_crawl_run_idx
  ON extracted_labs (crawl_run_id);

CREATE UNIQUE INDEX IF NOT EXISTS extracted_labs_university_identity_key_idx
  ON extracted_labs (university_code, lab_identity_key);

CREATE TABLE IF NOT EXISTS extracted_publications (
  id UUID PRIMARY KEY,
  crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL,
  crawled_page_id UUID REFERENCES crawled_pages(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  title TEXT NOT NULL,
  publication_identity_key TEXT,
  authors JSONB NOT NULL DEFAULT '[]',
  year INTEGER,
  venue TEXT,
  publication_type TEXT NOT NULL,
  doi TEXT,
  publication_url TEXT,
  abstract TEXT,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  related_department_name TEXT,
  related_lab_name TEXT,
  related_professor_name TEXT,
  collection_automation TEXT NOT NULL DEFAULT 'HYBRID_CRAWL',
  analysis_requirement TEXT NOT NULL DEFAULT 'LLM_REQUIRED',
  human_review_status TEXT NOT NULL DEFAULT 'PENDING',
  policy_reason TEXT,
  source_url TEXT NOT NULL,
  extracted_at TIMESTAMPTZ NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL;

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS publication_identity_key TEXT;

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS collection_automation TEXT NOT NULL DEFAULT 'HYBRID_CRAWL';

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS analysis_requirement TEXT NOT NULL DEFAULT 'LLM_REQUIRED';

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS human_review_status TEXT NOT NULL DEFAULT 'PENDING';

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS policy_reason TEXT;

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE extracted_publications
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE extracted_publications
SET publication_identity_key = md5(
  concat_ws(
    '|',
    'publication',
    upper(trim(university_code)),
    case
      when doi is not null and trim(doi) <> '' then 'doi'
      else 'citation'
    end,
    lower(
      trim(
        regexp_replace(
          coalesce(nullif(doi, ''), title),
          '\s+',
          ' ',
          'g'
        )
      )
    ),
    coalesce(year::text, '')
  )
)
WHERE publication_identity_key IS NULL;

WITH ranked_publications AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY university_code, publication_identity_key
      ORDER BY first_seen_at ASC, extracted_at ASC, created_at ASC, id ASC
    ) AS row_number
  FROM extracted_publications
  WHERE publication_identity_key IS NOT NULL
)
DELETE FROM extracted_publications
USING ranked_publications
WHERE extracted_publications.id = ranked_publications.id
  AND ranked_publications.row_number > 1;

CREATE INDEX IF NOT EXISTS extracted_publications_university_year_idx
  ON extracted_publications (university_code, year DESC);

CREATE INDEX IF NOT EXISTS extracted_publications_doi_idx
  ON extracted_publications (doi)
  WHERE doi IS NOT NULL;

CREATE INDEX IF NOT EXISTS extracted_publications_title_idx
  ON extracted_publications USING GIN (to_tsvector('simple', title));

CREATE INDEX IF NOT EXISTS extracted_publications_crawl_run_idx
  ON extracted_publications (crawl_run_id);

CREATE UNIQUE INDEX IF NOT EXISTS extracted_publications_university_identity_key_idx
  ON extracted_publications (university_code, publication_identity_key)
  WHERE publication_identity_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS manual_review_items (
  id UUID PRIMARY KEY,
  crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_category TEXT NOT NULL,
  collection_automation TEXT NOT NULL,
  analysis_requirement TEXT NOT NULL,
  human_review_status TEXT NOT NULL DEFAULT 'PENDING',
  reason TEXT NOT NULL,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

ALTER TABLE manual_review_items
  ADD COLUMN IF NOT EXISTS review_notes TEXT;

ALTER TABLE manual_review_items
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS manual_review_items_status_idx
  ON manual_review_items (human_review_status, created_at DESC);

CREATE INDEX IF NOT EXISTS manual_review_items_crawl_run_idx
  ON manual_review_items (crawl_run_id);

CREATE INDEX IF NOT EXISTS manual_review_items_updated_idx
  ON manual_review_items (updated_at DESC);

CREATE TABLE IF NOT EXISTS analysis_jobs (
  id UUID PRIMARY KEY,
  crawl_run_id UUID REFERENCES crawl_runs(id) ON DELETE SET NULL,
  crawled_page_id UUID REFERENCES crawled_pages(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_category TEXT NOT NULL,
  analysis_requirement TEXT NOT NULL,
  analysis_status TEXT NOT NULL DEFAULT 'PENDING',
  reason TEXT NOT NULL,
  analysis_notes TEXT,
  analysis_result JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE analysis_jobs
  ADD COLUMN IF NOT EXISTS analysis_notes TEXT;

ALTER TABLE analysis_jobs
  ADD COLUMN IF NOT EXISTS analysis_result JSONB NOT NULL DEFAULT '{}';

ALTER TABLE analysis_jobs
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS analysis_jobs_status_idx
  ON analysis_jobs (analysis_status, created_at DESC);

CREATE INDEX IF NOT EXISTS analysis_jobs_crawl_run_idx
  ON analysis_jobs (crawl_run_id);

CREATE INDEX IF NOT EXISTS analysis_jobs_updated_idx
  ON analysis_jobs (updated_at DESC);
