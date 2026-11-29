'use client';

import { HoverCard, HoverCardContent, HoverCardTrigger } from '@paperly/ui/components/hover-card';
import { SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@paperly/ui/components/sidebar';
import { cn } from '@paperly/ui/lib/utils';
import type { ReactNode } from 'react';

/** Hover time before the list opens, in ms; short, like a menu. */
const OPEN_DELAY_MS = 100;

interface SidebarCollapsedListProps {
	/** A button or link next to the title, e.g. "New chat". */
	readonly action?: ReactNode;
	/** Whether one of the items is open. */
	readonly active: boolean;
	/** The items, each in an `<li>`. */
	readonly children: ReactNode;
	readonly icon: ReactNode;
	readonly label: string;
}

/**
 * A sidebar group while the sidebar is collapsed to icons: one icon that,
 * on hover or focus, opens its list in a popover beside the sidebar.
 */
export function SidebarCollapsedList({ action, active, children, icon, label }: SidebarCollapsedListProps) {
	return (
		<SidebarGroup className='shrink-0'>
			<SidebarMenu>
				<SidebarMenuItem>
					<HoverCard>
						<HoverCardTrigger delay={OPEN_DELAY_MS} render={<SidebarMenuButton isActive={active} />}>
							{icon}
							<span className='sr-only'>{label}</span>
						</HoverCardTrigger>
						<HoverCardContent align='start' className='flex max-h-96 w-64 flex-col gap-1 p-1' side='right' sideOffset={12}>
							<div className='flex h-8 shrink-0 items-center justify-between gap-2 ps-2 font-medium text-muted-foreground text-xs'>
								<span>{label}</span>
								{action}
							</div>
							<ul className='flex min-h-0 flex-col gap-0.5 overflow-y-auto'>{children}</ul>
						</HoverCardContent>
					</HoverCard>
				</SidebarMenuItem>
			</SidebarMenu>
		</SidebarGroup>
	);
}

/** The classes of an item of a {@link SidebarCollapsedList}, for a link or a button. */
export function collapsedItemClassName(active: boolean): string {
	return cn(
		'flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-4 [&>svg]:shrink-0',
		active && 'bg-accent font-medium text-accent-foreground'
	);
}
