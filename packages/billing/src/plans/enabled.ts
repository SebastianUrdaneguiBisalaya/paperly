/**
 * The billing switch. Billing is off unless `BILLING_ENABLED` is `"true"`:
 * self-hosted instances run without plans, credits or quota checks, and the
 * hosted platform turns it on.
 *
 * @module
 */

/** The variable the switch reads. */
export interface BillingEnvironment {
	readonly BILLING_ENABLED?: string;
	/** Any other variable; ignored. Allows passing `process.env` directly. */
	readonly [name: string]: string | undefined;
}

/**
 * Whether plans, credits and quotas apply.
 *
 * @param env - The variables to read. Defaults to `process.env`.
 */
export function isBillingEnabled(env: BillingEnvironment = process.env): boolean {
	return env.BILLING_ENABLED === 'true';
}
