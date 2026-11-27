import type { ReactNode } from 'react';
import { getT } from '@/lib/i18n';
import { SettingsNav } from './_components/settings-nav';

/** The settings pages: a title, the sections and the open section. */
export default async function SettingsLayout({ children }: { readonly children: ReactNode }) {
	const t = await getT();
	return (
		<div className='mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8'>
			<h1 className='font-semibold text-2xl tracking-tight'>{t('app.settings.title')}</h1>
			<SettingsNav />
			{children}
		</div>
	);
}
