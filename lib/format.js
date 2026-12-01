const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * @param {number} count
 * @param {string} singular
 * @param {string} plural
 */
export function countLabel(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** @param {string} isoDate */
export function formatDate(isoDate) {
  if (!isoDate) return '—';
  const [year, month, day] = isoDate.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

/** @param {string} iso */
export function formatWhen(iso) {
  const date = new Date(iso);
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hour}:${minute}`;
}

/** @param {number | null | undefined} heightCm */
export function displayHeight(heightCm) {
  if (heightCm === null || heightCm === undefined) return '—';
  return `${heightCm} cm`;
}

/** @param {string | null | undefined} value */
export function displayText(value) {
  const text = String(value ?? '').trim();
  return text || '—';
}
