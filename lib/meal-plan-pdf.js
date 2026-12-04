import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  activityLevelDetail,
  activityLevelLabel,
  hasActivityDetails,
  trainingPhaseLabel,
} from './activity.js';
import { formatDate } from './format.js';
import { macroLabel, mealTotals, quantityText } from './food-math.js';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const HEADER_HEIGHT = 116;
const FOOTER_LIMIT = 58;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const PAPER = rgb(243 / 255, 240 / 255, 232 / 255);
const INK = rgb(23 / 255, 36 / 255, 30 / 255);
const MUTED = rgb(92 / 255, 106 / 255, 98 / 255);
const LINE = rgb(221 / 255, 212 / 255, 198 / 255);
const GREEN = rgb(27 / 255, 107 / 255, 69 / 255);
const ACCENT = rgb(231 / 255, 242 / 255, 235 / 255);
const CREAM = rgb(247 / 255, 251 / 255, 248 / 255);

/** @param {string} value */
function pdfSafe(value) {
  return String(value ?? '').replace(/[^\t\n\r\x20-\x7E\u00A0-\u00FF]/g, '');
}

/**
 * @param {string} text
 * @param {import('pdf-lib').PDFFont} font
 * @param {number} size
 * @param {number} width
 */
function wrap(text, font, size, width) {
  /** @type {string[]} */
  const lines = [];
  for (const paragraph of pdfSafe(text).split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) line = next;
      else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * @param {import('./clients.js').MealPlan} plan
 * @param {string} clientName
 */
export function mealPlanPages(plan, clientName) {
  const shared = {
    title: plan.title,
    clientName,
    date: formatDate(plan.date),
    details: plan.details ?? '',
  };
  const options = plan.options ?? [];
  if (options.length === 0) return [{ ...shared, optionName: '', meals: [], optionTotal: '' }];
  return options.map((option) => ({
    ...shared,
    optionName: option.name,
    meals: option.meals.map((meal) => ({
      name: meal.name,
      foods: meal.foods.map((food) => ({
        name: food.foodName,
        quantity: quantityText(food),
        macros: macroLabel(food),
      })),
      total: macroLabel(mealTotals(meal.foods)),
    })),
    optionTotal: macroLabel(mealTotals(option.meals.flatMap((meal) => meal.foods))),
  }));
}

/** @param {string} title */
export function pdfFilename(title) {
  const slug = pdfSafe(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'meal-plan'}.pdf`;
}

/**
 * @param {import('pdf-lib').PDFPage} page
 * @param {{ sans: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {boolean} continued
 */
function paintChrome(page, fonts, sheet, continued) {
  page.drawRectangle({
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    color: PAPER,
  });
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - HEADER_HEIGHT,
    width: PAGE_WIDTH,
    height: HEADER_HEIGHT,
    color: GREEN,
  });
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - HEADER_HEIGHT - 5,
    width: PAGE_WIDTH,
    height: 5,
    color: ACCENT,
  });
  page.drawText('MEAL PLAN', {
    x: MARGIN,
    y: PAGE_HEIGHT - 36,
    size: 9,
    font: fonts.sans,
    color: CREAM,
  });
  const date = pdfSafe(sheet.date);
  const dateWidth = fonts.sans.widthOfTextAtSize(date, 11);
  page.drawText(date, {
    x: PAGE_WIDTH - MARGIN - dateWidth,
    y: PAGE_HEIGHT - 36,
    size: 11,
    font: fonts.sans,
    color: CREAM,
  });
  page.drawText(pdfSafe(sheet.title) || 'Meal plan', {
    x: MARGIN,
    y: PAGE_HEIGHT - 64,
    size: 22,
    font: fonts.serif,
    color: CREAM,
  });
  page.drawText(pdfSafe(sheet.clientName), {
    x: MARGIN,
    y: PAGE_HEIGHT - 88,
    size: 12,
    font: fonts.sans,
    color: CREAM,
  });
  if (continued && sheet.optionName) {
    page.drawText(pdfSafe(`Continued · ${sheet.optionName}`), {
      x: MARGIN,
      y: PAGE_HEIGHT - 106,
      size: 9,
      font: fonts.sans,
      color: CREAM,
    });
  }
  const footer = pdfSafe(sheet.optionName || sheet.title);
  if (footer) {
    page.drawText(footer, {
      x: MARGIN,
      y: 28,
      size: 8,
      font: fonts.sans,
      color: MUTED,
    });
  }
}

/**
 * @param {import('./clients.js').MealPlan} plan
 * @param {string} clientName
 */
export async function mealPlanPdf(plan, clientName) {
  const pdf = await PDFDocument.create();
  const fonts = {
    sans: await pdf.embedFont(StandardFonts.Helvetica),
    sansBold: await pdf.embedFont(StandardFonts.HelveticaBold),
    serif: await pdf.embedFont(StandardFonts.TimesRomanBold),
  };
  pdf.setTitle(pdfSafe(plan.title) || 'Meal plan');
  pdf.setAuthor(pdfSafe(clientName));

  for (const sheet of mealPlanPages(plan, clientName)) {
    let cursor = openPage(pdf, fonts, sheet, false);
    if (sheet.details) {
      for (const line of wrap(sheet.details, fonts.sans, 11, CONTENT_WIDTH)) {
        cursor = ensure(pdf, fonts, sheet, cursor, 18);
        cursor.page.drawText(line, {
          x: MARGIN,
          y: cursor.y - 12,
          size: 11,
          font: fonts.sans,
          color: MUTED,
        });
        cursor.y -= 16;
      }
      cursor.y -= 10;
    }
    if (sheet.optionName) cursor = drawOptionHeading(pdf, fonts, sheet, cursor);
    for (const meal of sheet.meals) cursor = drawMeal(pdf, fonts, sheet, cursor, meal);
    if (sheet.optionTotal)
      cursor = drawTotalBar(pdf, fonts, sheet, cursor, sheet.optionTotal, true);
  }

  const planSupplements = plan.supplements ?? [];
  if (planSupplements.length > 0) {
    const sheet = {
      title: plan.title,
      clientName,
      date: formatDate(plan.date),
      details: '',
      optionName: 'Supplements',
      meals: [],
      optionTotal: '',
    };
    let cursor = openPage(pdf, fonts, sheet, false);
    cursor = drawOptionHeading(pdf, fonts, sheet, cursor);
    for (const item of planSupplements) {
      cursor = drawSupplement(pdf, fonts, sheet, cursor, item);
    }
  }

  if (hasActivityDetails(plan.activity)) {
    const sheet = {
      title: plan.title,
      clientName,
      date: formatDate(plan.date),
      details: '',
      optionName: 'Activity details',
      meals: [],
      optionTotal: '',
    };
    let cursor = openPage(pdf, fonts, sheet, false);
    cursor = drawOptionHeading(pdf, fonts, sheet, cursor);
    cursor = drawActivity(
      pdf,
      fonts,
      sheet,
      cursor,
      /** @type {import('./activity.js').MealActivity} */ (plan.activity),
    );
  }

  const pages = pdf.getPages();
  pages.forEach((page, index) => {
    const label = `${index + 1} / ${pages.length}`;
    const width = fonts.sans.widthOfTextAtSize(label, 8);
    page.drawText(label, {
      x: PAGE_WIDTH - MARGIN - width,
      y: 28,
      size: 8,
      font: fonts.sans,
      color: MUTED,
    });
  });

  return pdf.save();
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {boolean} continued
 */
function openPage(pdf, fonts, sheet, continued) {
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  paintChrome(page, fonts, sheet, continued);
  return { page, y: PAGE_HEIGHT - HEADER_HEIGHT - 36 };
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {number} height
 */
function ensure(pdf, fonts, sheet, cursor, height) {
  if (cursor.y - height >= FOOTER_LIMIT) return cursor;
  return openPage(pdf, fonts, sheet, true);
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 */
function drawOptionHeading(pdf, fonts, sheet, cursor) {
  cursor = ensure(pdf, fonts, sheet, cursor, 42);
  cursor.page.drawText(pdfSafe(sheet.optionName), {
    x: MARGIN,
    y: cursor.y - 20,
    size: 20,
    font: fonts.serif,
    color: INK,
  });
  cursor.page.drawRectangle({
    x: MARGIN,
    y: cursor.y - 30,
    width: 52,
    height: 2.5,
    color: GREEN,
  });
  cursor.y -= 52;
  return cursor;
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {string} label
 * @param {string} value
 */
function drawActivityRow(pdf, fonts, sheet, cursor, label, value) {
  if (!value) return cursor;
  const labelText = pdfSafe(label);
  const valueLines = wrap(value, fonts.sans, 11, CONTENT_WIDTH);
  cursor = ensure(pdf, fonts, sheet, cursor, 18 + valueLines.length * 15);
  cursor.page.drawText(labelText, {
    x: MARGIN,
    y: cursor.y - 12,
    size: 9,
    font: fonts.sansBold,
    color: GREEN,
  });
  cursor.y -= 16;
  for (const line of valueLines) {
    cursor.page.drawText(line, {
      x: MARGIN,
      y: cursor.y - 12,
      size: 11,
      font: fonts.sans,
      color: INK,
    });
    cursor.y -= 15;
  }
  cursor.y -= 8;
  return cursor;
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {import('./activity.js').MealActivity} activity
 */
function drawActivity(pdf, fonts, sheet, cursor, activity) {
  if (activity.level) {
    const detail = activityLevelDetail(activity.level);
    cursor = drawActivityRow(
      pdf,
      fonts,
      sheet,
      cursor,
      'Activity level',
      detail
        ? `${activityLevelLabel(activity.level)} (${detail})`
        : activityLevelLabel(activity.level),
    );
  }
  cursor = drawActivityRow(
    pdf,
    fonts,
    sheet,
    cursor,
    'Client type',
    activity.athlete ? 'Athlete' : 'Not an athlete',
  );
  if (activity.athlete) {
    cursor = drawActivityRow(pdf, fonts, sheet, cursor, 'Sport', activity.sportName);
    if (activity.trainingSessionsWeekly != null) {
      cursor = drawActivityRow(
        pdf,
        fonts,
        sheet,
        cursor,
        'Training sessions weekly',
        String(activity.trainingSessionsWeekly),
      );
    }
    if (activity.workoutSessionsWeekly != null) {
      cursor = drawActivityRow(
        pdf,
        fonts,
        sheet,
        cursor,
        'Workout sessions weekly',
        String(activity.workoutSessionsWeekly),
      );
    }
    if (activity.trainingPhase) {
      cursor = drawActivityRow(
        pdf,
        fonts,
        sheet,
        cursor,
        'Training phase',
        trainingPhaseLabel(activity.trainingPhase),
      );
    }
  }
  cursor = drawActivityRow(pdf, fonts, sheet, cursor, 'Notes', activity.notes);
  return cursor;
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {import('./clients.js').MealSupplement} item
 */
function drawSupplement(pdf, fonts, sheet, cursor, item) {
  const dose = pdfSafe(
    `${item.quantity} ${item.unitType}${item.strength ? ` · ${item.strength}` : ''}`,
  );
  const doseWidth = fonts.sans.widthOfTextAtSize(dose, 10);
  const nameLines = wrap(item.supplementName, fonts.sansBold, 11, CONTENT_WIDTH - doseWidth - 18);
  const lines = nameLines.length > 0 ? nameLines : [''];
  const timingLines = item.timing ? wrap(`When: ${item.timing}`, fonts.sans, 9, CONTENT_WIDTH) : [];
  const instructionLines = item.instructions
    ? wrap(item.instructions, fonts.sans, 9, CONTENT_WIDTH)
    : [];
  cursor = ensure(
    pdf,
    fonts,
    sheet,
    cursor,
    lines.length * 15 + timingLines.length * 13 + instructionLines.length * 13 + 24,
  );
  lines.forEach((line, index) => {
    if (!line) return;
    cursor.page.drawText(line, {
      x: MARGIN,
      y: cursor.y - 12,
      size: 11,
      font: fonts.sansBold,
      color: INK,
    });
    if (index === 0 && dose) {
      cursor.page.drawText(dose, {
        x: PAGE_WIDTH - MARGIN - doseWidth,
        y: cursor.y - 12,
        size: 10,
        font: fonts.sans,
        color: MUTED,
      });
    }
    cursor.y -= 15;
  });
  if (item.form) {
    cursor.page.drawText(pdfSafe(item.form), {
      x: MARGIN,
      y: cursor.y - 10,
      size: 9,
      font: fonts.sans,
      color: MUTED,
    });
    cursor.y -= 14;
  }
  for (const line of timingLines) {
    cursor.page.drawText(line, {
      x: MARGIN,
      y: cursor.y - 10,
      size: 9,
      font: fonts.sans,
      color: GREEN,
    });
    cursor.y -= 13;
  }
  for (const line of instructionLines) {
    cursor.page.drawText(line, {
      x: MARGIN,
      y: cursor.y - 10,
      size: 9,
      font: fonts.sans,
      color: MUTED,
    });
    cursor.y -= 13;
  }
  cursor.y -= 12;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: cursor.y,
    width: CONTENT_WIDTH,
    height: 0.6,
    color: LINE,
  });
  cursor.y -= 14;
  return cursor;
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {ReturnType<typeof mealPlanPages>[number]['meals'][number]} meal
 */
function drawMeal(pdf, fonts, sheet, cursor, meal) {
  cursor = ensure(pdf, fonts, sheet, cursor, 36);
  cursor.page.drawText(pdfSafe(meal.name), {
    x: MARGIN,
    y: cursor.y - 14,
    size: 14,
    font: fonts.serif,
    color: GREEN,
  });
  cursor.y -= 28;
  for (const food of meal.foods) {
    const quantity = pdfSafe(food.quantity);
    const quantityWidth = fonts.sans.widthOfTextAtSize(quantity, 10);
    const nameLines = wrap(food.name, fonts.sansBold, 11, CONTENT_WIDTH - quantityWidth - 18);
    const lines = nameLines.length > 0 ? nameLines : [''];
    cursor = ensure(pdf, fonts, sheet, cursor, lines.length * 15 + 22);
    lines.forEach((line, index) => {
      if (!line) return;
      cursor.page.drawText(line, {
        x: MARGIN,
        y: cursor.y - 12,
        size: 11,
        font: fonts.sansBold,
        color: INK,
      });
      if (index === 0 && quantity) {
        cursor.page.drawText(quantity, {
          x: PAGE_WIDTH - MARGIN - quantityWidth,
          y: cursor.y - 12,
          size: 10,
          font: fonts.sans,
          color: MUTED,
        });
      }
      cursor.y -= 15;
    });
    const macros = pdfSafe(food.macros);
    if (macros) {
      cursor.page.drawText(macros, {
        x: MARGIN,
        y: cursor.y - 10,
        size: 9,
        font: fonts.sans,
        color: MUTED,
      });
      cursor.y -= 16;
    }
    cursor.y -= 8;
  }
  cursor = drawTotalBar(pdf, fonts, sheet, cursor, meal.total, false);
  cursor.y -= 8;
  return cursor;
}

/**
 * @param {import('pdf-lib').PDFDocument} pdf
 * @param {{ sans: import('pdf-lib').PDFFont, sansBold: import('pdf-lib').PDFFont, serif: import('pdf-lib').PDFFont }} fonts
 * @param {ReturnType<typeof mealPlanPages>[number]} sheet
 * @param {{ page: import('pdf-lib').PDFPage, y: number }} cursor
 * @param {string} total
 * @param {boolean} optionLevel
 */
function drawTotalBar(pdf, fonts, sheet, cursor, total, optionLevel) {
  const height = optionLevel ? 40 : 30;
  cursor = ensure(pdf, fonts, sheet, cursor, height + 8);
  const top = cursor.y;
  cursor.page.drawRectangle({
    x: MARGIN,
    y: top - height,
    width: CONTENT_WIDTH,
    height,
    color: optionLevel ? GREEN : ACCENT,
  });
  const label = optionLevel ? 'Option total' : 'Meal total';
  cursor.page.drawText(label, {
    x: MARGIN + 14,
    y: top - (optionLevel ? 25 : 19),
    size: optionLevel ? 11 : 9,
    font: fonts.sansBold,
    color: optionLevel ? CREAM : GREEN,
  });
  const macros = pdfSafe(total);
  if (macros) {
    const size = optionLevel ? 9 : 8;
    const width = fonts.sans.widthOfTextAtSize(macros, size);
    cursor.page.drawText(macros, {
      x: PAGE_WIDTH - MARGIN - 14 - width,
      y: top - (optionLevel ? 24 : 19),
      size,
      font: fonts.sans,
      color: optionLevel ? CREAM : INK,
    });
  }
  cursor.y = top - height - 16;
  if (!optionLevel) {
    cursor.page.drawRectangle({
      x: MARGIN,
      y: cursor.y,
      width: CONTENT_WIDTH,
      height: 0.6,
      color: LINE,
    });
    cursor.y -= 12;
  }
  return cursor;
}
