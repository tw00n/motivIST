import { NextResponse } from 'next/server';
import {
  createManualReview,
  listManualReviews,
  WorkbenchValidationError,
  type ManualReviewInput,
} from '@/lib/workbench-data';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = Number.parseInt(url.searchParams.get('limit') ?? '50', 10);
    const items = await listManualReviews(Number.isFinite(limit) ? limit : 50);
    return NextResponse.json({ items });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ManualReviewInput;
    const item = await createManualReview(body);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown) {
  const message =
    error instanceof Error ? error.message : 'Failed to process manual review';
  const status = error instanceof WorkbenchValidationError ? error.status : 500;

  return NextResponse.json({ error: message }, { status });
}
