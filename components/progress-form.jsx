'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

/**
 * @param {{ clientId: string }} props
 */
export function ProgressForm({ clientId }) {
  const router = useRouter();
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(`/api/clients/${clientId}/progress`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setMessage(data.error || 'Check the highlighted fields.');
        return;
      }
      setErrors({});
      setMessage('Progress saved.');
      form.reset();
      router.refresh();
    } catch {
      setMessage(SERVER_UNREACHABLE);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <h3 className="text-base font-medium">Add progress</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Progress date" name="progress-date" error={errors.date}>
          <Input
            id="progress-date"
            name="date"
            type="date"
            defaultValue={today}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? 'progress-date-error' : undefined}
          />
        </Field>
        <Field label="Weight (kg)" name="weightKg" error={errors.weightKg}>
          <Input
            id="weightKg"
            name="weightKg"
            inputMode="decimal"
            aria-invalid={errors.weightKg ? true : undefined}
            aria-describedby={errors.weightKg ? 'weightKg-error' : undefined}
          />
        </Field>
        <Field label="Progress notes" name="progress-notes" className="md:col-span-2">
          <Textarea id="progress-notes" name="notes" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : 'Add progress'}
        </Button>
        {message ? (
          <p role="status" className="text-sm text-muted">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
