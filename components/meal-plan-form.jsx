'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { MEALS, mealTotals, scaleFood } from '@/lib/food-math';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';
import { cn } from '@/lib/utils';

const controlClass =
  'flex h-10 w-full rounded-md border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

/**
 * @param {{ clientId: string, foods: import('@/lib/food-math').Food[] }} props
 */
export function MealPlanForm({ clientId, foods }) {
  const router = useRouter();
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [meal, setMeal] = useState(MEALS[0]);
  const [foodId, setFoodId] = useState('');
  const [portions, setPortions] = useState('1');
  const [items, setItems] = useState(/** @type {import('@/lib/clients').MealItem[]} */ ([]));
  const today = new Date().toISOString().slice(0, 10);
  const totals = mealTotals(items);
  const visibleFoods = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return foods;
    return foods.filter((food) =>
      `${food.name} ${food.localName} ${food.category}`.toLowerCase().includes(needle),
    );
  }, [foods, query]);

  function addFood() {
    const food = foods.find((item) => item.id === foodId);
    const count = Number(portions);
    if (!food || !Number.isFinite(count) || count <= 0 || count > 20) {
      setFailed(true);
      setErrors({ items: 'Choose a meal, a food, and a portion amount.' });
      return;
    }
    const scaled = scaleFood(food, count);
    setItems((current) => [
      ...current,
      {
        meal,
        foodId: food.id,
        foodName: food.name,
        portions: scaled.portions,
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fats: scaled.fats,
        fibre: scaled.fibre,
      },
    ]);
    setErrors({});
    setFailed(false);
    setMessage('');
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    if (items.length === 0) {
      setFailed(true);
      setErrors({ items: 'Add at least one food.' });
      setMessage('');
      return;
    }
    setPending(true);
    setMessage('');
    setFailed(false);
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(`/api/clients/${clientId}/meal-plans`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, items }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setFailed(true);
        setMessage(data.error || data.errors?.items || 'Check the highlighted fields.');
        return;
      }
      setErrors({});
      setItems([]);
      setFailed(false);
      setMessage('Meal plan saved.');
      form.reset();
      setPortions('1');
      router.refresh();
    } catch {
      setFailed(true);
      setMessage(SERVER_UNREACHABLE);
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
        <Field label="Note" name="meal-note" error={errors.details} className="md:col-span-2">
          <Textarea id="meal-note" name="details" placeholder="Optional note" />
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="Meal" name="meal">
          <select
            id="meal"
            className={controlClass}
            value={meal}
            onChange={(event) => setMeal(event.target.value)}
          >
            {MEALS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Find a food" name="food-query" className="md:col-span-2">
          <Input
            id="food-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Besan, dal, rice"
          />
        </Field>
        <Field label="Portions" name="portions" error={errors.items}>
          <Input
            id="portions"
            type="number"
            min="0.25"
            max="20"
            step="0.25"
            value={portions}
            onChange={(event) => setPortions(event.target.value)}
            aria-invalid={errors.items ? true : undefined}
            aria-describedby={errors.items ? 'portions-error' : undefined}
          />
        </Field>
        <Field label="Food" name="foodId" className="md:col-span-3">
          <select
            id="foodId"
            className={cn(controlClass, 'md:col-span-3')}
            value={foodId}
            onChange={(event) => setFoodId(event.target.value)}
          >
            <option value="">Choose a food</option>
            {visibleFoods.map((food) => (
              <option key={food.id} value={food.id}>
                {food.name}
                {food.portionSize && food.unit ? ` — ${food.portionSize} ${food.unit}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end">
          <Button type="button" variant="outline" onClick={addFood} className="w-full">
            Add food
          </Button>
        </div>
      </div>
      {items.length > 0 ? (
        <ul className="grid gap-2 text-sm">
          {items.map((item, index) => (
            <li key={`${item.foodId}-${index}`} className="flex flex-wrap justify-between gap-2">
              <span>
                {item.meal}: {item.foodName} · {item.portions} portion
                {item.portions === 1 ? '' : 's'}
              </span>
              <span className="text-muted">
                {item.calories} kcal · {item.protein} g protein
              </span>
            </li>
          ))}
          <li className="font-medium">
            Total {totals.calories} kcal · {totals.protein} g protein · {totals.carbs} g carbs ·{' '}
            {totals.fats} g fat
          </li>
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : 'Save diet'}
        </Button>
        {message ? (
          <p role={failed ? 'alert' : 'status'} className="text-sm text-muted">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
