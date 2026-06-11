import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DgistPublicationExtractor } from './dgist-publication.extractor';

describe('DgistPublicationExtractor', () => {
  const sourceUrl =
    'https://www.dgist.ac.kr/prog/peopleProfsr/en_biomedical/sub05_01/view.do?profsrNo=570';
  const fixture = readFileSync(
    join(process.cwd(), 'test/fixtures/dgist-faculty-publications.sample.html'),
    'utf8',
  );

  it('extracts publication candidates from DGIST faculty profile HTML', async () => {
    const extractor = new DgistPublicationExtractor();

    const publications = await extractor.extract(fixture, sourceUrl);

    expect(publications).toHaveLength(2);
    expect(publications[0]).toMatchObject({
      universityCode: 'DGIST',
      title:
        'A Discrete Multitone Wireline Transceiver Datapath With On-Chip Sign-Sign LMS Adaptation And Loading Profile Optimization On RFSoC',
      year: 2024,
      venue: 'IEEE Transactions on Circuits and Systems II: Express Briefs',
      publicationType: 'JOURNAL_ARTICLE',
      sourceUrl,
      relatedProfessorName: 'Kim, Gain',
      analysisRequirement: 'LLM_REQUIRED',
      humanReviewStatus: 'PENDING',
    });
    expect(publications[0].publicationIdentityKey).toBeTruthy();
  });

  it('uses DOI and structured authors when they are available', async () => {
    const extractor = new DgistPublicationExtractor();

    const publications = await extractor.extract(fixture, sourceUrl);
    const publicationWithDoi = publications.find((publication) => publication.doi);

    expect(publicationWithDoi).toMatchObject({
      title: 'Neural Interfaces for Robust AI',
      year: 2023,
      doi: '10.1038/s42256-023-00000-0',
      venue: 'Nature Machine Intelligence',
      authors: [
        { name: 'Jane Doe', order: 1 },
        { name: 'John Kim', order: 2 },
      ],
      analysisRequirement: 'STRUCTURED_PARSE',
      humanReviewStatus: 'NOT_REQUIRED',
    });
  });
});
