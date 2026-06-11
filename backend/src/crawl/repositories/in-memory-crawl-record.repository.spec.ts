import { InMemoryCrawlRecordRepository } from './in-memory-crawl-record.repository';
import { ExtractedLab, ExtractedPublication } from '../types/crawl.types';

describe('InMemoryCrawlRecordRepository', () => {
  it('deduplicates labs by university, professorName, and normalized researchTopics', async () => {
    const repository = new InMemoryCrawlRecordRepository();
    const firstLab: ExtractedLab = {
      universityCode: 'DGIST',
      labNameKo: '첫 번째 연구실 이름',
      professorName: '김교수',
      researchTopics: ['인공지능 보안', '완전동형암호'],
      sourceUrl: 'https://example.test/first',
      extractedAt: new Date('2026-06-11T00:00:00.000Z'),
    };
    const duplicateLab: ExtractedLab = {
      universityCode: 'DGIST',
      labNameKo: '두 번째 연구실 이름',
      professorName: ' 김교수 ',
      researchTopics: ['완전동형암호', '인공지능   보안'],
      sourceUrl: 'https://example.test/second',
      extractedAt: new Date('2026-06-12T00:00:00.000Z'),
    };

    const [created] = await repository.saveLabs([firstLab], 'page-1', 'run-1');
    const [updated] = await repository.saveLabs([duplicateLab], 'page-2', 'run-2');

    expect(updated.id).toBe(created.id);
    expect(updated.labNameKo).toBe('두 번째 연구실 이름');
    expect(updated.firstSeenAt).toEqual(firstLab.extractedAt);
    expect(updated.lastSeenAt).toEqual(duplicateLab.extractedAt);
    expect(updated.labIdentityKey).toBe(created.labIdentityKey);
  });

  it('deduplicates publications by DOI identity key', async () => {
    const repository = new InMemoryCrawlRecordRepository();
    const firstPublication: ExtractedPublication = {
      universityCode: 'DGIST',
      title: 'A Reliable Publication Title',
      authors: [{ name: 'Jane Doe', order: 1 }],
      year: 2024,
      venue: 'Example Journal',
      publicationType: 'JOURNAL_ARTICLE',
      doi: 'https://doi.org/10.1234/Example.DOI',
      keywords: [],
      collectionAutomation: 'AUTO_CRAWL',
      analysisRequirement: 'STRUCTURED_PARSE',
      humanReviewStatus: 'NOT_REQUIRED',
      sourceUrl: 'https://example.test/first',
      extractedAt: new Date('2026-06-11T00:00:00.000Z'),
    };
    const duplicatePublication: ExtractedPublication = {
      ...firstPublication,
      title: 'A Reliable Publication Title Updated',
      doi: 'doi:10.1234/example.doi',
      sourceUrl: 'https://example.test/second',
      extractedAt: new Date('2026-06-12T00:00:00.000Z'),
    };

    const [created] = await repository.savePublications(
      [firstPublication],
      'page-1',
      'run-1',
    );
    const [updated] = await repository.savePublications(
      [duplicatePublication],
      'page-2',
      'run-2',
    );

    expect(updated.id).toBe(created.id);
    expect(updated.title).toBe('A Reliable Publication Title Updated');
    expect(updated.firstSeenAt).toEqual(firstPublication.extractedAt);
    expect(updated.lastSeenAt).toEqual(duplicatePublication.extractedAt);
    expect(updated.publicationIdentityKey).toBe(created.publicationIdentityKey);
  });
});
