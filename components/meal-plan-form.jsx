'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

/**
 * @param {{ clientId: string }} props
 */
export function MealPlanForm({ clientId }) {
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
      const response = await fetch(`/api/clients/${clientId}/meal-plans`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setMessage('Check the highlighted fields.');
        return;
      }
      setErrors({});
      setMessage('Meal plan saved.');
      form.reset();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <h3 className="text-base font-medium">Add a meal plan</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Meal plan title" name="meal-title" error={errors.title}>
          <Input
            id="meal-title"
            name="title"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'meal-title-error' : undefined}
          />
        </Field>
        <Field label="Meal plan date" name="meal-date" error={errors.date}>
          <Input
            id="meal-date"
            name="date"
            type="date"
            defaultValue={today}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? 'meal-date-error' : undefined}
          />
        </Field>
        <Field label="Details" name="meal-details" error={errors.details} className="md:col-span-2">
          <Textarea
            id="meal-details"
            name="details"
            placeholder="Breakfast, lunch, dinner, snacks"
            aria-invalid={errors.details ? true : undefined}
            aria-describedby={errors.details ? 'meal-details-error' : undefined}
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving...' : 'Add meal plan'}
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
