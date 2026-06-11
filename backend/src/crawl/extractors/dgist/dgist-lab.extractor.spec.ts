import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DgistLabExtractor } from './dgist-lab.extractor';

describe('DgistLabExtractor', () => {
  const sourceUrl = 'https://www.dgist.ac.kr/kor/sub03_02_07_02.do';
  const fixture = readFileSync(
    join(process.cwd(), 'test/fixtures/dgist-ai-labs.sample.html'),
    'utf8',
  );

  it('extracts DGIST lab records from sample HTML', async () => {
    const extractor = new DgistLabExtractor();

    const labs = await extractor.extract(fixture, sourceUrl);

    expect(labs).toHaveLength(2);
    expect(labs[0]).toMatchObject({
      universityCode: 'DGIST',
      departmentName: '인공지능전공',
      labNameKo: '프라이버시 및 응용 암호 연구실',
      labNameEn: 'Privacy and Applied Cryptography Lab',
      professorName: '김영식',
      researchTopics: ['양자내성암호', '완전동형암호', '인공지능 보안'],
      labUrl: 'https://sites.google.com/view/pacl-dgist',
      sourceUrl,
    });
    expect(labs[0].extractedAt).toBeInstanceOf(Date);
  });

  it('resolves relative lab URLs against the source URL', async () => {
    const extractor = new DgistLabExtractor();

    const labs = await extractor.extract(fixture, sourceUrl);

    expect(labs[1]).toMatchObject({
      labNameKo: '컴퓨터 비전 연구실',
      professorName: '임성훈',
      labUrl: 'https://www.dgist.ac.kr/relative/cvlab.do',
    });
  });
});
