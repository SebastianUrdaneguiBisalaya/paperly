'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { Kbd, KbdGroup } from '@paperly/ui/components/kbd';
import { formatHotkey } from '@usehotkeys/core';
import { useBindings } from '@usehotkeys/react';
import { useSyncExternalStore } from 'react';

/** Never changes: the platform is fixed for the page. */
const subscribeNever = () => () => undefined;

/**
 * Every labeled shortcut registered with `@usehotkeys/react`, with its keys as
 * the user's platform writes them (`⌘K` or `Ctrl+K`). Only the shortcuts of the
 * mounted components are registered, so the list follows the open page.
 */
export function ShortcutsSettings() {
	const { t } = useTranslation();
	const bindings = useBindings({ labeledOnly: true });
	// The platform is only known in the browser, so the keys show once hydrated.
	const hydrated = useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false
	);
	// A shortcut bound by several components shows once.
	const shortcuts = [...new Map(bindings.map(binding => [binding.label, binding])).values()];

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.shortcuts.title')}</CardTitle>
				<CardDescription>{t('app.settings.shortcuts.description')}</CardDescription>
			</CardHeader>
			<CardContent>
				{shortcuts.length === 0 ? (
					<p className='text-muted-foreground text-sm'>{t('app.settings.shortcuts.empty')}</p>
				) : (
					<ul className='flex flex-col divide-y'>
						{shortcuts.map(shortcut => (
							<li className='flex items-center justify-between gap-4 py-2.5 text-sm' key={shortcut.id}>
								<span>{shortcut.label}</span>
								<KbdGroup>{hydrated ? shortcut.combos.map(combo => <Kbd key={combo}>{formatHotkey(combo)}</Kbd>) : null}</KbdGroup>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
