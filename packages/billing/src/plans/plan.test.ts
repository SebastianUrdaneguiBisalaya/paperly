import { describe, expect, test } from 'bun:test';
import { creditBalance, periodAt } from './plan';

const stored = { end: new Date('2026-11-01T00:00:00Z'), start: new Date('2026-10-01T00:00:00Z') };

describe('periodAt', () => {
	test('keeps the stored period while it is current', () => {
		expect(periodAt(stored, new Date('2026-10-15T00:00:00Z'))).toEqual(stored);
	});

	test('rolls forward month by month once the period has ended', () => {
		expect(periodAt(stored, new Date('2026-11-01T00:00:00Z'))).toEqual({ end: new Date('2026-12-01T00:00:00Z'), start: new Date('2026-11-01T00:00:00Z') });
		expect(periodAt(stored, new Date('2027-02-10T00:00:00Z'))).toEqual({ end: new Date('2027-03-01T00:00:00Z'), start: new Date('2027-02-01T00:00:00Z') });
	});

	test('is idempotent, so a renewal can run twice the same day', () => {
		const at = new Date('2027-02-10T12:00:00Z');
		const renewed = periodAt(stored, at);
		expect(periodAt(renewed, at)).toEqual(renewed);
	});
});

describe('creditBalance', () => {
	test('subtracts used credits without floating point noise', () => {
		expect(creditBalance(300, 0.1 + 0.2, stored).remaining).toBe(299.7);
	});

	test('never goes below zero', () => {
		expect(creditBalance(300, 300.37, stored).remaining).toBe(0);
	});
});
