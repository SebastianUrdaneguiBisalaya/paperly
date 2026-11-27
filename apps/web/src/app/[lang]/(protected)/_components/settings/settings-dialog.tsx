'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Dialog, DialogContent, DialogTitle } from '@paperly/ui/components/dialog';
import { useState } from 'react';
import { type SettingsSection, useSettingsParam } from '../../_lib/use-settings-param';
import { AccountSettings } from './account-settings';
import { BillingSettings } from './billing-settings';
import { PreferencesSettings } from './preferences-settings';
import { SettingsNav } from './settings-nav';
import { ShortcutsSettings } from './shortcuts-settings';
import { WorkspacesSettings } from './workspaces-settings';

/** The sections are cards; inside the dialog they show without border, background or padding, as plain sections. */
const PLAIN_CARDS = [
	'[&_[data-slot=card]]:overflow-visible [&_[data-slot=card]]:rounded-none [&_[data-slot=card]]:bg-transparent [&_[data-slot=card]]:py-0 [&_[data-slot=card]]:shadow-none [&_[data-slot=card]]:ring-0',
	'[&_[data-slot=card-content]]:px-0 [&_[data-slot=card-footer]]:px-0 [&_[data-slot=card-header]]:px-0',
].join(' ');

/**
 * The settings in a large dialog over the current page, so the sidebar keeps
 * its content. The open section is the `?settings=` param: any page opens the
 * dialog by setting it, and closing the dialog removes it.
 */
export function SettingsDialog() {
	const { t } = useTranslation();
	const [section, setSection] = useSettingsParam();
	// Keeps the last section while the dialog animates out, after the param is gone.
	const [shown, setShown] = useState<SettingsSection>(section ?? 'account');
	if (section && section !== shown) setShown(section);

	return (
		<Dialog onOpenChange={open => (open ? null : void setSection(null))} open={section !== null}>
			{/* A header with the title and the close button, then two columns: the sections as vertical tabs and the open section. */}
			<DialogContent className='flex h-[min(85dvh,52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl'>
				<header className='flex h-16 shrink-0 items-center border-b px-6'>
					<DialogTitle className='font-semibold text-lg tracking-tight'>{t('app.settings.title')}</DialogTitle>
				</header>
				<div className='flex min-h-0 flex-1 flex-col sm:flex-row'>
					<aside className='shrink-0 border-b p-3 sm:w-60 sm:border-e sm:border-b-0'>
						<SettingsNav onSelect={next => void setSection(next)} section={shown} />
					</aside>
					<div className={`min-h-0 min-w-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8 ${PLAIN_CARDS}`}>
						<SettingsSectionContent section={shown} />
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

function SettingsSectionContent({ section }: { readonly section: SettingsSection }) {
	switch (section) {
		case 'account':
			return <AccountSettings />;
		case 'preferences':
			return <PreferencesSettings />;
		case 'billing':
			return <BillingSettings />;
		case 'workspaces':
			return <WorkspacesSettings />;
		case 'shortcuts':
			return <ShortcutsSettings />;
	}
}
