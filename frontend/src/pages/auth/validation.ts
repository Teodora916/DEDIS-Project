import type { Resources } from '@/i18n/resources';

/**
 * Zod schemas are built once at module load, so they carry translation keys instead
 * of text; the form translates the key when it renders the error. That way an error
 * already on screen switches language together with the rest of the page.
 */
export type ValidationKey = `validation.${keyof Resources['auth']['validation']}`;

export const v = (key: keyof Resources['auth']['validation']): ValidationKey => `validation.${key}`;
