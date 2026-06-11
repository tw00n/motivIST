import { createHash } from 'node:crypto';
import { ExtractedPublication } from '../types/crawl.types';

export function createPublicationIdentityKey(
  publication: Pick<
    ExtractedPublication,
    'universityCode' | 'title' | 'authors' | 'year' | 'doi'
  >,
): string {
  const normalizedDoi = normalizeDoi(publication.doi);
  if (normalizedDoi) {
    return hashIdentity([
      'publication',
      String(publication.universityCode).toUpperCase(),
      'doi',
      normalizedDoi,
    ]);
  }

  return hashIdentity([
    'publication',
    String(publication.universityCode).toUpperCase(),
    'citation',
    normalizeIdentityPart(publication.title),
    publication.year?.toString() ?? '',
    normalizeIdentityPart(publication.authors[0]?.name ?? ''),
  ]);
}

export function normalizeDoi(value?: string): string | undefined {
  const normalized = value
    ?.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi\s*:\s*/i, '')
    .replace(/[)\].,;]+$/g, '')
    .trim()
    .toLowerCase();

  return normalized || undefined;
}

function normalizeIdentityPart(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(/[.,;:()[\]{}"'`]/g, '')
    .trim()
    .toLowerCase();
}

function hashIdentity(parts: string[]): string {
  return createHash('md5').update(parts.join('|')).digest('hex');
}
