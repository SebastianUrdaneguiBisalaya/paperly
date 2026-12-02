'use client';

import { canCreateWorkspace, type Me, meQuery, type WorkspaceSummary, workspacesQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@paperly/ui/components/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@paperly/ui/components/tooltip';
import { useQuery } from '@tanstack/react-query';
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, SettingsIcon } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSettingsParam } from '../_lib/use-settings-param';
import { CreateWorkspaceDialog } from './create-workspace-dialog';

interface WorkspaceSwitcherProps {
	readonly initialMe: Me | null;
	readonly initialWorkspaces: readonly WorkspaceSummary[] | null;
}

/**
 * The current workspace in the sidebar header; its menu switches, creates and
 * opens the workspace settings. Reads the workspaces and the plan from the
 * query cache, so a created workspace shows up without reloading the route.
 */
export function WorkspaceSwitcher({ initialMe, initialWorkspaces }: WorkspaceSwitcherProps) {
	const { t } = useTranslation();
	// The data read on the server is shown until the queries have data, so the first render matches the server's.
	const workspaces = useQuery(workspacesQuery()).data ?? initialWorkspaces;
	const me = useQuery(meQuery()).data ?? initialMe;
	const router = useRouter();
	const params = useParams();
	const { isMobile } = useSidebar();
	const [creating, setCreating] = useState(false);
	const [, openSettings] = useSettingsParam();

	if (!workspaces) return null;

	const maxWorkspaces = me?.plan?.maxWorkspaces ?? null;
	const canCreate = canCreateWorkspace(workspaces, maxWorkspaces);
	const currentId = typeof params.workspaceId === 'string' ? params.workspaceId : undefined;
	const current = workspaces.find(workspace => workspace.id === currentId) ?? workspaces[0];

	return (
		<>
			<SidebarMenu>
				<SidebarMenuItem>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<SidebarMenuButton
									className='border border-sidebar-border group-data-[collapsible=icon]:border-0 data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground'
									size='lg'
								/>
							}
						>
							<WorkspaceMark name={current?.name ?? ''} />
							<span className='flex-1 truncate font-medium'>{current?.name ?? t('app.workspaces.label')}</span>
							<ChevronsUpDownIcon className='ms-auto size-4' />
						</DropdownMenuTrigger>
						<DropdownMenuContent align='start' className='min-w-56' side={isMobile ? 'bottom' : 'right'} sideOffset={4}>
							<DropdownMenuGroup>
								<DropdownMenuLabel className='text-muted-foreground text-xs'>{t('app.workspaces.label')}</DropdownMenuLabel>
								{workspaces.map(workspace => (
									<DropdownMenuItem key={workspace.id} onClick={() => router.push(`/w/${workspace.id}`)}>
										<WorkspaceMark name={workspace.name} size='sm' />
										<span className='flex-1 truncate'>{workspace.name}</span>
										{workspace.id === current?.id ? <CheckIcon className='ms-auto' /> : null}
									</DropdownMenuItem>
								))}
							</DropdownMenuGroup>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								{canCreate ? (
									<DropdownMenuItem onClick={() => setCreating(true)}>
										<PlusIcon />
										{t('app.workspaces.create')}
									</DropdownMenuItem>
								) : (
									<Tooltip>
										{/* A disabled item ignores the pointer, so the tooltip listens on a wrapper. */}
										<TooltipTrigger render={<div />}>
											<DropdownMenuItem disabled>
												<PlusIcon />
												{t('app.workspaces.create')}
											</DropdownMenuItem>
										</TooltipTrigger>
										<TooltipContent side='right'>{t('app.workspaces.limitReached', { count: maxWorkspaces ?? 0 })}</TooltipContent>
									</Tooltip>
								)}
								<DropdownMenuItem onClick={() => void openSettings('workspaces')}>
									<SettingsIcon />
									{t('app.workspaces.settings')}
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				</SidebarMenuItem>
			</SidebarMenu>
			<CreateWorkspaceDialog maxWorkspaces={maxWorkspaces} onOpenChange={setCreating} open={creating} />
		</>
	);
}

/** The workspace's initial in a rounded square. */
function WorkspaceMark({ name, size = 'default' }: { readonly name: string; readonly size?: 'default' | 'sm' }) {
	const box = size === 'sm' ? 'size-6 rounded-md text-xs' : 'size-8 rounded-lg text-sm';
	return <span className={`flex shrink-0 items-center justify-center bg-foreground font-semibold text-background ${box}`}>{name.trim().charAt(0).toUpperCase()}</span>;
}
