import { describe, expect, test } from 'bun:test';
import { signInMethodsOf } from './sign-in-methods';

describe('signInMethodsOf', () => {
	test('an email and password account has a password and its own avatar', () => {
		expect(signInMethodsOf(['credential'])).toEqual({ google: false, password: true });
	});

	test('a Google account has no password and a Google avatar', () => {
		expect(signInMethodsOf(['google'])).toEqual({ google: true, password: false });
	});

	test('a linked account has both', () => {
		expect(signInMethodsOf(['google', 'credential'])).toEqual({ google: true, password: true });
	});
});
