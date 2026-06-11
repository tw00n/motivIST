export type KnownUniversityCode = 'DGIST' | 'KAIST' | 'GIST' | 'UNIST';
export type UniversityCode = KnownUniversityCode | (string & {});

export type SourceCategory =
  | 'LAB'
  | 'FACULTY'
  | 'PROFESSOR'
  | 'RESEARCHER'
  | 'DEPARTMENT'
  | 'INSTITUTE'
  | 'RESEARCH'
  | 'PUBLICATION'
  | 'NOTICE'
  | 'UNKNOWN';

export type CrawlStatus =
  | 'PENDING'
  | 'FETCHED'
  | 'PARSED'
  | 'SKIPPED'
  | 'FAILED';

export type CrawlRunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';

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
  maxRetries?: number;
  retryDelayMs?: number;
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
  crawlRunId?: string;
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
  crawlRunId?: string;
  crawledPageId?: string;
}

export interface CrawlRunRecord {
  id: string;
  universityCode: UniversityCode;
  startedAt: Date;
  completedAt?: Date;
  crawlStatus: CrawlRunStatus;
  totalSources: number;
  totalFetchedPages: number;
  totalExtractedLabs: number;
  errorMessage?: string;
}

export type PublicationType =
  | 'JOURNAL_ARTICLE'
  | 'CONFERENCE_PAPER'
  | 'BOOK'
  | 'BOOK_CHAPTER'
  | 'PATENT'
  | 'THESIS'
  | 'REPORT'
  | 'UNKNOWN';

export interface PublicationAuthor {
  name: string;
  order?: number;
  affiliation?: string;
  researcherUrl?: string;
}

export interface ExtractedPublication {
  universityCode: UniversityCode;
  title: string;
  authors: PublicationAuthor[];
  year?: number;
  venue?: string;
  publicationType: PublicationType;
  doi?: string;
  publicationUrl?: string;
  abstract?: string;
  keywords: string[];
  relatedDepartmentName?: string;
  relatedLabName?: string;
  relatedProfessorName?: string;
  sourceUrl: string;
  extractedAt: Date;
}

export interface ExtractedPublicationRecord extends ExtractedPublication {
  id: string;
  crawlRunId?: string;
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
  crawlRunId?: string;
  universityCode: UniversityCode;
  startedAt?: Date;
  completedAt?: Date;
  sourceResults: CrawlSourceResult[];
  totalSources: number;
  totalFetchedPages: number;
  totalExtractedLabs: number;
}
