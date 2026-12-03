'use client';

import { cn } from '@/lib/utils';

/**
 * @param {{ open: boolean, label: string, onClick: () => void }} props
 */
export function SectionToggle({ open, label, onClick }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink hover:bg-accent"
    >
      <svg
        viewBox="0 0 20 20"
        className={cn('h-4 w-4 transition-transform', open && 'rotate-90')}
        aria-hidden="true"
      >
        <path
          d="M7 5l6 5-6 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
