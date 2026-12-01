import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

/**
 * @param {{
 *   label: string,
 *   name: string,
 *   error?: string,
 *   children: import('react').ReactNode,
 *   className?: string,
 * }} props
 */
export function Field({ label, name, error, children, className }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={name}>{label}</Label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
