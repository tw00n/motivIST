import { InMemoryCrawlRecordRepository } from './in-memory-crawl-record.repository';
import { ExtractedLab } from '../types/crawl.types';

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
});
