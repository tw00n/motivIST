import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CrawledPageRecord,
  ExtractedLab,
  ExtractedLabRecord,
  UniversityCode,
} from '../types/crawl.types';
import {
  CrawlRecordRepository,
  CreateCrawledPageInput,
} from './crawl-record.repository';

@Injectable()
export class InMemoryCrawlRecordRepository implements CrawlRecordRepository {
  private readonly pages = new Map<string, CrawledPageRecord>();
  private readonly labs = new Map<string, ExtractedLabRecord>();

  async savePage(input: CreateCrawledPageInput): Promise<CrawledPageRecord> {
    const record: CrawledPageRecord = {
      ...input,
      id: randomUUID(),
    };

    this.pages.set(record.id, record);
    return record;
  }

  async markPageParsed(
    id: string,
    parsedAt: Date,
  ): Promise<CrawledPageRecord | undefined> {
    const page = this.pages.get(id);
    if (!page) {
      return undefined;
    }

    const updated: CrawledPageRecord = {
      ...page,
      crawlStatus: 'PARSED',
      parsedAt,
    };

    this.pages.set(id, updated);
    return updated;
  }

  async saveLabs(
    labs: ExtractedLab[],
    crawledPageId?: string,
  ): Promise<ExtractedLabRecord[]> {
    const records = labs.map((lab) => ({
      ...lab,
      id: randomUUID(),
      crawledPageId,
    }));

    for (const record of records) {
      this.labs.set(record.id, record);
    }

    return records;
  }

  async findLatestPageByUrl(
    universityCode: UniversityCode,
    url: string,
  ): Promise<CrawledPageRecord | undefined> {
    return [...this.pages.values()]
      .filter((page) => page.universityCode === universityCode && page.url === url)
      .sort((a, b) => b.fetchedAt.getTime() - a.fetchedAt.getTime())[0];
  }
}
