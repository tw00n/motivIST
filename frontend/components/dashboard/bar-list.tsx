import { Progress } from '@/components/ui/progress';
import { formatNumber } from '@/lib/format';

interface BarItem {
  label: string;
  count: number;
}

interface BarListProps {
  items: BarItem[];
  emptyLabel: string;
  accent?: 'teal' | 'indigo' | 'amber' | 'emerald' | 'rose' | 'zinc';
}

const accentClassName = {
  teal: 'bg-teal-600',
  indigo: 'bg-indigo-600',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-600',
  rose: 'bg-rose-500',
  zinc: 'bg-zinc-600',
};

export function BarList({ items, emptyLabel, accent = 'teal' }: BarListProps) {
  const max = Math.max(...items.map((item) => item.count), 0);

  if (items.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const value = max > 0 ? (item.count / max) * 100 : 0;

        return (
          <div key={item.label} className="grid gap-1.5">
            <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
              <span className="truncate font-medium">{item.label}</span>
              <span className="shrink-0 text-muted-foreground">
                {formatNumber(item.count)}
              </span>
            </div>
            <Progress
              value={value}
              indicatorClassName={accentClassName[accent]}
            />
          </div>
        );
      })}
    </div>
  );
}
