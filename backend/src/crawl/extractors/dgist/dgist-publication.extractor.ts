import { Injectable } from '@nestjs/common';
import { Cheerio, CheerioAPI, load } from 'cheerio';
import { AnyNode } from 'domhandler';
import { UniversityExtractor } from '../university-extractor.interface';
import {
  ExtractedPublication,
  PublicationAuthor,
  PublicationType,
} from '../../types/crawl.types';
import {
  createPublicationIdentityKey,
  normalizeDoi,
} from '../../utils/publication-identity';

interface PublicationContext {
  departmentName?: string;
  relatedProfessorName?: string;
  relatedLabName?: string;
}

interface PublicationCandidate {
  text: string;
  publicationUrl?: string;
}

const PUBLICATION_SECTION_RE =
  /research publications?|representative publications?|selected publications?|publications?|papers?|journal articles?|논문|출판|연구실적/i;
const DOI_RE = /10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i;
const YEAR_RE = /\b(19|20)\d{2}\b/;
const YEAR_PREFIX_RE = /^\s*(?:\[\d+\]\s*)?(?:(?:19|20)\d{2})\s*[,.:;-]?\s*/;

@Injectable()
export class DgistPublicationExtractor
  implements UniversityExtractor<ExtractedPublication>
{
  readonly universityCode = 'DGIST' as const;

  async extract(
    html: string,
    sourceUrl: string,
  ): Promise<ExtractedPublication[]> {
    const $ = load(html);
    const context = inferPublicationContext($);
    const extractedAt = new Date();
    const publications = [
      ...extractJsonLdPublications($, sourceUrl, context, extractedAt),
      ...extractHtmlPublications($, sourceUrl, context, extractedAt),
    ];

    return uniquePublications(publications);
  }
}

function extractHtmlPublications(
  $: CheerioAPI,
  sourceUrl: string,
  context: PublicationContext,
  extractedAt: Date,
): ExtractedPublication[] {
  const sectionCandidates = findPublicationSections($).flatMap((section) =>
    extractCandidatesFromSection($, section, sourceUrl),
  );
  const candidates =
    sectionCandidates.length > 0
      ? sectionCandidates
      : extractFallbackCandidates($, sourceUrl);

  return candidates
    .map((candidate) =>
      parsePublicationCandidate(candidate, sourceUrl, context, extractedAt),
    )
    .filter((publication): publication is ExtractedPublication =>
      Boolean(publication),
    );
}

function findPublicationSections($: CheerioAPI): Cheerio<AnyNode>[] {
  const titledSections = $('.ui--item, section, article')
    .toArray()
    .map((element) => $(element))
    .filter((element) => {
      const titleText = cleanText(
        element
          .find('.ui--title, .title, h2, h3, h4, h5, strong')
          .first()
          .text(),
      );
      return Boolean(titleText && PUBLICATION_SECTION_RE.test(titleText));
    });

  const attributeSections = $('section, article, div, ul, ol, table')
    .toArray()
    .map((element) => $(element))
    .filter((element) => {
      const marker = `${element.attr('id') ?? ''} ${element.attr('class') ?? ''}`;
      return PUBLICATION_SECTION_RE.test(marker);
    });

  return uniqueSections([...titledSections, ...attributeSections]);
}

function extractCandidatesFromSection(
  $: CheerioAPI,
  section: Cheerio<AnyNode>,
  sourceUrl: string,
): PublicationCandidate[] {
  const childCandidates = section
    .find('p, li, tr, dd')
    .toArray()
    .flatMap((element) =>
      splitPublicationText(cleanText($(element).text())).map((text) => ({
        text,
        publicationUrl: extractCandidateUrl($, $(element), sourceUrl),
      })),
    )
    .filter((candidate) => isPublicationCandidateText(candidate.text));

  if (childCandidates.length > 0) {
    return uniqueCandidates(childCandidates);
  }

  return uniqueCandidates(
    splitPublicationText(cleanText(section.text()))
      .filter(isPublicationCandidateText)
      .map((text) => ({
        text,
        publicationUrl: extractCandidateUrl($, section, sourceUrl),
      })),
  );
}

function extractFallbackCandidates(
  $: CheerioAPI,
  sourceUrl: string,
): PublicationCandidate[] {
  return uniqueCandidates(
    $('p, li, tr, dd')
      .toArray()
      .flatMap((element) =>
        splitPublicationText(cleanText($(element).text())).map((text) => ({
          text,
          publicationUrl: extractCandidateUrl($, $(element), sourceUrl),
        })),
      )
      .filter((candidate) => isPublicationCandidateText(candidate.text)),
  );
}

function parsePublicationCandidate(
  candidate: PublicationCandidate,
  sourceUrl: string,
  context: PublicationContext,
  extractedAt: Date,
): ExtractedPublication | undefined {
  const normalizedText = cleanText(candidate.text);
  if (!normalizedText) {
    return undefined;
  }

  const doi = normalizeDoi(normalizedText.match(DOI_RE)?.[0]);
  const year = extractYear(normalizedText);
  const textWithoutDoi = normalizedText.replace(DOI_RE, '').trim();
  const textWithoutYear = textWithoutDoi.replace(YEAR_PREFIX_RE, '').trim();
  const quotedTitle = extractQuotedTitle(textWithoutYear);
  const title = cleanTitle(
    quotedTitle ?? textWithoutYear.split(/\s*,\s*/)[0] ?? '',
  );

  if (!title || title.length < 8 || /^\d+$/.test(title)) {
    return undefined;
  }

  const afterTitle = getTextAfterTitle(textWithoutYear, quotedTitle ?? title);
  const authors = extractAuthors(textWithoutYear, quotedTitle);
  const venue = inferVenue(afterTitle, authors);
  const publicationType = inferPublicationType(venue, normalizedText);
  const publicationUrl =
    candidate.publicationUrl ?? (doi ? `https://doi.org/${doi}` : undefined);
  const needsLlm = !doi || authors.length === 0 || !venue;
  const publication: ExtractedPublication = {
    universityCode: 'DGIST',
    title,
    authors,
    year,
    venue,
    publicationType,
    doi,
    publicationUrl,
    keywords: [],
    relatedDepartmentName: context.departmentName,
    relatedLabName: context.relatedLabName,
    relatedProfessorName: context.relatedProfessorName,
    collectionAutomation: needsLlm ? 'HYBRID_CRAWL' : 'AUTO_CRAWL',
    analysisRequirement: needsLlm ? 'LLM_REQUIRED' : 'STRUCTURED_PARSE',
    humanReviewStatus: needsLlm ? 'PENDING' : 'NOT_REQUIRED',
    policyReason: needsLlm
      ? 'Publication candidate needs DOI/author/venue confirmation before high-confidence use'
      : 'Publication candidate has enough structured metadata for rule-based use',
    sourceUrl,
    extractedAt,
  };

  return {
    ...publication,
    publicationIdentityKey: createPublicationIdentityKey(publication),
  };
}

function extractJsonLdPublications(
  $: CheerioAPI,
  sourceUrl: string,
  context: PublicationContext,
  extractedAt: Date,
): ExtractedPublication[] {
  return $('script[type="application/ld+json"]')
    .toArray()
    .flatMap((element) => parseJsonSafely($(element).text()))
    .flatMap(flattenJsonLd)
    .filter((item) => isPublicationJsonLd(item))
    .map((item) =>
      buildJsonLdPublication(item, sourceUrl, context, extractedAt),
    )
    .filter((publication): publication is ExtractedPublication =>
      Boolean(publication),
    );
}

function buildJsonLdPublication(
  item: Record<string, unknown>,
  sourceUrl: string,
  context: PublicationContext,
  extractedAt: Date,
): ExtractedPublication | undefined {
  const title = cleanTitle(
    stringValue(item.headline) ?? stringValue(item.name) ?? '',
  );
  if (!title) {
    return undefined;
  }

  const doi = normalizeDoi(stringValue(item.doi));
  const authors = normalizeJsonLdAuthors(item.author);
  const year = extractYear(
    stringValue(item.datePublished) ?? stringValue(item.dateCreated) ?? '',
  );
  const venue = cleanText(
    stringValue((item.isPartOf as Record<string, unknown> | undefined)?.name) ??
      stringValue((item.publisher as Record<string, unknown> | undefined)?.name),
  );
  const needsLlm = !doi || authors.length === 0 || !venue;
  const publication: ExtractedPublication = {
    universityCode: 'DGIST',
    title,
    authors,
    year,
    venue,
    publicationType: inferPublicationType(venue, title),
    doi,
    publicationUrl: stringValue(item.url) ?? (doi ? `https://doi.org/${doi}` : undefined),
    abstract: cleanText(stringValue(item.abstract) ?? stringValue(item.description)),
    keywords: normalizeKeywords(item.keywords),
    relatedDepartmentName: context.departmentName,
    relatedLabName: context.relatedLabName,
    relatedProfessorName: context.relatedProfessorName,
    collectionAutomation: needsLlm ? 'HYBRID_CRAWL' : 'AUTO_CRAWL',
    analysisRequirement: needsLlm ? 'LLM_REQUIRED' : 'STRUCTURED_PARSE',
    humanReviewStatus: needsLlm ? 'PENDING' : 'NOT_REQUIRED',
    policyReason: needsLlm
      ? 'JSON-LD publication needs metadata confirmation before high-confidence use'
      : 'JSON-LD publication has enough structured metadata for rule-based use',
    sourceUrl,
    extractedAt,
  };

  return {
    ...publication,
    publicationIdentityKey: createPublicationIdentityKey(publication),
  };
}

function inferPublicationContext($: CheerioAPI): PublicationContext {
  const title = cleanText($('title').text());
  const body = cleanText($('.re-view, main, body').first().text());
  const professorName =
    extractRegex(body, /교수\s+([A-Z][A-Za-z .'-]+,\s*[A-Z][A-Za-z .'-]+)\s*\//) ??
    extractRegex(
      body,
      /Professor\s+([A-Z][A-Za-z .'-]+,\s*[A-Z][A-Za-z .'-]+)\s*\//i,
    ) ??
    extractRegex(
      body,
      /Faculty\s+([A-Z][A-Za-z .'-]+,\s*[A-Z][A-Za-z .'-]+)\s*\//i,
    );

  return {
    departmentName: inferDepartmentName(title ?? body),
    relatedProfessorName: cleanText(professorName),
  };
}

function inferDepartmentName(value?: string): string | undefined {
  if (!value) {
    return undefined;
  }

  if (/Biomedical Science and Engineering/i.test(value)) {
    return 'Biomedical Science and Engineering';
  }

  if (/Electrical Engineering and Computer Science|EECS/i.test(value)) {
    return 'Electrical Engineering and Computer Science';
  }

  if (/Artificial Intelligence|AI/i.test(value)) {
    return 'Artificial Intelligence';
  }

  return undefined;
}

function extractCandidateUrl(
  $: CheerioAPI,
  element: Cheerio<AnyNode>,
  sourceUrl: string,
): string | undefined {
  const href = element.find('a[href]').first().attr('href') ?? element.attr('href');
  if (!href || /^javascript:/i.test(href)) {
    return undefined;
  }

  try {
    return new URL(href, sourceUrl).toString();
  } catch {
    return undefined;
  }
}

function splitPublicationText(value?: string): string[] {
  const normalized = cleanText(value);
  if (!normalized) {
    return [];
  }

  return normalized
    .split(/\s+(?=(?:\[\d+\]\s*)?(?:19|20)\d{2}\s*[,.:;-])/)
    .map((part) => cleanText(part))
    .filter((part): part is string => Boolean(part));
}

function isPublicationCandidateText(value: string): boolean {
  if (/copyright|all rights reserved/i.test(value)) {
    return false;
  }

  return (
    value.length >= 24 &&
    (DOI_RE.test(value) || YEAR_PREFIX_RE.test(value) || /["“].{8,}["”]/.test(value)) &&
    YEAR_RE.test(value)
  );
}

function extractYear(value: string): number | undefined {
  const match = value.match(YEAR_RE);
  return match ? Number(match[0]) : undefined;
}

function extractQuotedTitle(value: string): string | undefined {
  return (
    value.match(/["“]([^"”]{8,})["”]/)?.[1] ??
    value.match(/[']([^']{8,})[']/)?.[1]
  );
}

function getTextAfterTitle(value: string, title: string): string {
  const index = value.indexOf(title);
  if (index < 0) {
    return '';
  }

  return value
    .slice(index + title.length)
    .replace(/^["”']?\s*[,.;:-]?\s*/, '')
    .trim();
}

function extractAuthors(value: string, quotedTitle?: string): PublicationAuthor[] {
  if (!quotedTitle) {
    return [];
  }

  const beforeTitle = value.slice(0, value.indexOf(quotedTitle));
  const withoutYear = beforeTitle.replace(YEAR_PREFIX_RE, '').replace(/["“]$/, '');
  const authorNames = splitAuthorNames(withoutYear);
  return authorNames.map((name, index) => ({
    name,
    order: index + 1,
  }));
}

function splitAuthorNames(value: string): string[] {
  const cleaned = cleanText(value.replace(/\bet\s+al\.?/i, ''));
  if (!cleaned || cleaned.length < 3) {
    return [];
  }

  return cleaned
    .split(/\s*(?:,|;|&|\band\b)\s*/i)
    .map((name) => cleanText(name))
    .filter((name): name is string => Boolean(name && /[A-Za-z]/.test(name)))
    .slice(0, 30);
}

function inferVenue(
  value: string,
  authors: PublicationAuthor[],
): string | undefined {
  let venue = cleanText(value);
  if (!venue) {
    return undefined;
  }

  for (const author of authors) {
    venue = venue.replace(new RegExp(escapeRegex(author.name), 'i'), '');
  }

  return cleanText(
    venue
      .replace(/^(?:,|;|and|&|\.)+\s*/i, '')
      .replace(/\bdoi\s*:?\s*$/i, '')
      .replace(/\s*,\s*$/g, '')
      .slice(0, 240),
  );
}

function inferPublicationType(
  venue: string | undefined,
  fullText: string,
): PublicationType {
  const value = `${venue ?? ''} ${fullText}`;
  if (/patent/i.test(value)) {
    return 'PATENT';
  }
  if (/thesis|dissertation/i.test(value)) {
    return 'THESIS';
  }
  if (/book chapter|chapter/i.test(value)) {
    return 'BOOK_CHAPTER';
  }
  if (/\bbook\b/i.test(value)) {
    return 'BOOK';
  }
  if (/conference|symposium|proceedings|workshop|icml|neurips|cvpr|iccv|eccv|acl|emnlp/i.test(value)) {
    return 'CONFERENCE_PAPER';
  }
  if (venue) {
    return 'JOURNAL_ARTICLE';
  }

  return 'UNKNOWN';
}

function normalizeJsonLdAuthors(value: unknown): PublicationAuthor[] {
  const authors = Array.isArray(value) ? value : value ? [value] : [];
  return authors
    .map((author, index): PublicationAuthor | undefined => {
      const name =
        typeof author === 'string'
          ? author
          : stringValue((author as Record<string, unknown>).name);
      const normalizedName = cleanText(name);
      if (!normalizedName) {
        return undefined;
      }

      return {
        name: normalizedName,
        order: index + 1,
        affiliation: cleanText(
          stringValue((author as Record<string, unknown>).affiliation as unknown),
        ),
        researcherUrl: stringValue((author as Record<string, unknown>).url),
      };
    })
    .filter((author): author is PublicationAuthor => Boolean(author));
}

function normalizeKeywords(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((keyword) => cleanText(String(keyword))).filter(Boolean) as string[];
  }

  if (typeof value === 'string') {
    return value
      .split(/\s*(?:,|;)\s*/)
      .map((keyword) => cleanText(keyword))
      .filter(Boolean) as string[];
  }

  return [];
}

function parseJsonSafely(value: string): unknown[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function flattenJsonLd(value: unknown): Record<string, unknown>[] {
  if (!value || typeof value !== 'object') {
    return [];
  }

  const record = value as Record<string, unknown>;
  const graph = record['@graph'];
  return [
    record,
    ...(Array.isArray(graph)
      ? graph.flatMap((item) => flattenJsonLd(item))
      : []),
  ];
}

function isPublicationJsonLd(value: Record<string, unknown>): boolean {
  const type = value['@type'];
  const types = Array.isArray(type) ? type : [type];
  return types
    .map((item) => String(item ?? '').toLowerCase())
    .some((item) =>
      ['scholarlyarticle', 'article', 'creativework', 'publicationissue'].includes(
        item,
      ),
    );
}

function uniquePublications(
  publications: ExtractedPublication[],
): ExtractedPublication[] {
  const byIdentity = new Map<string, ExtractedPublication>();
  for (const publication of publications) {
    const identity =
      publication.publicationIdentityKey ??
      createPublicationIdentityKey(publication);
    if (!byIdentity.has(identity)) {
      byIdentity.set(identity, {
        ...publication,
        publicationIdentityKey: identity,
      });
    }
  }

  return [...byIdentity.values()];
}

function uniqueCandidates(candidates: PublicationCandidate[]): PublicationCandidate[] {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = candidate.text.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function uniqueSections(
  sections: Cheerio<AnyNode>[],
): Cheerio<AnyNode>[] {
  const seen = new Set<AnyNode>();
  return sections.filter((section) => {
    const element = section.get(0);
    if (!element || seen.has(element)) {
      return false;
    }
    seen.add(element);
    return true;
  });
}

function cleanTitle(value: string): string | undefined {
  return cleanText(
    value
      .replace(/\bdoi\s*:?\s*$/i, '')
      .replace(/^["“']|["”']$/g, '')
      .replace(/\s*,\s*$/g, ''),
  );
}

function cleanText(value?: string): string | undefined {
  const normalized = value?.replace(/\s+/g, ' ').trim();
  return normalized || undefined;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function extractRegex(value: string | undefined, regex: RegExp): string | undefined {
  return value?.match(regex)?.[1];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
