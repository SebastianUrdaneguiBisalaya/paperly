'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** The settings sections, each a page of its own. */
export const SETTINGS_SECTIONS = ['account', 'preferences', 'billing', 'workspaces'] as const;

/** A settings section. */
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** The links to the settings sections; the open one is highlighted. */
export function SettingsNav() {
	const { t } = useTranslation();
	const pathname = usePathname();
	return (
		<nav aria-label={t('app.settings.nav.label')} className='flex gap-1 overflow-x-auto border-b pb-2'>
			{SETTINGS_SECTIONS.map(section => {
				const active = pathname.endsWith(`/settings/${section}`);
				return (
					<Button
						aria-current={active ? 'page' : undefined}
						key={section}
						nativeButton={false}
						render={<Link href={`/settings/${section}`} />}
						size='sm'
						variant={active ? 'secondary' : 'ghost'}
					>
						{t(`app.settings.nav.${section}`)}
					</Button>
				);
			})}
		</nav>
	);
}
