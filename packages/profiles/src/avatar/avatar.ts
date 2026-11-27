/**
 * The avatar of a user who signs in with email and password: the browser
 * uploads it straight to a public S3 key, then it is saved as the user's
 * image. A Google account keeps Google's avatar. File bytes never pass here.
 *
 * @module
 */

import { getSignInMethods } from '@paperly/auth';
import { db } from '@paperly/database';
import { user } from '@paperly/database/schema';
import { avatarUploadPrefix, type PresignedUpload, Storage, type StorageError } from '@paperly/storage';
import { eq } from 'drizzle-orm';
import { attempt, failure, type ProfileFailure, type ProfileResult, success } from '../errors';
import { isAvatarKey } from './keys';
import { AVATAR_CONTENT_TYPES, MAX_AVATAR_BYTES, type SignAvatarBody } from './schemas';

/** The saved avatar. */
export interface Avatar {
	/** The public URL saved as the user's image. */
	readonly image: string;
}

let storage: Storage | undefined;

function getStorage(): ProfileResult<Storage> {
	if (storage) return success(storage);
	const created = Storage.fromEnv();
	if (!created.ok) return fromStorage(created.error);
	storage = created.data;
	return success(storage);
}

function fromStorage(error: StorageError): ProfileFailure {
	return failure('storage_error', error.message, error);
}

/** `avatar_locked` unless the user has a password and no Google account. */
async function requireOwnAvatar(userId: string): Promise<ProfileResult<true>> {
	const methods = await getSignInMethods(userId);
	if (!methods.ok) return failure('database_error', methods.error.message, methods.error);
	if (methods.data.google || !methods.data.password) return failure('avatar_locked', 'Your avatar comes from your Google account.');
	return success(true);
}

/**
 * Signs the browser upload of a new avatar, for a user who signs in with email
 * and password only. S3 enforces the content type and the exact size.
 *
 * @param userId - The session user's id; never from the client.
 * @param file - The validated image name, type and size.
 * @returns The upload to PUT, `avatar_locked`, or a `*_error`.
 */
export async function signAvatarUpload(userId: string, file: SignAvatarBody): Promise<ProfileResult<PresignedUpload>> {
	const allowed = await requireOwnAvatar(userId);
	if (!allowed.ok) return allowed;
	const store = getStorage();
	if (!store.ok) return store;
	const prefix = avatarUploadPrefix({ userId });
	if (!prefix.ok) return fromStorage(prefix.error);

	const upload = await store.data.createUpload({
		allowedContentTypes: [...AVATAR_CONTENT_TYPES],
		contentType: file.contentType,
		filename: file.name,
		maxSize: MAX_AVATAR_BYTES,
		prefix: prefix.data,
		size: file.sizeBytes,
		visibility: 'public',
	});
	return upload.ok ? success(upload.data) : fromStorage(upload.error);
}

/**
 * Saves an uploaded avatar as the user's image and deletes their previous
 * avatars. The object must be one of the user's avatar keys, exist, and be an
 * allowed image within the size limit.
 *
 * @param userId - The session user's id; never from the client.
 * @param key - The key of the signed upload.
 * @returns The saved image URL, `avatar_locked`, `upload_missing`, or a `*_error`.
 */
export async function confirmAvatar(userId: string, key: string): Promise<ProfileResult<Avatar>> {
	const allowed = await requireOwnAvatar(userId);
	if (!allowed.ok) return allowed;
	if (!isAvatarKey(userId, key)) return failure('upload_missing', 'The avatar was not found.');
	const store = getStorage();
	if (!store.ok) return store;

	const stored = await store.data.head(key);
	if (!stored.ok) return stored.error.code === 'not_found' ? failure('upload_missing', 'The avatar has not been uploaded yet.') : fromStorage(stored.error);
	const { contentType, publicUrl, size } = stored.data;
	if (!publicUrl || size > MAX_AVATAR_BYTES || !AVATAR_CONTENT_TYPES.some(type => type === contentType)) return failure('upload_missing', 'The uploaded file is not a valid avatar.');

	const updated = await attempt('Could not save the avatar.', () => db.update(user).set({ image: publicUrl }).where(eq(user.id, userId)));
	if (!updated.ok) return updated;

	await deletePreviousAvatars(store.data, userId, key);
	return success({ image: publicUrl });
}

/** Best effort: a leftover avatar is only wasted space, so failures are logged, not returned. */
async function deletePreviousAvatars(store: Storage, userId: string, keep: string): Promise<void> {
	const prefix = avatarUploadPrefix({ userId });
	if (!prefix.ok) return;
	const listed = await store.list({ prefix: prefix.data, visibility: 'public' });
	if (!listed.ok) return console.error('[profiles] Could not list the previous avatars.', listed.error);
	const previous = listed.data.items.map(item => item.key).filter(item => item !== keep);
	if (previous.length === 0) return;
	const deleted = await store.deleteMany(previous);
	if (!deleted.ok) console.error('[profiles] Could not delete the previous avatars.', deleted.error);
}
