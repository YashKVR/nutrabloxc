import * as React from 'react';
import { cn } from '@/lib/utils';

/** @param {React.HTMLAttributes<HTMLDivElement>} props */
function Card({ className, ...props }) {
  return (
    <div
      className={cn('rounded-xl border border-line bg-card text-ink shadow-sm', className)}
      {...props}
    />
  );
}

/** @param {React.HTMLAttributes<HTMLDivElement>} props */
function CardHeader({ className, ...props }) {
  return <div className={cn('grid gap-1 px-6 pt-6', className)} {...props} />;
}

/** @param {React.HTMLAttributes<HTMLHeadingElement>} props */
function CardTitle({ className, ...props }) {
  return <h2 className={cn('font-serif text-2xl text-ink', className)} {...props} />;
}

/** @param {React.HTMLAttributes<HTMLDivElement>} props */
function CardContent({ className, ...props }) {
  return <div className={cn('grid gap-4 px-6 py-6', className)} {...props} />;
}

export { Card, CardHeader, CardTitle, CardContent };
