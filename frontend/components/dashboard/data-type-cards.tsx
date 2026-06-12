import {
  AlertTriangle,
  BookOpen,
  Database,
  FileText,
  FlaskConical,
  Workflow,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { DataTypeCount } from '@/lib/dashboard-data';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface DataTypeCardsProps {
  items: DataTypeCount[];
}

const iconByKey = {
  runs: Workflow,
  pages: FileText,
  labs: FlaskConical,
  publications: BookOpen,
  manualReviews: AlertTriangle,
  analysisJobs: Database,
};

const accentClassName = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  zinc: 'bg-zinc-100 text-zinc-700 ring-zinc-200',
};

export function DataTypeCards({ items }: DataTypeCardsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {items.map((item) => {
        const Icon = iconByKey[item.key as keyof typeof iconByKey] ?? Database;

        return (
          <Card key={item.key}>
            <CardContent className="flex items-center gap-3 p-4">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-md ring-1',
                  accentClassName[item.accent],
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm text-muted-foreground">
                  {item.label}
                </p>
                <p className="text-2xl font-semibold tabular-nums">
                  {formatNumber(item.count)}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
