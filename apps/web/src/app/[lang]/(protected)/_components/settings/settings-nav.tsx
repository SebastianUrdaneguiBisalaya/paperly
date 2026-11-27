'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { CreditCardIcon, KeyboardIcon, LayersIcon, type LucideIcon, SlidersHorizontalIcon, UserIcon } from 'lucide-react';
import { SETTINGS_SECTIONS, type SettingsSection } from '../../_lib/use-settings-param';

const ICONS: Readonly<Record<SettingsSection, LucideIcon>> = {
	account: UserIcon,
	billing: CreditCardIcon,
	preferences: SlidersHorizontalIcon,
	shortcuts: KeyboardIcon,
	workspaces: LayersIcon,
};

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
				const Icon = ICONS[item];
				return (
					<Button aria-current={active ? 'page' : undefined} className='justify-start gap-2.5 sm:w-full' key={item} onClick={() => onSelect(item)} variant={active ? 'secondary' : 'ghost'}>
						<Icon />
						{t(`app.settings.nav.${item}`)}
					</Button>
				);
			})}
		</nav>
	);
}
