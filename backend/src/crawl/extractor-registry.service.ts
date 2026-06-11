import { Inject, Injectable } from '@nestjs/common';
import { UNIVERSITY_EXTRACTORS } from './crawl.constants';
import { UniversityExtractor } from './extractors/university-extractor.interface';
import { ExtractedLab, UniversityCode } from './types/crawl.types';

@Injectable()
export class ExtractorRegistryService {
  private readonly extractors: Map<
    UniversityCode,
    UniversityExtractor<ExtractedLab>
  >;

  constructor(
    @Inject(UNIVERSITY_EXTRACTORS)
    extractors: UniversityExtractor<ExtractedLab>[],
  ) {
    this.extractors = new Map(
      extractors.map((extractor) => [extractor.universityCode, extractor]),
    );
  }

  get(
    universityCode: UniversityCode,
  ): UniversityExtractor<ExtractedLab> | undefined {
    return this.extractors.get(universityCode);
  }

  getOrThrow(universityCode: UniversityCode): UniversityExtractor<ExtractedLab> {
    const extractor = this.get(universityCode);
    if (!extractor) {
      throw new Error(`No extractor registered for university: ${universityCode}`);
    }

    return extractor;
  }

  listUniversityCodes(): UniversityCode[] {
    return [...this.extractors.keys()];
  }
}
