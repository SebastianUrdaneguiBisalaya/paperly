/**
 * The avatar upload schemas, client-safe: no database or storage imports.
 *
 * @module
 */

import { z } from 'zod';

/** The image types an avatar can be. */
export const AVATAR_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** The largest avatar: 2 MB. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

/** The avatar to sign, as sent by `POST /api/me/avatar`. */
export const signAvatarBodySchema = z.object({
	contentType: z.enum(AVATAR_CONTENT_TYPES),
	/** The file name; only its extension is kept. */
	name: z.string().trim().min(1).max(255),
	sizeBytes: z.int().min(1).max(MAX_AVATAR_BYTES),
});

/** A validated avatar to sign. */
export type SignAvatarBody = z.output<typeof signAvatarBodySchema>;

/** The uploaded avatar to save, as sent by `POST /api/me/avatar/confirm`. */
export const confirmAvatarBodySchema = z.object({
	/** The `upload.key` returned when the upload was signed. */
	key: z.string().min(1).max(1024),
});

/** A validated avatar to save. */
export type ConfirmAvatarBody = z.output<typeof confirmAvatarBodySchema>;
