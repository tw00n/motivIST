import { Inject, Injectable } from '@nestjs/common';
import {
  UNIVERSITY_LAB_EXTRACTORS,
  UNIVERSITY_PUBLICATION_EXTRACTORS,
} from './crawl.constants';
import { UniversityExtractor } from './extractors/university-extractor.interface';
import {
  ExtractedLab,
  ExtractedPublication,
  UniversityCode,
} from './types/crawl.types';

@Injectable()
export class ExtractorRegistryService {
  private readonly labExtractors: Map<
    UniversityCode,
    UniversityExtractor<ExtractedLab>
  >;
  private readonly publicationExtractors: Map<
    UniversityCode,
    UniversityExtractor<ExtractedPublication>
  >;

  constructor(
    @Inject(UNIVERSITY_LAB_EXTRACTORS)
    labExtractors: UniversityExtractor<ExtractedLab>[],
    @Inject(UNIVERSITY_PUBLICATION_EXTRACTORS)
    publicationExtractors: UniversityExtractor<ExtractedPublication>[],
  ) {
    this.labExtractors = new Map(
      labExtractors.map((extractor) => [extractor.universityCode, extractor]),
    );
    this.publicationExtractors = new Map(
      publicationExtractors.map((extractor) => [
        extractor.universityCode,
        extractor,
      ]),
    );
  }

  getLabExtractor(
    universityCode: UniversityCode,
  ): UniversityExtractor<ExtractedLab> | undefined {
    return this.labExtractors.get(universityCode);
  }

  getLabExtractorOrThrow(
    universityCode: UniversityCode,
  ): UniversityExtractor<ExtractedLab> {
    const extractor = this.getLabExtractor(universityCode);
    if (!extractor) {
      throw new Error(
        `No lab extractor registered for university: ${universityCode}`,
      );
    }

    return extractor;
  }

  getPublicationExtractor(
    universityCode: UniversityCode,
  ): UniversityExtractor<ExtractedPublication> | undefined {
    return this.publicationExtractors.get(universityCode);
  }

  getPublicationExtractorOrThrow(
    universityCode: UniversityCode,
  ): UniversityExtractor<ExtractedPublication> {
    const extractor = this.getPublicationExtractor(universityCode);
    if (!extractor) {
      throw new Error(
        `No publication extractor registered for university: ${universityCode}`,
      );
    }

    return extractor;
  }

  get(universityCode: UniversityCode): UniversityExtractor<ExtractedLab> | undefined {
    return this.getLabExtractor(universityCode);
  }

  getOrThrow(universityCode: UniversityCode): UniversityExtractor<ExtractedLab> {
    return this.getLabExtractorOrThrow(universityCode);
  }

  listUniversityCodes(): UniversityCode[] {
    return [...new Set([...this.labExtractors.keys(), ...this.publicationExtractors.keys()])];
  }
}
