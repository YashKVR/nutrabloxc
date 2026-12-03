import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { mealPlanPdf, pdfFilename } from '@/lib/meal-plan-pdf';
import { getClient } from '@/lib/repository';

/**
 * @param {Request} _request
 * @param {{ params: Promise<{ id: string, planId: string }> }} context
 */
async function readMealPlanPdf(_request, context) {
  const { id, planId } = await context.params;
  const client = await getClient(id);
  if (!client) return NextResponse.json({ error: 'Client not found.' }, { status: 404 });
  const plan = client.mealPlans.find((item) => item.id === planId);
  if (!plan) return NextResponse.json({ error: 'Meal plan not found.' }, { status: 404 });
  const bytes = await mealPlanPdf(plan, client.fullName);
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${pdfFilename(plan.title)}"`,
    },
  });
}

export const GET = withStorage(readMealPlanPdf);
