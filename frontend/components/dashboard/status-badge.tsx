import { Badge } from '@/components/ui/badge';

interface StatusBadgeProps {
  value?: string;
}

export function StatusBadge({ value }: StatusBadgeProps) {
  const normalized = value ?? 'UNKNOWN';

  if (['COMPLETED', 'PARSED', 'STRUCTURED_PARSE', 'NOT_REQUIRED'].includes(normalized)) {
    return <Badge variant="success">{normalized}</Badge>;
  }

  if (['PENDING', 'LLM_REQUIRED', 'HYBRID_CRAWL'].includes(normalized)) {
    return <Badge variant="warning">{normalized}</Badge>;
  }

  if (['FAILED', 'BLOCKED', 'REJECTED'].includes(normalized)) {
    return <Badge variant="destructive">{normalized}</Badge>;
  }

  return <Badge variant="muted">{normalized}</Badge>;
}
