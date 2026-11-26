import { Progress, ProgressLabel } from '@paperly/ui/components/progress';
import Link from 'next/link';
import { getT } from '@/lib/i18n';

interface CreditsMeterProps {
	/** The plan's credits for the period. */
	readonly granted: number;
	/** Credits charged in the period. */
	readonly used: number;
}

/** Used credits of the current period, linking to billing. Hidden when the sidebar is collapsed. */
export async function CreditsMeter({ granted, used }: CreditsMeterProps) {
	const t = await getT();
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
