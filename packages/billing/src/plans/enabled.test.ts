import { describe, expect, test } from 'bun:test';
import { isBillingEnabled } from './enabled';

describe('isBillingEnabled', () => {
	test('is on only when BILLING_ENABLED is "true"', () => {
		expect(isBillingEnabled({ BILLING_ENABLED: 'true' })).toBe(true);
	});

	test('is off by default and for any other value', () => {
		expect(isBillingEnabled({})).toBe(false);
		expect(isBillingEnabled({ BILLING_ENABLED: 'false' })).toBe(false);
		expect(isBillingEnabled({ BILLING_ENABLED: 'TRUE' })).toBe(false);
		expect(isBillingEnabled({ BILLING_ENABLED: '1' })).toBe(false);
	});
});
