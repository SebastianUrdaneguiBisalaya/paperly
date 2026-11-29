'use client';

import { useTranslation } from '@paperly/i18n/react';
import { SidebarGroup, SidebarGroupContent, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@paperly/ui/components/sidebar';
import { FilesIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useWorkspaceHref } from '../_lib/use-workspace-href';

/** The "Documents" entry of the sidebar inside a workspace: it opens the documents gallery. */
export function SidebarDocuments() {
	const { t } = useTranslation();
	const params = useParams();
	const pathname = usePathname();
	const href = useWorkspaceHref();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	if (!workspaceId) return null;
	const label = t('app.sidebar.documents');
	return (
		<SidebarGroup className='shrink-0'>
			<SidebarGroupContent>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton isActive={pathname.endsWith(`/w/${workspaceId}/documents`)} render={<Link href={href(`/w/${workspaceId}/documents`)} />} tooltip={label}>
							<FilesIcon />
							<span>{label}</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}
