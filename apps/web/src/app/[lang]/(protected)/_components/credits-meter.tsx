'use client';

import { type Me, meQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Progress, ProgressLabel } from '@paperly/ui/components/progress';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

interface CreditsMeterProps {
	/** The credits read on the server, shown until the query has data so the first render matches the server's. */
	readonly initialCredits: Me['credits'] | null;
}

/** Used credits of the current period (`GET /api/me`), linking to billing. Hidden when the sidebar is collapsed or the credits cannot be read. */
export function CreditsMeter({ initialCredits }: CreditsMeterProps) {
	const { t } = useTranslation();
	const { data: me } = useQuery(meQuery());
	const credits = me?.credits ?? initialCredits;
	if (!credits) return null;

	const { granted, used } = credits;
	const percent = granted > 0 ? Math.min(100, (used / granted) * 100) : 100;

	return (
		<Link
			className='rounded-md px-2 py-1.5 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden'
			href='/settings/billing'
		>
			<Progress className='gap-2' value={percent}>
				<ProgressLabel className='text-xs'>{t('app.credits.label')}</ProgressLabel>
				<span className='ms-auto text-muted-foreground text-xs tabular-nums'>{t('app.credits.value', { granted, used })}</span>
			</Progress>
		</Link>
	);
}
