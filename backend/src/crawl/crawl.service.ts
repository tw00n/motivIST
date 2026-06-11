import { Inject, Injectable } from '@nestjs/common';
import { CRAWL_RECORD_REPOSITORY } from './crawl.constants';
import { ExtractorRegistryService } from './extractor-registry.service';
import { FetcherService } from './fetcher.service';
import { CrawlRecordRepository } from './repositories/crawl-record.repository';
import { DEFAULT_CRAWL_SOURCES } from './seeds/crawl-sources';
import {
  CrawlRunResult,
  CrawlSource,
  CrawlSourceResult,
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
    private readonly extractorRegistry: ExtractorRegistryService,
    @Inject(CRAWL_RECORD_REPOSITORY)
    private readonly crawlRecordRepository: CrawlRecordRepository,
  ) {}

  async crawlUniversity(
    universityCode: UniversityCode,
    options: CrawlUniversityOptions = {},
  ): Promise<CrawlRunResult> {
    const sources = (options.sources ?? DEFAULT_CRAWL_SOURCES).filter(
      (source) =>
        source.enabled !== false && source.universityCode === universityCode,
    );

    const sourceResults: CrawlSourceResult[] = [];

    for (const [index, source] of sources.entries()) {
      sourceResults.push(await this.crawlSource(source, options));

      if (options.delayMs && index < sources.length - 1) {
        await delay(options.delayMs);
      }
    }

    return {
      universityCode,
      sourceResults,
      totalSources: sourceResults.length,
      totalFetchedPages: sourceResults.filter((result) => result.page).length,
      totalExtractedLabs: sourceResults.reduce(
        (sum, result) => sum + result.labs.length,
        0,
      ),
    };
  }

  async crawlSource(
    source: CrawlSource,
    options: CrawlUniversityOptions = {},
  ): Promise<CrawlSourceResult> {
    const canonicalUrl = normalizeUrlForRun(source.url);
    if (this.fetchedUrls.has(canonicalUrl)) {
      return {
        source,
        labs: [],
        skipped: true,
        reason: 'Duplicate URL skipped in the current crawl run',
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
      universityCode: source.universityCode,
      sourceCategory: source.sourceCategory,
      crawlStatus: 'FETCHED',
    });

    const extractor = this.extractorRegistry.getOrThrow(source.universityCode);
    const extractedLabs = await extractor.extract(
      fetchedPage.html,
      fetchedPage.finalUrl,
    );
    const labs = await this.crawlRecordRepository.saveLabs(extractedLabs, page.id);

    await this.crawlRecordRepository.markPageParsed(page.id, new Date());

    return {
      source,
      page: {
        ...page,
        crawlStatus: 'PARSED',
      },
      labs,
      skipped: false,
    };
  }
}

function normalizeUrlForRun(url: string): string {
  const parsedUrl = new URL(url);
  parsedUrl.hash = '';
  return parsedUrl.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
