import {
  CrawledPageRecord,
  ExtractedLab,
  ExtractedLabRecord,
  UniversityCode,
} from '../types/crawl.types';

export type CreateCrawledPageInput = Omit<CrawledPageRecord, 'id'>;

export interface CrawlRecordRepository {
  savePage(input: CreateCrawledPageInput): Promise<CrawledPageRecord>;
  markPageParsed(id: string, parsedAt: Date): Promise<CrawledPageRecord | undefined>;
  saveLabs(labs: ExtractedLab[], crawledPageId?: string): Promise<ExtractedLabRecord[]>;
  findLatestPageByUrl(
    universityCode: UniversityCode,
    url: string,
  ): Promise<CrawledPageRecord | undefined>;
}
