import { NextResponse } from 'next/server';
import {
  createAnalysisJob,
  listAnalysisJobs,
  WorkbenchValidationError,
  type AnalysisJobInput,
} from '@/lib/workbench-data';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = Number.parseInt(url.searchParams.get('limit') ?? '50', 10);
    const items = await listAnalysisJobs(Number.isFinite(limit) ? limit : 50);
    return NextResponse.json({ items });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalysisJobInput;
    const item = await createAnalysisJob(body);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown) {
  const message =
    error instanceof Error ? error.message : 'Failed to process analysis job';
  const status = error instanceof WorkbenchValidationError ? error.status : 500;

  return NextResponse.json({ error: message }, { status });
}
