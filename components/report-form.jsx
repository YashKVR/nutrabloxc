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
export function ReportForm({ clientId }) {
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
      const response = await fetch(`/api/clients/${clientId}/reports`, {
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
      setMessage('Report saved.');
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
      <h3 className="text-base font-medium">Add a report</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Report title" name="report-title" error={errors.title}>
          <Input
            id="report-title"
            name="title"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'report-title-error' : undefined}
          />
        </Field>
        <Field label="Report date" name="report-date" error={errors.date}>
          <Input
            id="report-date"
            name="date"
            type="date"
            defaultValue={today}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? 'report-date-error' : undefined}
          />
        </Field>
        <Field
          label="Summary"
          name="report-summary"
          error={errors.summary}
          className="md:col-span-2"
        >
          <Textarea
            id="report-summary"
            name="summary"
            aria-invalid={errors.summary ? true : undefined}
            aria-describedby={errors.summary ? 'report-summary-error' : undefined}
          />
        </Field>
        <Field label="Files" name="report-files" error={errors.files} className="md:col-span-2">
          <Input
            id="report-files"
            name="files"
            type="file"
            multiple
            aria-invalid={errors.files ? true : undefined}
            aria-describedby={errors.files ? 'report-files-error' : undefined}
          />
        </Field>
        <p className="text-sm text-muted md:col-span-2">
          Attach one or more files, such as lab results or a PDF.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : 'Add report'}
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
