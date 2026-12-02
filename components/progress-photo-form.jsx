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
export function ProgressPhotoForm({ clientId }) {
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
    try {
      const response = await fetch(`/api/clients/${clientId}/photos`, {
        method: 'POST',
        body: new FormData(form),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setMessage(data.error || 'Check the highlighted fields.');
        return;
      }
      setErrors({});
      setMessage('Progress photo saved.');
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
      <h3 className="text-base font-medium">Add a progress photo</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Photo date" name="photo-date" error={errors.date}>
          <Input
            id="photo-date"
            name="date"
            type="date"
            defaultValue={today}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? 'photo-date-error' : undefined}
          />
        </Field>
        <Field label="Progress photo" name="photo-image" error={errors.image}>
          <Input
            id="photo-image"
            name="image"
            type="file"
            accept="image/*"
            aria-invalid={errors.image ? true : undefined}
            aria-describedby={errors.image ? 'photo-image-error' : undefined}
          />
        </Field>
        <Field label="Photo note" name="photo-note" className="md:col-span-2">
          <Textarea id="photo-note" name="note" placeholder="Front view, after training" />
        </Field>
      </div>
      <p className="text-sm text-muted">
        Add one photo at a time. Earlier photos stay in the history.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : 'Add progress photo'}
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
