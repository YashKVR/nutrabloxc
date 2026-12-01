import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="grid gap-3">
      <h1 className="font-serif text-4xl text-ink">Client not found</h1>
      <p className="text-sm text-muted">This client is not in the workspace.</p>
      <Link href="/" className="text-sm text-primary">
        All clients
      </Link>
    </div>
  );
}
