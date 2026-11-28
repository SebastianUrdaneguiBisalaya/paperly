'use client';

import { documentsQuery, type Me, meQuery, workspacesQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@paperly/ui/components/hover-card';
import { Progress, ProgressLabel } from '@paperly/ui/components/progress';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@paperly/ui/components/sidebar';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChartColumnIcon } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { useSettingsParam } from '../_lib/use-settings-param';

interface UsageMetersProps {
	/** The credits read on the server, shown until the query has data so the first render matches the server's. */
	readonly initialCredits: Me['credits'] | null;
}

/** Never changes: being in the browser is fixed for the page. */
const subscribeNever = () => () => undefined;

/**
 * The plan usage in the sidebar footer, opening the billing settings: the
 * credits of the period, the documents of the open workspace and the
 * workspaces of the account, each against the plan limit. When the sidebar
 * collapses it becomes an icon that shows the same meters on hover. Hidden
 * when the credits cannot be read.
 */
export function UsageMeters({ initialCredits }: UsageMetersProps) {
	const { t } = useTranslation();
	const [, openSettings] = useSettingsParam();
	const { data: me } = useQuery(meQuery());

	const credits = me?.credits ?? initialCredits;
	if (!credits) return null;
	const openBilling = () => void openSettings('billing');

	return (
		<>
			<button
				className='flex flex-col gap-3 rounded-md px-2 py-1.5 text-start outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden'
				onClick={openBilling}
				type='button'
			>
				<UsageMeterList credits={credits} />
			</button>
			<SidebarMenu className='hidden group-data-[collapsible=icon]:flex'>
				<SidebarMenuItem>
					<HoverCard>
						<HoverCardTrigger delay={100} render={<SidebarMenuButton aria-label={t('app.usage.title')} onClick={openBilling} />}>
							<ChartColumnIcon />
						</HoverCardTrigger>
						<HoverCardContent align='end' className='flex flex-col gap-3' side='right'>
							<UsageMeterList credits={credits} />
						</HoverCardContent>
					</HoverCard>
				</SidebarMenuItem>
			</SidebarMenu>
		</>
	);
}

/** The credits, the documents of the open workspace and the workspaces, each against the plan limit. */
function UsageMeterList({ credits }: { readonly credits: Me['credits'] }) {
	const { t } = useTranslation();
	const { data: me } = useQuery(meQuery());
	const { data: workspaces } = useQuery(workspacesQuery());
	const params = useParams();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	// The documents and workspaces are not prefetched with the credits, so they show once hydrated to match the server.
	const hydrated = useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false
	);

	return (
		<>
			<UsageMeter label={t('app.credits.label')} max={credits.granted} used={credits.used} />
			{hydrated && workspaceId && me ? <WorkspaceDocumentsMeter max={me.plan.maxDocuments} workspaceId={workspaceId} /> : null}
			{hydrated && workspaces && me ? <UsageMeter label={t('app.usage.workspaces')} max={me.plan.maxWorkspaces} used={workspaces.length} /> : null}
		</>
	);
}

function WorkspaceDocumentsMeter({ max, workspaceId }: { readonly max: number; readonly workspaceId: string }) {
	const { t } = useTranslation();
	const { data } = useInfiniteQuery(documentsQuery(workspaceId));
	const total = data?.pages[0]?.total;
	if (total === undefined) return null;
	return <UsageMeter label={t('app.usage.documents')} max={max} used={total} />;
}

interface UsageMeterProps {
	readonly label: string;
	readonly max: number;
	readonly used: number;
}

/** A usage bar. Its track contrasts with the hover background of the footer, so the bar stays visible. */
function UsageMeter({ label, max, used }: UsageMeterProps) {
	const { t } = useTranslation();
	const percent = max > 0 ? Math.min(100, (used / max) * 100) : 100;
	return (
		<Progress className='gap-2 [&_[data-slot=progress-track]]:bg-sidebar-foreground/15' value={percent}>
			<ProgressLabel className='text-xs'>{label}</ProgressLabel>
			<span className='ms-auto text-muted-foreground text-xs tabular-nums'>{t('app.usage.value', { max, used })}</span>
		</Progress>
	);
}
