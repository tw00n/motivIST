import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import {
  CRAWL_RECORD_REPOSITORY,
  UNIVERSITY_EXTRACTORS,
} from './crawl.constants';
import { CrawlPolicyService } from './crawl-policy.service';
import { CrawlService } from './crawl.service';
import { DgistLabExtractor } from './extractors/dgist/dgist-lab.extractor';
import { ExtractorRegistryService } from './extractor-registry.service';
import { FetcherService } from './fetcher.service';
import { PgCrawlRecordRepository } from './repositories/pg-crawl-record.repository';
import { RobotsService } from './robots.service';

@Module({
  imports: [DatabaseModule],
  providers: [
    CrawlService,
    CrawlPolicyService,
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
      useClass: PgCrawlRecordRepository,
    },
  ],
  exports: [CrawlService, FetcherService, ExtractorRegistryService],
})
export class CrawlModule {}
