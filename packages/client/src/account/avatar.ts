/**
 * Uploading the session user's avatar: sign the presigned PUT, send the image
 * straight to S3, then save it. Only for users who sign in with email and
 * password; a Google account keeps Google's avatar.
 *
 * @module
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ClientError } from '../api/errors';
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
 */
export function useUploadAvatar() {
	const queryClient = useQueryClient();
	return useMutation({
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
			await putFile(signed.upload.url, signed.upload.headers, file);
			return unwrap(
				await requestApi('/api/me/avatar/confirm', savedAvatarSchema, { body: JSON.stringify({ key: signed.upload.key }), headers: { 'Content-Type': 'application/json' }, method: 'POST' })
			);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.all }),
	});
}

/** PUTs the file to its presigned URL with the signed headers. */
async function putFile(url: string, headers: Readonly<Record<string, string>>, file: File): Promise<void> {
	let response: Response;
	try {
		response = await fetch(url, { body: file, headers, method: 'PUT' });
	} catch (cause) {
		throw new ClientError('network_error', 'The avatar could not be uploaded.', [], { cause });
	}
	if (!response.ok) throw new ClientError('invalid_response', `The avatar upload failed (${response.status}).`);
}
