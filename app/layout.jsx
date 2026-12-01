import { SiteHeader } from '@/components/site-header';
import './globals.css';

export const metadata = {
  title: 'Nutrablox Consulting',
  description: 'Client records, progress, and reports for nutritionists.',
};

/** @param {{ children: import('react').ReactNode }} props */
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:bg-card focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="content" className="mx-auto grid max-w-5xl gap-6 px-4 py-8">
          <p className="text-sm text-muted">Shared workspace. This pilot has no sign-in.</p>
          {children}
        </main>
      </body>
    </html>
  );
}
