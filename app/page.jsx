import Link from 'next/link';
import { ClientDirectory } from '@/components/client-directory';
import { GoogleConnect } from '@/components/google-connect';
import { Button } from '@/components/ui/button';
import { googleConnected, usesGoogle } from '@/lib/google-config';
import { countLabel } from '@/lib/format';
import { listClients } from '@/lib/repository';
import { StorageError } from '@/lib/storage-error';
import { summarizeClients } from '@/lib/clients';

export const dynamic = 'force-dynamic';

/** @param {{ searchParams?: Promise<Record<string, string | string[] | undefined>> }} props */
export default async function HomePage({ searchParams }) {
  const query = searchParams ? await searchParams : {};
  const googleError = typeof query.googleError === 'string' ? query.googleError : '';
  if (usesGoogle() && !googleConnected()) return <GoogleConnect message={googleError} />;

  try {
    const clients = await listClients();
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
        {query.google === 'connected' ? (
          <p role="status" className="text-sm text-ink">
            Google Drive and the spreadsheet are connected.
          </p>
        ) : null}
        {googleError ? (
          <p role="alert" className="text-sm text-danger">
            {googleError}
          </p>
        ) : null}
        <ClientDirectory clients={clients} />
      </div>
    );
  } catch (error) {
    if (error instanceof StorageError) return <GoogleConnect message={error.message} />;
    throw error;
  }
}
