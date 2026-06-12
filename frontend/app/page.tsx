import { AlertCircle, CheckCircle2, Clock3, Database } from 'lucide-react';
import { ActionWorkbench } from '@/components/dashboard/action-workbench';
import { BarList } from '@/components/dashboard/bar-list';
import { DataTables } from '@/components/dashboard/data-tables';
import { DataTypeCards } from '@/components/dashboard/data-type-cards';
import { RunTimeline } from '@/components/dashboard/run-timeline';
import { StatusBadge } from '@/components/dashboard/status-badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { getDashboardData } from '@/lib/dashboard-data';
import { formatDateTime, formatNumber } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  try {
    const data = await getDashboardData();
    const latestRun = data.latestRun;

    return (
      <main className="min-h-screen bg-background">
        <div className="container grid gap-5 py-6">
          <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-medium text-primary">motivIST</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-normal md:text-3xl">
                크롤링 데이터 대시보드
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>PostgreSQL motivIST</span>
              <span aria-hidden="true">/</span>
              <span>{formatDateTime(data.checkedAt)}</span>
            </div>
          </header>

          <DataTypeCards items={data.dataTypeCounts} />

          <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            <Card>
              <CardHeader>
                <CardTitle>데이터 저장 분포</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  items={data.dataTypeCounts.map((item) => ({
                    label: item.label,
                    count: item.count,
                  }))}
                  emptyLabel="집계할 데이터가 없습니다"
                  accent="teal"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>최신 실행</CardTitle>
              </CardHeader>
              <CardContent>
                {latestRun ? (
                  <div className="grid gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm text-muted-foreground">
                          {latestRun.universityCode}
                        </div>
                        <div className="font-medium">
                          {formatDateTime(latestRun.startedAt)}
                        </div>
                      </div>
                      <StatusBadge value={latestRun.crawlStatus} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <LatestRunMetric
                        label="페이지"
                        value={latestRun.totalFetchedPages}
                      />
                      <LatestRunMetric
                        label="연구실"
                        value={latestRun.totalExtractedLabs}
                      />
                      <LatestRunMetric
                        label="논문/출판"
                        value={latestRun.totalExtractedPublications}
                      />
                      <LatestRunMetric
                        label="후속 처리"
                        value={
                          latestRun.totalManualReviewItems +
                          latestRun.totalAnalysisJobs
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <EmptyPanel label="실행 기록이 없습니다" />
                )}
              </CardContent>
            </Card>
          </div>

          <ActionWorkbench
            manualReviews={data.recentManualReviews}
            analysisJobs={data.recentAnalysisJobs}
          />

          <div className="grid gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>원문 페이지 분류</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  items={data.pagesByCategory}
                  emptyLabel="원문 페이지가 없습니다"
                  accent="indigo"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>연구분야 상위 항목</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  items={data.topicCounts}
                  emptyLabel="연구분야 데이터가 없습니다"
                  accent="emerald"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>논문/출판 연도</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  items={data.publicationsByYear}
                  emptyLabel="논문/출판 데이터가 없습니다"
                  accent="amber"
                />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
            <RunTimeline runs={data.runTimeline} />
            <Card>
              <CardHeader>
                <CardTitle>수집 정책 상태</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3">
                  {data.policyCounts.length === 0 ? (
                    <EmptyPanel label="정책 집계가 없습니다" />
                  ) : (
                    data.policyCounts.map((policy) => (
                      <div
                        key={`${policy.collectionAutomation}-${policy.analysisRequirement}-${policy.humanReviewStatus}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                      >
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge value={policy.collectionAutomation} />
                          <StatusBadge value={policy.analysisRequirement} />
                          <StatusBadge value={policy.humanReviewStatus} />
                        </div>
                        <div className="font-medium tabular-nums">
                          {formatNumber(policy.count)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>후속 처리 큐 분포</CardTitle>
            </CardHeader>
            <CardContent>
              <BarList
                items={data.queueCounts}
                emptyLabel="후속 처리 큐가 없습니다"
                accent="rose"
              />
            </CardContent>
          </Card>

          <DataTables
            labs={data.recentLabs}
            publications={data.recentPublications}
            manualReviews={data.recentManualReviews}
            analysisJobs={data.recentAnalysisJobs}
          />
        </div>
      </main>
    );
  } catch (error) {
    return <DashboardError error={error} />;
  }
}

function LatestRunMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border bg-muted/40 p-3">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">
        {formatNumber(value)}
      </div>
    </div>
  );
}

function EmptyPanel({ label }: { label: string }) {
  return (
    <div className="flex h-28 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
      {label}
    </div>
  );
}

function DashboardError({ error }: { error: unknown }) {
  const message =
    error instanceof Error
      ? error.message
      : '대시보드 데이터를 불러오지 못했습니다.';

  return (
    <main className="min-h-screen bg-background">
      <div className="container flex min-h-screen items-center justify-center py-8">
        <Card className="w-full max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              데이터 연결 실패
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="rounded-md border bg-muted/50 p-4 text-sm text-muted-foreground">
              {message}
            </div>
            <div className="grid gap-2 text-sm">
              <div className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-amber-600" />
                <span>PostgreSQL 연결값과 schema 적용 상태를 확인해야 합니다.</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>기본 DB는 motivIST / postgres / postgres 입니다.</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
