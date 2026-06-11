import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PostgresService } from '../../database/postgres.service';
import {
  CrawlRunRecord,
  CrawledPageRecord,
  ExtractedLab,
  ExtractedLabRecord,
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
  lab_url: string | null;
  source_url: string;
  extracted_at: Date;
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
      'totalSources' | 'totalFetchedPages' | 'totalExtractedLabs'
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
          total_extracted_labs = $5
        where id = $1
        returning *
      `,
      [
        id,
        completedAt,
        totals.totalSources,
        totals.totalFetchedPages,
        totals.totalExtractedLabs,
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
          crawl_status
        )
        values (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15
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
            lab_url,
            source_url,
            extracted_at
          )
          values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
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
          lab.labUrl,
          lab.sourceUrl,
          lab.extractedAt,
        ],
      );

      records.push(mapLab(result.rows[0]));
    }

    return records;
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
    labUrl: row.lab_url ?? undefined,
    sourceUrl: row.source_url,
    extractedAt: row.extracted_at,
  };
}
