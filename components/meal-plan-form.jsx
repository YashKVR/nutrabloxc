'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { SectionToggle } from '@/components/section-toggle';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { macroLabel, mealTotals, quantityText, scaleFood } from '@/lib/food-math';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';
import { cn } from '@/lib/utils';

const DEFAULT_MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const FOOD_ERROR = 'Name each meal, choose a food, and enter a quantity up to 20.';

const controlClass =
  'flex h-10 w-full rounded-md border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

let keyCount = 0;

function nextKey() {
  keyCount += 1;
  return `meal-${keyCount}`;
}

function createFood() {
  return { key: nextKey(), foodId: '', portions: '1' };
}

/**
 * @param {string} name
 * @param {boolean} [open]
 */
function createMeal(name, open = false) {
  return { key: nextKey(), name, open, foods: [createFood()] };
}

/** @param {number} number */
function createOption(number) {
  return {
    key: nextKey(),
    name: `Option ${number}`,
    open: true,
    meals: DEFAULT_MEALS.map((name) => createMeal(name)),
  };
}

/**
 * @param {Array<{ name: string, meals: Array<{ name: string, foods: Array<{ foodId: string, portions: string }> }> }>} options
 */
function draftPayload(options) {
  /** @type {string} */
  let error = '';
  /** @type {Array<{ name: string, meals: Array<{ name: string, foods: Array<{ foodId: string, portions: number }> }> }>} */
  const payload = [];
  options.forEach((option, optionIndex) => {
    /** @type {Array<{ name: string, foods: Array<{ foodId: string, portions: number }> }>} */
    const meals = [];
    for (const meal of option.meals) {
      /** @type {Array<{ foodId: string, portions: number }>} */
      const foods = [];
      for (const food of meal.foods) {
        if (!food.foodId) continue;
        const portions = Number(food.portions);
        if (!Number.isFinite(portions) || portions <= 0 || portions > 20) error = FOOD_ERROR;
        else foods.push({ foodId: food.foodId, portions });
      }
      if (foods.length === 0) continue;
      if (!meal.name.trim()) error = FOOD_ERROR;
      else meals.push({ name: meal.name.trim(), foods });
    }
    if (meals.length > 0) {
      payload.push({ name: option.name.trim() || `Option ${optionIndex + 1}`, meals });
    }
  });
  if (!error && payload.length === 0) error = 'Add at least one food.';
  return { error, payload };
}

/**
 * @param {{ clientId: string, foods: import('@/lib/food-math').Food[] }} props
 */
export function MealPlanForm({ clientId, foods }) {
  const router = useRouter();
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [options, setOptions] = useState(() => [createOption(1)]);
  const today = new Date().toISOString().slice(0, 10);

  /** @param {string} optionKey @param {(option: ReturnType<typeof createOption>) => ReturnType<typeof createOption>} recipe */
  function updateOption(optionKey, recipe) {
    setOptions((current) =>
      current.map((option) => (option.key === optionKey ? recipe(option) : option)),
    );
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    const draft = draftPayload(options);
    if (draft.error) {
      setFailed(true);
      setErrors({ options: draft.error });
      setMessage(draft.error);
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
        body: JSON.stringify({ ...body, options: draft.payload }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setFailed(true);
        setMessage(data.error || data.errors?.options || 'Check the highlighted fields.');
        return;
      }
      setErrors({});
      setOptions([createOption(1)]);
      setFailed(false);
      setMessage('Meal plan saved.');
      form.reset();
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
      {options.map((option, optionIndex) => {
        const optionFoods = option.meals.flatMap((meal) =>
          meal.foods.flatMap((row) => {
            const food = foods.find((item) => item.id === row.foodId);
            const portions = Number(row.portions);
            if (!food || !Number.isFinite(portions) || portions <= 0 || portions > 20) return [];
            return [{ ...food, ...scaleFood(food, portions) }];
          }),
        );
        return (
          <section key={option.key} className="grid gap-4 rounded-md border border-line p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex min-w-48 flex-1 items-end gap-2">
                <SectionToggle
                  open={option.open}
                  label={`${option.open ? 'Hide' : 'Show'} option ${optionIndex + 1}`}
                  onClick={() =>
                    updateOption(option.key, (current) => ({ ...current, open: !current.open }))
                  }
                />
                <Field label="Option" name={`${option.key}-name`} className="min-w-0 flex-1">
                  <Input
                    id={`${option.key}-name`}
                    aria-label={`Option ${optionIndex + 1} name`}
                    value={option.name}
                    onChange={(event) =>
                      updateOption(option.key, (current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                </Field>
              </div>
              {options.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setOptions((current) => current.filter((item) => item.key !== option.key))
                  }
                >
                  Remove option
                </Button>
              ) : null}
            </div>
            {option.open
              ? option.meals.map((meal, mealIndex) => {
                  const rows = meal.foods.flatMap((row) => {
                    const food = foods.find((item) => item.id === row.foodId);
                    const portions = Number(row.portions);
                    if (!food || !Number.isFinite(portions) || portions <= 0 || portions > 20) {
                      return [];
                    }
                    return [{ key: row.key, food: { ...food, ...scaleFood(food, portions) } }];
                  });
                  return (
                    <div key={meal.key} className="grid gap-3 border-t border-line pt-4">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="flex min-w-48 flex-1 items-end gap-2">
                          <SectionToggle
                            open={meal.open}
                            label={`${meal.open ? 'Hide' : 'Show'} option ${optionIndex + 1} meal ${mealIndex + 1}`}
                            onClick={() =>
                              updateOption(option.key, (current) => ({
                                ...current,
                                meals: current.meals.map((item) =>
                                  item.key === meal.key ? { ...item, open: !item.open } : item,
                                ),
                              }))
                            }
                          />
                          <Field
                            label="Meal name"
                            name={`${meal.key}-name`}
                            className="min-w-0 flex-1"
                          >
                            <Input
                              id={`${meal.key}-name`}
                              aria-label={`Option ${optionIndex + 1} meal ${mealIndex + 1} name`}
                              value={meal.name}
                              onChange={(event) =>
                                updateOption(option.key, (current) => ({
                                  ...current,
                                  meals: current.meals.map((item) =>
                                    item.key === meal.key
                                      ? { ...item, name: event.target.value }
                                      : item,
                                  ),
                                }))
                              }
                            />
                          </Field>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            updateOption(option.key, (current) => ({
                              ...current,
                              meals: current.meals.filter((item) => item.key !== meal.key),
                            }))
                          }
                        >
                          Remove meal
                        </Button>
                      </div>
                      {meal.open
                        ? meal.foods.map((row, foodIndex) => {
                            const chosen = foods.find((item) => item.id === row.foodId);
                            const preview = rows.find((item) => item.key === row.key);
                            return (
                              <div key={row.key} className="grid gap-2">
                                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_8rem_auto] md:items-end">
                                  <Field label="Food" name={`${row.key}-food`}>
                                    <select
                                      id={`${row.key}-food`}
                                      className={cn(controlClass)}
                                      aria-label={`${meal.name || 'Meal'} food ${foodIndex + 1}`}
                                      value={row.foodId}
                                      onChange={(event) =>
                                        updateOption(option.key, (current) => ({
                                          ...current,
                                          meals: current.meals.map((item) =>
                                            item.key === meal.key
                                              ? {
                                                  ...item,
                                                  foods: item.foods.map((food) =>
                                                    food.key === row.key
                                                      ? { ...food, foodId: event.target.value }
                                                      : food,
                                                  ),
                                                }
                                              : item,
                                          ),
                                        }))
                                      }
                                    >
                                      <option value="">Choose a food</option>
                                      {foods.map((food) => (
                                        <option key={food.id} value={food.id}>
                                          {food.name}
                                          {food.portionSize && food.unit
                                            ? ` — ${food.portionSize} ${food.unit}`
                                            : ''}
                                        </option>
                                      ))}
                                    </select>
                                  </Field>
                                  <Field label="Quantity" name={`${row.key}-quantity`}>
                                    <Input
                                      id={`${row.key}-quantity`}
                                      aria-label={`${meal.name || 'Meal'} quantity ${foodIndex + 1}`}
                                      type="number"
                                      min="0.25"
                                      max="20"
                                      step="0.25"
                                      value={row.portions}
                                      onChange={(event) =>
                                        updateOption(option.key, (current) => ({
                                          ...current,
                                          meals: current.meals.map((item) =>
                                            item.key === meal.key
                                              ? {
                                                  ...item,
                                                  foods: item.foods.map((food) =>
                                                    food.key === row.key
                                                      ? { ...food, portions: event.target.value }
                                                      : food,
                                                  ),
                                                }
                                              : item,
                                          ),
                                        }))
                                      }
                                    />
                                  </Field>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                      updateOption(option.key, (current) => ({
                                        ...current,
                                        meals: current.meals.map((item) =>
                                          item.key === meal.key
                                            ? {
                                                ...item,
                                                foods: item.foods.filter(
                                                  (food) => food.key !== row.key,
                                                ),
                                              }
                                            : item,
                                        ),
                                      }))
                                    }
                                  >
                                    Remove food
                                  </Button>
                                </div>
                                {chosen ? (
                                  <p className="text-xs text-muted">
                                    1 portion is {chosen.portionSize} {chosen.unit}
                                  </p>
                                ) : null}
                                {preview ? (
                                  <p className="text-sm text-ink">
                                    {preview.food.name} · {quantityText(preview.food)} ·{' '}
                                    {macroLabel(preview.food)}
                                  </p>
                                ) : null}
                              </div>
                            );
                          })
                        : null}
                      {meal.open && rows.length > 0 ? (
                        <p className="text-sm font-medium">
                          Meal total · {macroLabel(mealTotals(rows.map((row) => row.food)))}
                        </p>
                      ) : null}
                      {meal.open ? (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              updateOption(option.key, (current) => ({
                                ...current,
                                meals: current.meals.map((item) =>
                                  item.key === meal.key
                                    ? { ...item, foods: [...item.foods, createFood()] }
                                    : item,
                                ),
                              }))
                            }
                          >
                            Add food
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              : null}
            {option.open && optionFoods.length > 0 ? (
              <p className="text-sm font-medium">
                Option total · {macroLabel(mealTotals(optionFoods))}
              </p>
            ) : null}
            {option.open ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  updateOption(option.key, (current) => ({
                    ...current,
                    meals: [...current.meals, createMeal('New meal', true)],
                  }))
                }
              >
                Add meal
              </Button>
            ) : null}
          </section>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOptions((current) => [...current, createOption(current.length + 1)])}
        >
          Add option
        </Button>
      </div>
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
