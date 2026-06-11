import { createHash } from 'node:crypto';
import { ExtractedLab, UniversityCode } from '../types/crawl.types';

export function createLabIdentityKey(
  lab: Pick<ExtractedLab, 'professorName' | 'researchTopics'> & {
    universityCode: UniversityCode;
  },
): string {
  const normalizedUniversityCode = normalizeText(lab.universityCode).toUpperCase();
  const normalizedProfessorName = normalizeText(lab.professorName ?? '');
  const normalizedTopics = normalizeTopics(lab.researchTopics);
  const rawKey = [
    normalizedUniversityCode,
    normalizedProfessorName,
    normalizedTopics.join('\u001f'),
  ].join('|');

  return createHash('md5').update(rawKey).digest('hex');
}

export function normalizeTopics(researchTopics: string[]): string[] {
  return [...new Set(researchTopics.map(normalizeText).filter(Boolean))].sort();
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}
