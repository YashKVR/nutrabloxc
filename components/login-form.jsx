'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';
import { Input } from '@/components/ui/input';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    const password = String(new FormData(event.currentTarget).get('password') || '');
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setError(data.error || 'Wrong password.');
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setError(SERVER_UNREACHABLE);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field label="Password" name="password" error={error}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'password-error' : undefined}
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? <Spinner /> : null}
        {pending ? 'Checking...' : 'Unlock'}
      </Button>
    </form>
  );
}
