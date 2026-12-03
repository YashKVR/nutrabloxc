import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClientForm } from '@/components/client-form';
import { MealPlanForm } from '@/components/meal-plan-form';
import { ProgressChart } from '@/components/progress-chart';
import { ProgressForm } from '@/components/progress-form';
import { ProgressPhotoForm } from '@/components/progress-photo-form';
import { ReportForm } from '@/components/report-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GoogleConnect, Notice } from '@/components/google-connect';
import { latestWeight, sortProgress, weightChangeSummary } from '@/lib/clients';
import { macroLabel, mealTotals, quantityText } from '@/lib/food-math';
import { loadFoods } from '@/lib/foods';
import { displayHeight, displayText, formatDate, formatWhen } from '@/lib/format';
import { googleConnected, usesGoogle } from '@/lib/google-config';
import { getClient } from '@/lib/repository';
import { StorageError } from '@/lib/storage-error';

export const dynamic = 'force-dynamic';

/**
 * @param {{ label: string, value: import('react').ReactNode }} props
 */
function Fact({ label, value }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs tracking-wide text-muted uppercase">{label}</dt>
      <dd className="text-sm text-ink">{value}</dd>
    </div>
  );
}

/** @param {{ params: Promise<{ id: string }> }} props */
export default async function ClientPage({ params }) {
  const { id } = await params;
  if (usesGoogle() && !googleConnected()) return <GoogleConnect />;
  let client;
  try {
    client = await getClient(id);
  } catch (error) {
    if (error instanceof StorageError) return <GoogleConnect message={error.message} />;
    throw error;
  }
  if (!client) notFound();
  /** @type {import('@/lib/food-math').Food[]} */
  let foods = [];
  let foodError = '';
  try {
    foods = loadFoods();
  } catch (error) {
    foodError = error instanceof StorageError ? error.message : 'The food list could not be read.';
  }

  const latest = latestWeight(client);
  const change = weightChangeSummary(client.progress);
  const progressRows = sortProgress(client.progress).reverse();
  const history = [...client.history].reverse();

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <Link href="/" className="text-sm text-primary">
          All clients
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-serif text-4xl text-ink">{client.fullName}</h1>
            <p className="mt-2 text-ink">{client.goal || 'No goal recorded yet.'}</p>
          </div>
          <div className="text-right">
            <p className="font-serif text-3xl text-primary">
              {latest ? `${latest.weightKg} kg` : 'No weight yet'}
            </p>
            {change ? <p className="text-sm text-muted">{change}</p> : null}
          </div>
        </div>
        {client.allergies ? (
          <Badge variant="alert" className="w-fit">
            Allergies: {client.allergies}
          </Badge>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Information</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Fact
              label="Email"
              value={
                client.email ? (
                  <a className="text-primary" href={`mailto:${client.email}`}>
                    {client.email}
                  </a>
                ) : (
                  '—'
                )
              }
            />
            <Fact
              label="Phone"
              value={
                client.phone ? (
                  <a className="text-primary" href={`tel:${client.phone}`}>
                    {client.phone}
                  </a>
                ) : (
                  '—'
                )
              }
            />
            <Fact
              label="Date of birth"
              value={client.dateOfBirth ? formatDate(client.dateOfBirth) : '—'}
            />
            <Fact label="Height" value={displayHeight(client.heightCm)} />
            <Fact label="Dietary preferences" value={displayText(client.dietaryPreferences)} />
            <Fact label="Allergies" value={displayText(client.allergies)} />
            <Fact label="Notes" value={displayText(client.notes)} />
          </dl>
          <h3 className="text-base font-medium">Update information</h3>
          <ClientForm mode="edit" action={`/api/clients/${client.id}`} client={client} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <ProgressChart progress={client.progress} />
          {progressRows.length === 0 ? (
            <p className="text-sm text-muted">No progress recorded yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Weight</th>
                  <th className="py-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {progressRows.map((entry) => (
                  <tr key={entry.id} className="border-t border-line">
                    <td className="py-2">{formatDate(entry.date)}</td>
                    <td className="py-2">{entry.weightKg} kg</td>
                    <td className="py-2">{entry.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <ProgressForm clientId={client.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Progress photos</CardTitle>
        </CardHeader>
        <CardContent>
          {client.photos.length === 0 ? (
            <p className="text-sm text-muted">No progress photos yet.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {client.photos.map((photo) => (
                <li key={photo.id} className="grid gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- progress photos are files stored by this app */}
                  <img
                    src={`/api/clients/${client.id}/files/${photo.image.id}`}
                    alt={`Progress photo from ${formatDate(photo.date)}`}
                    className="h-48 w-full rounded-md bg-accent object-cover"
                  />
                  <span className="text-sm text-ink">{formatDate(photo.date)}</span>
                  {photo.note ? <span className="text-sm text-muted">{photo.note}</span> : null}
                </li>
              ))}
            </ul>
          )}
          <ProgressPhotoForm clientId={client.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reports</CardTitle>
        </CardHeader>
        <CardContent>
          {client.reports.length === 0 ? (
            <p className="text-sm text-muted">No reports yet.</p>
          ) : (
            <ul className="grid gap-4">
              {client.reports.map((report) => (
                <li key={report.id} className="grid gap-1 border-b border-line pb-4 last:border-0">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{report.title}</span>
                    <span className="text-xs text-muted">{formatDate(report.date)}</span>
                  </span>
                  <p className="text-sm whitespace-pre-wrap text-ink">{report.summary}</p>
                  {report.files.length > 0 ? (
                    <ul className="flex flex-wrap gap-3 text-sm">
                      {report.files.map((file) => (
                        <li key={file.id}>
                          <a
                            className="text-primary"
                            href={`/api/clients/${client.id}/files/${file.id}`}
                          >
                            {file.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <ReportForm clientId={client.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Meal plans</CardTitle>
        </CardHeader>
        <CardContent>
          {client.mealPlans.length === 0 ? (
            <p className="text-sm text-muted">No meal plans yet.</p>
          ) : (
            <ul className="grid gap-4">
              {client.mealPlans.map((plan) => (
                <li key={plan.id} className="grid gap-3 border-b border-line pb-4 last:border-0">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{plan.title}</span>
                    <span className="text-xs text-muted">{formatDate(plan.date)}</span>
                  </span>
                  {plan.details ? (
                    <p className="text-sm whitespace-pre-wrap text-ink">{plan.details}</p>
                  ) : null}
                  {plan.options.map((option, optionIndex) => (
                    <div key={`${plan.id}-option-${optionIndex}`} className="grid gap-2">
                      <p className="text-sm font-medium text-primary">{option.name}</p>
                      {option.meals.map((meal, mealIndex) => (
                        <div key={`${plan.id}-${optionIndex}-${mealIndex}`} className="grid gap-1">
                          <p className="text-sm font-medium">{meal.name}</p>
                          <ul className="grid gap-1 text-sm">
                            {meal.foods.map((food, foodIndex) => (
                              <li key={`${plan.id}-${optionIndex}-${mealIndex}-${foodIndex}`}>
                                {food.foodName} · {quantityText(food)} · {macroLabel(food)}
                              </li>
                            ))}
                          </ul>
                          <p className="text-sm text-muted">
                            Meal total · {macroLabel(mealTotals(meal.foods))}
                          </p>
                        </div>
                      ))}
                      <p className="text-sm font-medium">
                        Option total ·{' '}
                        {macroLabel(mealTotals(option.meals.flatMap((meal) => meal.foods)))}
                      </p>
                    </div>
                  ))}
                  <Button asChild variant="outline" size="sm" className="w-fit">
                    <a href={`/api/clients/${client.id}/meal-plans/${plan.id}/pdf`}>Download PDF</a>
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {foodError ? <Notice title="Food list" message={foodError} /> : null}
          <MealPlanForm clientId={client.id} foods={foods} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-4 border-l border-line pl-4">
            {history.map((entry) => (
              <li key={entry.id}>
                <p className="text-sm text-ink">{entry.message}</p>
                <p className="text-xs text-muted">{formatWhen(entry.at)}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
