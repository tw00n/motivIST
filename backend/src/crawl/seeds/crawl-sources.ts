import { CrawlSource } from '../types/crawl.types';

export const DEFAULT_CRAWL_SOURCES: CrawlSource[] = [
  {
    universityCode: 'DGIST',
    label: 'DGIST 인공지능전공 연구실',
    url: 'https://www.dgist.ac.kr/kor/sub03_02_07_02.do',
    sourceCategory: 'LAB',
    crawlPolicy: {
      collectionAutomation: 'AUTO_CRAWL',
      analysisRequirement: 'STRUCTURED_PARSE',
      humanReviewStatus: 'NOT_REQUIRED',
      reason:
        'DGIST official lab list has repeated structured HTML blocks extractable with Cheerio',
    },
    fetchOptions: {
      allowInsecureTls: true,
      userAgent: 'Mozilla/5.0',
    },
    enabled: true,
  },
];
