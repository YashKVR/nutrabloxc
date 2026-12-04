import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientDirectory } from '../components/client-directory';
import { ClientForm } from '../components/client-form';
import { Field } from '../components/field';
import { ProgressChart } from '../components/progress-chart';
import { LoginForm } from '../components/login-form';
import { MealPlanForm } from '../components/meal-plan-form';
import { ProgressForm } from '../components/progress-form';
import { ProgressPhotoForm } from '../components/progress-photo-form';
import { ReportForm } from '../components/report-form';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';

/** @param {Record<string, unknown>} [overrides] */
function sampleClient(overrides = {}) {
  return {
    id: 'client-1',
    fullName: 'Asha Mehta',
    email: 'asha@example.com',
    phone: '555-0100',
    dateOfBirth: '1990-04-12',
    heightCm: 164,
    goal: 'Fat loss',
    dietaryPreferences: 'Vegetarian',
    allergies: 'Peanuts',
    notes: 'Morning training',
    status: 'active',
    deletedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-02-02T03:04:00.000Z',
    progress: [
      {
        id: 'p1',
        date: '2026-02-01',
        weightKg: 70.4,
        notes: '',
        createdAt: '2026-02-01T00:00:00.000Z',
      },
    ],
    reports: [],
    photos: [],
    mealPlans: [],
    history: [],
    ...overrides,
  };
}

describe('interface', () => {
  beforeEach(() => {
    globalThis.__nav.push.mockClear();
    globalThis.__nav.refresh.mockClear();
  });

  it('renders shadcn controls', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Information</CardTitle>
        </CardHeader>
        <CardContent>
          <Label htmlFor="note">Note</Label>
          <Input id="note" className="mt-1" />
          <Textarea id="note-body" />
          <Badge>Goal</Badge>
          <Badge variant="alert">Peanuts</Badge>
          <Button size="sm" variant="outline" type="button">
            Outline
          </Button>
          <Button asChild>
            <a href="/clients/new">New client</a>
          </Button>
        </CardContent>
      </Card>,
    );
    expect(screen.getByRole('heading', { name: 'Information' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New client' })).toHaveAttribute(
      'href',
      '/clients/new',
    );
    expect(screen.getByText('Peanuts')).toBeInTheDocument();
  });

  it('shows a field error only when one is passed', () => {
    const { rerender } = render(
      <Field label="Name" name="fullName">
        <Input id="fullName" />
      </Field>,
    );
    expect(screen.queryByText('Name is required.')).not.toBeInTheDocument();
    rerender(
      <Field label="Name" name="fullName" error="Name is required.">
        <Input id="fullName" />
      </Field>,
    );
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
  });

  it('filters the client directory', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ClientDirectory clients={[]} />);
    expect(screen.getByText(/No clients yet/)).toBeInTheDocument();

    rerender(
      <ClientDirectory
        clients={[
          sampleClient(),
          sampleClient({
            id: 'client-2',
            fullName: 'Dev Shah',
            phone: '555-0199',
            goal: '',
            allergies: '',
            progress: [],
          }),
        ]}
      />,
    );
    expect(screen.getByText('70.4 kg')).toBeInTheDocument();
    expect(screen.getByText('No weight yet')).toBeInTheDocument();
    expect(screen.getByText('No goal recorded yet.')).toBeInTheDocument();

    expect(screen.getAllByText('Active')).toHaveLength(2);
    await user.type(screen.getByLabelText('Search clients'), '555-0100');
    expect(screen.getByRole('link', { name: /Asha Mehta/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Dev Shah/ })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Search clients'));
    await user.type(screen.getByLabelText('Search clients'), 'nobody-xyz');
    expect(screen.getByText('No clients match that search.')).toBeInTheDocument();
  });

  it('draws a weight chart only when progress exists', () => {
    const { rerender } = render(<ProgressChart progress={[]} />);
    expect(screen.queryByRole('img', { name: 'Weight over time' })).not.toBeInTheDocument();
    rerender(
      <ProgressChart
        progress={[
          {
            id: 'a',
            date: '2026-01-01',
            weightKg: 72,
            notes: '',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'b',
            date: '2026-02-01',
            weightKg: 70,
            notes: '',
            createdAt: '2026-02-01T00:00:00.000Z',
          },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: 'Weight over time' })).toBeInTheDocument();
  });

  it('saves a new client and reports field errors', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        errors: { fullName: 'Name is required.', email: 'Enter a valid email address.' },
      }),
    });
    render(<ClientForm mode="create" action="/api/clients" />);
    await user.click(screen.getByRole('button', { name: 'Save client' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Check the highlighted fields.');
    expect(screen.getByText('Name is required.')).toBeInTheDocument();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ client: { id: 'client-9' } }),
    });
    await user.type(screen.getByLabelText('Name'), 'Asha Mehta');
    await user.click(screen.getByRole('button', { name: 'Save client' }));
    expect(globalThis.__nav.push).toHaveBeenCalledWith('/clients/client-9');
  });

  it('saves edits and leaves unchanged records alone', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ changed: false, client: sampleClient() }),
    });
    render(<ClientForm mode="edit" action="/api/clients/client-1" client={sampleClient()} />);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('status')).toHaveTextContent('No changes to save.');

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ changed: true, client: sampleClient({ phone: '555-0199' }) }),
    });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved.');
    expect(globalThis.__nav.refresh).toHaveBeenCalled();
  });

  it('shows a saving state while the client request is open', async () => {
    const user = userEvent.setup();
    /** @type {(value: unknown) => void} */
    let resolveFetch = () => {};
    global.fetch = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    render(<ClientForm mode="create" action="/api/clients" />);
    await user.type(screen.getByLabelText('Name'), 'Asha');
    await user.click(screen.getByRole('button', { name: 'Save client' }));
    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
    resolveFetch({
      ok: true,
      json: async () => ({ client: { id: 'client-3' } }),
    });
    expect(await screen.findByRole('button', { name: 'Save client' })).toBeEnabled();
  });

  it('adds progress and reports', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ errors: { weightKg: 'Weight is required.' } }),
    });
    render(<ProgressForm clientId="client-1" />);
    await user.click(screen.getByRole('button', { name: 'Add progress' }));
    expect(await screen.findByText('Weight is required.')).toBeInTheDocument();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ entry: { id: 'p1' } }),
    });
    await user.type(screen.getByLabelText('Weight (kg)'), '70');
    await user.click(screen.getByRole('button', { name: 'Add progress' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Progress saved.');
    expect(globalThis.__nav.refresh).toHaveBeenCalled();

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        errors: { title: 'Title is required.', summary: 'Summary is required.' },
      }),
    });
    render(<ReportForm clientId="client-1" />);
    await user.click(screen.getByRole('button', { name: 'Add report' }));
    expect(await screen.findByText('Title is required.')).toBeInTheDocument();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ report: { id: 'r1' } }),
    });
    await user.type(screen.getByLabelText('Report title'), 'Week 4');
    await user.type(screen.getByLabelText('Summary'), 'Protein target met');
    await user.click(screen.getByRole('button', { name: 'Add report' }));
    expect(await screen.findByText('Report saved.')).toBeInTheDocument();
    expect(screen.getByLabelText('Files')).toHaveAttribute('multiple');

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ errors: { image: 'Choose one progress photo.' } }),
    });
    render(<ProgressPhotoForm clientId="client-1" />);
    await user.click(screen.getByRole('button', { name: 'Add progress photo' }));
    expect(await screen.findByText('Choose one progress photo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Progress photo')).not.toHaveAttribute('multiple');

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ photo: { id: 'ph1' } }),
    });
    await user.click(screen.getByRole('button', { name: 'Add progress photo' }));
    expect(await screen.findByText('Progress photo saved.')).toBeInTheDocument();

    const foods = [
      {
        id: 'IN001',
        name: 'Besan (chickpea flour)',
        localName: 'Besan',
        category: 'Dal & Legumes',
        portionSize: '0.25',
        unit: 'cup',
        calories: 89,
        protein: 5.2,
        carbs: 13.3,
        fats: 1.5,
        fibre: 2.5,
      },
    ];
    const supplements = [
      {
        id: 'SU003',
        name: 'Vitamin D3 400 IU tablet / capsule (daily)',
        ingredient: 'Cholecalciferol (vitamin D3)',
        category: 'Vitamins',
        form: 'Tablet',
        unitType: 'tablet',
        strength: '400',
        strengthUnit: 'IU',
        doseMin: 1,
        doseMax: 1,
        timing: 'With a fat-containing meal',
        typicalDose: '1 unit (400 IU) once daily',
      },
    ];
    render(<MealPlanForm clientId="client-1" foods={foods} supplements={supplements} />);
    expect(screen.queryByLabelText('Breakfast food 1')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Find a food')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Supplement 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Not an athlete/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByText('Medium activity'));
    await user.click(screen.getByRole('button', { name: /^Athlete/i }));
    expect(screen.getByLabelText('Sport name')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Sport name'), 'Cricket');
    await user.click(screen.getByRole('button', { name: 'Show option 1 meal 1' }));
    expect(screen.getByLabelText('Breakfast food 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide option 1 meal 1' }));
    expect(screen.queryByLabelText('Breakfast food 1')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide option 1' }));
    expect(screen.queryByLabelText('Option 1 meal 1 name')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show option 1' }));
    await user.click(screen.getByRole('button', { name: 'Show option 1 meal 1' }));

    await user.click(screen.getByRole('button', { name: 'Save diet' }));
    expect(await screen.findByText('Add at least one food.')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Breakfast food 1'), 'IN001');
    expect(
      screen.getByText(/Besan \(chickpea flour\) · 1 × 0.25 cup · 89 kcal/),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Breakfast quantity 1'));
    await user.type(screen.getByLabelText('Breakfast quantity 1'), '2');
    expect(
      screen.getByText(/Besan \(chickpea flour\) · 2 × 0.25 cup · 178 kcal/),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Supplement 1'), 'SU003');
    expect(screen.getByLabelText('Supplement 1 when to take')).toHaveValue(
      'With a fat-containing meal',
    );
    await user.click(screen.getByRole('button', { name: 'Add option' }));
    expect(screen.getByLabelText('Option 2 name')).toHaveValue('Option 2');
    await user.click(screen.getAllByRole('button', { name: 'Add meal' })[0]);
    expect(screen.getByDisplayValue('New meal')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Add food' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'Remove food' }).at(-1));

    global.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    await user.click(screen.getByRole('button', { name: 'Save diet' }));
    expect(await screen.findByText('Could not reach the server. Try again.')).toBeInTheDocument();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ mealPlan: { id: 'm1' } }),
    });
    await user.type(screen.getByLabelText('Meal plan title'), 'March plan');
    await user.click(screen.getByRole('button', { name: 'Save diet' }));
    expect(await screen.findByText('Meal plan saved.')).toBeInTheDocument();
    const savedBody = JSON.parse(
      /** @type {string} */ (vi.mocked(global.fetch).mock.calls.at(-1)?.[1]?.body),
    );
    expect(savedBody.supplements[0].supplementId).toBe('SU003');
    expect(savedBody.activity).toMatchObject({
      level: 'medium',
      athlete: true,
      sportName: 'Cricket',
    });
  });

  it('unlocks with the right password and shows a wrong one', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Wrong password.' }),
    });
    render(<LoginForm />);
    await user.type(screen.getByLabelText('Password'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByText('Wrong password.')).toBeInTheDocument();

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByRole('button', { name: 'Unlock' })).toBeEnabled();
    expect(globalThis.__nav.push).toHaveBeenCalledWith('/');
    expect(globalThis.__nav.refresh).toHaveBeenCalled();
  });
});
