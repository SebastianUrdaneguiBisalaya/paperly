'use client';

/**
 * Uploading the session user's avatar: sign the presigned PUT, send the image
 * straight to S3 with its progress, then save it. Only for users who sign in with email and
 * password; a Google account keeps Google's avatar.
 *
 * @module
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { ClientError } from '../api/errors';
import { putPresigned } from '../api/presigned-put';
import { requestApi, unwrap } from '../api/request';
import { accountKeys } from './me';

/** The image types an avatar can be; matches `AVATAR_CONTENT_TYPES` of `@paperly/profiles`. */
export const AVATAR_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** The largest avatar: 2 MB; matches `MAX_AVATAR_BYTES` of `@paperly/profiles`. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const signedAvatarSchema = z.object({ upload: z.object({ headers: z.record(z.string(), z.string()), key: z.string(), url: z.string() }).readonly() }).readonly();
const savedAvatarSchema = z.object({ image: z.string() }).readonly();

const avatarTypeSchema = z.enum(AVATAR_CONTENT_TYPES);

/**
 * Uploads an image as the session user's avatar and refetches the account. It
 * fails with `validation_error` for a file of another type or over the limit,
 * before anything is sent.
 *
 * @returns The mutation (`upload`) and the percent of the image sent while it is being sent (`percent`, `null` otherwise).
 */
export function useUploadAvatar() {
	const queryClient = useQueryClient();
	const [percent, setPercent] = useState<number | null>(null);
	const upload = useMutation({
		mutationFn: async (file: File) => {
			const contentType = avatarTypeSchema.safeParse(file.type);
			if (!contentType.success || file.size > MAX_AVATAR_BYTES) throw new ClientError('validation_error', 'The avatar must be a JPEG, PNG or WebP image up to 2 MB.');
			const signed = unwrap(
				await requestApi('/api/me/avatar', signedAvatarSchema, {
					body: JSON.stringify({ contentType: contentType.data, name: file.name, sizeBytes: file.size }),
					headers: { 'Content-Type': 'application/json' },
					method: 'POST',
				})
			);
			setPercent(0);
			try {
				await putPresigned(signed.upload, file, setPercent);
			} finally {
				setPercent(null);
			}
			return unwrap(
				await requestApi('/api/me/avatar/confirm', savedAvatarSchema, { body: JSON.stringify({ key: signed.upload.key }), headers: { 'Content-Type': 'application/json' }, method: 'POST' })
			);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
	});
	return { percent, upload };
}
