'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';

/**
 * @param {{ clientId: string, status: import('@/lib/clients').ClientStatus }} props
 */
export function ClientActions({ clientId, status }) {
  const router = useRouter();
  const [pending, setPending] = useState('');
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const nextStatus = status === 'active' ? 'inactive' : 'active';

  /**
   * @param {'status' | 'remove'} action
   */
  async function run(action) {
    setPending(action);
    setMessage('');
    setFailed(false);
    try {
      const response =
        action === 'remove'
          ? await fetch(`/api/clients/${clientId}`, { method: 'DELETE' })
          : await fetch(`/api/clients/${clientId}`, {
              method: 'PATCH',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ status: nextStatus }),
            });
      const data = await readJson(response);
      if (!response.ok) {
        setFailed(true);
        setMessage(data.error || 'Could not update the client.');
        return;
      }
      if (action === 'remove') {
        router.push('/');
        router.refresh();
        return;
      }
      setMessage(nextStatus === 'active' ? 'Client marked active.' : 'Client marked inactive.');
      router.refresh();
    } catch {
      setFailed(true);
      setMessage(SERVER_UNREACHABLE);
    } finally {
      setPending('');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={Boolean(pending)}
        onClick={() => run('status')}
      >
        {pending === 'status' ? <Spinner /> : null}
        {pending === 'status'
          ? 'Saving...'
          : nextStatus === 'inactive'
            ? 'Mark inactive'
            : 'Mark active'}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={Boolean(pending)}
        onClick={() => run('remove')}
      >
        {pending === 'remove' ? <Spinner /> : null}
        {pending === 'remove' ? 'Removing...' : 'Remove client'}
      </Button>
      {message ? (
        <p role={failed ? 'alert' : 'status'} className="text-sm text-muted">
          {message}
        </p>
      ) : null}
    </div>
  );
}
