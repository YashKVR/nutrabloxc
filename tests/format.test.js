import { describe, expect, it } from 'vitest';
import { countLabel, displayHeight, displayText, formatDate, formatWhen } from '../lib/format.js';
import { cn } from '../lib/utils.js';

describe('format', () => {
  it('labels counts and dates', () => {
    expect(countLabel(1, 'client', 'clients')).toBe('1 client');
    expect(countLabel(0, 'client', 'clients')).toBe('0 clients');
    expect(formatDate('')).toBe('—');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
    const iso = '2026-03-05T14:30:00.000Z';
    const date = new Date(iso);
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    expect(formatWhen(iso)).toBe(
      `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${hour}:${minute}`,
    );
  });

  it('displays empty values and class names', () => {
    expect(displayHeight(null)).toBe('—');
    expect(displayHeight(undefined)).toBe('—');
    expect(displayHeight(164)).toBe('164 cm');
    expect(displayText('  ')).toBe('—');
    expect(displayText(null)).toBe('—');
    expect(displayText('Vegetarian')).toBe('Vegetarian');
    expect(cn('px-2', 'px-4')).toBe('px-4');
  });
});
