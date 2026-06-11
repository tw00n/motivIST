CREATE TABLE crawled_pages (
  id UUID PRIMARY KEY,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX crawled_pages_university_url_idx
  ON crawled_pages (university_code, url, fetched_at DESC);

CREATE UNIQUE INDEX crawled_pages_university_checksum_idx
  ON crawled_pages (university_code, checksum);

CREATE TABLE extracted_labs (
  id UUID PRIMARY KEY,
  crawled_page_id UUID REFERENCES crawled_pages(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  department_name TEXT,
  lab_name_ko TEXT,
  lab_name_en TEXT,
  professor_name TEXT,
  research_topics TEXT[] NOT NULL DEFAULT '{}',
  lab_url TEXT,
  source_url TEXT NOT NULL,
  extracted_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX extracted_labs_university_professor_idx
  ON extracted_labs (university_code, professor_name);

CREATE TABLE extracted_publications (
  id UUID PRIMARY KEY,
  crawled_page_id UUID REFERENCES crawled_pages(id) ON DELETE SET NULL,
  university_code TEXT NOT NULL,
  title TEXT NOT NULL,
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
  source_url TEXT NOT NULL,
  extracted_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX extracted_publications_university_year_idx
  ON extracted_publications (university_code, year DESC);

CREATE INDEX extracted_publications_doi_idx
  ON extracted_publications (doi)
  WHERE doi IS NOT NULL;

CREATE INDEX extracted_publications_title_idx
  ON extracted_publications USING GIN (to_tsvector('simple', title));
