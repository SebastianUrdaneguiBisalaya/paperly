import { getBillingSummary } from '@paperly/billing';
import { getSession } from '@/lib/session';
import { CreditsMeter } from './credits-meter';
import { UserMenu } from './user-menu';

/** The footer of the sidebar: the credits of the period and the user menu. */
export async function SidebarAccount() {
	const session = await getSession();
	if (!session.ok) return null;

	const { email, id, image, name } = session.data.user;
	const billing = await getBillingSummary(id);

	return (
		<>
			{billing.ok ? <CreditsMeter granted={billing.data.credits.granted} used={billing.data.credits.used} /> : null}
			<UserMenu user={{ email, image: image ?? null, name }} />
		</>
	);
}
