import { getPool } from '@/lib/postgres';

export type JsonObject = Record<string, unknown>;

export interface DataTypeCount {
  key: string;
  label: string;
  count: number;
  accent: 'teal' | 'indigo' | 'amber' | 'rose' | 'emerald' | 'zinc';
}

export interface CrawlRunSummary {
  id: string;
  universityCode: string;
  startedAt: string;
  completedAt?: string;
  crawlStatus: string;
  totalSources: number;
  totalFetchedPages: number;
  totalExtractedLabs: number;
  totalExtractedPublications: number;
  totalManualReviewItems: number;
  totalAnalysisJobs: number;
}

export interface CategoryCount {
  label: string;
  count: number;
}

export interface PolicyCount {
  collectionAutomation: string;
  analysisRequirement: string;
  humanReviewStatus: string;
  count: number;
}

export interface LabRow {
  id: string;
  universityCode: string;
  departmentName?: string;
  labNameKo?: string;
  labNameEn?: string;
  professorName?: string;
  researchTopics: string[];
  labUrl?: string;
  sourceUrl: string;
  lastSeenAt: string;
}

export interface PublicationRow {
  id: string;
  universityCode: string;
  title: string;
  year?: number;
  venue?: string;
  doi?: string;
  publicationUrl?: string;
  relatedProfessorName?: string;
  analysisRequirement: string;
  humanReviewStatus: string;
  sourceUrl: string;
  lastSeenAt: string;
}

export interface ManualReviewRow {
  id: string;
  universityCode: string;
  sourceUrl: string;
  sourceCategory: string;
  collectionAutomation: string;
  analysisRequirement: string;
  humanReviewStatus: string;
  reason: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface AnalysisJobRow {
  id: string;
  universityCode: string;
  sourceUrl: string;
  sourceCategory: string;
  analysisRequirement: string;
  analysisStatus: string;
  reason: string;
  analysisNotes?: string;
  analysisResult: JsonObject;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface DashboardData {
  checkedAt: string;
  dataTypeCounts: DataTypeCount[];
  latestRun?: CrawlRunSummary;
  runTimeline: CrawlRunSummary[];
  pagesByCategory: CategoryCount[];
  policyCounts: PolicyCount[];
  topicCounts: CategoryCount[];
  publicationsByYear: CategoryCount[];
  queueCounts: CategoryCount[];
  recentLabs: LabRow[];
  recentPublications: PublicationRow[];
  recentManualReviews: ManualReviewRow[];
  recentAnalysisJobs: AnalysisJobRow[];
}

export async function getDashboardData(): Promise<DashboardData> {
  const pool = getPool();
  const [
    countsResult,
    latestRunResult,
    runTimelineResult,
    pagesByCategoryResult,
    policyCountsResult,
    topicCountsResult,
    publicationsByYearResult,
    queueCountsResult,
    recentLabsResult,
    recentPublicationsResult,
    recentManualReviewsResult,
    recentAnalysisJobsResult,
  ] = await Promise.all([
    pool.query<CountsRow>(COUNTS_SQL),
    pool.query<CrawlRunRow>(LATEST_RUN_SQL),
    pool.query<CrawlRunRow>(RUN_TIMELINE_SQL),
    pool.query<CategoryCountRow>(PAGES_BY_CATEGORY_SQL),
    pool.query<PolicyCountRow>(POLICY_COUNTS_SQL),
    pool.query<CategoryCountRow>(TOPIC_COUNTS_SQL),
    pool.query<CategoryCountRow>(PUBLICATIONS_BY_YEAR_SQL),
    pool.query<CategoryCountRow>(QUEUE_COUNTS_SQL),
    pool.query<LabRowSql>(RECENT_LABS_SQL),
    pool.query<PublicationRowSql>(RECENT_PUBLICATIONS_SQL),
    pool.query<ManualReviewRowSql>(RECENT_MANUAL_REVIEWS_SQL),
    pool.query<AnalysisJobRowSql>(RECENT_ANALYSIS_JOBS_SQL),
  ]);

  const counts = countsResult.rows[0];

  return {
    checkedAt: new Date().toISOString(),
    dataTypeCounts: [
      {
        key: 'runs',
        label: '크롤 실행',
        count: toNumber(counts?.crawl_runs),
        accent: 'teal',
      },
      {
        key: 'pages',
        label: '원문 페이지',
        count: toNumber(counts?.crawled_pages),
        accent: 'indigo',
      },
      {
        key: 'labs',
        label: '연구실',
        count: toNumber(counts?.extracted_labs),
        accent: 'emerald',
      },
      {
        key: 'publications',
        label: '논문/출판',
        count: toNumber(counts?.extracted_publications),
        accent: 'amber',
      },
      {
        key: 'manualReviews',
        label: '사람 확인',
        count: toNumber(counts?.manual_review_items),
        accent: 'rose',
      },
      {
        key: 'analysisJobs',
        label: 'LLM 분석',
        count: toNumber(counts?.analysis_jobs),
        accent: 'zinc',
      },
    ],
    latestRun: latestRunResult.rows[0]
      ? mapRun(latestRunResult.rows[0])
      : undefined,
    runTimeline: runTimelineResult.rows.map(mapRun),
    pagesByCategory: pagesByCategoryResult.rows.map(mapCategoryCount),
    policyCounts: policyCountsResult.rows.map((row) => ({
      collectionAutomation: row.collection_automation,
      analysisRequirement: row.analysis_requirement,
      humanReviewStatus: row.human_review_status,
      count: toNumber(row.count),
    })),
    topicCounts: topicCountsResult.rows.map(mapCategoryCount),
    publicationsByYear: publicationsByYearResult.rows.map(mapCategoryCount),
    queueCounts: queueCountsResult.rows.map(mapCategoryCount),
    recentLabs: recentLabsResult.rows.map(mapLab),
    recentPublications: recentPublicationsResult.rows.map(mapPublication),
    recentManualReviews: recentManualReviewsResult.rows.map(mapManualReview),
    recentAnalysisJobs: recentAnalysisJobsResult.rows.map(mapAnalysisJob),
  };
}

const COUNTS_SQL = `
  select
    (select count(*) from crawl_runs)::int as crawl_runs,
    (select count(*) from crawled_pages)::int as crawled_pages,
    (select count(*) from extracted_labs)::int as extracted_labs,
    (select count(*) from extracted_publications)::int as extracted_publications,
    (select count(*) from manual_review_items)::int as manual_review_items,
    (select count(*) from analysis_jobs)::int as analysis_jobs
`;

const LATEST_RUN_SQL = `
  select *
  from crawl_runs
  order by started_at desc
  limit 1
`;

const RUN_TIMELINE_SQL = `
  select *
  from (
    select *
    from crawl_runs
    order by started_at desc
    limit 8
  ) recent_runs
  order by started_at asc
`;

const PAGES_BY_CATEGORY_SQL = `
  select source_category as label, count(*)::int as count
  from crawled_pages
  group by source_category
  order by count desc, source_category asc
`;

const POLICY_COUNTS_SQL = `
  select
    collection_automation,
    analysis_requirement,
    human_review_status,
    count(*)::int as count
  from crawled_pages
  group by collection_automation, analysis_requirement, human_review_status
  order by count desc
`;

const TOPIC_COUNTS_SQL = `
  select topic as label, count(*)::int as count
  from extracted_labs
  cross join lateral unnest(research_topics) as topic
  where trim(topic) <> ''
  group by topic
  order by count desc, topic asc
  limit 10
`;

const PUBLICATIONS_BY_YEAR_SQL = `
  select coalesce(year::text, '미상') as label, count(*)::int as count
  from extracted_publications
  group by coalesce(year::text, '미상')
  order by label desc
  limit 10
`;

const QUEUE_COUNTS_SQL = `
  select label, count(*)::int as count
  from (
    select 'manual:' || human_review_status as label
    from manual_review_items
    union all
    select 'analysis:' || analysis_status as label
    from analysis_jobs
  ) queues
  group by label
  order by count desc, label asc
`;

const RECENT_LABS_SQL = `
  select
    id,
    university_code,
    department_name,
    lab_name_ko,
    lab_name_en,
    professor_name,
    research_topics,
    lab_url,
    source_url,
    last_seen_at
  from extracted_labs
  order by last_seen_at desc
  limit 8
`;

const RECENT_PUBLICATIONS_SQL = `
  select
    id,
    university_code,
    title,
    year,
    venue,
    doi,
    publication_url,
    related_professor_name,
    analysis_requirement,
    human_review_status,
    source_url,
    last_seen_at
  from extracted_publications
  order by last_seen_at desc, year desc nulls last
  limit 8
`;

const RECENT_MANUAL_REVIEWS_SQL = `
  select
    id,
    university_code,
    source_url,
    source_category,
    collection_automation,
    analysis_requirement,
    human_review_status,
    reason,
    review_notes,
    created_at,
    updated_at,
    resolved_at
  from manual_review_items
  order by
    case when human_review_status in ('PENDING', 'IN_REVIEW') then 0 else 1 end,
    updated_at desc,
    created_at desc
  limit 10
`;

const RECENT_ANALYSIS_JOBS_SQL = `
  select
    id,
    university_code,
    source_url,
    source_category,
    analysis_requirement,
    analysis_status,
    reason,
    analysis_notes,
    analysis_result,
    created_at,
    updated_at,
    completed_at
  from analysis_jobs
  order by
    case when analysis_status = 'PENDING' then 0 else 1 end,
    updated_at desc,
    created_at desc
  limit 10
`;

interface CountsRow {
  crawl_runs: number | string;
  crawled_pages: number | string;
  extracted_labs: number | string;
  extracted_publications: number | string;
  manual_review_items: number | string;
  analysis_jobs: number | string;
}

interface CrawlRunRow {
  id: string;
  university_code: string;
  started_at: Date;
  completed_at: Date | null;
  crawl_status: string;
  total_sources: number | string;
  total_fetched_pages: number | string;
  total_extracted_labs: number | string;
  total_extracted_publications: number | string;
  total_manual_review_items: number | string;
  total_analysis_jobs: number | string;
}

interface CategoryCountRow {
  label: string;
  count: number | string;
}

interface PolicyCountRow {
  collection_automation: string;
  analysis_requirement: string;
  human_review_status: string;
  count: number | string;
}

interface LabRowSql {
  id: string;
  university_code: string;
  department_name: string | null;
  lab_name_ko: string | null;
  lab_name_en: string | null;
  professor_name: string | null;
  research_topics: string[];
  lab_url: string | null;
  source_url: string;
  last_seen_at: Date;
}

interface PublicationRowSql {
  id: string;
  university_code: string;
  title: string;
  year: number | null;
  venue: string | null;
  doi: string | null;
  publication_url: string | null;
  related_professor_name: string | null;
  analysis_requirement: string;
  human_review_status: string;
  source_url: string;
  last_seen_at: Date;
}

interface ManualReviewRowSql {
  id: string;
  university_code: string;
  source_url: string;
  source_category: string;
  collection_automation: string;
  analysis_requirement: string;
  human_review_status: string;
  reason: string;
  review_notes: string | null;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
}

interface AnalysisJobRowSql {
  id: string;
  university_code: string;
  source_url: string;
  source_category: string;
  analysis_requirement: string;
  analysis_status: string;
  reason: string;
  analysis_notes: string | null;
  analysis_result: JsonObject | null;
  created_at: Date;
  updated_at: Date;
  completed_at: Date | null;
}

function mapRun(row: CrawlRunRow): CrawlRunSummary {
  return {
    id: row.id,
    universityCode: row.university_code,
    startedAt: row.started_at.toISOString(),
    completedAt: row.completed_at?.toISOString(),
    crawlStatus: row.crawl_status,
    totalSources: toNumber(row.total_sources),
    totalFetchedPages: toNumber(row.total_fetched_pages),
    totalExtractedLabs: toNumber(row.total_extracted_labs),
    totalExtractedPublications: toNumber(row.total_extracted_publications),
    totalManualReviewItems: toNumber(row.total_manual_review_items),
    totalAnalysisJobs: toNumber(row.total_analysis_jobs),
  };
}

function mapCategoryCount(row: CategoryCountRow): CategoryCount {
  return {
    label: row.label,
    count: toNumber(row.count),
  };
}

function mapLab(row: LabRowSql): LabRow {
  return {
    id: row.id,
    universityCode: row.university_code,
    departmentName: row.department_name ?? undefined,
    labNameKo: row.lab_name_ko ?? undefined,
    labNameEn: row.lab_name_en ?? undefined,
    professorName: row.professor_name ?? undefined,
    researchTopics: row.research_topics,
    labUrl: row.lab_url ?? undefined,
    sourceUrl: row.source_url,
    lastSeenAt: row.last_seen_at.toISOString(),
  };
}

function mapPublication(row: PublicationRowSql): PublicationRow {
  return {
    id: row.id,
    universityCode: row.university_code,
    title: row.title,
    year: row.year ?? undefined,
    venue: row.venue ?? undefined,
    doi: row.doi ?? undefined,
    publicationUrl: row.publication_url ?? undefined,
    relatedProfessorName: row.related_professor_name ?? undefined,
    analysisRequirement: row.analysis_requirement,
    humanReviewStatus: row.human_review_status,
    sourceUrl: row.source_url,
    lastSeenAt: row.last_seen_at.toISOString(),
  };
}

export function mapManualReview(row: ManualReviewRowSql): ManualReviewRow {
  return {
    id: row.id,
    universityCode: row.university_code,
    sourceUrl: row.source_url,
    sourceCategory: row.source_category,
    collectionAutomation: row.collection_automation,
    analysisRequirement: row.analysis_requirement,
    humanReviewStatus: row.human_review_status,
    reason: row.reason,
    reviewNotes: row.review_notes ?? undefined,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    resolvedAt: row.resolved_at?.toISOString(),
  };
}

export function mapAnalysisJob(row: AnalysisJobRowSql): AnalysisJobRow {
  return {
    id: row.id,
    universityCode: row.university_code,
    sourceUrl: row.source_url,
    sourceCategory: row.source_category,
    analysisRequirement: row.analysis_requirement,
    analysisStatus: row.analysis_status,
    reason: row.reason,
    analysisNotes: row.analysis_notes ?? undefined,
    analysisResult: row.analysis_result ?? {},
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    completedAt: row.completed_at?.toISOString(),
  };
}

function toNumber(value: number | string | null | undefined): number {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    return Number.parseInt(value, 10) || 0;
  }

  return 0;
}
