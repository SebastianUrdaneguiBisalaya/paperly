'use client';

import { useTranslation } from '@paperly/i18n/react';
import { useSidebar } from '@paperly/ui/components/sidebar';
import { useHotkeys } from '@usehotkeys/react';

/** Toggles the sidebar with ⌘B (`Ctrl+B`), listed in the shortcuts settings. Renders nothing. */
export function SidebarHotkey() {
	const { t } = useTranslation();
	const { toggleSidebar } = useSidebar();
	useHotkeys('mod+b', toggleSidebar, { ignoreInputs: false, label: t('app.sidebar.toggle'), preventDefault: true });
	return null;
}
