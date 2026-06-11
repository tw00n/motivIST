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

export type CollectionAutomation =
  | 'AUTO_CRAWL'
  | 'HYBRID_CRAWL'
  | 'MANUAL_REVIEW'
  | 'BLOCKED';

export type AnalysisRequirement =
  | 'NONE'
  | 'STRUCTURED_PARSE'
  | 'LLM_REQUIRED'
  | 'HUMAN_REVIEW_REQUIRED';

export type HumanReviewStatus =
  | 'NOT_REQUIRED'
  | 'PENDING'
  | 'IN_REVIEW'
  | 'RESOLVED'
  | 'REJECTED';

export type AnalysisStatus = 'NOT_REQUIRED' | 'PENDING' | 'COMPLETED' | 'FAILED';

export interface CrawlPolicy {
  collectionAutomation: CollectionAutomation;
  analysisRequirement: AnalysisRequirement;
  humanReviewStatus?: HumanReviewStatus;
  reason?: string;
}

export interface CrawlSource {
  universityCode: UniversityCode;
  url: string;
  sourceCategory: SourceCategory;
  label?: string;
  enabled?: boolean;
  fetchOptions?: CrawlFetchOptions;
  crawlPolicy?: CrawlPolicy;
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
  collectionAutomation: CollectionAutomation;
  analysisRequirement: AnalysisRequirement;
  humanReviewStatus: HumanReviewStatus;
  policyReason?: string;
}

export interface ExtractedLab {
  universityCode: UniversityCode;
  departmentName?: string;
  labNameKo?: string;
  labNameEn?: string;
  professorName?: string;
  researchTopics: string[];
  labIdentityKey?: string;
  labUrl?: string;
  sourceUrl: string;
  extractedAt: Date;
}

export interface ExtractedLabRecord extends ExtractedLab {
  id: string;
  crawlRunId?: string;
  crawledPageId?: string;
  firstSeenAt?: Date;
  lastSeenAt?: Date;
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
  totalExtractedPublications: number;
  totalManualReviewItems: number;
  totalAnalysisJobs: number;
  errorMessage?: string;
}

export interface ManualReviewItemRecord {
  id: string;
  crawlRunId?: string;
  universityCode: UniversityCode;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  collectionAutomation: CollectionAutomation;
  analysisRequirement: AnalysisRequirement;
  humanReviewStatus: HumanReviewStatus;
  reason: string;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface AnalysisJobRecord {
  id: string;
  crawlRunId?: string;
  crawledPageId?: string;
  universityCode: UniversityCode;
  sourceUrl: string;
  sourceCategory: SourceCategory;
  analysisRequirement: AnalysisRequirement;
  analysisStatus: AnalysisStatus;
  reason: string;
  createdAt: Date;
  completedAt?: Date;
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
  publicationIdentityKey?: string;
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
  collectionAutomation: CollectionAutomation;
  analysisRequirement: AnalysisRequirement;
  humanReviewStatus: HumanReviewStatus;
  policyReason?: string;
  sourceUrl: string;
  extractedAt: Date;
}

export interface ExtractedPublicationRecord extends ExtractedPublication {
  id: string;
  crawlRunId?: string;
  crawledPageId?: string;
  firstSeenAt?: Date;
  lastSeenAt?: Date;
}

export interface CrawlSourceResult {
  source: CrawlSource;
  page?: CrawledPageRecord;
  labs: ExtractedLabRecord[];
  publications: ExtractedPublicationRecord[];
  manualReviewItems: ManualReviewItemRecord[];
  analysisJobs: AnalysisJobRecord[];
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
  totalExtractedPublications: number;
  totalManualReviewItems: number;
  totalAnalysisJobs: number;
}
