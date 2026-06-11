import { Injectable } from '@nestjs/common';
import { Cheerio, CheerioAPI, load } from 'cheerio';
import { AnyNode } from 'domhandler';
import { UniversityExtractor } from '../university-extractor.interface';
import { ExtractedDgistLab } from './dgist.types';

@Injectable()
export class DgistLabExtractor
  implements UniversityExtractor<ExtractedDgistLab>
{
  readonly universityCode = 'DGIST' as const;

  async extract(html: string, sourceUrl: string): Promise<ExtractedDgistLab[]> {
    const $ = load(html);
    const departmentName = inferDepartmentName($);
    const labContainers = findLabContainers($);

    return labContainers
      .map((container) => extractLabFromContainer($, container, sourceUrl, departmentName))
      .filter((lab): lab is ExtractedDgistLab => Boolean(lab));
  }
}

function findLabContainers($: CheerioAPI): Cheerio<AnyNode>[] {
  const dgistLaboratoryInfo = $('.laboratory_info')
    .toArray()
    .map((element) => $(element))
    .filter((element) => element.find('.title_box').length > 0)
    .filter((element) => element.find('.info_box, .field, .advisor').length > 0);

  if (dgistLaboratoryInfo.length > 0) {
    return dgistLaboratoryInfo;
  }

  const candidates = $('.item')
    .toArray()
    .map((element) => $(element))
    .filter((element) => element.find('.title_box').length > 0)
    .filter((element) => element.find('.info_box, .field, .advisor').length > 0);

  if (candidates.length > 0) {
    return candidates;
  }

  return $('[class*="lab"], [class*="Lab"]')
    .toArray()
    .map((element) => $(element))
    .filter((element) => element.find('.title_box').length > 0)
    .filter((element) => element.text().includes('연구분야'));
}

function extractLabFromContainer(
  $: CheerioAPI,
  container: Cheerio<AnyNode>,
  sourceUrl: string,
  departmentName?: string,
): ExtractedDgistLab | undefined {
  const labNameKo = cleanText(
    container.find('.title_box strong, .title_box h3, .title_box h4').first().text(),
  );
  const labNameEn = cleanText(container.find('.title_box p').first().text());
  const researchTopics = extractListItems($, container, '.field', '연구분야');
  const professorName = extractProfessorName($, container);
  const labUrl = extractLabUrl($, container, sourceUrl);

  if (!labNameKo && !labNameEn && researchTopics.length === 0) {
    return undefined;
  }

  return {
    universityCode: 'DGIST',
    departmentName,
    labNameKo,
    labNameEn,
    professorName,
    researchTopics,
    labUrl,
    sourceUrl,
    extractedAt: new Date(),
  };
}

function extractListItems(
  $: CheerioAPI,
  container: Cheerio<AnyNode>,
  sectionSelector: string,
  fallbackTitle: string,
): string[] {
  const directItems = container
    .find(`${sectionSelector} li`)
    .toArray()
    .map((element) => cleanText($(element).text()))
    .filter(isPresent);

  if (directItems.length > 0) {
    return unique(directItems);
  }

  const title = container
    .find('.title, strong, h3, h4')
    .toArray()
    .map((element) => $(element))
    .find((element) => cleanText(element.text()) === fallbackTitle);

  if (!title) {
    return [];
  }

  return unique(
    title
      .parent()
      .find('li')
      .toArray()
      .map((element) => cleanText($(element).text()))
      .filter(isPresent),
  );
}

function extractProfessorName(
  $: CheerioAPI,
  container: Cheerio<AnyNode>,
): string | undefined {
  const advisorItems = extractListItems($, container, '.advisor', '지도교수');
  const professorLine =
    advisorItems.find((item) => /^성명\s*[:：]/.test(item)) ?? advisorItems[0];

  if (!professorLine) {
    return undefined;
  }

  const withoutLabel = professorLine.replace(/^성명\s*[:：]\s*/, '');
  const withoutDetails = withoutLabel.split(/\s+(최종학위|전화|메일)\s*[:：]/)[0];
  const withoutTitle = withoutDetails.replace(
    /\s*(교수|조교수|부교수|석좌교수|전공책임교수)\s*$/u,
    '',
  );

  return cleanText(withoutTitle) || undefined;
}

function extractLabUrl(
  $: CheerioAPI,
  container: Cheerio<AnyNode>,
  sourceUrl: string,
): string | undefined {
  const homepageLink = container
    .find('a[href]')
    .toArray()
    .map((element) => $(element))
    .find((element) => {
      const text = cleanText(element.text()) ?? '';
      const href = element.attr('href') ?? '';
      return text.includes('홈페이지') || /^https?:\/\//i.test(href);
    });

  const href = homepageLink?.attr('href');
  if (!href || /^javascript:/i.test(href)) {
    return undefined;
  }

  try {
    return new URL(href, sourceUrl).toString();
  } catch {
    return undefined;
  }
}

function inferDepartmentName($: CheerioAPI): string | undefined {
  const bodyText = cleanText($('body').text()) ?? '';
  if (bodyText.includes('인공지능전공') || bodyText.includes('AI 학과')) {
    return '인공지능전공';
  }

  return undefined;
}

function cleanText(value?: string): string | undefined {
  const normalized = value?.replace(/\s+/g, ' ').trim();
  return normalized || undefined;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function isPresent(value: string | undefined): value is string {
  return Boolean(value);
}
