import Link from 'next/link';
import { ClientDirectory } from '@/components/client-directory';
import { Button } from '@/components/ui/button';
import { countLabel } from '@/lib/format';
import { listClients } from '@/lib/repository';
import { summarizeClients } from '@/lib/clients';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const clients = listClients();
  const summary = summarizeClients(clients);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-ink">Clients</h1>
          <p className="mt-2 text-sm text-muted">
            {countLabel(summary.clientCount, 'client', 'clients')}
            {' · '}
            {countLabel(summary.progressCount, 'progress note', 'progress notes')}
            {' · '}
            {countLabel(summary.reportCount, 'report', 'reports')}
          </p>
        </div>
        <Button asChild>
          <Link href="/clients/new">New client</Link>
        </Button>
      </div>
      <ClientDirectory clients={clients} />
    </div>
  );
}
