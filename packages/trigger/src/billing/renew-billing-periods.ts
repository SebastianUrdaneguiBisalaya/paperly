/**
 * Daily task that renews ended billing periods. The logic lives in
 * `@paperly/billing`; this task only schedules it.
 *
 * @module
 */

import { renewEndedPeriods } from '@paperly/billing';
import { logger, schedules } from '@trigger.dev/sdk';

/** Runs every day at 00:00 UTC. Safe to re-run: renewed periods are skipped. */
export const renewBillingPeriods = schedules.task({
	cron: '0 0 * * *',
	id: 'renew-billing-periods',
	maxDuration: 300,
	run: async payload => {
		const renewed = await renewEndedPeriods(payload.timestamp);
		// Throwing lets Trigger.dev retry the run.
		if (!renewed.ok) throw renewed.error;
		logger.info('Renewed billing periods', { renewed: renewed.data });
		return { renewed: renewed.data };
	},
});
