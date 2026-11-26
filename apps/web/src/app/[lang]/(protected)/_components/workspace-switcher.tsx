'use client';

import { useTranslation } from '@paperly/i18n/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@paperly/ui/components/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@paperly/ui/components/tooltip';
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, SettingsIcon } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { CreateWorkspaceDialog } from './create-workspace-dialog';

/** What the switcher shows of a workspace. */
export interface WorkspaceItem {
	readonly id: string;
	readonly name: string;
}

interface WorkspaceSwitcherProps {
	/** Whether the plan allows the user another workspace. */
	readonly canCreate: boolean;
	/** The plan's workspace limit; `null` when it could not be read. */
	readonly maxWorkspaces: number | null;
	readonly workspaces: readonly WorkspaceItem[];
}

/** The current workspace in the sidebar header; its menu switches, creates and opens the workspace settings. */
export function WorkspaceSwitcher({ canCreate, maxWorkspaces, workspaces }: WorkspaceSwitcherProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const params = useParams();
	const { isMobile } = useSidebar();
	const [creating, setCreating] = useState(false);

	const currentId = typeof params.workspaceId === 'string' ? params.workspaceId : undefined;
	const current = workspaces.find(workspace => workspace.id === currentId) ?? workspaces[0];

	return (
		<>
			<SidebarMenu>
				<SidebarMenuItem>
					<DropdownMenu>
						<DropdownMenuTrigger render={<SidebarMenuButton className='data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground' size='lg' />}>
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
								<DropdownMenuItem onClick={() => router.push('/settings/workspaces')}>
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
	return <span className={`flex shrink-0 items-center justify-center bg-sidebar-primary font-semibold text-sidebar-primary-foreground ${box}`}>{name.trim().charAt(0).toUpperCase()}</span>;
}
