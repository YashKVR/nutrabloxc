// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { mealPlanPages, mealPlanPdf, pdfFilename } from '../lib/meal-plan-pdf.js';

/** @param {string} name @param {number} calories */
function food(name, calories) {
  return {
    foodId: name,
    foodName: name,
    portionSize: '1',
    unit: 'bowl',
    portions: 1,
    calories,
    protein: 4,
    carbs: 18,
    fats: 2,
    fibre: 3,
  };
}

const plan = {
  id: 'plan-1',
  title: 'March plan',
  date: '2026-03-01',
  details: 'Keep variety across the week.',
  createdAt: '2026-03-01T00:00:00.000Z',
  supplements: [
    {
      supplementId: 'SU001',
      supplementName: 'Vitamin D3 60,000 IU sachet (granules)',
      form: 'Sachet (granules)',
      unitType: 'sachet',
      strength: '60000 IU',
      quantity: 1,
      timing: 'With a fat-containing meal',
      instructions: '1 sachet once weekly, mixed in water or milk.',
    },
  ],
  activity: {
    level: 'high',
    athlete: true,
    sportName: 'Cricket',
    trainingSessionsWeekly: 5,
    workoutSessionsWeekly: 3,
    trainingPhase: 'in-season',
    notes: 'Match days on weekends.',
  },
  options: [
    {
      name: 'Option 1',
      meals: [
        {
          name: 'Breakfast',
          foods: [
            {
              foodId: 'IN001',
              foodName: 'Besan (chickpea flour)',
              portionSize: '0.25',
              unit: 'cup',
              portions: 1,
              calories: 89,
              protein: 5.2,
              carbs: 13.3,
              fats: 1.5,
              fibre: 2.5,
            },
          ],
        },
      ],
    },
    {
      name: 'Option 2',
      meals: [
        {
          name: 'Lunch',
          foods: [
            {
              foodId: 'IN012',
              foodName: 'Moong dal tadka (yellow)',
              portionSize: '1',
              unit: 'katori',
              portions: 1,
              calories: 137.6,
              protein: 7.2,
              carbs: 18.6,
              fats: 5,
              fibre: 2.9,
            },
          ],
        },
      ],
    },
  ],
};

describe('meal plan pdf', () => {
  it('puts one option on each page', async () => {
    const sheets = mealPlanPages(plan, 'Asha Mehta');
    expect(sheets).toHaveLength(2);
    expect(sheets[0]).toMatchObject({
      title: 'March plan',
      clientName: 'Asha Mehta',
      date: '1 Mar 2026',
      details: 'Keep variety across the week.',
      optionName: 'Option 1',
    });
    expect(sheets[0].meals[0].foods[0]).toMatchObject({
      name: 'Besan (chickpea flour)',
      quantity: '1 × 0.25 cup',
    });
    expect(sheets[0].optionTotal).toContain('89 kcal');
    expect(sheets[0].optionTotal).not.toContain('137.6');
    expect(sheets[1].optionName).toBe('Option 2');
    expect(sheets[1].optionTotal).toContain('137.6 kcal');
    expect(pdfFilename('March plan')).toBe('march-plan.pdf');
    expect(pdfFilename('***')).toBe('meal-plan.pdf');

    const bytes = await mealPlanPdf(plan, 'Asha Mehta');
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe('%PDF-');
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(4);
  });

  it('continues a long option onto another page instead of sharing it', async () => {
    const longPlan = {
      ...plan,
      details: '',
      options: [
        {
          name: 'Option 1',
          meals: Array.from({ length: 8 }, (_, index) => ({
            name: `Meal ${index + 1}`,
            foods: [food('Steamed vegetable khichdi with spinach', 180), food('Curd', 60)],
          })),
        },
      ],
    };
    const bytes = await mealPlanPdf(longPlan, 'Asha Mehta');
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(1);
    expect(mealPlanPages(longPlan, 'Asha Mehta')).toHaveLength(1);
  });
});
