export type KnownUniversityCode = 'DGIST' | 'KAIST' | 'GIST' | 'UNIST';
export type UniversityCode = KnownUniversityCode | (string & {});

export type SourceCategory =
  | 'LAB'
  | 'FACULTY'
  | 'DEPARTMENT'
  | 'RESEARCH'
  | 'NOTICE'
  | 'UNKNOWN';

export type CrawlStatus =
  | 'PENDING'
  | 'FETCHED'
  | 'PARSED'
  | 'SKIPPED'
  | 'FAILED';

export interface CrawlSource {
  universityCode: UniversityCode;
  url: string;
  sourceCategory: SourceCategory;
  label?: string;
  enabled?: boolean;
  fetchOptions?: CrawlFetchOptions;
}

export interface CrawlFetchOptions {
  timeoutMs?: number;
  userAgent?: string;
  allowInsecureTls?: boolean;
}

export interface FetchedPage {
  url: string;
  finalUrl: string;
  title?: string;
  html: string;
  textContent: string;
  statusCode: number;
  contentType?: string;
  checksum: string;
  fetchedAt: Date;
}

export interface CrawledPageRecord extends FetchedPage {
  id: string;
  universityCode: UniversityCode;
  parsedAt?: Date;
  sourceCategory: SourceCategory;
  crawlStatus: CrawlStatus;
}

export interface ExtractedLab {
  universityCode: UniversityCode;
  departmentName?: string;
  labNameKo?: string;
  labNameEn?: string;
  professorName?: string;
  researchTopics: string[];
  labUrl?: string;
  sourceUrl: string;
  extractedAt: Date;
}

export interface ExtractedLabRecord extends ExtractedLab {
  id: string;
  crawledPageId?: string;
}

export interface CrawlSourceResult {
  source: CrawlSource;
  page?: CrawledPageRecord;
  labs: ExtractedLabRecord[];
  skipped: boolean;
  reason?: string;
}

export interface CrawlRunResult {
  universityCode: UniversityCode;
  sourceResults: CrawlSourceResult[];
  totalSources: number;
  totalFetchedPages: number;
  totalExtractedLabs: number;
}
