import { NextResponse } from 'next/server';
import { StorageError } from './storage-error.js';

/** @param {unknown} error */
export function storageFailure(error) {
  if (!(error instanceof StorageError)) return null;
  return NextResponse.json({ error: error.message }, { status: 503 });
}

/** @param {any} handler */
export function withStorage(handler) {
  return async function stored(/** @type {any} */ request, /** @type {any} */ context) {
    try {
      return await handler(request, context);
    } catch (error) {
      const failure = storageFailure(error);
      if (failure) return failure;
      throw error;
    }
  };
}
