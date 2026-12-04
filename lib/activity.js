/** @typedef {'low' | 'medium' | 'high'} ActivityLevel */
/** @typedef {'off-season' | 'pre-season' | 'in-season' | 'peak' | 'recovery' | ''} TrainingPhase */

/**
 * @typedef {Object} MealActivity
 * @property {ActivityLevel | ''} level
 * @property {boolean} athlete
 * @property {string} sportName
 * @property {number | null} trainingSessionsWeekly
 * @property {number | null} workoutSessionsWeekly
 * @property {TrainingPhase} trainingPhase
 * @property {string} notes
 */

/** @type {Array<{ id: ActivityLevel, label: string, detail: string }>} */
export const ACTIVITY_LEVELS = [
  { id: 'low', label: 'Low activity', detail: '0 days workout · desk job' },
  { id: 'medium', label: 'Medium activity', detail: '3–4 days workout' },
  { id: 'high', label: 'High activity', detail: '5–6 days workout' },
];

/** @type {Array<{ id: TrainingPhase, label: string }>} */
export const TRAINING_PHASES = [
  { id: '', label: 'Not specified' },
  { id: 'off-season', label: 'Off-season' },
  { id: 'pre-season', label: 'Pre-season' },
  { id: 'in-season', label: 'In-season' },
  { id: 'peak', label: 'Peak / competition' },
  { id: 'recovery', label: 'Recovery / rehab' },
];

/** @returns {MealActivity} */
export function emptyActivity() {
  return {
    level: '',
    athlete: false,
    sportName: '',
    trainingSessionsWeekly: null,
    workoutSessionsWeekly: null,
    trainingPhase: '',
    notes: '',
  };
}

/** @param {ActivityLevel | ''} level */
export function activityLevelLabel(level) {
  return ACTIVITY_LEVELS.find((item) => item.id === level)?.label ?? '';
}

/** @param {ActivityLevel | ''} level */
export function activityLevelDetail(level) {
  return ACTIVITY_LEVELS.find((item) => item.id === level)?.detail ?? '';
}

/** @param {TrainingPhase} phase */
export function trainingPhaseLabel(phase) {
  return TRAINING_PHASES.find((item) => item.id === phase)?.label ?? '';
}

/** @param {MealActivity | null | undefined} activity */
export function hasActivityDetails(activity) {
  if (!activity) return false;
  return Boolean(
    activity.level ||
    activity.athlete ||
    activity.sportName ||
    activity.trainingSessionsWeekly != null ||
    activity.workoutSessionsWeekly != null ||
    activity.trainingPhase ||
    activity.notes,
  );
}
