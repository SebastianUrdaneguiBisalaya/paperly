/**
 * The preferences schema, client-safe: no database imports.
 *
 * @module
 */

import { localeSchema } from '@paperly/i18n';
import { z } from 'zod';
import { ANSWER_LANGUAGES } from '../onboarding/schemas';

/**
 * The preferences to change, as sent by `PATCH /api/profile`. Both fields are
 * optional, but at least one must be sent.
 */
export const preferencesSchema = z
	.object({
		/** The language of the answers. */
		answerLanguage: z.enum(ANSWER_LANGUAGES).optional(),
		/** The interface language. */
		locale: localeSchema.optional(),
	})
	.refine(preferences => preferences.answerLanguage !== undefined || preferences.locale !== undefined, { error: 'Send answerLanguage, locale or both.' });

/** Validated preferences to change. */
export type PreferencesUpdate = z.output<typeof preferencesSchema>;
