'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@paperly/ui/components/dialog';
import { useState } from 'react';
import { type SettingsSection, useSettingsParam } from '../../_lib/use-settings-param';
import { AccountSettings } from './account-settings';
import { BillingSettings } from './billing-settings';
import { PreferencesSettings } from './preferences-settings';
import { SettingsNav } from './settings-nav';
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
			<DialogContent className='flex h-[min(85dvh,52rem)] flex-col gap-6 sm:max-w-4xl'>
				<DialogHeader>
					<DialogTitle className='font-semibold text-2xl tracking-tight'>{t('app.settings.title')}</DialogTitle>
				</DialogHeader>
				<SettingsNav onSelect={next => void setSection(next)} section={shown} />
				<div className='-mx-6 min-h-0 flex-1 overflow-y-auto px-6'>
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
	}
}
