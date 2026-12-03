import { NextResponse } from 'next/server';
import { withStorage } from '@/lib/api-error';
import { updateClientMealPlan } from '@/lib/repository';

/**
 * @param {Request} request
 * @param {{ params: Promise<{ id: string, planId: string }> }} context
 */
async function patchMealPlan(request, context) {
  const { id, planId } = await context.params;
  const result = await updateClientMealPlan(id, planId, await request.json());
  if (!result.ok) {
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ errors: result.errors }, { status: 400 });
  }
  return NextResponse.json({ client: result.client, mealPlan: result.mealPlan });
}

export const PATCH = withStorage(patchMealPlan);
