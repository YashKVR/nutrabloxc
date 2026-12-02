import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-card">
      <div className="h-1 bg-primary" />
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="grid leading-tight">
          <span className="font-serif text-xl text-primary">Nutrablox</span>
          <span className="text-xs tracking-[0.18em] text-muted uppercase">Consulting</span>
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-4">
          <Link href="/" className="text-sm font-medium text-ink">
            Clients
          </Link>
          <form action="/api/logout" method="post">
            <Button type="submit" variant="outline" size="sm">
              Log out
            </Button>
          </form>
        </nav>
      </div>
    </header>
  );
}
