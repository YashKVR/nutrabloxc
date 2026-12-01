/**
 * @typedef {Object} HistoryEntry
 * @property {string} id
 * @property {'created' | 'updated' | 'progress' | 'report'} type
 * @property {string} at
 * @property {string} message
 */

/**
 * @typedef {Object} ProgressEntry
 * @property {string} id
 * @property {string} date
 * @property {number} weightKg
 * @property {string} notes
 * @property {string} createdAt
 */

/**
 * @typedef {Object} ReportEntry
 * @property {string} id
 * @property {string} title
 * @property {string} date
 * @property {string} summary
 * @property {string} createdAt
 */

/**
 * @typedef {Object} Client
 * @property {string} id
 * @property {string} fullName
 * @property {string} email
 * @property {string} phone
 * @property {string} dateOfBirth
 * @property {number | null} heightCm
 * @property {string} goal
 * @property {string} dietaryPreferences
 * @property {string} allergies
 * @property {string} notes
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {ProgressEntry[]} progress
 * @property {ReportEntry[]} reports
 * @property {HistoryEntry[]} history
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @typedef {'fullName' | 'email' | 'phone' | 'dateOfBirth' | 'goal' | 'dietaryPreferences' | 'allergies' | 'notes'} TextField
 */

/** @type {Array<{ key: TextField, label: string }>} */
const TEXT_FIELDS = [
  { key: 'fullName', label: 'name' },
  { key: 'email', label: 'email' },
  { key: 'phone', label: 'phone' },
  { key: 'dateOfBirth', label: 'date of birth' },
  { key: 'goal', label: 'goal' },
  { key: 'dietaryPreferences', label: 'dietary preferences' },
  { key: 'allergies', label: 'allergies' },
  { key: 'notes', label: 'notes' },
];

/** @param {unknown} value */
function asText(value) {
  return String(value ?? '').trim();
}

/**
 * @param {unknown} value
 * @param {{ required: boolean, label: string }} options
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
function parseDate(value, options) {
  const text = asText(value);
  if (!text) {
    if (options.required) return { ok: false, error: `${options.label} is required.` };
    return { ok: true, value: '' };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return { ok: false, error: `${options.label} must be a real date.` };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!valid) return { ok: false, error: `${options.label} must be a real date.` };
  return { ok: true, value: text };
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, value: number | null } | { ok: false, error: string }}
 */
function parseHeight(value) {
  const text = asText(value);
  if (!text) return { ok: true, value: null };
  const height = Number(text);
  if (!Number.isFinite(height) || height <= 0 || height > 300) {
    return { ok: false, error: 'Height must be a positive number of centimetres.' };
  }
  return { ok: true, value: Math.round(height * 10) / 10 };
}

/**
 * @param {unknown} value
 * @returns {{ ok: true, value: number } | { ok: false, error: string }}
 */
function parseWeight(value) {
  const text = asText(value);
  if (!text) return { ok: false, error: 'Weight is required.' };
  const weight = Number(text);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 500) {
    return { ok: false, error: 'Weight must be a positive number of kilograms.' };
  }
  return { ok: true, value: Math.round(weight * 10) / 10 };
}

/**
 * @param {Record<string, unknown>} input
 */
export function normalizeClient(input) {
  /** @type {Record<string, string>} */
  const errors = {};
  const fullName = asText(input.fullName);
  if (!fullName) errors.fullName = 'Name is required.';
  const email = asText(input.email);
  if (email && !EMAIL.test(email)) errors.email = 'Enter a valid email address.';
  const dateOfBirth = parseDate(input.dateOfBirth, { required: false, label: 'Date of birth' });
  if (!dateOfBirth.ok) errors.dateOfBirth = dateOfBirth.error;
  const height = parseHeight(input.heightCm);
  if (!height.ok) errors.heightCm = height.error;

  return {
    errors,
    value: {
      fullName,
      email,
      phone: asText(input.phone),
      dateOfBirth: dateOfBirth.ok ? dateOfBirth.value : '',
      heightCm: height.ok ? height.value : null,
      goal: asText(input.goal),
      dietaryPreferences: asText(input.dietaryPreferences),
      allergies: asText(input.allergies),
      notes: asText(input.notes),
    },
  };
}

/**
 * @param {HistoryEntry['type']} type
 * @param {string} id
 * @param {string} at
 * @param {string} message
 * @returns {HistoryEntry}
 */
function historyEntry(type, id, at, message) {
  return { type, id, at, message };
}

/**
 * @typedef {{ ok: false, errors: Record<string, string> }} InvalidInput
 */

/**
 * @param {Record<string, unknown>} input
 * @param {{ id: string, now: string }} meta
 * @returns {InvalidInput | { ok: true, client: Client }}
 */
export function buildClient(input, meta) {
  const normalized = normalizeClient(input);
  if (Object.keys(normalized.errors).length > 0) return { ok: false, errors: normalized.errors };
  return {
    ok: true,
    client: {
      id: meta.id,
      ...normalized.value,
      createdAt: meta.now,
      updatedAt: meta.now,
      progress: [],
      reports: [],
      history: [historyEntry('created', `${meta.id}-created`, meta.now, 'Client record created.')],
    },
  };
}

/**
 * @param {Client} client
 * @param {Record<string, unknown>} input
 * @param {{ now: string, historyId: string }} meta
 * @returns {InvalidInput | { ok: true, changed: boolean, client: Client }}
 */
export function applyClientUpdate(client, input, meta) {
  const normalized = normalizeClient(input);
  if (Object.keys(normalized.errors).length > 0) return { ok: false, errors: normalized.errors };

  /** @type {string[]} */
  const changes = [];
  for (const field of TEXT_FIELDS) {
    if (client[field.key] !== normalized.value[field.key]) changes.push(field.label);
  }
  if (client.heightCm !== normalized.value.heightCm) changes.push('height');
  if (changes.length === 0) return { ok: true, client, changed: false };

  return {
    ok: true,
    changed: true,
    client: {
      ...client,
      ...normalized.value,
      updatedAt: meta.now,
      history: [
        ...client.history,
        historyEntry('updated', meta.historyId, meta.now, `Updated ${changes.join(', ')}.`),
      ],
    },
  };
}

/** @param {ProgressEntry[]} progress */
export function sortProgress(progress) {
  return [...progress].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
}

/** @param {ReportEntry[]} reports */
export function sortReports(reports) {
  return [...reports].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
}

/**
 * @param {Client} client
 * @param {Record<string, unknown>} input
 * @param {{ id: string, historyId: string, now: string }} meta
 * @returns {InvalidInput | { ok: true, entry: ProgressEntry, client: Client }}
 */
export function addProgress(client, input, meta) {
  /** @type {Record<string, string>} */
  const errors = {};
  const date = parseDate(input.date, { required: true, label: 'Date' });
  if (!date.ok) errors.date = date.error;
  const weight = parseWeight(input.weightKg);
  if (!weight.ok) errors.weightKg = weight.error;
  if (!date.ok || !weight.ok) return { ok: false, errors };

  const entry = {
    id: meta.id,
    date: date.value,
    weightKg: weight.value,
    notes: asText(input.notes),
    createdAt: meta.now,
  };
  return {
    ok: true,
    entry,
    client: {
      ...client,
      updatedAt: meta.now,
      progress: sortProgress([...client.progress, entry]),
      history: [
        ...client.history,
        historyEntry(
          'progress',
          meta.historyId,
          meta.now,
          `Progress recorded: ${entry.weightKg} kg on ${entry.date}.`,
        ),
      ],
    },
  };
}

/**
 * @param {Client} client
 * @param {Record<string, unknown>} input
 * @param {{ id: string, historyId: string, now: string }} meta
 * @returns {InvalidInput | { ok: true, report: ReportEntry, client: Client }}
 */
export function addReport(client, input, meta) {
  /** @type {Record<string, string>} */
  const errors = {};
  const title = asText(input.title);
  if (!title) errors.title = 'Title is required.';
  const date = parseDate(input.date, { required: true, label: 'Date' });
  if (!date.ok) errors.date = date.error;
  const summary = asText(input.summary);
  if (!summary) errors.summary = 'Summary is required.';
  if (!title || !date.ok || !summary) return { ok: false, errors };

  const report = {
    id: meta.id,
    title,
    date: date.value,
    summary,
    createdAt: meta.now,
  };
  return {
    ok: true,
    report,
    client: {
      ...client,
      updatedAt: meta.now,
      reports: sortReports([...client.reports, report]),
      history: [
        ...client.history,
        historyEntry('report', meta.historyId, meta.now, `Report added: ${title}.`),
      ],
    },
  };
}

/** @param {Client} client */
export function latestWeight(client) {
  const sorted = sortProgress(client.progress);
  return sorted.at(-1) ?? null;
}

/**
 * @param {ProgressEntry[]} progress
 * @returns {{ first: number, last: number, delta: number } | null}
 */
export function weightChange(progress) {
  const sorted = sortProgress(progress);
  if (sorted.length < 2) return null;
  const first = sorted[0].weightKg;
  const last = sorted[sorted.length - 1].weightKg;
  return { first, last, delta: Math.round((last - first) * 10) / 10 };
}

/** @param {ProgressEntry[]} progress */
export function weightChangeSummary(progress) {
  const change = weightChange(progress);
  if (!change) return null;
  if (change.delta === 0) return 'No change from the first record.';
  if (change.delta < 0) return `Down ${Math.abs(change.delta)} kg from the first record.`;
  return `Up ${change.delta} kg from the first record.`;
}

/** @param {Client[]} clients */
export function summarizeClients(clients) {
  return {
    clientCount: clients.length,
    progressCount: clients.reduce((total, client) => total + client.progress.length, 0),
    reportCount: clients.reduce((total, client) => total + client.reports.length, 0),
  };
}

/**
 * @param {Client[]} clients
 * @param {string} query
 */
export function searchClients(clients, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return clients;
  return clients.filter((client) =>
    [
      client.fullName,
      client.email,
      client.phone,
      client.goal,
      client.dietaryPreferences,
      client.allergies,
    ]
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
}

/**
 * @param {ProgressEntry[]} progress
 * @param {{ width?: number, height?: number }} [options]
 */
export function buildWeightChart(progress, options = {}) {
  const width = options.width ?? 640;
  const height = options.height ?? 160;
  const sorted = sortProgress(progress);
  if (sorted.length === 0) return { width, height, points: [], line: '' };

  const weights = sorted.map((entry) => entry.weightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const span = max - min || 1;
  const pad = 12;
  const points = sorted.map((entry, index) => {
    const x =
      sorted.length === 1 ? width / 2 : pad + (index / (sorted.length - 1)) * (width - pad * 2);
    const y = height - pad - ((entry.weightKg - min) / span) * (height - pad * 2);
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      date: entry.date,
      weightKg: entry.weightKg,
    };
  });
  return {
    width,
    height,
    points,
    line: points.map((point) => `${point.x},${point.y}`).join(' '),
  };
}
