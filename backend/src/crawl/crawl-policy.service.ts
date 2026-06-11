import { Injectable } from '@nestjs/common';
import {
  AnalysisRequirement,
  CollectionAutomation,
  CrawlPolicy,
  CrawlSource,
  HumanReviewStatus,
  SourceCategory,
} from './types/crawl.types';

@Injectable()
export class CrawlPolicyService {
  resolveSourcePolicy(source: CrawlSource): Required<CrawlPolicy> {
    const defaultPolicy = getDefaultPolicy(source.sourceCategory);
    const collectionAutomation =
      source.crawlPolicy?.collectionAutomation ??
      defaultPolicy.collectionAutomation;
    const analysisRequirement =
      source.crawlPolicy?.analysisRequirement ??
      defaultPolicy.analysisRequirement;

    return {
      collectionAutomation,
      analysisRequirement,
      humanReviewStatus:
        source.crawlPolicy?.humanReviewStatus ??
        getDefaultHumanReviewStatus(collectionAutomation, analysisRequirement),
      reason:
        source.crawlPolicy?.reason ??
        defaultPolicy.reason ??
        'Default crawl policy for source category',
    };
  }

  canFetch(policy: CrawlPolicy): boolean {
    return (
      policy.collectionAutomation === 'AUTO_CRAWL' ||
      policy.collectionAutomation === 'HYBRID_CRAWL'
    );
  }

  needsManualReview(policy: CrawlPolicy): boolean {
    return (
      policy.humanReviewStatus === 'PENDING' ||
      policy.collectionAutomation === 'MANUAL_REVIEW' ||
      policy.collectionAutomation === 'BLOCKED' ||
      policy.analysisRequirement === 'HUMAN_REVIEW_REQUIRED'
    );
  }

  needsAnalysisJob(policy: CrawlPolicy): boolean {
    return policy.analysisRequirement === 'LLM_REQUIRED';
  }

  getSkipReason(policy: CrawlPolicy): string {
    if (policy.collectionAutomation === 'BLOCKED') {
      return policy.reason ?? 'Source is blocked and requires human decision';
    }

    return (
      policy.reason ??
      'Source is marked as manual-review-only and was not fetched automatically'
    );
  }
}

function getDefaultPolicy(
  sourceCategory: SourceCategory,
): Pick<CrawlPolicy, 'collectionAutomation' | 'analysisRequirement' | 'reason'> {
  switch (sourceCategory) {
    case 'LAB':
    case 'DEPARTMENT':
    case 'NOTICE':
      return {
        collectionAutomation: 'AUTO_CRAWL',
        analysisRequirement: 'STRUCTURED_PARSE',
        reason: 'Structured official page expected; rule-based extraction is enough',
      };
    case 'PUBLICATION':
    case 'RESEARCH':
    case 'INSTITUTE':
      return {
        collectionAutomation: 'HYBRID_CRAWL',
        analysisRequirement: 'LLM_REQUIRED',
        reason:
          'Research/publication pages often contain dense free text requiring LLM analysis after fetch',
      };
    case 'FACULTY':
    case 'PROFESSOR':
    case 'RESEARCHER':
      return {
        collectionAutomation: 'HYBRID_CRAWL',
        analysisRequirement: 'STRUCTURED_PARSE',
        reason:
          'People pages can be crawled, but identity and affiliation fields need later human spot-checks',
      };
    case 'UNKNOWN':
    default:
      return {
        collectionAutomation: 'MANUAL_REVIEW',
        analysisRequirement: 'HUMAN_REVIEW_REQUIRED',
        reason: 'Unknown source category must be reviewed before automated crawling',
      };
  }
}

function getDefaultHumanReviewStatus(
  collectionAutomation: CollectionAutomation,
  analysisRequirement: AnalysisRequirement,
): HumanReviewStatus {
  if (
    collectionAutomation === 'MANUAL_REVIEW' ||
    collectionAutomation === 'BLOCKED' ||
    collectionAutomation === 'HYBRID_CRAWL' ||
    analysisRequirement === 'HUMAN_REVIEW_REQUIRED'
  ) {
    return 'PENDING';
  }

  return 'NOT_REQUIRED';
}
