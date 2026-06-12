import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/dashboard/status-badge';
import type { CrawlRunSummary } from '@/lib/dashboard-data';
import { formatNumber, formatShortDate } from '@/lib/format';

interface RunTimelineProps {
  runs: CrawlRunSummary[];
}

export function RunTimeline({ runs }: RunTimelineProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>크롤 실행 흐름</CardTitle>
      </CardHeader>
      <CardContent>
        {runs.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
            저장된 실행 기록이 없습니다
          </div>
        ) : (
          <div className="space-y-4">
            {runs.map((run) => (
              <div key={run.id} className="grid gap-2 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{run.universityCode}</span>
                    <StatusBadge value={run.crawlStatus} />
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatShortDate(run.startedAt)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-sm md:grid-cols-6">
                  <Metric label="소스" value={run.totalSources} />
                  <Metric label="페이지" value={run.totalFetchedPages} />
                  <Metric label="연구실" value={run.totalExtractedLabs} />
                  <Metric
                    label="논문"
                    value={run.totalExtractedPublications}
                  />
                  <Metric label="확인" value={run.totalManualReviewItems} />
                  <Metric label="LLM" value={run.totalAnalysisJobs} />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-muted/60 px-2 py-1.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium tabular-nums">{formatNumber(value)}</div>
    </div>
  );
}
