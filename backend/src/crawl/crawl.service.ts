import { Inject, Injectable } from '@nestjs/common';
import { CRAWL_RECORD_REPOSITORY } from './crawl.constants';
import { CrawlPolicyService } from './crawl-policy.service';
import { ExtractorRegistryService } from './extractor-registry.service';
import { FetcherService } from './fetcher.service';
import { CrawlRecordRepository } from './repositories/crawl-record.repository';
import { DEFAULT_CRAWL_SOURCES } from './seeds/crawl-sources';
import {
  CrawlRunResult,
  CrawlSource,
  CrawlSourceResult,
  SourceCategory,
  UniversityCode,
} from './types/crawl.types';
import { RobotsService } from './robots.service';

export interface CrawlUniversityOptions {
  sources?: CrawlSource[];
  respectRobotsTxt?: boolean;
  delayMs?: number;
}

@Injectable()
export class CrawlService {
  private readonly fetchedUrls = new Set<string>();

  constructor(
    private readonly fetcherService: FetcherService,
    private readonly robotsService: RobotsService,
    private readonly crawlPolicyService: CrawlPolicyService,
    private readonly extractorRegistry: ExtractorRegistryService,
    @Inject(CRAWL_RECORD_REPOSITORY)
    private readonly crawlRecordRepository: CrawlRecordRepository,
  ) {}

  async crawlUniversity(
    universityCode: UniversityCode,
    options: CrawlUniversityOptions = {},
  ): Promise<CrawlRunResult> {
    this.fetchedUrls.clear();
    const startedAt = new Date();
    const crawlRun = await this.crawlRecordRepository.startRun(
      universityCode,
      startedAt,
    );
    const sources = (options.sources ?? DEFAULT_CRAWL_SOURCES).filter(
      (source) =>
        source.enabled !== false && source.universityCode === universityCode,
    );

    const sourceResults: CrawlSourceResult[] = [];

    try {
      for (const [index, source] of sources.entries()) {
        sourceResults.push(await this.crawlSource(source, options, crawlRun.id));

        if (options.delayMs && index < sources.length - 1) {
          await delay(options.delayMs);
        }
      }

      const completedAt = new Date();
      const totalFetchedPages = sourceResults.filter((result) => result.page).length;
      const totalExtractedLabs = sourceResults.reduce(
        (sum, result) => sum + result.labs.length,
        0,
      );
      const totalExtractedPublications = sourceResults.reduce(
        (sum, result) => sum + result.publications.length,
        0,
      );
      const totalManualReviewItems = sourceResults.reduce(
        (sum, result) => sum + result.manualReviewItems.length,
        0,
      );
      const totalAnalysisJobs = sourceResults.reduce(
        (sum, result) => sum + result.analysisJobs.length,
        0,
      );

      await this.crawlRecordRepository.completeRun(crawlRun.id, completedAt, {
        totalSources: sourceResults.length,
        totalFetchedPages,
        totalExtractedLabs,
        totalExtractedPublications,
        totalManualReviewItems,
        totalAnalysisJobs,
      });

      return {
        crawlRunId: crawlRun.id,
        universityCode,
        startedAt,
        completedAt,
        sourceResults,
        totalSources: sourceResults.length,
        totalFetchedPages,
        totalExtractedLabs,
        totalExtractedPublications,
        totalManualReviewItems,
        totalAnalysisJobs,
      };
    } catch (error) {
      await this.crawlRecordRepository.failRun(
        crawlRun.id,
        new Date(),
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }

  async crawlSource(
    source: CrawlSource,
    options: CrawlUniversityOptions = {},
    crawlRunId?: string,
  ): Promise<CrawlSourceResult> {
    const policy = this.crawlPolicyService.resolveSourcePolicy(source);
    const canonicalUrl = normalizeUrlForRun(source.url);
    if (this.fetchedUrls.has(canonicalUrl)) {
      return {
        source,
        labs: [],
        publications: [],
        manualReviewItems: [],
        analysisJobs: [],
        skipped: true,
        reason: 'Duplicate URL skipped in the current crawl run',
      };
    }

    if (!this.crawlPolicyService.canFetch(policy)) {
      const manualReviewItem =
        await this.crawlRecordRepository.saveManualReviewItem({
          crawlRunId,
          universityCode: source.universityCode,
          sourceUrl: source.url,
          sourceCategory: source.sourceCategory,
          collectionAutomation: policy.collectionAutomation,
          analysisRequirement: policy.analysisRequirement,
          humanReviewStatus: 'PENDING',
          reason: this.crawlPolicyService.getSkipReason(policy),
          resolvedAt: undefined,
        });

      return {
        source,
        labs: [],
        publications: [],
        manualReviewItems: [manualReviewItem],
        analysisJobs: [],
        skipped: true,
        reason: manualReviewItem.reason,
      };
    }

    const respectRobotsTxt = options.respectRobotsTxt ?? false;
    if (respectRobotsTxt) {
      const robotsDecision = await this.robotsService.canFetch(
        source.url,
        source.fetchOptions?.userAgent,
        {
          allowInsecureTls: source.fetchOptions?.allowInsecureTls,
        },
      );
      if (!robotsDecision.allowed) {
        return {
          source,
          labs: [],
          publications: [],
          manualReviewItems: [
            await this.crawlRecordRepository.saveManualReviewItem({
              crawlRunId,
              universityCode: source.universityCode,
              sourceUrl: source.url,
              sourceCategory: source.sourceCategory,
              collectionAutomation: 'BLOCKED',
              analysisRequirement: policy.analysisRequirement,
              humanReviewStatus: 'PENDING',
              reason: robotsDecision.reason ?? 'Blocked by robots.txt',
              resolvedAt: undefined,
            }),
          ],
          analysisJobs: [],
          skipped: true,
          reason: robotsDecision.reason,
        };
      }
    }

    this.fetchedUrls.add(canonicalUrl);
    const fetchedPage = await this.fetcherService.fetch(
      source.url,
      source.fetchOptions,
    );
    const page = await this.crawlRecordRepository.savePage({
      ...fetchedPage,
      crawlRunId,
      universityCode: source.universityCode,
      sourceCategory: source.sourceCategory,
      crawlStatus: 'FETCHED',
      collectionAutomation: policy.collectionAutomation,
      analysisRequirement: policy.analysisRequirement,
      humanReviewStatus: policy.humanReviewStatus,
      policyReason: policy.reason,
    });

    const manualReviewItems = this.crawlPolicyService.needsManualReview(policy)
      ? [
          await this.crawlRecordRepository.saveManualReviewItem({
            crawlRunId,
            universityCode: source.universityCode,
            sourceUrl: fetchedPage.finalUrl,
            sourceCategory: source.sourceCategory,
            collectionAutomation: policy.collectionAutomation,
            analysisRequirement: policy.analysisRequirement,
            humanReviewStatus: 'PENDING',
            reason: policy.reason,
            resolvedAt: undefined,
          }),
        ]
      : [];

    const analysisJobs = this.crawlPolicyService.needsAnalysisJob(policy)
      ? [
          await this.crawlRecordRepository.saveAnalysisJob({
            crawlRunId,
            crawledPageId: page.id,
            universityCode: source.universityCode,
            sourceUrl: fetchedPage.finalUrl,
            sourceCategory: source.sourceCategory,
            analysisRequirement: policy.analysisRequirement,
            analysisStatus: 'PENDING',
            reason: policy.reason,
            completedAt: undefined,
          }),
        ]
      : [];

    const labs = shouldExtractLabs(source.sourceCategory)
      ? await this.crawlRecordRepository.saveLabs(
          await this.extractorRegistry
            .getLabExtractorOrThrow(source.universityCode)
            .extract(fetchedPage.html, fetchedPage.finalUrl),
          page.id,
          crawlRunId,
        )
      : [];
    const publications = shouldExtractPublications(source.sourceCategory)
      ? await this.crawlRecordRepository.savePublications(
          await this.extractorRegistry
            .getPublicationExtractorOrThrow(source.universityCode)
            .extract(fetchedPage.html, fetchedPage.finalUrl),
          page.id,
          crawlRunId,
        )
      : [];

    await this.crawlRecordRepository.markPageParsed(page.id, new Date());

    return {
      source,
      page: {
        ...page,
        crawlStatus: 'PARSED',
      },
      labs,
      publications,
      manualReviewItems,
      analysisJobs,
      skipped: false,
    };
  }
}

function normalizeUrlForRun(url: string): string {
  const parsedUrl = new URL(url);
  parsedUrl.hash = '';
  return parsedUrl.toString();
}

function shouldExtractLabs(sourceCategory: SourceCategory): boolean {
  return sourceCategory === 'LAB';
}

function shouldExtractPublications(sourceCategory: SourceCategory): boolean {
  return [
    'FACULTY',
    'PROFESSOR',
    'RESEARCHER',
    'INSTITUTE',
    'RESEARCH',
    'PUBLICATION',
  ].includes(sourceCategory);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
