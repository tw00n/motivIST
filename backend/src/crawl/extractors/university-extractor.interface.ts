import { UniversityCode } from '../types/crawl.types';

export interface UniversityExtractor<TExtracted> {
  universityCode: UniversityCode;
  extract(html: string, sourceUrl: string): Promise<TExtracted[]>;
}
