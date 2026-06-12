import { ExternalLink } from 'lucide-react';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  AnalysisJobRow,
  LabRow,
  ManualReviewRow,
  PublicationRow,
} from '@/lib/dashboard-data';
import { formatDateTime, truncateMiddle } from '@/lib/format';

interface DataTablesProps {
  labs: LabRow[];
  publications: PublicationRow[];
  manualReviews: ManualReviewRow[];
  analysisJobs: AnalysisJobRow[];
}

export function DataTables({
  labs,
  publications,
  manualReviews,
  analysisJobs,
}: DataTablesProps) {
  return (
    <div className="grid gap-4">
      <LabTable labs={labs} />
      <PublicationTable publications={publications} />
      <QueueTables
        manualReviews={manualReviews}
        analysisJobs={analysisJobs}
      />
    </div>
  );
}

function LabTable({ labs }: { labs: LabRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>최근 연구실 데이터</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>연구실</TableHead>
                <TableHead>교수</TableHead>
                <TableHead>연구분야</TableHead>
                <TableHead>최근 확인</TableHead>
                <TableHead className="w-16 text-right">출처</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {labs.length === 0 ? (
                <EmptyRow colSpan={5} label="연구실 데이터가 없습니다" />
              ) : (
                labs.map((lab) => (
                  <TableRow key={lab.id}>
                    <TableCell className="max-w-[260px] sm:min-w-[220px]">
                      <div className="font-medium">
                        {lab.labNameKo ?? lab.labNameEn ?? '-'}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {lab.labNameEn}
                      </div>
                    </TableCell>
                    <TableCell>{lab.professorName ?? '-'}</TableCell>
                    <TableCell className="max-w-[420px]">
                      <TopicBadges topics={lab.researchTopics} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(lab.lastSeenAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <SourceButton href={lab.labUrl ?? lab.sourceUrl} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <MobileList empty={labs.length === 0} emptyLabel="연구실 데이터가 없습니다">
          {labs.map((lab) => (
            <div key={lab.id} className="grid gap-2 rounded-md border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {lab.labNameKo ?? lab.labNameEn ?? '-'}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {lab.professorName ?? '-'}
                  </div>
                </div>
                <SourceButton href={lab.labUrl ?? lab.sourceUrl} />
              </div>
              <TopicBadges topics={lab.researchTopics} />
              <div className="text-xs text-muted-foreground">
                최근 확인 {formatDateTime(lab.lastSeenAt)}
              </div>
            </div>
          ))}
        </MobileList>
      </CardContent>
    </Card>
  );
}

function PublicationTable({
  publications,
}: {
  publications: PublicationRow[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>최근 논문/출판 정보</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>제목</TableHead>
                <TableHead>연도</TableHead>
                <TableHead>교수</TableHead>
                <TableHead>상태</TableHead>
                <TableHead>최근 확인</TableHead>
                <TableHead className="w-16 text-right">출처</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {publications.length === 0 ? (
                <EmptyRow colSpan={6} label="논문/출판 정보가 없습니다" />
              ) : (
                publications.map((publication) => (
                  <TableRow key={publication.id}>
                    <TableCell className="max-w-[360px] sm:min-w-[320px]">
                      <div className="font-medium">{publication.title}</div>
                      <div className="text-sm text-muted-foreground">
                        {publication.venue ?? publication.doi ?? '-'}
                      </div>
                    </TableCell>
                    <TableCell>{publication.year ?? '-'}</TableCell>
                    <TableCell>{publication.relatedProfessorName ?? '-'}</TableCell>
                    <TableCell>
                      <StatusGroup
                        values={[
                          publication.analysisRequirement,
                          publication.humanReviewStatus,
                        ]}
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(publication.lastSeenAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <SourceButton
                        href={publication.publicationUrl ?? publication.sourceUrl}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <MobileList
          empty={publications.length === 0}
          emptyLabel="논문/출판 정보가 없습니다"
        >
          {publications.map((publication) => (
            <div key={publication.id} className="grid gap-2 rounded-md border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="break-words font-medium">
                    {publication.title}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {publication.venue ?? publication.doi ?? '-'}
                  </div>
                </div>
                <SourceButton
                  href={publication.publicationUrl ?? publication.sourceUrl}
                />
              </div>
              <div className="text-sm text-muted-foreground">
                {publication.year ?? '-'} / {publication.relatedProfessorName ?? '-'}
              </div>
              <StatusGroup
                values={[
                  publication.analysisRequirement,
                  publication.humanReviewStatus,
                ]}
              />
              <div className="text-xs text-muted-foreground">
                최근 확인 {formatDateTime(publication.lastSeenAt)}
              </div>
            </div>
          ))}
        </MobileList>
      </CardContent>
    </Card>
  );
}

function QueueTables({
  manualReviews,
  analysisJobs,
}: {
  manualReviews: ManualReviewRow[];
  analysisJobs: AnalysisJobRow[];
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>사람 확인 큐</CardTitle>
        </CardHeader>
        <CardContent>
          <QueueTable
            rows={manualReviews.map((item) => ({
              id: item.id,
              sourceCategory: item.sourceCategory,
              status: item.humanReviewStatus,
              reason: item.reviewNotes ?? item.reason,
              sourceUrl: item.sourceUrl,
              createdAt: item.updatedAt,
            }))}
            emptyLabel="확인 대기 항목이 없습니다"
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>LLM 분석 큐</CardTitle>
        </CardHeader>
        <CardContent>
          <QueueTable
            rows={analysisJobs.map((item) => ({
              id: item.id,
              sourceCategory: item.sourceCategory,
              status: item.analysisStatus,
              reason: item.analysisNotes ?? item.reason,
              sourceUrl: item.sourceUrl,
              createdAt: item.updatedAt,
            }))}
            emptyLabel="분석 대기 항목이 없습니다"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function QueueTable({
  rows,
  emptyLabel,
}: {
  rows: {
    id: string;
    sourceCategory: string;
    status: string;
    reason: string;
    sourceUrl: string;
    createdAt: string;
  }[];
  emptyLabel: string;
}) {
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>분류</TableHead>
              <TableHead>상태</TableHead>
              <TableHead>사유/메모</TableHead>
              <TableHead className="w-16 text-right">출처</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <EmptyRow colSpan={4} label={emptyLabel} />
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.sourceCategory}</TableCell>
                  <TableCell>
                    <StatusBadge value={row.status} />
                  </TableCell>
                  <TableCell className="max-w-[320px] text-muted-foreground">
                    <div>{row.reason}</div>
                    <div className="text-xs">{formatDateTime(row.createdAt)}</div>
                  </TableCell>
                  <TableCell className="text-right">
                    <SourceButton href={row.sourceUrl} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <MobileList empty={rows.length === 0} emptyLabel={emptyLabel}>
        {rows.map((row) => (
          <div key={row.id} className="grid gap-2 rounded-md border p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium">{row.sourceCategory}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDateTime(row.createdAt)}
                </div>
              </div>
              <SourceButton href={row.sourceUrl} />
            </div>
            <StatusBadge value={row.status} />
            <div className="break-words text-sm text-muted-foreground">
              {row.reason}
            </div>
          </div>
        ))}
      </MobileList>
    </>
  );
}

function TopicBadges({ topics }: { topics: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {topics.slice(0, 4).map((topic) => (
        <Badge key={topic} variant="secondary">
          {topic}
        </Badge>
      ))}
    </div>
  );
}

function StatusGroup({ values }: { values: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <StatusBadge key={value} value={value} />
      ))}
    </div>
  );
}

function MobileList({
  children,
  empty,
  emptyLabel,
}: {
  children: React.ReactNode;
  empty: boolean;
  emptyLabel: string;
}) {
  return (
    <div className="grid gap-3 md:hidden">
      {empty ? (
        <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
          {emptyLabel}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <TableRow>
      <TableCell
        colSpan={colSpan}
        className="h-24 text-center text-muted-foreground"
      >
        {label}
      </TableCell>
    </TableRow>
  );
}

function SourceButton({ href }: { href?: string }) {
  if (!href) {
    return <span className="text-muted-foreground">-</span>;
  }

  return (
    <Button asChild variant="ghost" size="icon" title={truncateMiddle(href, 80)}>
      <a href={href} target="_blank" rel="noreferrer">
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">출처 열기</span>
      </a>
    </Button>
  );
}
