import { Module } from '@nestjs/common';
import {
  CRAWL_RECORD_REPOSITORY,
  UNIVERSITY_EXTRACTORS,
} from './crawl.constants';
import { CrawlService } from './crawl.service';
import { DgistLabExtractor } from './extractors/dgist/dgist-lab.extractor';
import { ExtractorRegistryService } from './extractor-registry.service';
import { FetcherService } from './fetcher.service';
import { InMemoryCrawlRecordRepository } from './repositories/in-memory-crawl-record.repository';
import { RobotsService } from './robots.service';

@Module({
  providers: [
    CrawlService,
    FetcherService,
    RobotsService,
    ExtractorRegistryService,
    DgistLabExtractor,
    {
      provide: UNIVERSITY_EXTRACTORS,
      useFactory: (dgistLabExtractor: DgistLabExtractor) => [dgistLabExtractor],
      inject: [DgistLabExtractor],
    },
    {
      provide: CRAWL_RECORD_REPOSITORY,
      useClass: InMemoryCrawlRecordRepository,
    },
  ],
  exports: [CrawlService, FetcherService, ExtractorRegistryService],
})
export class CrawlModule {}
