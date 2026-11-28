'use client';

import { documentsQuery, meQuery } from '@paperly/client';
import { Drawer, DrawerContent, DrawerTitle } from '@paperly/ui/components/drawer';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@paperly/ui/components/resizable';
import { Sheet, SheetContent, SheetTitle } from '@paperly/ui/components/sheet';
import { SidebarTrigger } from '@paperly/ui/components/sidebar';
import { useIsMobile } from '@paperly/ui/hooks/use-mobile';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { type DocumentTabs as DocumentTabsState, useDocumentTabs } from '../../../_lib/use-document-tabs';
import { useReportParam } from '../../../_lib/use-report-param';
import { ChatPanel } from './chat/chat-panel';
import { DocumentTabs } from './document-tabs';
import { DocumentViewer } from './document-viewer';
import { DocumentsPanel } from './documents-panel';
import { ReportPanel } from './report/report-panel';
import { UploadToasts } from './upload-toasts';

const PANEL_IDS = ['documents', 'chat'];
const REPORT_PANEL_IDS = ['documents', 'chat', 'report'];

/** Never changes: being in the browser is fixed for the page. */
const subscribeNever = () => () => undefined;

/** `false` on the server and while hydrating, `true` once in the browser. */
function useIsBrowser(): boolean {
	return useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false
	);
}

/**
 * The workspace view. On desktop, resizable panels: documents (drop zone, tabs
 * and the viewer), the chat and, when a report is open (`?report=`), the
 * report; the sizes are remembered per user in this browser, with and without
 * the report. On mobile the chat fills the view, open documents show in a
 * drawer and the report in a sheet. Uploads show as toasts, and a processed
 * document opens in its tab.
 */
export function WorkspaceView({ workspaceId }: { readonly workspaceId: string }) {
	const isMobile = useIsMobile();
	const tabs = useDocumentTabs();
	const [reportId, setReportId] = useReportParam();
	const { data: me } = useQuery(meQuery());
	const isBrowser = useIsBrowser();
	const closeReport = () => void setReportId(null);
	const uploadToasts = <UploadToasts onReady={tabs.open} workspaceId={workspaceId} />;

	if (isMobile) {
		return (
			<>
				<div className='flex h-full min-h-0 flex-col'>
					<TriggerRow />
					<div className='min-h-0 flex-1'>
						<ChatPanel workspaceId={workspaceId} />
					</div>
				</div>
				<Drawer onOpenChange={open => (open ? null : tabs.dismiss())} open={tabs.active !== null}>
					<DrawerContent className='h-[90dvh]'>
						<DrawerTitle className='sr-only'>{tabs.active}</DrawerTitle>
						<OpenDocuments tabs={tabs} workspaceId={workspaceId} />
					</DrawerContent>
				</Drawer>
				<Sheet onOpenChange={open => (open ? null : closeReport())} open={reportId !== null}>
					<SheetContent className='w-full p-0 data-[side=right]:w-full' showCloseButton={false} side='right'>
						<SheetTitle className='sr-only'>{reportId}</SheetTitle>
						{reportId ? <ReportPanel onClose={closeReport} reportId={reportId} workspaceId={workspaceId} /> : null}
					</SheetContent>
				</Sheet>
				{uploadToasts}
			</>
		);
	}
	return (
		<>
			{/* The saved sizes are read from `localStorage` when the group mounts, so it waits for the browser and the user. */}
			{/* The group is remounted when the report opens or closes, so each layout keeps its own sizes. */}
			{isBrowser && me ? <DesktopView key={reportId ? 'report' : 'base'} onCloseReport={closeReport} reportId={reportId} tabs={tabs} userId={me.user.id} workspaceId={workspaceId} /> : null}
			{uploadToasts}
		</>
	);
}

interface ViewProps {
	readonly tabs: DocumentTabsState;
	readonly workspaceId: string;
}

interface DesktopViewProps extends ViewProps {
	readonly onCloseReport: () => void;
	readonly reportId: string | null;
	readonly userId: string;
}

function DesktopView({ onCloseReport, reportId, tabs, userId, workspaceId }: DesktopViewProps) {
	const layout = useDefaultLayout(reportId ? { id: `paperly:workspace-view:${userId}:report`, panelIds: REPORT_PANEL_IDS } : { id: `paperly:workspace-view:${userId}`, panelIds: PANEL_IDS });
	return (
		<ResizablePanelGroup defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged} orientation='horizontal'>
			<ResizablePanel defaultSize={reportId ? '35' : '55'} id='documents' minSize='20'>
				<DocumentsPanel workspaceId={workspaceId}>{tabs.active ? <OpenDocuments tabs={tabs} workspaceId={workspaceId} /> : null}</DocumentsPanel>
			</ResizablePanel>
			<ResizableHandle withHandle />
			<ResizablePanel id='chat' minSize='25'>
				<ChatPanel workspaceId={workspaceId} />
			</ResizablePanel>
			{reportId ? (
				<>
					<ResizableHandle withHandle />
					<ResizablePanel id='report' minSize='25'>
						<ReportPanel onClose={onCloseReport} reportId={reportId} workspaceId={workspaceId} />
					</ResizablePanel>
				</>
			) : null}
		</ResizablePanelGroup>
	);
}

/** The sidebar trigger of the mobile workspace view; on desktop the toggle lives inside the sidebar. */
function TriggerRow() {
	return (
		<div className='flex h-10 shrink-0 items-center px-2'>
			<SidebarTrigger />
		</div>
	);
}

/** The tabs and the viewer of the active document. */
function OpenDocuments({ tabs, workspaceId }: ViewProps) {
	const { data } = useInfiniteQuery(documentsQuery(workspaceId));
	if (!tabs.active) return null;
	const document = data?.pages.flatMap(page => page.items).find(item => item.id === tabs.active);
	return (
		<div className='flex h-full min-h-0 flex-col'>
			<DocumentTabs tabs={tabs} workspaceId={workspaceId} />
			<div className='min-h-0 flex-1'>
				<DocumentViewer blocks={tabs.blocks} document={document} documentId={tabs.active} onPageChange={tabs.setPage} page={tabs.page} workspaceId={workspaceId} />
			</div>
		</div>
	);
}
