import { randomUUID } from 'node:crypto';
import { getPool } from '@/lib/postgres';
import {
  mapAnalysisJob,
  mapManualReview,
  type AnalysisJobRow,
  type JsonObject,
  type ManualReviewRow,
} from '@/lib/dashboard-data';

export const COLLECTION_AUTOMATION_VALUES = [
  'AUTO_CRAWL',
  'HYBRID_CRAWL',
  'MANUAL_REVIEW',
  'BLOCKED',
] as const;

export const ANALYSIS_REQUIREMENT_VALUES = [
  'NONE',
  'STRUCTURED_PARSE',
  'LLM_REQUIRED',
  'HUMAN_REVIEW_REQUIRED',
] as const;

export const HUMAN_REVIEW_STATUS_VALUES = [
  'PENDING',
  'IN_REVIEW',
  'RESOLVED',
  'REJECTED',
] as const;

export const ANALYSIS_STATUS_VALUES = [
  'PENDING',
  'COMPLETED',
  'FAILED',
] as const;

export type CollectionAutomation = (typeof COLLECTION_AUTOMATION_VALUES)[number];
export type AnalysisRequirement = (typeof ANALYSIS_REQUIREMENT_VALUES)[number];
export type HumanReviewStatus = (typeof HUMAN_REVIEW_STATUS_VALUES)[number];
export type AnalysisStatus = (typeof ANALYSIS_STATUS_VALUES)[number];

export class WorkbenchValidationError extends Error {
  readonly status = 400;
}

export interface ManualReviewInput {
  universityCode?: string;
  sourceUrl?: string;
  sourceCategory?: string;
  collectionAutomation?: string;
  analysisRequirement?: string;
  humanReviewStatus?: string;
  reason?: string;
  reviewNotes?: string;
}

export interface AnalysisJobInput {
  universityCode?: string;
  sourceUrl?: string;
  sourceCategory?: string;
  analysisRequirement?: string;
  analysisStatus?: string;
  reason?: string;
  analysisNotes?: string;
  analysisResult?: unknown;
}

export async function listManualReviews(limit = 50): Promise<ManualReviewRow[]> {
  const result = await getPool().query<ManualReviewRowSql>(
    `
      select
        id,
        university_code,
        source_url,
        source_category,
        collection_automation,
        analysis_requirement,
        human_review_status,
        reason,
        review_notes,
        created_at,
        updated_at,
        resolved_at
      from manual_review_items
      order by
        case when human_review_status in ('PENDING', 'IN_REVIEW') then 0 else 1 end,
        updated_at desc,
        created_at desc
      limit $1
    `,
    [limit],
  );

  return result.rows.map(mapManualReview);
}

export async function createManualReview(
  input: ManualReviewInput,
): Promise<ManualReviewRow> {
  const status = enumValue(
    input.humanReviewStatus,
    HUMAN_REVIEW_STATUS_VALUES,
    'PENDING',
    'humanReviewStatus',
  );
  const result = await getPool().query<ManualReviewRowSql>(
    `
      insert into manual_review_items (
        id,
        university_code,
        source_url,
        source_category,
        collection_automation,
        analysis_requirement,
        human_review_status,
        reason,
        review_notes,
        created_at,
        updated_at,
        resolved_at
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9,
        now(),
        now(),
        case when $7 in ('RESOLVED', 'REJECTED') then now() else null end
      )
      returning
        id,
        university_code,
        source_url,
        source_category,
        collection_automation,
        analysis_requirement,
        human_review_status,
        reason,
        review_notes,
        created_at,
        updated_at,
        resolved_at
    `,
    [
      randomUUID(),
      optionalText(input.universityCode, 'DGIST'),
      requiredText(input.sourceUrl, 'sourceUrl'),
      optionalText(input.sourceCategory, 'UNKNOWN'),
      enumValue(
        input.collectionAutomation,
        COLLECTION_AUTOMATION_VALUES,
        'MANUAL_REVIEW',
        'collectionAutomation',
      ),
      enumValue(
        input.analysisRequirement,
        ANALYSIS_REQUIREMENT_VALUES,
        'HUMAN_REVIEW_REQUIRED',
        'analysisRequirement',
      ),
      status,
      requiredText(input.reason, 'reason'),
      optionalText(input.reviewNotes),
    ],
  );

  return mapManualReview(result.rows[0]);
}

export async function updateManualReview(
  id: string,
  input: ManualReviewInput,
): Promise<ManualReviewRow> {
  const status =
    input.humanReviewStatus === undefined
      ? undefined
      : enumValue(
          input.humanReviewStatus,
          HUMAN_REVIEW_STATUS_VALUES,
          'PENDING',
          'humanReviewStatus',
        );
  const collectionAutomation =
    input.collectionAutomation === undefined
      ? undefined
      : enumValue(
          input.collectionAutomation,
          COLLECTION_AUTOMATION_VALUES,
          'MANUAL_REVIEW',
          'collectionAutomation',
        );
  const analysisRequirement =
    input.analysisRequirement === undefined
      ? undefined
      : enumValue(
          input.analysisRequirement,
          ANALYSIS_REQUIREMENT_VALUES,
          'HUMAN_REVIEW_REQUIRED',
          'analysisRequirement',
        );

  const result = await getPool().query<ManualReviewRowSql>(
    `
      update manual_review_items
      set
        university_code = coalesce($2, university_code),
        source_url = coalesce($3, source_url),
        source_category = coalesce($4, source_category),
        collection_automation = coalesce($5, collection_automation),
        analysis_requirement = coalesce($6, analysis_requirement),
        human_review_status = coalesce($7, human_review_status),
        reason = coalesce($8, reason),
        review_notes = coalesce($9, review_notes),
        updated_at = now(),
        resolved_at = case
          when coalesce($7, human_review_status) in ('RESOLVED', 'REJECTED')
            then coalesce(resolved_at, now())
          else null
        end
      where id = $1
      returning
        id,
        university_code,
        source_url,
        source_category,
        collection_automation,
        analysis_requirement,
        human_review_status,
        reason,
        review_notes,
        created_at,
        updated_at,
        resolved_at
    `,
    [
      id,
      optionalPatchText(input.universityCode),
      optionalPatchText(input.sourceUrl),
      optionalPatchText(input.sourceCategory),
      collectionAutomation,
      analysisRequirement,
      status,
      optionalPatchText(input.reason),
      optionalPatchText(input.reviewNotes),
    ],
  );

  if (!result.rows[0]) {
    throw new WorkbenchValidationError('Manual review item not found');
  }

  return mapManualReview(result.rows[0]);
}

export async function deleteManualReview(id: string): Promise<void> {
  await getPool().query('delete from manual_review_items where id = $1', [id]);
}

export async function listAnalysisJobs(limit = 50): Promise<AnalysisJobRow[]> {
  const result = await getPool().query<AnalysisJobRowSql>(
    `
      select
        id,
        university_code,
        source_url,
        source_category,
        analysis_requirement,
        analysis_status,
        reason,
        analysis_notes,
        analysis_result,
        created_at,
        updated_at,
        completed_at
      from analysis_jobs
      order by
        case when analysis_status = 'PENDING' then 0 else 1 end,
        updated_at desc,
        created_at desc
      limit $1
    `,
    [limit],
  );

  return result.rows.map(mapAnalysisJob);
}

export async function createAnalysisJob(
  input: AnalysisJobInput,
): Promise<AnalysisJobRow> {
  const status = enumValue(
    input.analysisStatus,
    ANALYSIS_STATUS_VALUES,
    'PENDING',
    'analysisStatus',
  );
  const result = await getPool().query<AnalysisJobRowSql>(
    `
      insert into analysis_jobs (
        id,
        university_code,
        source_url,
        source_category,
        analysis_requirement,
        analysis_status,
        reason,
        analysis_notes,
        analysis_result,
        created_at,
        updated_at,
        completed_at
      )
      values (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9::jsonb,
        now(),
        now(),
        case when $6 in ('COMPLETED', 'FAILED') then now() else null end
      )
      returning
        id,
        university_code,
        source_url,
        source_category,
        analysis_requirement,
        analysis_status,
        reason,
        analysis_notes,
        analysis_result,
        created_at,
        updated_at,
        completed_at
    `,
    [
      randomUUID(),
      optionalText(input.universityCode, 'DGIST'),
      requiredText(input.sourceUrl, 'sourceUrl'),
      optionalText(input.sourceCategory, 'PUBLICATION'),
      enumValue(
        input.analysisRequirement,
        ANALYSIS_REQUIREMENT_VALUES,
        'LLM_REQUIRED',
        'analysisRequirement',
      ),
      status,
      requiredText(input.reason, 'reason'),
      optionalText(input.analysisNotes),
      JSON.stringify(parseJsonObject(input.analysisResult, {})),
    ],
  );

  return mapAnalysisJob(result.rows[0]);
}

export async function updateAnalysisJob(
  id: string,
  input: AnalysisJobInput,
): Promise<AnalysisJobRow> {
  const status =
    input.analysisStatus === undefined
      ? undefined
      : enumValue(
          input.analysisStatus,
          ANALYSIS_STATUS_VALUES,
          'PENDING',
          'analysisStatus',
        );
  const analysisRequirement =
    input.analysisRequirement === undefined
      ? undefined
      : enumValue(
          input.analysisRequirement,
          ANALYSIS_REQUIREMENT_VALUES,
          'LLM_REQUIRED',
          'analysisRequirement',
        );
  const analysisResult =
    input.analysisResult === undefined
      ? undefined
      : JSON.stringify(parseJsonObject(input.analysisResult, {}));

  const result = await getPool().query<AnalysisJobRowSql>(
    `
      update analysis_jobs
      set
        university_code = coalesce($2, university_code),
        source_url = coalesce($3, source_url),
        source_category = coalesce($4, source_category),
        analysis_requirement = coalesce($5, analysis_requirement),
        analysis_status = coalesce($6, analysis_status),
        reason = coalesce($7, reason),
        analysis_notes = coalesce($8, analysis_notes),
        analysis_result = coalesce($9::jsonb, analysis_result),
        updated_at = now(),
        completed_at = case
          when coalesce($6, analysis_status) in ('COMPLETED', 'FAILED')
            then coalesce(completed_at, now())
          else null
        end
      where id = $1
      returning
        id,
        university_code,
        source_url,
        source_category,
        analysis_requirement,
        analysis_status,
        reason,
        analysis_notes,
        analysis_result,
        created_at,
        updated_at,
        completed_at
    `,
    [
      id,
      optionalPatchText(input.universityCode),
      optionalPatchText(input.sourceUrl),
      optionalPatchText(input.sourceCategory),
      analysisRequirement,
      status,
      optionalPatchText(input.reason),
      optionalPatchText(input.analysisNotes),
      analysisResult,
    ],
  );

  if (!result.rows[0]) {
    throw new WorkbenchValidationError('Analysis job not found');
  }

  return mapAnalysisJob(result.rows[0]);
}

export async function deleteAnalysisJob(id: string): Promise<void> {
  await getPool().query('delete from analysis_jobs where id = $1', [id]);
}

interface ManualReviewRowSql {
  id: string;
  university_code: string;
  source_url: string;
  source_category: string;
  collection_automation: string;
  analysis_requirement: string;
  human_review_status: string;
  reason: string;
  review_notes: string | null;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
}

interface AnalysisJobRowSql {
  id: string;
  university_code: string;
  source_url: string;
  source_category: string;
  analysis_requirement: string;
  analysis_status: string;
  reason: string;
  analysis_notes: string | null;
  analysis_result: JsonObject | null;
  created_at: Date;
  updated_at: Date;
  completed_at: Date | null;
}

function requiredText(value: unknown, field: string): string {
  const text = optionalText(value);
  if (!text) {
    throw new WorkbenchValidationError(`${field} is required`);
  }

  return text;
}

function optionalText(value: unknown, fallback?: string): string | null {
  if (value === undefined || value === null) {
    return fallback ?? null;
  }

  const text = String(value).trim();
  return text || fallback || null;
}

function optionalPatchText(value: unknown): string | null {
  if (value === undefined) {
    return null;
  }

  return optionalText(value);
}

function enumValue<T extends readonly string[]>(
  value: unknown,
  allowedValues: T,
  fallback: T[number],
  field: string,
): T[number] {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  const text = String(value).trim();
  if (!allowedValues.includes(text)) {
    throw new WorkbenchValidationError(
      `${field} must be one of: ${allowedValues.join(', ')}`,
    );
  }

  return text as T[number];
}

function parseJsonObject(value: unknown, fallback: JsonObject): JsonObject {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value === 'string') {
    try {
      return parseJsonObject(JSON.parse(value), fallback);
    } catch {
      throw new WorkbenchValidationError('analysisResult must be valid JSON');
    }
  }

  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as JsonObject;
  }

  throw new WorkbenchValidationError('analysisResult must be a JSON object');
}
