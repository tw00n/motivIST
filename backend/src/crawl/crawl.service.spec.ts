import { createHash } from 'node:crypto';
import { CrawlService } from './crawl.service';
import { ExtractorRegistryService } from './extractor-registry.service';
import { FetcherService } from './fetcher.service';
import { InMemoryCrawlRecordRepository } from './repositories/in-memory-crawl-record.repository';
import { RobotsService } from './robots.service';
import { CrawlSource } from './types/crawl.types';

describe('CrawlService', () => {
  it('runs fetch to extract flow for a source without checking robots by default', async () => {
    const html = `
      <html>
        <body>
          <p>인공지능전공</p>
          <div class="item">
            <div class="title_box">
              <strong>컴퓨터 비전 연구실</strong>
              <p>Computer Vision Lab</p>
            </div>
            <div class="info_box">
              <div class="field"><ul><li>컴퓨터 비전</li></ul></div>
              <div class="advisor"><ul><li>성명 : 임성훈 교수</li></ul></div>
            </div>
          </div>
        </body>
      </html>
    `;
    const source: CrawlSource = {
      universityCode: 'DGIST',
      url: 'https://www.dgist.ac.kr/kor/sub03_02_07_02.do',
      sourceCategory: 'LAB',
    };
    const fetcherService = {
      fetch: jest.fn().mockResolvedValue({
        url: source.url,
        finalUrl: source.url,
        title: 'DGIST',
        html,
        textContent: 'DGIST AI',
        statusCode: 200,
        contentType: 'text/html',
        checksum: createHash('sha256').update(html).digest('hex'),
        fetchedAt: new Date('2026-06-11T00:00:00.000Z'),
      }),
    } as unknown as FetcherService;
    const robotsService = {
      canFetch: jest.fn().mockResolvedValue({
        allowed: true,
        robotsUrl: 'https://www.dgist.ac.kr/robots.txt',
      }),
    } as unknown as RobotsService;
    const extractorRegistry = {
      getOrThrow: jest.fn().mockReturnValue({
        universityCode: 'DGIST',
        extract: jest.fn().mockResolvedValue([
          {
            universityCode: 'DGIST',
            departmentName: '인공지능전공',
            labNameKo: '컴퓨터 비전 연구실',
            labNameEn: 'Computer Vision Lab',
            professorName: '임성훈',
            researchTopics: ['컴퓨터 비전'],
            sourceUrl: source.url,
            extractedAt: new Date('2026-06-11T00:00:00.000Z'),
          },
        ]),
      }),
    } as unknown as ExtractorRegistryService;
    const repository = new InMemoryCrawlRecordRepository();
    const service = new CrawlService(
      fetcherService,
      robotsService,
      extractorRegistry,
      repository,
    );

    const result = await service.crawlUniversity('DGIST', {
      sources: [source],
    });

    expect(result.totalFetchedPages).toBe(1);
    expect(result.totalExtractedLabs).toBe(1);
    expect(fetcherService.fetch).toHaveBeenCalledWith(source.url, undefined);
    expect(robotsService.canFetch).not.toHaveBeenCalled();
  });

  it('checks robots only when respectRobotsTxt is enabled', async () => {
    const source: CrawlSource = {
      universityCode: 'DGIST',
      url: 'https://www.dgist.ac.kr/kor/sub03_02_07_02.do',
      sourceCategory: 'LAB',
    };
    const fetcherService = {
      fetch: jest.fn().mockResolvedValue({
        url: source.url,
        finalUrl: source.url,
        title: 'DGIST',
        html: '<html><body></body></html>',
        textContent: '',
        statusCode: 200,
        contentType: 'text/html',
        checksum: createHash('sha256').update('').digest('hex'),
        fetchedAt: new Date('2026-06-11T00:00:00.000Z'),
      }),
    } as unknown as FetcherService;
    const robotsService = {
      canFetch: jest.fn().mockResolvedValue({
        allowed: false,
        robotsUrl: 'https://www.dgist.ac.kr/robots.txt',
        reason: 'Blocked by robots.txt Disallow rule: /',
      }),
    } as unknown as RobotsService;
    const extractorRegistry = {
      getOrThrow: jest.fn(),
    } as unknown as ExtractorRegistryService;
    const repository = new InMemoryCrawlRecordRepository();
    const service = new CrawlService(
      fetcherService,
      robotsService,
      extractorRegistry,
      repository,
    );

    const result = await service.crawlUniversity('DGIST', {
      sources: [source],
      respectRobotsTxt: true,
    });

    expect(result.totalFetchedPages).toBe(0);
    expect(result.sourceResults[0]).toMatchObject({
      skipped: true,
      reason: 'Blocked by robots.txt Disallow rule: /',
    });
    expect(fetcherService.fetch).not.toHaveBeenCalled();
    expect(robotsService.canFetch).toHaveBeenCalledWith(source.url, undefined, {
      allowInsecureTls: undefined,
    });
  });
});
