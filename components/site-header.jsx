import Link from 'next/link';

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-card">
      <div className="h-1 bg-primary" />
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="grid leading-tight">
          <span className="font-serif text-xl text-primary">Nutrablox</span>
          <span className="text-xs tracking-[0.18em] text-muted uppercase">Consulting</span>
        </Link>
        <nav aria-label="Primary">
          <Link href="/" className="text-sm font-medium text-ink">
            Clients
          </Link>
        </nav>
      </div>
    </header>
  );
}
