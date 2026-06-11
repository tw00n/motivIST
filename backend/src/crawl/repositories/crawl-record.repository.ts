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

export type CreateCrawledPageInput = Omit<CrawledPageRecord, 'id'>;

export interface CrawlRecordRepository {
  startRun(universityCode: UniversityCode, startedAt: Date): Promise<CrawlRunRecord>;
  completeRun(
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
  ): Promise<CrawlRunRecord | undefined>;
  failRun(
    id: string,
    completedAt: Date,
    errorMessage: string,
  ): Promise<CrawlRunRecord | undefined>;
  savePage(input: CreateCrawledPageInput): Promise<CrawledPageRecord>;
  markPageParsed(id: string, parsedAt: Date): Promise<CrawledPageRecord | undefined>;
  saveLabs(
    labs: ExtractedLab[],
    crawledPageId?: string,
    crawlRunId?: string,
  ): Promise<ExtractedLabRecord[]>;
  savePublications(
    publications: ExtractedPublication[],
    crawledPageId?: string,
    crawlRunId?: string,
  ): Promise<ExtractedPublicationRecord[]>;
  saveManualReviewItem(
    input: Omit<ManualReviewItemRecord, 'id' | 'createdAt'>,
  ): Promise<ManualReviewItemRecord>;
  saveAnalysisJob(
    input: Omit<AnalysisJobRecord, 'id' | 'createdAt'>,
  ): Promise<AnalysisJobRecord>;
  findLatestPageByUrl(
    universityCode: UniversityCode,
    url: string,
  ): Promise<CrawledPageRecord | undefined>;
}
