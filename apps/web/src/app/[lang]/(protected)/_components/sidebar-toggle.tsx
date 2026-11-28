'use client';

import { useTranslation } from '@paperly/i18n/react';
import { SidebarTrigger } from '@paperly/ui/components/sidebar';
import { cn } from '@paperly/ui/lib/utils';

/** The sidebar trigger with a translated label. Its size matches the icons of the collapsed sidebar. */
export function SidebarToggle({ className }: { readonly className?: string }) {
	const { t } = useTranslation();
	return <SidebarTrigger aria-label={t('app.sidebar.toggle')} className={cn('size-8', className)} />;
}
