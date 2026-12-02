// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  imageContentType,
  isUploadedFile,
  readClientFile,
  saveClientFile,
} from '../lib/uploads.js';
import { useTempDatabase } from './temp-db.js';

describe('uploads', () => {
  useTempDatabase();

  it('stores a file under the client and refuses paths outside that folder', async () => {
    expect(isUploadedFile('notes.txt')).toBe(false);
    expect(isUploadedFile(new File([], 'empty.txt'))).toBe(false);
    const file = new File(['abc'], 'front view?.png', { type: '' });
    expect(isUploadedFile(file)).toBe(true);

    const saved = await saveClientFile('client-1', file);
    expect(saved.type).toBe('image/png');
    expect(saved.name).toBe('front view?.png');
    expect(readClientFile('client-1', saved.storedName)?.toString()).toBe('abc');
    expect(readClientFile('client-1', '../secret')).toBeNull();
    expect(readClientFile('client-1', '..\\secret')).toBeNull();
    expect(readClientFile('client-1', 'nested/file.png')).toBeNull();
    expect(readClientFile('client-1', '')).toBeNull();
    expect(readClientFile('client-1', 'missing.png')).toBeNull();

    expect(imageContentType(new File([], 'a.jpg', { type: '' }))).toBe('image/jpeg');
    expect(imageContentType(new File([], 'a.jpeg', { type: '' }))).toBe('image/jpeg');
    expect(imageContentType(new File([], 'a.gif', { type: '' }))).toBe('image/gif');
    expect(imageContentType(new File([], 'a.webp', { type: '' }))).toBe('image/webp');
    expect(imageContentType(new File([], 'a.txt', { type: '' }))).toBe('');
    expect(imageContentType(new File([], 'a.png', { type: 'image/png' }))).toBe('image/png');
    const blank = new File(['x'], 'placeholder.txt', { type: '' });
    Object.defineProperty(blank, 'name', { value: '' });
    const unnamed = await saveClientFile('client-1', blank);
    expect(unnamed.name).toBe('file');
    expect(unnamed.type).toBe('application/octet-stream');
    expect(unnamed.storedName.endsWith('-file')).toBe(true);
  });
});
