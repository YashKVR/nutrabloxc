'use client';

import { useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from '@/components/field';
import { SectionToggle } from '@/components/section-toggle';
import { Spinner } from '@/components/spinner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ACTIVITY_LEVELS, TRAINING_PHASES, emptyActivity } from '@/lib/activity';
import { macroLabel, mealTotals, quantityText, scaleFood } from '@/lib/food-math';
import { readJson, SERVER_UNREACHABLE } from '@/lib/read-json';
import { cn } from '@/lib/utils';

const DEFAULT_MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const FOOD_ERROR = 'Name each meal, choose a food, and enter a quantity up to 20.';
const SUPPLEMENT_ERROR = 'Choose a supplement and enter a dose amount up to 20.';

const controlClass =
  'flex h-10 w-full rounded-md border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

/** @typedef {() => string} NextKey */

/** @param {string} key */
function createFood(key) {
  return { key, foodId: '', portions: '1' };
}

/**
 * @param {string} key
 * @param {import('@/lib/food-math').Supplement} [item]
 * @param {Partial<{ quantity: string, timing: string, instructions: string }>} [overrides]
 */
function createSupplement(key, item, overrides = {}) {
  return {
    key,
    supplementId: item?.id ?? '',
    quantity: overrides.quantity ?? (item ? String(item.doseMin) : '1'),
    timing: overrides.timing ?? item?.timing ?? '',
    instructions: overrides.instructions ?? item?.typicalDose ?? '',
  };
}

/**
 * @param {string} formId
 * @param {string} name
 * @param {boolean} [open]
 * @param {string} [suffix]
 */
function createMeal(formId, name, open = false, suffix = 'new') {
  return {
    key: `${formId}-meal-${suffix}`,
    name,
    open,
    foods: [createFood(`${formId}-meal-${suffix}-food-0`)],
  };
}

/** @param {string} formId @param {number} number */
function createOption(formId, number) {
  return {
    key: `${formId}-option-${number}`,
    name: `Option ${number}`,
    open: true,
    meals: DEFAULT_MEALS.map((name, mealIndex) =>
      createMeal(formId, name, false, `option-${number}-${mealIndex}`),
    ),
  };
}

/**
 * @param {string} formId
 * @param {import('@/lib/clients').MealPlan} plan
 */
function optionsFromPlan(formId, plan) {
  return plan.options.map((option, optionIndex) => ({
    key: `${formId}-option-${optionIndex}`,
    name: option.name || `Option ${optionIndex + 1}`,
    open: optionIndex === 0,
    meals: option.meals.map((meal, mealIndex) => ({
      key: `${formId}-option-${optionIndex}-meal-${mealIndex}`,
      name: meal.name,
      open: optionIndex === 0 && mealIndex === 0,
      foods:
        meal.foods.length > 0
          ? meal.foods.map((food, foodIndex) => ({
              key: `${formId}-option-${optionIndex}-meal-${mealIndex}-food-${foodIndex}`,
              foodId: food.foodId,
              portions: String(food.portions),
            }))
          : [createFood(`${formId}-option-${optionIndex}-meal-${mealIndex}-food-0`)],
    })),
  }));
}

/**
 * @param {string} formId
 * @param {import('@/lib/clients').MealPlan} plan
 * @param {import('@/lib/food-math').Supplement[]} catalog
 */
function supplementsFromPlan(formId, plan, catalog) {
  const rows = plan.supplements ?? [];
  if (rows.length === 0) return [createSupplement(`${formId}-supplement-0`)];
  return rows.map((row, index) => {
    const item = catalog.find((entry) => entry.id === row.supplementId);
    return createSupplement(`${formId}-supplement-${index}`, item, {
      quantity: String(row.quantity),
      timing: row.timing,
      instructions: row.instructions,
    });
  });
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
 * @param {ReturnType<typeof createSupplement>[]} rows
 */
function draftSupplements(rows) {
  /** @type {string} */
  let error = '';
  /** @type {Array<{ supplementId: string, quantity: number, timing: string, instructions: string }>} */
  const payload = [];
  for (const row of rows) {
    if (!row.supplementId) continue;
    const quantity = Number(row.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 20) error = SUPPLEMENT_ERROR;
    else {
      payload.push({
        supplementId: row.supplementId,
        quantity,
        timing: row.timing.trim(),
        instructions: row.instructions.trim(),
      });
    }
  }
  return { error, payload };
}

/**
 * @typedef {Object} ActivityFormState
 * @property {import('@/lib/activity').ActivityLevel | ''} level
 * @property {boolean} athlete
 * @property {string} sportName
 * @property {string} trainingSessionsWeekly
 * @property {string} workoutSessionsWeekly
 * @property {import('@/lib/activity').TrainingPhase} trainingPhase
 * @property {string} notes
 */

/**
 * @param {import('@/lib/clients').MealPlan} [plan]
 * @returns {ActivityFormState}
 */
function activityFromPlan(plan) {
  const activity = { ...emptyActivity(), ...(plan?.activity ?? {}) };
  return {
    level: activity.level || '',
    athlete: Boolean(activity.athlete),
    sportName: activity.sportName || '',
    trainingSessionsWeekly:
      activity.trainingSessionsWeekly == null ? '' : String(activity.trainingSessionsWeekly),
    workoutSessionsWeekly:
      activity.workoutSessionsWeekly == null ? '' : String(activity.workoutSessionsWeekly),
    trainingPhase: activity.trainingPhase || '',
    notes: activity.notes || '',
  };
}

/**
 * @param {{
 *   clientId: string,
 *   foods: import('@/lib/food-math').Food[],
 *   supplements?: import('@/lib/food-math').Supplement[],
 *   plan?: import('@/lib/clients').MealPlan,
 *   onCancel?: () => void,
 *   onSaved?: () => void,
 * }} props
 */
export function MealPlanForm({ clientId, foods, supplements = [], plan, onCancel, onSaved }) {
  const router = useRouter();
  const formId = useId();
  const extraKey = useRef(0);
  /** @type {NextKey} */
  const nextKey = () => {
    extraKey.current += 1;
    return `${formId}-extra-${extraKey.current}`;
  };
  const editing = Boolean(plan);
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}));
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [title, setTitle] = useState(plan?.title ?? '');
  const [date, setDate] = useState(plan?.date ?? new Date().toISOString().slice(0, 10));
  const [details, setDetails] = useState(plan?.details ?? '');
  const [options, setOptions] = useState(() =>
    plan ? optionsFromPlan(formId, plan) : [createOption(formId, 1)],
  );
  const [supplementRows, setSupplementRows] = useState(() =>
    plan
      ? supplementsFromPlan(formId, plan, supplements)
      : [createSupplement(`${formId}-supplement-0`)],
  );
  const [supplementsOpen, setSupplementsOpen] = useState(true);
  const [activityOpen, setActivityOpen] = useState(true);
  const [activity, setActivity] = useState(() => activityFromPlan(plan));

  /** @param {string} optionKey @param {(option: ReturnType<typeof createOption>) => ReturnType<typeof createOption>} recipe */
  function updateOption(optionKey, recipe) {
    setOptions((current) =>
      current.map((option) => (option.key === optionKey ? recipe(option) : option)),
    );
  }

  /**
   * @param {string} rowKey
   * @param {(row: ReturnType<typeof createSupplement>) => ReturnType<typeof createSupplement>} recipe
   */
  function updateSupplement(rowKey, recipe) {
    setSupplementRows((current) => current.map((row) => (row.key === rowKey ? recipe(row) : row)));
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function onSubmit(event) {
    event.preventDefault();
    const draft = draftPayload(options);
    const supplementDraft = draftSupplements(supplementRows);
    if (draft.error || supplementDraft.error) {
      setFailed(true);
      setErrors({
        ...(draft.error ? { options: draft.error } : {}),
        ...(supplementDraft.error ? { supplements: supplementDraft.error } : {}),
      });
      setMessage(draft.error || supplementDraft.error);
      return;
    }
    setPending(true);
    setMessage('');
    setFailed(false);
    const url = editing
      ? `/api/clients/${clientId}/meal-plans/${plan?.id}`
      : `/api/clients/${clientId}/meal-plans`;
    try {
      const response = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title,
          date,
          details,
          options: draft.payload,
          supplements: supplementDraft.payload,
          activity: {
            level: activity.level,
            athlete: activity.athlete,
            sportName: activity.sportName,
            trainingSessionsWeekly: activity.trainingSessionsWeekly,
            workoutSessionsWeekly: activity.workoutSessionsWeekly,
            trainingPhase: activity.trainingPhase,
            notes: activity.notes,
          },
        }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        setErrors(data.errors ?? {});
        setFailed(true);
        setMessage(
          data.error ||
            data.errors?.options ||
            data.errors?.supplements ||
            data.errors?.activity ||
            'Check the highlighted fields.',
        );
        return;
      }
      setErrors({});
      setFailed(false);
      setMessage(editing ? 'Meal plan updated.' : 'Meal plan saved.');
      if (!editing) {
        setTitle('');
        setDate(new Date().toISOString().slice(0, 10));
        setDetails('');
        setOptions([createOption(formId, 1)]);
        setSupplementRows([createSupplement(`${formId}-supplement-0`)]);
        setActivity(activityFromPlan());
      }
      onSaved?.();
      router.refresh();
    } catch {
      setFailed(true);
      setMessage(SERVER_UNREACHABLE);
    } finally {
      setPending(false);
    }
  }

  const titleId = editing ? `edit-meal-title-${plan?.id}` : 'meal-title';
  const dateId = editing ? `edit-meal-date-${plan?.id}` : 'meal-date';
  const noteId = editing ? `edit-meal-note-${plan?.id}` : 'meal-note';

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <h3 className="text-base font-medium">{editing ? 'Edit meal plan' : 'Add a meal plan'}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Meal plan title" name={titleId} error={errors.title}>
          <Input
            id={titleId}
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${titleId}-error` : undefined}
          />
        </Field>
        <Field label="Meal plan date" name={dateId} error={errors.date}>
          <Input
            id={dateId}
            name="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? `${dateId}-error` : undefined}
          />
        </Field>
        <Field label="Note" name={noteId} error={errors.details} className="md:col-span-2">
          <Textarea
            id={noteId}
            name="details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Optional note"
          />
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
                                    ? {
                                        ...item,
                                        foods: [...item.foods, createFood(nextKey())],
                                      }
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
                    meals: [...current.meals, createMeal(formId, 'New meal', true, nextKey())],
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
          onClick={() =>
            setOptions((current) => {
              const number = current.length + 1;
              const optionKey = nextKey();
              return [
                ...current,
                {
                  key: optionKey,
                  name: `Option ${number}`,
                  open: true,
                  meals: DEFAULT_MEALS.map((name, mealIndex) => ({
                    key: `${optionKey}-meal-${mealIndex}`,
                    name,
                    open: false,
                    foods: [createFood(`${optionKey}-meal-${mealIndex}-food-0`)],
                  })),
                },
              ];
            })
          }
        >
          Add option
        </Button>
      </div>
      <section className="grid gap-4 rounded-md border border-line p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-48 flex-1 items-end gap-2">
            <SectionToggle
              open={activityOpen}
              label={`${activityOpen ? 'Hide' : 'Show'} activity details`}
              onClick={() => setActivityOpen((open) => !open)}
            />
            <p className="pb-2 text-sm font-medium">Activity details</p>
          </div>
        </div>
        {errors.activity ? (
          <p role="alert" className="text-sm text-danger">
            {errors.activity}
          </p>
        ) : null}
        {activityOpen ? (
          <div className="grid gap-4 border-t border-line pt-4">
            <fieldset className="grid gap-3">
              <legend className="text-sm font-medium text-ink">Daily activity level</legend>
              <p className="text-xs text-muted">
                Choose one level that best matches this client for this plan.
              </p>
              <div className="grid gap-2">
                {ACTIVITY_LEVELS.map((item) => {
                  const selected = activity.level === item.id;
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-3',
                        selected ? 'border-primary bg-accent/40' : 'border-line bg-card',
                      )}
                    >
                      <input
                        type="radio"
                        name={editing ? `activity-level-${plan?.id}` : 'activity-level'}
                        className="mt-1"
                        checked={selected}
                        onChange={() => setActivity((current) => ({ ...current, level: item.id }))}
                      />
                      <span className="grid gap-0.5">
                        <span className="text-sm font-medium text-ink">{item.label}</span>
                        <span className="text-xs text-muted">{item.detail}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {activity.level ? (
                <button
                  type="button"
                  className="justify-self-start text-sm text-primary"
                  onClick={() => setActivity((current) => ({ ...current, level: '' }))}
                >
                  Clear activity level
                </button>
              ) : null}
            </fieldset>
            <div className="grid gap-2">
              <p className="text-sm font-medium text-ink">Client type</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  aria-pressed={!activity.athlete}
                  className={cn(
                    'rounded-md border px-3 py-3 text-left',
                    !activity.athlete ? 'border-primary bg-accent' : 'border-line bg-card',
                  )}
                  onClick={() => setActivity((current) => ({ ...current, athlete: false }))}
                >
                  <span className="block text-sm font-medium text-ink">Not an athlete</span>
                  <span className="mt-0.5 block text-xs text-muted">General nutrition</span>
                </button>
                <button
                  type="button"
                  aria-pressed={activity.athlete}
                  className={cn(
                    'rounded-md border px-3 py-3 text-left',
                    activity.athlete ? 'border-primary bg-accent' : 'border-line bg-card',
                  )}
                  onClick={() => setActivity((current) => ({ ...current, athlete: true }))}
                >
                  <span className="block text-sm font-medium text-ink">Athlete</span>
                  <span className="mt-0.5 block text-xs text-muted">Sports nutrition details</span>
                </button>
              </div>
            </div>
            {activity.athlete ? (
              <div className="grid gap-3 border-t border-line pt-4">
                <Field label="Sport name" name={editing ? `sport-${plan?.id}` : 'sport'}>
                  <Input
                    id={editing ? `sport-${plan?.id}` : 'sport'}
                    aria-label="Sport name"
                    value={activity.sportName}
                    onChange={(event) =>
                      setActivity((current) => ({ ...current, sportName: event.target.value }))
                    }
                    placeholder="e.g. Cricket, Running, Football"
                  />
                </Field>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field
                    label="Training sessions weekly"
                    name={editing ? `training-sessions-${plan?.id}` : 'training-sessions'}
                  >
                    <Input
                      id={editing ? `training-sessions-${plan?.id}` : 'training-sessions'}
                      aria-label="Training sessions weekly"
                      type="number"
                      min="0"
                      max="21"
                      step="1"
                      value={activity.trainingSessionsWeekly}
                      onChange={(event) =>
                        setActivity((current) => ({
                          ...current,
                          trainingSessionsWeekly: event.target.value,
                        }))
                      }
                      placeholder="Skill / sport sessions"
                    />
                  </Field>
                  <Field
                    label="Workout sessions weekly"
                    name={editing ? `workout-sessions-${plan?.id}` : 'workout-sessions'}
                  >
                    <Input
                      id={editing ? `workout-sessions-${plan?.id}` : 'workout-sessions'}
                      aria-label="Workout sessions weekly"
                      type="number"
                      min="0"
                      max="21"
                      step="1"
                      value={activity.workoutSessionsWeekly}
                      onChange={(event) =>
                        setActivity((current) => ({
                          ...current,
                          workoutSessionsWeekly: event.target.value,
                        }))
                      }
                      placeholder="Gym / S&C sessions"
                    />
                  </Field>
                </div>
                <Field
                  label="Training phase"
                  name={editing ? `training-phase-${plan?.id}` : 'training-phase'}
                >
                  <select
                    id={editing ? `training-phase-${plan?.id}` : 'training-phase'}
                    className={cn(controlClass)}
                    aria-label="Training phase"
                    value={activity.trainingPhase}
                    onChange={(event) =>
                      setActivity((current) => ({
                        ...current,
                        trainingPhase: /** @type {import('@/lib/activity').TrainingPhase} */ (
                          event.target.value
                        ),
                      }))
                    }
                  >
                    {TRAINING_PHASES.map((phase) => (
                      <option key={phase.id || 'none'} value={phase.id}>
                        {phase.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Activity notes"
                  name={editing ? `activity-notes-${plan?.id}` : 'activity-notes'}
                >
                  <Textarea
                    id={editing ? `activity-notes-${plan?.id}` : 'activity-notes'}
                    aria-label="Activity notes"
                    value={activity.notes}
                    onChange={(event) =>
                      setActivity((current) => ({ ...current, notes: event.target.value }))
                    }
                    placeholder="Schedule, position, competition dates, recovery needs"
                  />
                </Field>
              </div>
            ) : (
              <Field
                label="Activity notes"
                name={editing ? `activity-notes-${plan?.id}` : 'activity-notes'}
              >
                <Textarea
                  id={editing ? `activity-notes-${plan?.id}` : 'activity-notes'}
                  aria-label="Activity notes"
                  value={activity.notes}
                  onChange={(event) =>
                    setActivity((current) => ({ ...current, notes: event.target.value }))
                  }
                  placeholder="Optional notes on movement, steps, or lifestyle"
                />
              </Field>
            )}
          </div>
        ) : null}
      </section>
      <section className="grid gap-4 rounded-md border border-line p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-48 flex-1 items-end gap-2">
            <SectionToggle
              open={supplementsOpen}
              label={`${supplementsOpen ? 'Hide' : 'Show'} supplements`}
              onClick={() => setSupplementsOpen((open) => !open)}
            />
            <p className="pb-2 text-sm font-medium">Supplements</p>
          </div>
        </div>
        {errors.supplements ? (
          <p role="alert" className="text-sm text-danger">
            {errors.supplements}
          </p>
        ) : null}
        {supplementsOpen
          ? supplementRows.map((row, rowIndex) => {
              const chosen = supplements.find((item) => item.id === row.supplementId);
              return (
                <div key={row.key} className="grid gap-3 border-t border-line pt-4">
                  <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_8rem_auto] md:items-end">
                    <Field label="Supplement" name={`${row.key}-supplement`}>
                      <select
                        id={`${row.key}-supplement`}
                        className={cn(controlClass)}
                        aria-label={`Supplement ${rowIndex + 1}`}
                        value={row.supplementId}
                        onChange={(event) => {
                          const item = supplements.find((entry) => entry.id === event.target.value);
                          updateSupplement(row.key, (current) =>
                            createSupplement(current.key, item),
                          );
                        }}
                      >
                        <option value="">Choose a supplement</option>
                        {supplements.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                            {item.form ? ` — ${item.form}` : ''}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label={chosen ? `Dose (${chosen.unitType})` : 'Dose'}
                      name={`${row.key}-quantity`}
                    >
                      <Input
                        id={`${row.key}-quantity`}
                        aria-label={`Supplement ${rowIndex + 1} dose`}
                        type="number"
                        min="0.25"
                        max="20"
                        step="0.25"
                        value={row.quantity}
                        onChange={(event) =>
                          updateSupplement(row.key, (current) => ({
                            ...current,
                            quantity: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setSupplementRows((current) =>
                          current.length === 1
                            ? [createSupplement(`${formId}-supplement-0`)]
                            : current.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  {chosen ? (
                    <p className="text-xs text-muted">
                      {[chosen.strength, chosen.strengthUnit].filter(Boolean).join(' ')}
                      {chosen.ingredient ? ` · ${chosen.ingredient}` : ''}
                    </p>
                  ) : null}
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="When to take" name={`${row.key}-timing`}>
                      <Input
                        id={`${row.key}-timing`}
                        aria-label={`Supplement ${rowIndex + 1} when to take`}
                        value={row.timing}
                        onChange={(event) =>
                          updateSupplement(row.key, (current) => ({
                            ...current,
                            timing: event.target.value,
                          }))
                        }
                        placeholder="e.g. With breakfast"
                      />
                    </Field>
                    <Field
                      label="How to take"
                      name={`${row.key}-instructions`}
                      className="md:col-span-2"
                    >
                      <Textarea
                        id={`${row.key}-instructions`}
                        aria-label={`Supplement ${rowIndex + 1} how to take`}
                        value={row.instructions}
                        onChange={(event) =>
                          updateSupplement(row.key, (current) => ({
                            ...current,
                            instructions: event.target.value,
                          }))
                        }
                        placeholder="Dose and instructions"
                      />
                    </Field>
                  </div>
                </div>
              );
            })
          : null}
        {supplementsOpen ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setSupplementRows((current) => [...current, createSupplement(nextKey())])
            }
          >
            Add supplement
          </Button>
        ) : null}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : null}
          {pending ? 'Saving...' : editing ? 'Save changes' : 'Save diet'}
        </Button>
        {editing && onCancel ? (
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        {message ? (
          <p role={failed ? 'alert' : 'status'} className="text-sm text-muted">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
