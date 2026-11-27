import { describe, expect, test } from 'bun:test';
import { isAvatarKey } from './keys';

const userId = '0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e5b';
const other = '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f';

describe('isAvatarKey', () => {
	test("accepts a key inside the user's avatar folder", () => {
		expect(isAvatarKey(userId, `public/users/${userId}/avatar/3f2a.webp`)).toBe(true);
	});

	test("rejects another user's avatar", () => {
		expect(isAvatarKey(userId, `public/users/${other}/avatar/3f2a.webp`)).toBe(false);
	});

	test('rejects private keys, the folder itself and nested or escaping paths', () => {
		expect(isAvatarKey(userId, `private/users/${userId}/avatar/3f2a.webp`)).toBe(false);
		expect(isAvatarKey(userId, `public/users/${userId}/avatar/`)).toBe(false);
		expect(isAvatarKey(userId, `public/users/${userId}/avatar/nested/3f2a.webp`)).toBe(false);
		expect(isAvatarKey(userId, `public/users/${userId}/avatar/..`)).toBe(false);
	});
});
