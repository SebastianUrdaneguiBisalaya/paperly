/**
 * Checks the avatar key a client sends back after uploading.
 *
 * @module
 */

import { avatarPrefix } from '@paperly/storage';

/**
 * Whether `key` is one of the user's avatars: directly inside
 * `public/users/{userId}/avatar/`.
 *
 * @param userId - The session user.
 * @param key - The key sent by the client.
 */
export function isAvatarKey(userId: string, key: string): boolean {
	const prefix = avatarPrefix({ userId });
	if (!prefix.ok || !key.startsWith(prefix.data)) return false;
	const name = key.slice(prefix.data.length);
	return name.length > 0 && !name.includes('/') && name !== '.' && name !== '..';
}
