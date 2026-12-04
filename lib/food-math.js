/** @typedef {Object} Food
 * @property {string} id
 * @property {string} name
 * @property {string} localName
 * @property {string} category
 * @property {string} portionSize
 * @property {string} unit
 * @property {number} calories
 * @property {number} protein
 * @property {number} carbs
 * @property {number} fats
 * @property {number} fibre
 */

/**
 * @typedef {Object} Supplement
 * @property {string} id
 * @property {string} name
 * @property {string} ingredient
 * @property {string} category
 * @property {string} form
 * @property {string} unitType
 * @property {string} strength
 * @property {string} strengthUnit
 * @property {number} doseMin
 * @property {number} doseMax
 * @property {string} timing
 * @property {string} typicalDose
 */

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

/** @param {string} text */
export function parseCsv(text) {
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') cell += char;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((columns) => columns.some((value) => value.trim()));
}

/** @param {string} value */
function numberCell(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** @param {string} text @returns {Food[]} */
export function foodsFromCsv(text) {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const header = rows[0].map((column) => column.trim());
  const index = Object.fromEntries(header.map((name, position) => [name, position]));
  /** @param {string[]} columns @param {string} name */
  const cell = (columns, name) => columns[index[name]] ?? '';
  return rows.slice(1).flatMap((columns) => {
    const id = cell(columns, 'Food ID').trim();
    const name = cell(columns, 'Food Name').trim();
    if (!id || !name) return [];
    return [
      {
        id,
        name,
        localName: cell(columns, 'Hindi/Local Name').trim(),
        category: cell(columns, 'Category').trim() || 'Other',
        portionSize: cell(columns, 'Portion Size').trim(),
        unit: cell(columns, 'Unit').trim(),
        calories: numberCell(cell(columns, 'Calories (kcal)')),
        protein: numberCell(cell(columns, 'Protein (g)')),
        carbs: numberCell(cell(columns, 'Carbs (g)')),
        fats: numberCell(cell(columns, 'Fats (g)')),
        fibre: numberCell(cell(columns, 'Fibre (g)')),
      },
    ];
  });
}

/** @param {string} text @returns {Supplement[]} */
export function supplementsFromCsv(text) {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const header = rows[0].map((column) => column.trim());
  const index = Object.fromEntries(header.map((name, position) => [name, position]));
  /** @param {string[]} columns @param {string} name */
  const cell = (columns, name) => columns[index[name]] ?? '';
  return rows.slice(1).flatMap((columns) => {
    const id = cell(columns, 'Supplement ID').trim();
    const name = cell(columns, 'Supplement Name').trim();
    if (!id || !name) return [];
    const doseMin = numberCell(cell(columns, 'Typical Units per Dose (min)'));
    const doseMax = numberCell(cell(columns, 'Typical Units per Dose (max)'));
    return [
      {
        id,
        name,
        ingredient: cell(columns, 'Generic / Active Ingredient').trim(),
        category: cell(columns, 'Category').trim() || 'Other',
        form: cell(columns, 'Form').trim(),
        unitType: cell(columns, 'Unit Type').trim() || 'unit',
        strength: cell(columns, 'Strength per Unit').trim(),
        strengthUnit: cell(columns, 'Strength Unit').trim(),
        doseMin: doseMin > 0 ? doseMin : 1,
        doseMax: doseMax > 0 ? doseMax : doseMin > 0 ? doseMin : 1,
        timing: cell(columns, 'Timing').trim(),
        typicalDose: cell(columns, 'Typical Adult Dose').trim(),
      },
    ];
  });
}

/**
 * @param {Food} food
 * @param {number} portions
 */
export function scaleFood(food, portions) {
  const count = Math.round(portions * 100) / 100;
  /** @param {number} value */
  const scale = (value) => Math.round(value * count * 10) / 10;
  return {
    portions: count,
    calories: scale(food.calories),
    protein: scale(food.protein),
    carbs: scale(food.carbs),
    fats: scale(food.fats),
    fibre: scale(food.fibre),
  };
}

/**
 * @typedef {Object} MacroCount
 * @property {number} calories
 * @property {number} protein
 * @property {number} carbs
 * @property {number} fats
 * @property {number} fibre
 */

/** @param {MacroCount[]} items */
export function mealTotals(items) {
  return items.reduce(
    (total, item) => ({
      calories: Math.round((total.calories + item.calories) * 10) / 10,
      protein: Math.round((total.protein + item.protein) * 10) / 10,
      carbs: Math.round((total.carbs + item.carbs) * 10) / 10,
      fats: Math.round((total.fats + item.fats) * 10) / 10,
      fibre: Math.round((total.fibre + item.fibre) * 10) / 10,
    }),
    { calories: 0, protein: 0, carbs: 0, fats: 0, fibre: 0 },
  );
}

/** @param {MacroCount} totals */
export function macroLabel(totals) {
  return `${totals.calories} kcal · ${totals.protein} g protein · ${totals.carbs} g carbs · ${totals.fats} g fat · ${totals.fibre} g fibre`;
}

/**
 * @param {{ portions: number, portionSize?: string, unit?: string }} food
 */
export function quantityText(food) {
  const size = [food.portionSize, food.unit].filter(Boolean).join(' ');
  return size ? `${food.portions} × ${size}` : `${food.portions} × portion`;
}
