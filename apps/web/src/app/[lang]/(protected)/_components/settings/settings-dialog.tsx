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
			{/* Two columns: the sections as vertical tabs, sized to them, and the open section with the rest of the width. */}
			<DialogContent className='flex h-[min(85dvh,52rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl sm:flex-row'>
				<aside className='flex shrink-0 flex-col gap-4 border-b p-4 sm:border-e sm:border-b-0'>
					<DialogTitle className='px-2.5 font-semibold text-xl tracking-tight'>{t('app.settings.title')}</DialogTitle>
					<SettingsNav onSelect={next => void setSection(next)} section={shown} />
				</aside>
				{/* The padding keeps the rings of the first and last cards inside the scroll area, and the cards below the close button. */}
				<div className='min-h-0 min-w-0 flex-1 overflow-y-auto p-6 sm:pt-14'>
					<SettingsSectionContent section={shown} />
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
