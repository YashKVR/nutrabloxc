'use client';

import { useState } from 'react';
import Link from 'next/link';
import { latestWeight, searchClients } from '@/lib/clients';
import { formatWhen } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * @param {{ clients: import('@/lib/clients').Client[] }} props
 */
export function ClientDirectory({ clients }) {
  const [query, setQuery] = useState('');
  if (clients.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-card px-6 py-10 text-muted">
        No clients yet. Create the first record to start a history.
      </p>
    );
  }

  const visible = searchClients(clients, query);
  return (
    <div className="grid gap-4">
      <div className="grid max-w-sm gap-1.5">
        <Label htmlFor="client-search">Search clients</Label>
        <Input
          id="client-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name or phone number"
        />
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted">No clients match that search.</p>
      ) : (
        <ul className="grid gap-3">
          {visible.map((client) => {
            const latest = latestWeight(client);
            return (
              <li key={client.id}>
                <Link
                  href={`/clients/${client.id}`}
                  className="grid gap-2 rounded-xl border border-line bg-card px-5 py-4 shadow-sm transition-colors hover:border-primary"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-serif text-2xl text-ink">{client.fullName}</span>
                    <span className="text-sm text-muted">
                      {latest ? `${latest.weightKg} kg` : 'No weight yet'}
                    </span>
                  </span>
                  <span className="text-sm text-ink">{client.goal || 'No goal recorded yet.'}</span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge variant={client.status === 'inactive' ? 'alert' : 'default'}>
                      {client.status === 'inactive' ? 'Inactive' : 'Active'}
                    </Badge>
                    {client.phone ? <span>{client.phone}</span> : null}
                    {client.allergies ? <Badge variant="alert">{client.allergies}</Badge> : null}
                    <span>Updated {formatWhen(client.updatedAt)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
