import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { formatDate } from './format.js';
import { macroLabel, mealTotals, quantityText } from './food-math.js';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const INK = rgb(23 / 255, 36 / 255, 30 / 255);
const MUTED = rgb(92 / 255, 106 / 255, 98 / 255);
const GREEN = rgb(27 / 255, 107 / 255, 69 / 255);

/**
 * @typedef {'ink' | 'muted' | 'green'} Ink
 * @typedef {{ text: string, size: number, gap: number, color: Ink, bold: boolean }} Block
 */

/** @param {string} value */
function pdfSafe(value) {
  return String(value ?? '').replace(/[^\t\n\r\x20-\x7E\u00A0-\u00FF]/g, '');
}

/**
 * @param {import('./clients.js').MealPlan} plan
 * @param {string} clientName
 * @returns {Block[]}
 */
export function mealPlanDocument(plan, clientName) {
  /** @type {Block[]} */
  const blocks = [
    { text: plan.title, size: 20, gap: 24, color: 'ink', bold: true },
    { text: clientName, size: 12, gap: 16, color: 'ink', bold: true },
    { text: formatDate(plan.date), size: 11, gap: 18, color: 'muted', bold: false },
  ];
  if (plan.details)
    blocks.push({ text: plan.details, size: 11, gap: 16, color: 'ink', bold: false });
  for (const option of plan.options ?? []) {
    blocks.push({ text: option.name, size: 14, gap: 18, color: 'green', bold: true });
    for (const meal of option.meals) {
      blocks.push({ text: meal.name, size: 12, gap: 15, color: 'ink', bold: true });
      for (const food of meal.foods) {
        blocks.push({
          text: `${food.foodName}  ·  ${quantityText(food)}  ·  ${macroLabel(food)}`,
          size: 10,
          gap: 13,
          color: 'ink',
          bold: false,
        });
      }
      blocks.push({
        text: `Meal total  ·  ${macroLabel(mealTotals(meal.foods))}`,
        size: 10,
        gap: 16,
        color: 'muted',
        bold: false,
      });
    }
    const foods = option.meals.flatMap((meal) => meal.foods);
    blocks.push({
      text: `Option total  ·  ${macroLabel(mealTotals(foods))}`,
      size: 11,
      gap: 22,
      color: 'ink',
      bold: true,
    });
  }
  return blocks;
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
 * @param {import('./clients.js').MealPlan} plan
 * @param {string} clientName
 */
export async function mealPlanPdf(plan, clientName) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const colors = { ink: INK, muted: MUTED, green: GREEN };
  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  const maxWidth = PAGE_WIDTH - MARGIN * 2;

  for (const block of mealPlanDocument(plan, clientName)) {
    const face = block.bold ? bold : font;
    const paragraphs = pdfSafe(block.text).split('\n');
    /** @type {string[]} */
    const lines = [];
    for (const paragraph of paragraphs) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) continue;
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (face.widthOfTextAtSize(next, block.size) <= maxWidth) line = next;
        else {
          if (line) lines.push(line);
          line = word;
        }
      }
      if (line) lines.push(line);
    }
    for (const row of lines) {
      if (y - block.gap < MARGIN) {
        page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
      }
      page.drawText(row, {
        x: MARGIN,
        y: y - block.size,
        size: block.size,
        font: face,
        color: colors[block.color],
      });
      y -= block.gap;
    }
  }

  return pdf.save();
}
