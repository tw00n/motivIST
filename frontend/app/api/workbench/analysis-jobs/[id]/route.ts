import { NextResponse } from 'next/server';
import {
  deleteAnalysisJob,
  updateAnalysisJob,
  WorkbenchValidationError,
  type AnalysisJobInput,
} from '@/lib/workbench-data';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as AnalysisJobInput;
    const item = await updateAnalysisJob(id, body);
    return NextResponse.json({ item });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await deleteAnalysisJob(id);
    return NextResponse.json({ ok: true });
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
