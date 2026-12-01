import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-accent text-primary',
        alert: 'border-transparent bg-red-50 text-danger',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

/**
 * @param {React.HTMLAttributes<HTMLDivElement> & { variant?: 'default' | 'alert' }} props
 */
function Badge({ className, variant, ...props }) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
