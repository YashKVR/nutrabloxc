import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../app/globals.css', () => ({}));
import ClientPage from '../app/clients/[id]/page';
import NewClientPage from '../app/clients/new/page';
import RootLayout from '../app/layout';
import NotFound from '../app/not-found';
import LoginPage from '../app/login/page';
import HomePage from '../app/page';
import {
  addClientMealPlan,
  addClientPhoto,
  addClientProgress,
  addClientReport,
  createClient,
} from '../lib/repository';
import { useTempDatabase } from './temp-db.js';

describe('pages', () => {
  useTempDatabase();

  it('renders the workspace shell and an empty directory', async () => {
    render(<RootLayout>{await HomePage({})}</RootLayout>);
    expect(screen.getByText('Nutrablox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Clients' })).toBeInTheDocument();
    expect(screen.getByText('0 clients · 0 progress notes · 0 reports')).toBeInTheDocument();
    expect(screen.getByText(/No clients yet/)).toBeInTheDocument();
    render(<LoginPage />);
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    render(NewClientPage());
    expect(screen.getByRole('heading', { name: 'New client' })).toBeInTheDocument();
    render(<NotFound />);
    expect(screen.getByRole('heading', { name: 'Client not found' })).toBeInTheDocument();
  });

  it('counts a single client, progress note, and report', async () => {
    const created = await createClient({ fullName: 'Asha Mehta', goal: 'Fat loss' });
    if (!created.ok) throw new Error('expected client');
    await addClientProgress(created.client.id, { date: '2026-01-10', weightKg: '70', notes: '' });
    await addClientReport(created.client.id, {
      title: 'Week 1',
      date: '2026-01-10',
      summary: 'Settling in',
    });
    render(await HomePage({}));
    expect(screen.getByText('1 client · 1 progress note · 1 report')).toBeInTheDocument();
  });

  it('shows a full client record and a sparse one', async () => {
    const down = await createClient({
      fullName: 'Asha Mehta',
      email: 'asha@example.com',
      phone: '555-0100',
      dateOfBirth: '1990-04-12',
      heightCm: '164',
      goal: 'Fat loss',
      dietaryPreferences: 'Vegetarian',
      allergies: 'Peanuts',
      notes: 'Morning training',
    });
    if (!down.ok) throw new Error('expected client');
    await addClientProgress(down.client.id, {
      date: '2026-01-10',
      weightKg: '72.5',
      notes: 'Start',
    });
    await addClientProgress(down.client.id, { date: '2026-02-10', weightKg: '70.4', notes: '' });
    await addClientReport(
      down.client.id,
      {
        title: 'Week 4',
        date: '2026-02-10',
        summary: 'Protein target met',
      },
      [
        {
          id: 'file-1',
          name: 'labs.pdf',
          type: 'application/pdf',
          size: 12,
          storedName: 'file-1-labs.pdf',
        },
      ],
    );
    await addClientPhoto(
      down.client.id,
      { date: '2026-03-01', note: 'Front view' },
      {
        id: 'photo-1',
        name: 'front.png',
        type: 'image/png',
        size: 10,
        storedName: 'photo-1-front.png',
      },
    );
    await addClientMealPlan(down.client.id, {
      title: 'March plan',
      date: '2026-03-01',
      details: 'Oats, dal, fruit',
      items: [{ meal: 'Breakfast', foodId: 'IN001', portions: 1 }],
    });

    const steady = await createClient({ fullName: 'Dev Shah' });
    if (!steady.ok) throw new Error('expected client');
    await addClientProgress(steady.client.id, { date: '2026-01-01', weightKg: '80' });
    await addClientProgress(steady.client.id, { date: '2026-02-01', weightKg: '80' });

    const up = await createClient({ fullName: 'Ria Sen' });
    if (!up.ok) throw new Error('expected client');
    await addClientProgress(up.client.id, { date: '2026-01-01', weightKg: '60' });
    await addClientProgress(up.client.id, { date: '2026-02-01', weightKg: '61.5' });

    render(await ClientPage({ params: Promise.resolve({ id: down.client.id }) }));
    expect(screen.getByRole('heading', { name: 'Asha Mehta' })).toBeInTheDocument();
    expect(screen.getByText('Down 2.1 kg from the first record.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'asha@example.com' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '555-0100' })).toBeInTheDocument();
    expect(screen.getByText('12 Apr 1990')).toBeInTheDocument();
    expect(screen.getByText('164 cm')).toBeInTheDocument();
    expect(screen.getByText('Protein target met')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'labs.pdf' })).toBeInTheDocument();
    expect(screen.getByAltText('Progress photo from 1 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText('Front view')).toBeInTheDocument();
    expect(screen.getByText('March plan')).toBeInTheDocument();
    expect(screen.getByText('Oats, dal, fruit')).toBeInTheDocument();
    expect(screen.getByText(/Besan \(chickpea flour\)/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hide saved option 1' }));
    expect(screen.queryByText(/Besan \(chickpea flour\)/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show saved option 1' }));
    await user.click(screen.getByRole('button', { name: 'Hide saved option 1 meal 1' }));
    expect(screen.queryByText(/Besan \(chickpea flour\)/)).not.toBeInTheDocument();
    expect(screen.getByText('Client record created.')).toBeInTheDocument();

    cleanup();
    render(await ClientPage({ params: Promise.resolve({ id: steady.client.id }) }));
    expect(screen.getByText('No change from the first record.')).toBeInTheDocument();
    expect(screen.getByText('No goal recorded yet.')).toBeInTheDocument();

    cleanup();
    render(await ClientPage({ params: Promise.resolve({ id: up.client.id }) }));
    expect(screen.getByText('Up 1.5 kg from the first record.')).toBeInTheDocument();

    const empty = await createClient({ fullName: 'No Visits' });
    if (!empty.ok) throw new Error('expected client');
    cleanup();
    render(await ClientPage({ params: Promise.resolve({ id: empty.client.id }) }));
    expect(screen.getByText('No weight yet')).toBeInTheDocument();
    expect(screen.getByText('No progress recorded yet.')).toBeInTheDocument();
    expect(screen.getByText('No reports yet.')).toBeInTheDocument();
    expect(screen.getByText('No progress photos yet.')).toBeInTheDocument();
    expect(screen.getByText('No meal plans yet.')).toBeInTheDocument();

    await expect(ClientPage({ params: Promise.resolve({ id: 'missing' }) })).rejects.toThrow(
      'NEXT_NOT_FOUND',
    );
  });

  it('counts more than one client on the directory', async () => {
    await createClient({ fullName: 'Asha Mehta' });
    await createClient({ fullName: 'Dev Shah' });
    render(await HomePage({}));
    expect(screen.getByText(/2 clients · 0 progress notes · 0 reports/)).toBeInTheDocument();
  });
});
