import { redirect } from 'next/navigation';

/** The settings open on the account section. */
export default function SettingsPage() {
	redirect('/settings/account');
}
