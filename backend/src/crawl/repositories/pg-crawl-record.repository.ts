import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PostgresService } from '../../database/postgres.service';
import { createLabIdentityKey } from '../utils/lab-identity';
import { createPublicationIdentityKey } from '../utils/publication-identity';
import {
  AnalysisJobRecord,
  CrawlRunRecord,
  CrawledPageRecord,
  ExtractedLab,
  ExtractedLabRecord,
  ExtractedPublication,
  ExtractedPublicationRecord,
  ManualReviewItemRecord,
  UniversityCode,
} from '../types/crawl.types';
import {
  CrawlRecordRepository,
  CreateCrawledPageInput,
} from './crawl-record.repository';

type CrawlRunRow = {
  id: string;
  university_code: string;
  started_at: Date;
  completed_at: Date | null;
  crawl_status: CrawlRunRecord['crawlStatus'];
  total_sources: number;
  total_fetched_pages: number;
  total_extracted_labs: number;
  total_extracted_publications: number;
  total_manual_review_items: number;
  total_analysis_jobs: number;
  error_message: string | null;
};

type CrawledPageRow = {
  id: string;
  crawl_run_id: string | null;
  university_code: string;
  url: string;
  final_url: string;
  title: string | null;
  html: string;
  text_content: string;
  status_code: number;
  content_type: string | null;
  checksum: string;
  fetched_at: Date;
  parsed_at: Date | null;
  source_category: CrawledPageRecord['sourceCategory'];
  crawl_status: CrawledPageRecord['crawlStatus'];
  collection_automation: CrawledPageRecord['collectionAutomation'];
  analysis_requirement: CrawledPageRecord['analysisRequirement'];
  human_review_status: CrawledPageRecord['humanReviewStatus'];
  policy_reason: string | null;
};

type ExtractedLabRow = {
  id: string;
  crawl_run_id: string | null;
  crawled_page_id: string | null;
  university_code: string;
  department_name: string | null;
  lab_name_ko: string | null;
  lab_name_en: string | null;
  professor_name: string | null;
  research_topics: string[];
  lab_identity_key: string;
  lab_url: string | null;
  source_url: string;
  extracted_at: Date;
  first_seen_at: Date;
  last_seen_at: Date;
};

type ExtractedPublicationRow = {
  id: string;
  crawl_run_id: string | null;
  crawled_page_id: string | null;
  university_code: string;
  publication_identity_key: string | null;
  title: string;
  authors: ExtractedPublicationRecord['authors'];
  year: number | null;
  venue: string | null;
  publication_type: ExtractedPublicationRecord['publicationType'];
  doi: string | null;
  publication_url: string | null;
  abstract: string | null;
  keywords: string[];
  related_department_name: string | null;
  related_lab_name: string | null;
  related_professor_name: string | null;
  collection_automation: ExtractedPublicationRecord['collectionAutomation'];
  analysis_requirement: ExtractedPublicationRecord['analysisRequirement'];
  human_review_status: ExtractedPublicationRecord['humanReviewStatus'];
  policy_reason: string | null;
  source_url: string;
  extracted_at: Date;
  first_seen_at: Date;
  last_seen_at: Date;
};

type ManualReviewItemRow = {
  id: string;
  crawl_run_id: string | null;
  university_code: string;
  source_url: string;
  source_category: ManualReviewItemRecord['sourceCategory'];
  collection_automation: ManualReviewItemRecord['collectionAutomation'];
  analysis_requirement: ManualReviewItemRecord['analysisRequirement'];
  human_review_status: ManualReviewItemRecord['humanReviewStatus'];
  reason: string;
  created_at: Date;
  resolved_at: Date | null;
};

type AnalysisJobRow = {
  id: string;
  crawl_run_id: string | null;
  crawled_page_id: string | null;
  university_code: string;
  source_url: string;
  source_category: AnalysisJobRecord['sourceCategory'];
  analysis_requirement: AnalysisJobRecord['analysisRequirement'];
  analysis_status: AnalysisJobRecord['analysisStatus'];
  reason: string;
  created_at: Date;
  completed_at: Date | null;
};

@Injectable()
export class PgCrawlRecordRepository implements CrawlRecordRepository {
  constructor(private readonly postgresService: PostgresService) {}

  async startRun(
    universityCode: UniversityCode,
    startedAt: Date,
  ): Promise<CrawlRunRecord> {
    const result = await this.postgresService.query<CrawlRunRow>(
      `
        insert into crawl_runs (
          id,
          university_code,
          started_at,
          crawl_status
        )
        values ($1, $2, $3, 'RUNNING')
        returning *
      `,
      [randomUUID(), universityCode, startedAt],
    );

    return mapRun(result.rows[0]);
  }

  async completeRun(
    id: string,
    completedAt: Date,
    totals: Pick<
      CrawlRunRecord,
      | 'totalSources'
      | 'totalFetchedPages'
      | 'totalExtractedLabs'
      | 'totalExtractedPublications'
      | 'totalManualReviewItems'
      | 'totalAnalysisJobs'
    >,
  ): Promise<CrawlRunRecord | undefined> {
    const result = await this.postgresService.query<CrawlRunRow>(
      `
        update crawl_runs
        set
          completed_at = $2,
          crawl_status = 'COMPLETED',
          total_sources = $3,
          total_fetched_pages = $4,
          total_extracted_labs = $5,
          total_extracted_publications = $6,
          total_manual_review_items = $7,
          total_analysis_jobs = $8
        where id = $1
        returning *
      `,
      [
        id,
        completedAt,
        totals.totalSources,
        totals.totalFetchedPages,
        totals.totalExtractedLabs,
        totals.totalExtractedPublications,
        totals.totalManualReviewItems,
        totals.totalAnalysisJobs,
      ],
    );

    return result.rows[0] ? mapRun(result.rows[0]) : undefined;
  }

  async failRun(
    id: string,
    completedAt: Date,
    errorMessage: string,
  ): Promise<CrawlRunRecord | undefined> {
    const result = await this.postgresService.query<CrawlRunRow>(
      `
        update crawl_runs
        set
          completed_at = $2,
          crawl_status = 'FAILED',
          error_message = $3
        where id = $1
        returning *
      `,
      [id, completedAt, errorMessage],
    );

    return result.rows[0] ? mapRun(result.rows[0]) : undefined;
  }

  async savePage(input: CreateCrawledPageInput): Promise<CrawledPageRecord> {
    const result = await this.postgresService.query<CrawledPageRow>(
      `
        insert into crawled_pages (
          id,
          crawl_run_id,
          university_code,
          url,
          final_url,
          title,
          html,
          text_content,
          status_code,
          content_type,
          checksum,
          fetched_at,
          parsed_at,
          source_category,
          crawl_status,
          collection_automation,
          analysis_requirement,
          human_review_status,
          policy_reason
        )
        values (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15,
          $16, $17, $18, $19
        )
        returning *
      `,
      [
        randomUUID(),
        input.crawlRunId,
        input.universityCode,
        input.url,
        input.finalUrl,
        input.title,
        input.html,
        input.textContent,
        input.statusCode,
        input.contentType,
        input.checksum,
        input.fetchedAt,
        input.parsedAt,
        input.sourceCategory,
        input.crawlStatus,
        input.collectionAutomation,
        input.analysisRequirement,
        input.humanReviewStatus,
        input.policyReason,
      ],
    );

    return mapPage(result.rows[0]);
  }

  async markPageParsed(
    id: string,
    parsedAt: Date,
  ): Promise<CrawledPageRecord | undefined> {
    const result = await this.postgresService.query<CrawledPageRow>(
      `
        update crawled_pages
        set parsed_at = $2, crawl_status = 'PARSED'
        where id = $1
        returning *
      `,
      [id, parsedAt],
    );

    return result.rows[0] ? mapPage(result.rows[0]) : undefined;
  }

  async saveLabs(
    labs: ExtractedLab[],
    crawledPageId?: string,
    crawlRunId?: string,
  ): Promise<ExtractedLabRecord[]> {
    const records: ExtractedLabRecord[] = [];

    for (const lab of labs) {
      const result = await this.postgresService.query<ExtractedLabRow>(
        `
          insert into extracted_labs (
            id,
            crawl_run_id,
            crawled_page_id,
            university_code,
            department_name,
            lab_name_ko,
            lab_name_en,
            professor_name,
            research_topics,
            lab_identity_key,
            lab_url,
            source_url,
            extracted_at,
            first_seen_at,
            last_seen_at
          )
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          on conflict (university_code, lab_identity_key)
          do update set
            crawl_run_id = excluded.crawl_run_id,
            crawled_page_id = excluded.crawled_page_id,
            department_name = excluded.department_name,
            lab_name_ko = excluded.lab_name_ko,
            lab_name_en = excluded.lab_name_en,
            professor_name = excluded.professor_name,
            research_topics = excluded.research_topics,
            lab_url = excluded.lab_url,
            source_url = excluded.source_url,
            extracted_at = excluded.extracted_at,
            last_seen_at = excluded.last_seen_at
          returning *
        `,
        [
          randomUUID(),
          crawlRunId,
          crawledPageId,
          lab.universityCode,
          lab.departmentName,
          lab.labNameKo,
          lab.labNameEn,
          lab.professorName,
          lab.researchTopics,
          lab.labIdentityKey ?? createLabIdentityKey(lab),
          lab.labUrl,
          lab.sourceUrl,
          lab.extractedAt,
          lab.extractedAt,
          lab.extractedAt,
        ],
      );

      records.push(mapLab(result.rows[0]));
    }

    return records;
  }

  async savePublications(
    publications: ExtractedPublication[],
    crawledPageId?: string,
    crawlRunId?: string,
  ): Promise<ExtractedPublicationRecord[]> {
    const records: ExtractedPublicationRecord[] = [];

    for (const publication of publications) {
      const publicationIdentityKey =
        publication.publicationIdentityKey ??
        createPublicationIdentityKey(publication);
      const result = await this.postgresService.query<ExtractedPublicationRow>(
        `
          insert into extracted_publications (
            id,
            crawl_run_id,
            crawled_page_id,
            university_code,
            publication_identity_key,
            title,
            authors,
            year,
            venue,
            publication_type,
            doi,
            publication_url,
            abstract,
            keywords,
            related_department_name,
            related_lab_name,
            related_professor_name,
            collection_automation,
            analysis_requirement,
            human_review_status,
            policy_reason,
            source_url,
            extracted_at,
            first_seen_at,
            last_seen_at
          )
          values (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15,
            $16, $17, $18, $19, $20,
            $21, $22, $23, $24, $25
          )
          on conflict (university_code, publication_identity_key)
          where publication_identity_key is not null
          do update set
            crawl_run_id = excluded.crawl_run_id,
            crawled_page_id = excluded.crawled_page_id,
            title = excluded.title,
            authors = excluded.authors,
            year = excluded.year,
            venue = excluded.venue,
            publication_type = excluded.publication_type,
            doi = excluded.doi,
            publication_url = excluded.publication_url,
            abstract = excluded.abstract,
            keywords = excluded.keywords,
            related_department_name = excluded.related_department_name,
            related_lab_name = excluded.related_lab_name,
            related_professor_name = excluded.related_professor_name,
            collection_automation = excluded.collection_automation,
            analysis_requirement = excluded.analysis_requirement,
            human_review_status = excluded.human_review_status,
            policy_reason = excluded.policy_reason,
            source_url = excluded.source_url,
            extracted_at = excluded.extracted_at,
            last_seen_at = excluded.last_seen_at
          returning *
        `,
        [
          randomUUID(),
          crawlRunId,
          crawledPageId,
          publication.universityCode,
          publicationIdentityKey,
          publication.title,
          JSON.stringify(publication.authors),
          publication.year,
          publication.venue,
          publication.publicationType,
          publication.doi,
          publication.publicationUrl,
          publication.abstract,
          publication.keywords,
          publication.relatedDepartmentName,
          publication.relatedLabName,
          publication.relatedProfessorName,
          publication.collectionAutomation,
          publication.analysisRequirement,
          publication.humanReviewStatus,
          publication.policyReason,
          publication.sourceUrl,
          publication.extractedAt,
          publication.extractedAt,
          publication.extractedAt,
        ],
      );

      records.push(mapPublication(result.rows[0]));
    }

    return records;
  }

  async saveManualReviewItem(
    input: Omit<ManualReviewItemRecord, 'id' | 'createdAt'>,
  ): Promise<ManualReviewItemRecord> {
    const result = await this.postgresService.query<ManualReviewItemRow>(
      `
        insert into manual_review_items (
          id,
          crawl_run_id,
          university_code,
          source_url,
          source_category,
          collection_automation,
          analysis_requirement,
          human_review_status,
          reason,
          resolved_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        returning *
      `,
      [
        randomUUID(),
        input.crawlRunId,
        input.universityCode,
        input.sourceUrl,
        input.sourceCategory,
        input.collectionAutomation,
        input.analysisRequirement,
        input.humanReviewStatus,
        input.reason,
        input.resolvedAt,
      ],
    );

    return mapManualReviewItem(result.rows[0]);
  }

  async saveAnalysisJob(
    input: Omit<AnalysisJobRecord, 'id' | 'createdAt'>,
  ): Promise<AnalysisJobRecord> {
    const result = await this.postgresService.query<AnalysisJobRow>(
      `
        insert into analysis_jobs (
          id,
          crawl_run_id,
          crawled_page_id,
          university_code,
          source_url,
          source_category,
          analysis_requirement,
          analysis_status,
          reason,
          completed_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        returning *
      `,
      [
        randomUUID(),
        input.crawlRunId,
        input.crawledPageId,
        input.universityCode,
        input.sourceUrl,
        input.sourceCategory,
        input.analysisRequirement,
        input.analysisStatus,
        input.reason,
        input.completedAt,
      ],
    );

    return mapAnalysisJob(result.rows[0]);
  }

  async findLatestPageByUrl(
    universityCode: UniversityCode,
    url: string,
  ): Promise<CrawledPageRecord | undefined> {
    const result = await this.postgresService.query<CrawledPageRow>(
      `
        select *
        from crawled_pages
        where university_code = $1 and url = $2
        order by fetched_at desc
        limit 1
      `,
      [universityCode, url],
    );

    return result.rows[0] ? mapPage(result.rows[0]) : undefined;
  }
}

function mapRun(row: CrawlRunRow): CrawlRunRecord {
  return {
    id: row.id,
    universityCode: row.university_code,
    startedAt: row.started_at,
    completedAt: row.completed_at ?? undefined,
    crawlStatus: row.crawl_status,
    totalSources: row.total_sources,
    totalFetchedPages: row.total_fetched_pages,
    totalExtractedLabs: row.total_extracted_labs,
    totalExtractedPublications: row.total_extracted_publications,
    totalManualReviewItems: row.total_manual_review_items,
    totalAnalysisJobs: row.total_analysis_jobs,
    errorMessage: row.error_message ?? undefined,
  };
}

function mapPage(row: CrawledPageRow): CrawledPageRecord {
  return {
    id: row.id,
    crawlRunId: row.crawl_run_id ?? undefined,
    universityCode: row.university_code,
    url: row.url,
    finalUrl: row.final_url,
    title: row.title ?? undefined,
    html: row.html,
    textContent: row.text_content,
    statusCode: row.status_code,
    contentType: row.content_type ?? undefined,
    checksum: row.checksum,
    fetchedAt: row.fetched_at,
    parsedAt: row.parsed_at ?? undefined,
    sourceCategory: row.source_category,
    crawlStatus: row.crawl_status,
    collectionAutomation: row.collection_automation,
    analysisRequirement: row.analysis_requirement,
    humanReviewStatus: row.human_review_status,
    policyReason: row.policy_reason ?? undefined,
  };
}

function mapLab(row: ExtractedLabRow): ExtractedLabRecord {
  return {
    id: row.id,
    crawlRunId: row.crawl_run_id ?? undefined,
    crawledPageId: row.crawled_page_id ?? undefined,
    universityCode: row.university_code,
    departmentName: row.department_name ?? undefined,
    labNameKo: row.lab_name_ko ?? undefined,
    labNameEn: row.lab_name_en ?? undefined,
    professorName: row.professor_name ?? undefined,
    researchTopics: row.research_topics,
    labIdentityKey: row.lab_identity_key,
    labUrl: row.lab_url ?? undefined,
    sourceUrl: row.source_url,
    extractedAt: row.extracted_at,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
  };
}

function mapPublication(
  row: ExtractedPublicationRow,
): ExtractedPublicationRecord {
  return {
    id: row.id,
    crawlRunId: row.crawl_run_id ?? undefined,
    crawledPageId: row.crawled_page_id ?? undefined,
    universityCode: row.university_code,
    publicationIdentityKey: row.publication_identity_key ?? undefined,
    title: row.title,
    authors: row.authors,
    year: row.year ?? undefined,
    venue: row.venue ?? undefined,
    publicationType: row.publication_type,
    doi: row.doi ?? undefined,
    publicationUrl: row.publication_url ?? undefined,
    abstract: row.abstract ?? undefined,
    keywords: row.keywords,
    relatedDepartmentName: row.related_department_name ?? undefined,
    relatedLabName: row.related_lab_name ?? undefined,
    relatedProfessorName: row.related_professor_name ?? undefined,
    collectionAutomation: row.collection_automation,
    analysisRequirement: row.analysis_requirement,
    humanReviewStatus: row.human_review_status,
    policyReason: row.policy_reason ?? undefined,
    sourceUrl: row.source_url,
    extractedAt: row.extracted_at,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
  };
}

function mapManualReviewItem(row: ManualReviewItemRow): ManualReviewItemRecord {
  return {
    id: row.id,
    crawlRunId: row.crawl_run_id ?? undefined,
    universityCode: row.university_code,
    sourceUrl: row.source_url,
    sourceCategory: row.source_category,
    collectionAutomation: row.collection_automation,
    analysisRequirement: row.analysis_requirement,
    humanReviewStatus: row.human_review_status,
    reason: row.reason,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at ?? undefined,
  };
}

function mapAnalysisJob(row: AnalysisJobRow): AnalysisJobRecord {
  return {
    id: row.id,
    crawlRunId: row.crawl_run_id ?? undefined,
    crawledPageId: row.crawled_page_id ?? undefined,
    universityCode: row.university_code,
    sourceUrl: row.source_url,
    sourceCategory: row.source_category,
    analysisRequirement: row.analysis_requirement,
    analysisStatus: row.analysis_status,
    reason: row.reason,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
  };
}
