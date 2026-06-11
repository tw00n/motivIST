import { Injectable } from '@nestjs/common';
import { Agent, fetch as undiciFetch } from 'undici';
import { CrawlFetchOptions } from './types/crawl.types';

export interface RobotsDecision {
  allowed: boolean;
  robotsUrl: string;
  reason?: string;
}

const ROBOTS_TIMEOUT_MS = 5_000;
const DEFAULT_USER_AGENT = 'motivIST-crawler';

@Injectable()
export class RobotsService {
  private readonly cache = new Map<string, string | undefined>();

  async canFetch(
    targetUrl: string,
    userAgent = DEFAULT_USER_AGENT,
    options: Pick<CrawlFetchOptions, 'allowInsecureTls'> = {},
  ): Promise<RobotsDecision> {
    const url = new URL(targetUrl);
    const robotsUrl = `${url.origin}/robots.txt`;
    const robotsText = await this.fetchRobotsText(robotsUrl, userAgent, options);

    if (!robotsText) {
      return {
        allowed: true,
        robotsUrl,
        reason: 'robots.txt unavailable; allowing MVP crawl with polite defaults',
      };
    }

    const disallowRules = parseDisallowRules(robotsText, userAgent);
    const blockedRule = disallowRules.find(
      (rule) => rule !== '' && url.pathname.startsWith(rule),
    );

    return {
      allowed: !blockedRule,
      robotsUrl,
      reason: blockedRule
        ? `Blocked by robots.txt Disallow rule: ${blockedRule}`
        : 'Allowed by robots.txt',
    };
  }

  private async fetchRobotsText(
    robotsUrl: string,
    userAgent: string,
    options: Pick<CrawlFetchOptions, 'allowInsecureTls'>,
  ): Promise<string | undefined> {
    const cacheKey = `${robotsUrl}|${userAgent}|${
      options.allowInsecureTls ? 'insecure' : 'strict'
    }`;

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const controller = new AbortController();
    const dispatcher = options.allowInsecureTls
      ? new Agent({ connect: { rejectUnauthorized: false } })
      : undefined;
    const timeout = setTimeout(() => controller.abort(), ROBOTS_TIMEOUT_MS);
    const headers = { 'User-Agent': userAgent };

    try {
      const response = dispatcher
        ? await undiciFetch(robotsUrl, {
            headers,
            dispatcher,
            signal: controller.signal,
          } as Parameters<typeof undiciFetch>[1])
        : await fetch(robotsUrl, {
            headers,
            signal: controller.signal,
          });

      const text = response.ok ? await response.text() : undefined;
      this.cache.set(cacheKey, text);
      return text;
    } catch {
      this.cache.set(cacheKey, undefined);
      return undefined;
    } finally {
      clearTimeout(timeout);
      await dispatcher?.close();
    }
  }
}

function parseDisallowRules(robotsText: string, userAgent: string): string[] {
  const rules: string[] = [];
  let appliesToCurrentGroup = false;
  let hasSeenDirectiveInGroup = false;
  const normalizedUserAgent = userAgent.toLowerCase();

  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, '').trim();
    if (!line) {
      appliesToCurrentGroup = false;
      hasSeenDirectiveInGroup = false;
      continue;
    }

    const separatorIndex = line.indexOf(':');
    if (separatorIndex < 0) {
      continue;
    }

    const field = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();

    if (field === 'user-agent') {
      if (hasSeenDirectiveInGroup) {
        appliesToCurrentGroup = false;
        hasSeenDirectiveInGroup = false;
      }

      const normalizedValue = value.toLowerCase();
      appliesToCurrentGroup =
        normalizedValue === '*' || normalizedUserAgent.includes(normalizedValue);
      continue;
    }

    hasSeenDirectiveInGroup = true;

    if (appliesToCurrentGroup && field === 'disallow') {
      rules.push(value);
    }
  }

  return rules;
}
