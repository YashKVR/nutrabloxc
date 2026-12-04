'use client';

import { useState } from 'react';
import { MealPlanForm } from '@/components/meal-plan-form';
import { SectionToggle } from '@/components/section-toggle';
import { Button } from '@/components/ui/button';
import {
  activityLevelDetail,
  activityLevelLabel,
  hasActivityDetails,
  trainingPhaseLabel,
} from '@/lib/activity';
import { macroLabel, mealTotals, quantityText } from '@/lib/food-math';
import { formatDate } from '@/lib/format';

/**
 * @param {import('@/lib/clients').MealSupplement} item
 */
function supplementDose(item) {
  return `${item.quantity} ${item.unitType}${item.strength ? ` · ${item.strength}` : ''}`;
}

/**
 * @param {{
 *   clientId: string,
 *   plan: import('@/lib/clients').MealPlan,
 *   foods: import('@/lib/food-math').Food[],
 *   supplements?: import('@/lib/food-math').Supplement[],
 * }} props
 */
export function SavedMealPlan({ clientId, plan, foods, supplements = [] }) {
  const [editing, setEditing] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(() => plan.options.map(() => true));
  const [mealsOpen, setMealsOpen] = useState(() =>
    plan.options.map((option) => option.meals.map(() => true)),
  );
  const [activityOpen, setActivityOpen] = useState(true);
  const [supplementsOpen, setSupplementsOpen] = useState(true);
  const planActivity = plan.activity;
  const showActivity = hasActivityDetails(planActivity);
  const planSupplements = plan.supplements ?? [];

  /** @param {number} optionIndex */
  function toggleOption(optionIndex) {
    setOptionsOpen((current) =>
      current.map((open, index) => (index === optionIndex ? !open : open)),
    );
  }

  /**
   * @param {number} optionIndex
   * @param {number} mealIndex
   */
  function toggleMeal(optionIndex, mealIndex) {
    setMealsOpen((current) =>
      current.map((meals, index) =>
        index === optionIndex
          ? meals.map((open, position) => (position === mealIndex ? !open : open))
          : meals,
      ),
    );
  }

  if (editing) {
    return (
      <li className="grid gap-3 border-b border-line pb-4 last:border-0">
        <MealPlanForm
          clientId={clientId}
          foods={foods}
          supplements={supplements}
          plan={plan}
          onCancel={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="grid gap-3 border-b border-line pb-4 last:border-0">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{plan.title}</span>
        <span className="text-xs text-muted">{formatDate(plan.date)}</span>
      </span>
      {plan.details ? <p className="text-sm whitespace-pre-wrap text-ink">{plan.details}</p> : null}
      {plan.options.map((option, optionIndex) => (
        <div key={`${plan.id}-option-${optionIndex}`} className="grid gap-2">
          <div className="flex items-center gap-2">
            <SectionToggle
              open={Boolean(optionsOpen[optionIndex])}
              label={`${optionsOpen[optionIndex] ? 'Hide' : 'Show'} saved option ${optionIndex + 1}`}
              onClick={() => toggleOption(optionIndex)}
            />
            <p className="text-sm font-medium text-primary">{option.name}</p>
          </div>
          {optionsOpen[optionIndex]
            ? option.meals.map((meal, mealIndex) => (
                <div key={`${plan.id}-${optionIndex}-${mealIndex}`} className="grid gap-1 pl-4">
                  <div className="flex items-center gap-2">
                    <SectionToggle
                      open={Boolean(mealsOpen[optionIndex]?.[mealIndex])}
                      label={`${mealsOpen[optionIndex]?.[mealIndex] ? 'Hide' : 'Show'} saved option ${optionIndex + 1} meal ${mealIndex + 1}`}
                      onClick={() => toggleMeal(optionIndex, mealIndex)}
                    />
                    <p className="text-sm font-medium">{meal.name}</p>
                  </div>
                  {mealsOpen[optionIndex]?.[mealIndex] ? (
                    <>
                      <ul className="grid gap-1 pl-12 text-sm">
                        {meal.foods.map((food, foodIndex) => (
                          <li key={`${plan.id}-${optionIndex}-${mealIndex}-${foodIndex}`}>
                            {food.foodName} · {quantityText(food)} · {macroLabel(food)}
                          </li>
                        ))}
                      </ul>
                      <p className="pl-12 text-sm text-muted">
                        Meal total · {macroLabel(mealTotals(meal.foods))}
                      </p>
                    </>
                  ) : null}
                </div>
              ))
            : null}
          {optionsOpen[optionIndex] ? (
            <p className="pl-12 text-sm font-medium">
              Option total · {macroLabel(mealTotals(option.meals.flatMap((meal) => meal.foods)))}
            </p>
          ) : null}
        </div>
      ))}
      {showActivity && planActivity ? (
        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <SectionToggle
              open={activityOpen}
              label={`${activityOpen ? 'Hide' : 'Show'} saved activity details`}
              onClick={() => setActivityOpen((open) => !open)}
            />
            <p className="text-sm font-medium text-primary">Activity details</p>
          </div>
          {activityOpen ? (
            <ul className="grid gap-1 pl-4 text-sm">
              {planActivity.level ? (
                <li>
                  {activityLevelLabel(planActivity.level)}
                  {activityLevelDetail(planActivity.level)
                    ? ` · ${activityLevelDetail(planActivity.level)}`
                    : ''}
                </li>
              ) : null}
              <li>{planActivity.athlete ? 'Athlete' : 'Not an athlete'}</li>
              {planActivity.athlete && planActivity.sportName ? (
                <li>Sport · {planActivity.sportName}</li>
              ) : null}
              {planActivity.athlete && planActivity.trainingSessionsWeekly != null ? (
                <li>Training sessions weekly · {planActivity.trainingSessionsWeekly}</li>
              ) : null}
              {planActivity.athlete && planActivity.workoutSessionsWeekly != null ? (
                <li>Workout sessions weekly · {planActivity.workoutSessionsWeekly}</li>
              ) : null}
              {planActivity.athlete && planActivity.trainingPhase ? (
                <li>Phase · {trainingPhaseLabel(planActivity.trainingPhase)}</li>
              ) : null}
              {planActivity.notes ? (
                <li className="whitespace-pre-wrap text-muted">{planActivity.notes}</li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}
      {planSupplements.length > 0 ? (
        <div className="grid gap-2">
          <div className="flex items-center gap-2">
            <SectionToggle
              open={supplementsOpen}
              label={`${supplementsOpen ? 'Hide' : 'Show'} saved supplements`}
              onClick={() => setSupplementsOpen((open) => !open)}
            />
            <p className="text-sm font-medium text-primary">Supplements</p>
          </div>
          {supplementsOpen ? (
            <ul className="grid gap-2 pl-4 text-sm">
              {planSupplements.map((item, index) => (
                <li key={`${plan.id}-supplement-${index}`} className="grid gap-0.5">
                  <span className="font-medium">
                    {item.supplementName} · {supplementDose(item)}
                  </span>
                  {item.timing ? <span className="text-muted">When: {item.timing}</span> : null}
                  {item.instructions ? (
                    <span className="whitespace-pre-wrap text-muted">{item.instructions}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={`/api/clients/${clientId}/meal-plans/${plan.id}/pdf`}>Download PDF</a>
        </Button>
      </div>
    </li>
  );
}
