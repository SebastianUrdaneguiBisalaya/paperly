/**
 * The waitlist form, shared by the form (client) and the route (server).
 *
 * @module
 */

import { LOCALES } from '@paperly/i18n';
import { z } from 'zod';

/** Longest accepted name. */
export const MAX_NAME_LENGTH = 100;

/** Longest accepted email (RFC 5321). */
export const MAX_EMAIL_LENGTH = 254;

/** The fields people fill in. */
export const waitlistFormSchema = z.object({
	email: z.string().trim().max(MAX_EMAIL_LENGTH).pipe(z.email()),
	name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
});

export type WaitlistForm = z.infer<typeof waitlistFormSchema>;

/**
 * What the form sends: the fields, the page language (for the email) and
 * `website`, a hidden honeypot field that people leave empty and bots fill.
 */
export const joinWaitlistBodySchema = waitlistFormSchema.extend({
	locale: z.enum(LOCALES),
	website: z.string().max(200).optional(),
});

export type JoinWaitlistBody = z.infer<typeof joinWaitlistBodySchema>;
