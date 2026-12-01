import * as React from 'react';
import { cn } from '@/lib/utils';

/** @param {React.LabelHTMLAttributes<HTMLLabelElement>} props */
function Label({ className, ...props }) {
  return <label className={cn('text-sm font-medium text-ink', className)} {...props} />;
}

export { Label };
