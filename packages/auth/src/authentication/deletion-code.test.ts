import { describe, expect, test } from 'bun:test';
import { checkDeletionCode, DELETION_CODE_MAX_ATTEMPTS, hash } from './deletion-code';

const NOW = new Date('2026-11-29T12:00:00Z');
const LATER = new Date('2026-11-29T12:05:00Z');

function stored(code: string, attempts: number, expiresAt = LATER) {
	return { expiresAt, value: `${hash(code)}:${attempts}` };
}

describe('checkDeletionCode', () => {
	test('the right code before it expires is valid', () => {
		expect(checkDeletionCode(stored('123456', 0), '123456', NOW)).toBe('valid');
	});

	test('a wrong code is invalid', () => {
		expect(checkDeletionCode(stored('123456', 0), '654321', NOW)).toBe('invalid');
	});

	test('the right code is expired once its time is up', () => {
		expect(checkDeletionCode(stored('123456', 0), '123456', LATER)).toBe('expired');
	});

	test('the right code is expired once its attempts are used up', () => {
		expect(checkDeletionCode(stored('123456', DELETION_CODE_MAX_ATTEMPTS), '123456', NOW)).toBe('expired');
	});

	test('a malformed stored value never validates', () => {
		expect(checkDeletionCode({ expiresAt: LATER, value: 'garbage' }, '123456', NOW)).toBe('expired');
	});
});
