/**
 * Tracked lesson text for the Tikuret lessons.
 *
 * This file replaces the previous dependency on the gitignored
 * `services/ocr/output/*.txt` and `services/ocr/output_am/*.txt` files.
 * `seed.ts` reads lesson titles and sentences from here, so the seed no
 * longer fails with ENOENT on machines that do not have the OCR output.
 *
 * Populate this record from the OCR output where it is available, e.g. by
 * running a small conversion script over `services/ocr/output` and
 * `services/ocr/output_am`. Each entry's `sentences` arrays must have the
 * same length for the English and Amharic versions.
 *
 * Keys are the lesson `file` values from `inflowLessons.ts` (without .txt).
 */
export type InflowLessonText = {
  en: { title: string; sentences: string[] };
  am: { title: string; sentences: string[] };
};

export const inflowLessonTexts: Record<string, InflowLessonText> = {};
