import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

vi.mock('next/link', async () => {
  const React = await import('react');
  return {
    default: ({ href, children, ...props }) =>
      React.createElement('a', { href: String(href), ...props }, children),
  };
});

vi.mock('next/navigation', () => ({
  useRouter: () => globalThis.__nav,
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

globalThis.__nav = {
  push: vi.fn(),
  refresh: vi.fn(),
};
