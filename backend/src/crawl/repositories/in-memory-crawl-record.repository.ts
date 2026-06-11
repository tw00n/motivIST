import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createLabIdentityKey } from '../utils/lab-identity';
import { createPublicationIdentityKey } from '../utils/publication-identity';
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
import {
  CrawlRecordRepository,
  CreateCrawledPageInput,
} from './crawl-record.repository';

@Injectable()
export class InMemoryCrawlRecordRepository implements CrawlRecordRepository {
  private readonly runs = new Map<string, CrawlRunRecord>();
  private readonly pages = new Map<string, CrawledPageRecord>();
  private readonly labs = new Map<string, ExtractedLabRecord>();
  private readonly publications = new Map<string, ExtractedPublicationRecord>();
  private readonly manualReviewItems = new Map<string, ManualReviewItemRecord>();
  private readonly analysisJobs = new Map<string, AnalysisJobRecord>();

  async startRun(
    universityCode: UniversityCode,
    startedAt: Date,
  ): Promise<CrawlRunRecord> {
    const record: CrawlRunRecord = {
      id: randomUUID(),
      universityCode,
      startedAt,
      crawlStatus: 'RUNNING',
      totalSources: 0,
      totalFetchedPages: 0,
      totalExtractedLabs: 0,
      totalExtractedPublications: 0,
      totalManualReviewItems: 0,
      totalAnalysisJobs: 0,
    };

    this.runs.set(record.id, record);
    return record;
  }

  async completeRun(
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
  ): Promise<CrawlRunRecord | undefined> {
    const run = this.runs.get(id);
    if (!run) {
      return undefined;
    }

    const updated: CrawlRunRecord = {
      ...run,
      ...totals,
      completedAt,
      crawlStatus: 'COMPLETED',
    };

    this.runs.set(id, updated);
    return updated;
  }

  async failRun(
    id: string,
    completedAt: Date,
    errorMessage: string,
  ): Promise<CrawlRunRecord | undefined> {
    const run = this.runs.get(id);
    if (!run) {
      return undefined;
    }

    const updated: CrawlRunRecord = {
      ...run,
      completedAt,
      errorMessage,
      crawlStatus: 'FAILED',
    };

    this.runs.set(id, updated);
    return updated;
  }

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
    crawlRunId?: string,
  ): Promise<ExtractedLabRecord[]> {
    const records: ExtractedLabRecord[] = [];

    for (const lab of labs) {
      const labIdentityKey = lab.labIdentityKey ?? createLabIdentityKey(lab);
      const existingRecord = [...this.labs.values()].find(
        (record) =>
          record.universityCode === lab.universityCode &&
          record.labIdentityKey === labIdentityKey,
      );

      if (existingRecord) {
        const updatedRecord: ExtractedLabRecord = {
          ...existingRecord,
          ...lab,
          labIdentityKey,
          crawlRunId,
          crawledPageId,
          lastSeenAt: lab.extractedAt,
        };

        this.labs.set(existingRecord.id, updatedRecord);
        records.push(updatedRecord);
        continue;
      }

      const record: ExtractedLabRecord = {
        ...lab,
        id: randomUUID(),
        labIdentityKey,
        crawlRunId,
        crawledPageId,
        firstSeenAt: lab.extractedAt,
        lastSeenAt: lab.extractedAt,
      };

      this.labs.set(record.id, record);
      records.push(record);
    }

    return records;
  }

  async savePublications(
    publications: ExtractedPublication[],
    crawledPageId?: string,
    crawlRunId?: string,
  ): Promise<ExtractedPublicationRecord[]> {
    const records: ExtractedPublicationRecord[] = [];

    for (const publication of publications) {
      const publicationIdentityKey =
        publication.publicationIdentityKey ??
        createPublicationIdentityKey(publication);
      const existingRecord = [...this.publications.values()].find(
        (record) =>
          record.universityCode === publication.universityCode &&
          record.publicationIdentityKey === publicationIdentityKey,
      );

      if (existingRecord) {
        const updatedRecord: ExtractedPublicationRecord = {
          ...existingRecord,
          ...publication,
          publicationIdentityKey,
          crawlRunId,
          crawledPageId,
          lastSeenAt: publication.extractedAt,
        };

        this.publications.set(existingRecord.id, updatedRecord);
        records.push(updatedRecord);
        continue;
      }

      const record: ExtractedPublicationRecord = {
        ...publication,
        id: randomUUID(),
        publicationIdentityKey,
        crawlRunId,
        crawledPageId,
        firstSeenAt: publication.extractedAt,
        lastSeenAt: publication.extractedAt,
      };

      this.publications.set(record.id, record);
      records.push(record);
    }

    return records;
  }

  async saveManualReviewItem(
    input: Omit<ManualReviewItemRecord, 'id' | 'createdAt'>,
  ): Promise<ManualReviewItemRecord> {
    const record: ManualReviewItemRecord = {
      ...input,
      id: randomUUID(),
      createdAt: new Date(),
    };

    this.manualReviewItems.set(record.id, record);
    return record;
  }

  async saveAnalysisJob(
    input: Omit<AnalysisJobRecord, 'id' | 'createdAt'>,
  ): Promise<AnalysisJobRecord> {
    const record: AnalysisJobRecord = {
      ...input,
      id: randomUUID(),
      createdAt: new Date(),
    };

    this.analysisJobs.set(record.id, record);
    return record;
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
