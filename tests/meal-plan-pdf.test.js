// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mealPlanDocument, mealPlanPdf, pdfFilename } from '../lib/meal-plan-pdf.js';

const plan = {
  id: 'plan-1',
  title: 'March plan',
  date: '2026-03-01',
  details: 'Keep variety across the week.',
  createdAt: '2026-03-01T00:00:00.000Z',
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
  it('lists each option separately and downloads a pdf', async () => {
    const blocks = mealPlanDocument(plan, 'Asha Mehta');
    const text = blocks.map((block) => block.text).join('\n');
    expect(text).toContain('March plan');
    expect(text).toContain('Asha Mehta');
    expect(text).toContain('1 Mar 2026');
    expect(text).toContain('Keep variety across the week.');
    expect(text).toContain('Besan (chickpea flour)');
    expect(text).toContain('1 × 0.25 cup');
    const totals = blocks.filter((block) => block.text.startsWith('Option total'));
    expect(totals.map((block) => block.text)).toEqual([
      'Option total  ·  89 kcal · 5.2 g protein · 13.3 g carbs · 1.5 g fat · 2.5 g fibre',
      'Option total  ·  137.6 kcal · 7.2 g protein · 18.6 g carbs · 5 g fat · 2.9 g fibre',
    ]);
    expect(pdfFilename('March plan')).toBe('march-plan.pdf');
    expect(pdfFilename('***')).toBe('meal-plan.pdf');

    const bytes = await mealPlanPdf(plan, 'Asha Mehta');
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe('%PDF-');
  });
});
