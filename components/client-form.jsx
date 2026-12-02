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
 * @param {string} name
 * @param {Record<string, string>} errors
 */
function invalidProps(name, errors) {
  if (!errors[name]) return {};
  return { 'aria-invalid': true, 'aria-describedby': `${name}-error` };
}

/**
 * @param {{
 *   mode: 'create' | 'edit',
 *   action: string,
 *   client?: {
 *     fullName: string,
 *     email: string,
 *     phone: string,
 *     dateOfBirth: string,
 *     heightCm: number | null,
 *     goal: string,
 *     dietaryPreferences: string,
 *     allergies: string,
 *     notes: string,
 *   },
 * }} props
 */
export function ClientForm({ mode, action, client }) {
  const router = useRouter();
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    setPending(true);
    setMessage('');
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch(action, {
        method: mode === 'create' ? 'POST' : 'PATCH',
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
      if (mode === 'edit' && data.changed === false) {
        setMessage('No changes to save.');
        return;
      }
      if (mode === 'create') {
        router.push(`/clients/${data.client.id}`);
        return;
      }
      setMessage('Saved.');
      router.refresh();
    } catch {
      setMessage(SERVER_UNREACHABLE);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name" name="fullName" error={errors.fullName}>
          <Input
            id="fullName"
            name="fullName"
            defaultValue={client?.fullName ?? ''}
            autoComplete="name"
            {...invalidProps('fullName', errors)}
          />
        </Field>
        <Field label="Email" name="email" error={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={client?.email ?? ''}
            autoComplete="email"
            {...invalidProps('email', errors)}
          />
        </Field>
        <Field label="Phone" name="phone" error={errors.phone}>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={client?.phone ?? ''}
            autoComplete="tel"
            {...invalidProps('phone', errors)}
          />
        </Field>
        <Field label="Date of birth" name="dateOfBirth" error={errors.dateOfBirth}>
          <Input
            id="dateOfBirth"
            name="dateOfBirth"
            type="date"
            defaultValue={client?.dateOfBirth ?? ''}
            {...invalidProps('dateOfBirth', errors)}
          />
        </Field>
        <Field label="Height (cm)" name="heightCm" error={errors.heightCm}>
          <Input
            id="heightCm"
            name="heightCm"
            inputMode="decimal"
            defaultValue={client?.heightCm ?? ''}
            {...invalidProps('heightCm', errors)}
          />
        </Field>
        <Field label="Goal" name="goal" error={errors.goal}>
          <Input
            id="goal"
            name="goal"
            defaultValue={client?.goal ?? ''}
            {...invalidProps('goal', errors)}
          />
        </Field>
        <Field
          label="Dietary preferences"
          name="dietaryPreferences"
          error={errors.dietaryPreferences}
          className="md:col-span-2"
        >
          <Input
            id="dietaryPreferences"
            name="dietaryPreferences"
            defaultValue={client?.dietaryPreferences ?? ''}
            placeholder="Vegetarian, low lactose"
            {...invalidProps('dietaryPreferences', errors)}
          />
        </Field>
        <Field
          label="Allergies"
          name="allergies"
          error={errors.allergies}
          className="md:col-span-2"
        >
          <Input
            id="allergies"
            name="allergies"
            defaultValue={client?.allergies ?? ''}
            {...invalidProps('allergies', errors)}
          />
        </Field>
        <Field label="Notes" name="notes" error={errors.notes} className="md:col-span-2">
          <Textarea
            id="notes"
            name="notes"
            defaultValue={client?.notes ?? ''}
            {...invalidProps('notes', errors)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : mode === 'create' ? 'Save client' : 'Save changes'}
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
