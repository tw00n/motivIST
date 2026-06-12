import * as React from 'react';
import { cn } from '@/lib/utils';

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  indicatorClassName?: string;
}

function Progress({
  value,
  className,
  indicatorClassName,
  ...props
}: ProgressProps) {
  const boundedValue = Math.min(Math.max(value, 0), 100);

  return (
    <div
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-muted', className)}
      {...props}
    >
      <div
        className={cn('h-full rounded-full bg-primary transition-all', indicatorClassName)}
        style={{ width: `${boundedValue}%` }}
      />
    </div>
  );
}

export { Progress };
