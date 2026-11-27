'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { SETTINGS_SECTIONS, type SettingsSection } from '../../_lib/use-settings-param';

interface SettingsNavProps {
	readonly onSelect: (section: SettingsSection) => void;
	readonly section: SettingsSection;
}

/** The settings sections as vertical tabs (a row on small screens); the open one is highlighted. */
export function SettingsNav({ onSelect, section }: SettingsNavProps) {
	const { t } = useTranslation();
	return (
		<nav aria-label={t('app.settings.nav.label')} className='flex gap-1 overflow-x-auto sm:flex-col sm:overflow-visible'>
			{SETTINGS_SECTIONS.map(item => {
				const active = item === section;
				return (
					<Button aria-current={active ? 'page' : undefined} className='justify-start' key={item} onClick={() => onSelect(item)} size='sm' variant={active ? 'secondary' : 'ghost'}>
						{t(`app.settings.nav.${item}`)}
					</Button>
				);
			})}
		</nav>
	);
}
