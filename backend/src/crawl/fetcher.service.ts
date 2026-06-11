import { Injectable } from '@nestjs/common';
import { load } from 'cheerio';
import { createHash } from 'node:crypto';
import { Agent, fetch as undiciFetch } from 'undici';
import { CrawlFetchOptions, FetchedPage } from './types/crawl.types';

export type FetcherOptions = CrawlFetchOptions;

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 750;
const DEFAULT_USER_AGENT =
  'motivIST-crawler/0.1 (+https://github.com/motivist; contact: webmaster@example.com)';

@Injectable()
export class FetcherService {
  async fetch(url: string, options: FetcherOptions = {}): Promise<FetchedPage> {
    const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await this.fetchOnce(url, options);
      } catch (error) {
        lastError = error;

        if (attempt >= maxRetries) {
          break;
        }

        await delay((options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS) * (attempt + 1));
      }
    }

    throw lastError;
  }

  private async fetchOnce(
    url: string,
    options: FetcherOptions = {},
  ): Promise<FetchedPage> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    const controller = new AbortController();
    const dispatcher = options.allowInsecureTls
      ? new Agent({ connect: { rejectUnauthorized: false } })
      : undefined;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const headers = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent': userAgent,
    };

    try {
      const response = dispatcher
        ? await undiciFetch(url, {
            headers,
            dispatcher,
            signal: controller.signal,
          } as Parameters<typeof undiciFetch>[1])
        : await fetch(url, {
            headers,
            signal: controller.signal,
          });

      const html = await response.text();
      const $ = load(html);
      const title = normalizeWhitespace($('title').first().text()) || undefined;
      const textContent = normalizeWhitespace($('body').text());

      return {
        url,
        finalUrl: response.url,
        title,
        html,
        textContent,
        statusCode: response.status,
        contentType: response.headers.get('content-type') ?? undefined,
        checksum: createHash('sha256').update(html).digest('hex'),
        fetchedAt: new Date(),
      };
    } finally {
      clearTimeout(timeout);
      await dispatcher?.close();
    }
  }
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
