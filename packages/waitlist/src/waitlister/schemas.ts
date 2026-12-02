/**
 * Responses of the Waitlister API (https://waitlister.me/openapi.json), only
 * the fields Paperly reads.
 *
 * @module
 */

import { z } from 'zod';

/** `POST /api/v1/waitlist/{waitlistKey}/sign-up`, HTTP 200: a new, existing or pending subscriber. */
export const signUpResultSchema = z.object({
	is_new_sign_up: z.boolean(),
	is_pending_confirmation: z.boolean(),
	success: z.boolean(),
});

export type SignUpResult = z.infer<typeof signUpResultSchema>;

/** The body of an error response; its fields vary, so all are optional. */
export const errorBodySchema = z.object({
	error: z.string().optional(),
	message: z.string().optional(),
});
