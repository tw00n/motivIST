'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { AnalysisJobRow, ManualReviewRow } from '@/lib/dashboard-data';
import { formatDateTime, truncateMiddle } from '@/lib/format';

interface ActionWorkbenchProps {
  manualReviews: ManualReviewRow[];
  analysisJobs: AnalysisJobRow[];
}

interface ManualDraft {
  reviewNotes: string;
}

interface AnalysisDraft {
  analysisNotes: string;
  analysisResultText: string;
}

interface ManualCreateDraft {
  sourceUrl: string;
  instruction: string;
}

interface AnalysisCreateDraft {
  sourceUrl: string;
  instruction: string;
}

const emptyManualCreateDraft: ManualCreateDraft = {
  sourceUrl: '',
  instruction:
    '출판 영역은 자동 크롤링이 불완전합니다. 공식 페이지에서 제목, 저자, 연도, venue, DOI, publication URL을 확인해 아래 메모 형식으로 작성하세요.',
};

const emptyAnalysisCreateDraft: AnalysisCreateDraft = {
  sourceUrl: '',
  instruction:
    '공식 페이지 원문에서 논문/출판 정보를 읽고 analysisResult JSON에 title, authors, year, venue, doi, evidence를 작성하세요.',
};

const emptyAnalysisResult = {
  title: '',
  authors: [],
  year: null,
  venue: '',
  doi: '',
  publicationUrl: '',
  relatedProfessorName: '',
  evidence: '',
  uncertainty: '',
};

export function ActionWorkbench({
  manualReviews,
  analysisJobs,
}: ActionWorkbenchProps) {
  const [manualItems, setManualItems] = useState(manualReviews);
  const [analysisItems, setAnalysisItems] = useState(analysisJobs);
  const [manualDrafts, setManualDrafts] = useState(() =>
    Object.fromEntries(manualReviews.map((item) => [item.id, toManualDraft(item)])),
  );
  const [analysisDrafts, setAnalysisDrafts] = useState(() =>
    Object.fromEntries(analysisJobs.map((item) => [item.id, toAnalysisDraft(item)])),
  );
  const [newManual, setNewManual] = useState<ManualCreateDraft>(
    emptyManualCreateDraft,
  );
  const [newAnalysis, setNewAnalysis] = useState<AnalysisCreateDraft>(
    emptyAnalysisCreateDraft,
  );
  const [message, setMessage] = useState<string>();
  const [busyKey, setBusyKey] = useState<string>();

  const pendingManualCount = useMemo(
    () =>
      manualItems.filter((item) =>
        ['PENDING', 'IN_REVIEW'].includes(item.humanReviewStatus),
      ).length,
    [manualItems],
  );
  const pendingAnalysisCount = useMemo(
    () => analysisItems.filter((item) => item.analysisStatus === 'PENDING').length,
    [analysisItems],
  );

  async function refreshQueues() {
    setBusyKey('refresh');
    setMessage(undefined);

    try {
      const [manualResponse, analysisResponse] = await Promise.all([
        fetch('/api/workbench/manual-reviews?limit=50', { cache: 'no-store' }),
        fetch('/api/workbench/analysis-jobs?limit=50', { cache: 'no-store' }),
      ]);
      const manualPayload = await readJson<{ items: ManualReviewRow[] }>(
        manualResponse,
      );
      const analysisPayload = await readJson<{ items: AnalysisJobRow[] }>(
        analysisResponse,
      );

      setManualItems(manualPayload.items);
      setAnalysisItems(analysisPayload.items);
      setManualDrafts(
        Object.fromEntries(
          manualPayload.items.map((item) => [item.id, toManualDraft(item)]),
        ),
      );
      setAnalysisDrafts(
        Object.fromEntries(
          analysisPayload.items.map((item) => [item.id, toAnalysisDraft(item)]),
        ),
      );
      setMessage('작업 큐를 새로 불러왔습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function saveManual(
    id: string,
    nextStatus?: 'IN_REVIEW' | 'RESOLVED' | 'REJECTED',
  ) {
    const draft = manualDrafts[id];
    if (!draft) {
      return;
    }

    setBusyKey(`manual:${id}`);
    setMessage(undefined);

    try {
      const response = await fetch(`/api/workbench/manual-reviews/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          reviewNotes: draft.reviewNotes,
          humanReviewStatus: nextStatus ?? 'IN_REVIEW',
        }),
      });
      const payload = await readJson<{ item: ManualReviewRow }>(response);
      setManualItems((items) =>
        items.map((item) => (item.id === id ? payload.item : item)),
      );
      setManualDrafts((drafts) => ({
        ...drafts,
        [id]: toManualDraft(payload.item),
      }));
      setMessage('작성 내용을 저장했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function createManual() {
    setBusyKey('manual:create');
    setMessage(undefined);

    try {
      const response = await fetch('/api/workbench/manual-reviews', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sourceUrl: newManual.sourceUrl,
          sourceCategory: 'PUBLICATION',
          collectionAutomation: 'MANUAL_REVIEW',
          analysisRequirement: 'HUMAN_REVIEW_REQUIRED',
          humanReviewStatus: 'PENDING',
          reason: newManual.instruction,
          reviewNotes: '',
        }),
      });
      const payload = await readJson<{ item: ManualReviewRow }>(response);
      setManualItems((items) => [payload.item, ...items]);
      setManualDrafts((drafts) => ({
        ...drafts,
        [payload.item.id]: toManualDraft(payload.item),
      }));
      setNewManual(emptyManualCreateDraft);
      setMessage('사람 확인 작업 지시를 추가했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function deleteManual(id: string) {
    setBusyKey(`manual:${id}`);
    setMessage(undefined);

    try {
      const response = await fetch(`/api/workbench/manual-reviews/${id}`, {
        method: 'DELETE',
      });
      await readJson(response);
      setManualItems((items) => items.filter((item) => item.id !== id));
      setManualDrafts((drafts) => {
        const next = { ...drafts };
        delete next[id];
        return next;
      });
      setMessage('사람 확인 작업 지시를 삭제했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function saveAnalysis(
    id: string,
    nextStatus?: 'PENDING' | 'COMPLETED' | 'FAILED',
  ) {
    const draft = analysisDrafts[id];
    if (!draft) {
      return;
    }

    setBusyKey(`analysis:${id}`);
    setMessage(undefined);

    try {
      const response = await fetch(`/api/workbench/analysis-jobs/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          analysisNotes: draft.analysisNotes,
          analysisResult: draft.analysisResultText,
          analysisStatus: nextStatus ?? 'PENDING',
        }),
      });
      const payload = await readJson<{ item: AnalysisJobRow }>(response);
      setAnalysisItems((items) =>
        items.map((item) => (item.id === id ? payload.item : item)),
      );
      setAnalysisDrafts((drafts) => ({
        ...drafts,
        [id]: toAnalysisDraft(payload.item),
      }));
      setMessage('분석 작성 내용을 저장했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function createAnalysis() {
    setBusyKey('analysis:create');
    setMessage(undefined);

    try {
      const response = await fetch('/api/workbench/analysis-jobs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sourceUrl: newAnalysis.sourceUrl,
          sourceCategory: 'PUBLICATION',
          analysisRequirement: 'LLM_REQUIRED',
          analysisStatus: 'PENDING',
          reason: newAnalysis.instruction,
          analysisNotes: '',
          analysisResult: emptyAnalysisResult,
        }),
      });
      const payload = await readJson<{ item: AnalysisJobRow }>(response);
      setAnalysisItems((items) => [payload.item, ...items]);
      setAnalysisDrafts((drafts) => ({
        ...drafts,
        [payload.item.id]: toAnalysisDraft(payload.item),
      }));
      setNewAnalysis(emptyAnalysisCreateDraft);
      setMessage('LLM 분석 작업 지시를 추가했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  async function deleteAnalysis(id: string) {
    setBusyKey(`analysis:${id}`);
    setMessage(undefined);

    try {
      const response = await fetch(`/api/workbench/analysis-jobs/${id}`, {
        method: 'DELETE',
      });
      await readJson(response);
      setAnalysisItems((items) => items.filter((item) => item.id !== id));
      setAnalysisDrafts((drafts) => {
        const next = { ...drafts };
        delete next[id];
        return next;
      });
      setMessage('LLM 분석 작업 지시를 삭제했습니다.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyKey(undefined);
    }
  }

  return (
    <Card>
      <CardHeader className="gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            검토/분석 작업대
          </CardTitle>
          <CardDescription>
            시스템이 분류한 작업 지시를 보고, 사람이 확인하거나 LLM 분석한 결과만 작성합니다.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">사람 확인 {pendingManualCount}</Badge>
          <Badge variant="secondary">LLM 분석 {pendingAnalysisCount}</Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshQueues}
            disabled={busyKey === 'refresh'}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            새로고침
          </Button>
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        {message ? (
          <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            {message}
          </div>
        ) : null}

        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <section className="grid min-w-0 gap-3 rounded-md border bg-muted/20 p-4">
            <InstructionSectionHeader
              title="사람이 수행할 작업"
              description="자동 수집이 불완전한 영역을 공식 페이지에서 확인하고, 지시된 형식으로 내용을 작성합니다."
              status="HUMAN_REVIEW_REQUIRED"
            />
            <ManualCreateForm
              draft={newManual}
              busy={busyKey === 'manual:create'}
              onChange={setNewManual}
              onCreate={createManual}
            />
            <div className="grid gap-3">
              {manualItems.length === 0 ? (
                <EmptyWorkItem label="사람 확인 작업 지시가 없습니다." />
              ) : (
                manualItems.map((item) => (
                  <ManualReviewEditor
                    key={item.id}
                    item={item}
                    draft={manualDrafts[item.id] ?? toManualDraft(item)}
                    busy={busyKey === `manual:${item.id}`}
                    onChange={(draft) =>
                      setManualDrafts((drafts) => ({
                        ...drafts,
                        [item.id]: draft,
                      }))
                    }
                    onSave={() => saveManual(item.id)}
                    onComplete={() => saveManual(item.id, 'RESOLVED')}
                    onReject={() => saveManual(item.id, 'REJECTED')}
                    onDelete={() => deleteManual(item.id)}
                  />
                ))
              )}
            </div>
          </section>

          <section className="grid min-w-0 gap-3 rounded-md border bg-muted/20 p-4">
            <InstructionSectionHeader
              title="LLM으로 작성할 작업"
              description="자유 텍스트나 불완전한 출판 정보를 구조화하고, 사람이 확인한 결과를 JSON과 메모로 저장합니다."
              status="LLM_REQUIRED"
            />
            <AnalysisCreateForm
              draft={newAnalysis}
              busy={busyKey === 'analysis:create'}
              onChange={setNewAnalysis}
              onCreate={createAnalysis}
            />
            <div className="grid gap-3">
              {analysisItems.length === 0 ? (
                <EmptyWorkItem label="LLM 분석 작업 지시가 없습니다." />
              ) : (
                analysisItems.map((item) => (
                  <AnalysisJobEditor
                    key={item.id}
                    item={item}
                    draft={analysisDrafts[item.id] ?? toAnalysisDraft(item)}
                    busy={busyKey === `analysis:${item.id}`}
                    onChange={(draft) =>
                      setAnalysisDrafts((drafts) => ({
                        ...drafts,
                        [item.id]: draft,
                      }))
                    }
                    onSave={() => saveAnalysis(item.id)}
                    onComplete={() => saveAnalysis(item.id, 'COMPLETED')}
                    onFail={() => saveAnalysis(item.id, 'FAILED')}
                    onDelete={() => deleteAnalysis(item.id)}
                  />
                ))
              )}
            </div>
          </section>
        </div>
      </CardContent>
    </Card>
  );
}

function InstructionSectionHeader({
  title,
  description,
  status,
}: {
  title: string;
  description: string;
  status: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <StatusBadge value={status} />
    </div>
  );
}

function ManualCreateForm({
  draft,
  busy,
  onChange,
  onCreate,
}: {
  draft: ManualCreateDraft;
  busy: boolean;
  onChange: (draft: ManualCreateDraft) => void;
  onCreate: () => void;
}) {
  return (
    <div className="grid min-w-0 max-w-full gap-3 overflow-hidden rounded-md border bg-background p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
        사람 확인 작업 지시 추가
      </div>
      <Input
        value={draft.sourceUrl}
        onChange={(event) => onChange({ ...draft, sourceUrl: event.target.value })}
        placeholder="확인할 공식 홈페이지 URL"
      />
      <Textarea
        value={draft.instruction}
        onChange={(event) =>
          onChange({ ...draft, instruction: event.target.value })
        }
        placeholder="작업 지시"
      />
      <Button type="button" size="sm" onClick={onCreate} disabled={busy}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        작업 추가
      </Button>
    </div>
  );
}

function AnalysisCreateForm({
  draft,
  busy,
  onChange,
  onCreate,
}: {
  draft: AnalysisCreateDraft;
  busy: boolean;
  onChange: (draft: AnalysisCreateDraft) => void;
  onCreate: () => void;
}) {
  return (
    <div className="grid min-w-0 max-w-full gap-3 overflow-hidden rounded-md border bg-background p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <BrainCircuit className="h-4 w-4 text-primary" aria-hidden="true" />
        LLM 분석 작업 지시 추가
      </div>
      <Input
        value={draft.sourceUrl}
        onChange={(event) => onChange({ ...draft, sourceUrl: event.target.value })}
        placeholder="분석할 공식 홈페이지 URL"
      />
      <Textarea
        value={draft.instruction}
        onChange={(event) =>
          onChange({ ...draft, instruction: event.target.value })
        }
        placeholder="작업 지시"
      />
      <Button type="button" size="sm" onClick={onCreate} disabled={busy}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        작업 추가
      </Button>
    </div>
  );
}

function ManualReviewEditor({
  item,
  draft,
  busy,
  onChange,
  onSave,
  onComplete,
  onReject,
  onDelete,
}: {
  item: ManualReviewRow;
  draft: ManualDraft;
  busy: boolean;
  onChange: (draft: ManualDraft) => void;
  onSave: () => void;
  onComplete: () => void;
  onReject: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="grid min-w-0 max-w-full gap-3 overflow-hidden rounded-md border bg-background p-3">
      <WorkItemHeader
        title="공식 페이지 확인"
        url={item.sourceUrl}
        status={item.humanReviewStatus}
        timestamp={item.updatedAt}
      />
      <SystemClassification
        values={[
          item.sourceCategory,
          item.collectionAutomation,
          item.analysisRequirement,
        ]}
      />
      <InstructionBlock
        title="작업 지시"
        instruction={item.reason}
        steps={getManualInstructions(item)}
      />
      <Textarea
        value={draft.reviewNotes}
        onChange={(event) =>
          onChange({ ...draft, reviewNotes: event.target.value })
        }
        className="min-h-40"
        placeholder="확인 결과를 작성하세요. 예: 제목 / 저자 / 연도 / venue / DOI / URL / 공식 페이지 근거"
      />
      <ManualActions
        busy={busy}
        onSave={onSave}
        onComplete={onComplete}
        onReject={onReject}
        onDelete={onDelete}
      />
    </article>
  );
}

function AnalysisJobEditor({
  item,
  draft,
  busy,
  onChange,
  onSave,
  onComplete,
  onFail,
  onDelete,
}: {
  item: AnalysisJobRow;
  draft: AnalysisDraft;
  busy: boolean;
  onChange: (draft: AnalysisDraft) => void;
  onSave: () => void;
  onComplete: () => void;
  onFail: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="grid min-w-0 max-w-full gap-3 overflow-hidden rounded-md border bg-background p-3">
      <WorkItemHeader
        title="LLM 구조화 작성"
        url={item.sourceUrl}
        status={item.analysisStatus}
        timestamp={item.updatedAt}
      />
      <SystemClassification
        values={[item.sourceCategory, item.analysisRequirement]}
      />
      <InstructionBlock
        title="작업 지시"
        instruction={item.reason}
        steps={getAnalysisInstructions(item)}
      />
      <Textarea
        value={draft.analysisResultText}
        onChange={(event) =>
          onChange({ ...draft, analysisResultText: event.target.value })
        }
        className="min-h-52 font-mono text-xs"
        placeholder='{"title": "...", "authors": [], "evidence": "..."}'
      />
      <Textarea
        value={draft.analysisNotes}
        onChange={(event) =>
          onChange({ ...draft, analysisNotes: event.target.value })
        }
        placeholder="불확실한 필드, 사람이 다시 볼 근거, 원문에 없던 항목을 작성하세요."
      />
      <AnalysisActions
        busy={busy}
        onSave={onSave}
        onComplete={onComplete}
        onFail={onFail}
        onDelete={onDelete}
      />
    </article>
  );
}

function WorkItemHeader({
  title,
  url,
  status,
  timestamp,
}: {
  title: string;
  url: string;
  status: string;
  timestamp: string;
}) {
  return (
    <div className="flex min-w-0 max-w-full flex-col gap-2 overflow-hidden sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{title}</span>
          <StatusBadge value={status} />
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          마지막 갱신 {formatDateTime(timestamp)}
        </div>
        <a
          className="mt-1 inline-flex max-w-full items-center gap-1 text-xs text-primary hover:underline"
          href={url}
          target="_blank"
          rel="noreferrer"
          title={url}
        >
          <span className="truncate">{truncateMiddle(url, 80)}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

function SystemClassification({ values }: { values: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <StatusBadge key={value} value={value} />
      ))}
    </div>
  );
}

function InstructionBlock({
  title,
  instruction,
  steps,
}: {
  title: string;
  instruction: string;
  steps: string[];
}) {
  return (
    <div className="grid min-w-0 gap-3 rounded-md border border-dashed bg-muted/30 p-3">
      <div>
        <div className="text-sm font-medium">{title}</div>
        <p className="mt-1 break-words text-sm text-muted-foreground">
          {instruction}
        </p>
      </div>
      <ol className="grid gap-1.5 text-sm text-muted-foreground">
        {steps.map((step, index) => (
          <li key={step} className="flex min-w-0 gap-2">
            <span className="text-xs font-semibold text-primary">
              {index + 1}.
            </span>
            <span className="min-w-0 break-words">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ManualActions({
  busy,
  onSave,
  onComplete,
  onReject,
  onDelete,
}: {
  busy: boolean;
  onSave: () => void;
  onComplete: () => void;
  onReject: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex min-w-0 max-w-full flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDelete}
        disabled={busy}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        삭제
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onReject}
        disabled={busy}
      >
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        확인 불가
      </Button>
      <Button type="button" variant="secondary" size="sm" onClick={onSave} disabled={busy}>
        <Save className="h-4 w-4" aria-hidden="true" />
        작성 저장
      </Button>
      <Button type="button" size="sm" onClick={onComplete} disabled={busy}>
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        완료 저장
      </Button>
    </div>
  );
}

function AnalysisActions({
  busy,
  onSave,
  onComplete,
  onFail,
  onDelete,
}: {
  busy: boolean;
  onSave: () => void;
  onComplete: () => void;
  onFail: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex min-w-0 max-w-full flex-wrap justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDelete}
        disabled={busy}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        삭제
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onFail}
        disabled={busy}
      >
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        실패 저장
      </Button>
      <Button type="button" variant="secondary" size="sm" onClick={onSave} disabled={busy}>
        <Save className="h-4 w-4" aria-hidden="true" />
        작성 저장
      </Button>
      <Button type="button" size="sm" onClick={onComplete} disabled={busy}>
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        완료 저장
      </Button>
    </div>
  );
}

function EmptyWorkItem({ label }: { label: string }) {
  return (
    <div className="flex min-h-24 items-center justify-center rounded-md border border-dashed bg-background text-sm text-muted-foreground">
      {label}
    </div>
  );
}

function getManualInstructions(item: ManualReviewRow): string[] {
  if (item.sourceCategory.toUpperCase().includes('PUBLICATION')) {
    return [
      '출처 버튼으로 공식 페이지를 열고 논문/출판 영역을 찾습니다.',
      '자동 크롤링으로 빠진 제목, 저자, 연도, venue, DOI, publication URL을 확인합니다.',
      '아래 작성 칸에 확인한 값을 `제목 / 저자 / 연도 / venue / DOI / URL / 공식 근거` 순서로 적습니다.',
      '공식 페이지에 없는 항목은 `없음` 또는 `확인 불가`로 표시하고, 확인 불가 버튼으로 저장합니다.',
    ];
  }

  return [
    '출처 버튼으로 공식 페이지를 엽니다.',
    '페이지에서 지시된 정보가 실제로 있는지 확인합니다.',
    '확인한 값을 아래 작성 칸에 항목별로 정리합니다.',
    '공식 페이지에서 확인할 수 없는 내용은 확인 불가로 표시합니다.',
  ];
}

function getAnalysisInstructions(item: AnalysisJobRow): string[] {
  if (item.sourceCategory.toUpperCase().includes('PUBLICATION')) {
    return [
      '출처 페이지의 논문/출판 텍스트를 기준으로 JSON을 작성합니다.',
      '`title`, `authors`, `year`, `venue`, `doi`, `publicationUrl`, `relatedProfessorName`, `evidence`를 채웁니다.',
      '원문에 없거나 애매한 값은 빈 문자열이나 null로 두고 `uncertainty`에 설명합니다.',
      'JSON 작성 후 사람이 한 번 확인했으면 완료 저장합니다.',
    ];
  }

  return [
    '출처 페이지의 원문에서 구조화할 항목을 확인합니다.',
    'JSON에는 추출한 값과 공식 페이지 근거를 함께 적습니다.',
    '애매하거나 누락된 값은 `uncertainty` 또는 분석 메모에 적습니다.',
    '결과를 확인한 뒤 완료 저장합니다.',
  ];
}

function toManualDraft(item: ManualReviewRow): ManualDraft {
  return {
    reviewNotes: item.reviewNotes ?? '',
  };
}

function toAnalysisDraft(item: AnalysisJobRow): AnalysisDraft {
  return {
    analysisNotes: item.analysisNotes ?? '',
    analysisResultText: JSON.stringify(item.analysisResult ?? {}, null, 2),
  };
}

async function readJson<T = unknown>(response: Response): Promise<T> {
  const payload = (await response.json()) as T & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? '요청 처리에 실패했습니다.');
  }

  return payload;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '요청 처리에 실패했습니다.';
}
