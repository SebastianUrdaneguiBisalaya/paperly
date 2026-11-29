'use client';

import { documentsQuery, meQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Drawer, DrawerContent, DrawerTitle } from '@paperly/ui/components/drawer';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@paperly/ui/components/resizable';
import { SidebarTrigger } from '@paperly/ui/components/sidebar';
import { useIsMobile } from '@paperly/ui/hooks/use-mobile';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { FilesIcon } from 'lucide-react';
import { useState } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { type DocumentTabs as DocumentTabsState, useDocumentTabs } from '../../../_lib/use-document-tabs';
import { useIsBrowser } from '../../../_lib/use-is-browser';
import { ChatPanel } from './chat/chat-panel';
import { DocumentPicker, DocumentPickerDialog } from './document-picker';
import { DocumentTabs } from './document-tabs';
import { DocumentViewer } from './document-viewer';
import { DocumentsPanel } from './documents-panel';
import { UploadToasts } from './upload-toasts';

const PANEL_IDS = ['documents', 'chat'];

/**
 * The workspace view. On desktop, two resizable panels: documents (drop zone,
 * tabs and the viewer, or the document picker when none is open) and the
 * chat; their sizes are remembered per user in this browser. On mobile the
 * chat fills the view, the picker opens from the top row and open documents
 * show in a drawer. Reports open in their editor page. Uploads show as
 * toasts, and an uploaded document opens in its tab.
 */
export function WorkspaceView({ workspaceId }: { readonly workspaceId: string }) {
	const isMobile = useIsMobile();
	const tabs = useDocumentTabs();
	const { data: me } = useQuery(meQuery());
	const isBrowser = useIsBrowser();
	const uploadToasts = <UploadToasts onUploaded={tabs.open} workspaceId={workspaceId} />;

	if (isMobile) {
		return (
			<>
				<div className='flex h-full min-h-0 flex-col'>
					<TriggerRow tabs={tabs} workspaceId={workspaceId} />
					<div className='min-h-0 flex-1' data-tour='chat'>
						<ChatPanel workspaceId={workspaceId} />
					</div>
				</div>
				<Drawer onOpenChange={open => (open ? null : tabs.dismiss())} open={tabs.active !== null}>
					<DrawerContent className='h-[90dvh]'>
						<DrawerTitle className='sr-only'>{tabs.active}</DrawerTitle>
						<OpenDocuments tabs={tabs} workspaceId={workspaceId} />
					</DrawerContent>
				</Drawer>
				{uploadToasts}
			</>
		);
	}
	return (
		<>
			{/* The saved sizes are read from `localStorage` when the group mounts, so it waits for the browser and the user. */}
			{isBrowser && me ? <DesktopView tabs={tabs} userId={me.user.id} workspaceId={workspaceId} /> : null}
			{uploadToasts}
		</>
	);
}

interface ViewProps {
	readonly tabs: DocumentTabsState;
	readonly workspaceId: string;
}

interface DesktopViewProps extends ViewProps {
	readonly userId: string;
}

function DesktopView({ tabs, userId, workspaceId }: DesktopViewProps) {
	const layout = useDefaultLayout({ id: `paperly:workspace-view:${userId}`, panelIds: PANEL_IDS });
	return (
		<ResizablePanelGroup defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged} orientation='horizontal'>
			<ResizablePanel data-tour='documents' defaultSize='55' id='documents' minSize='20'>
				<DocumentsPanel workspaceId={workspaceId}>
					{tabs.active ? (
						<OpenDocuments tabs={tabs} workspaceId={workspaceId} />
					) : (
						// No open document (e.g. after a reload, or the first sign-in): choose or upload some.
						<div className='flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6'>
							<DocumentPicker onOpen={tabs.openAll} openIds={tabs.tabs} workspaceId={workspaceId} />
						</div>
					)}
				</DocumentsPanel>
			</ResizablePanel>
			<ResizableHandle withHandle />
			<ResizablePanel data-tour='chat' id='chat' minSize='25'>
				<ChatPanel workspaceId={workspaceId} />
			</ResizablePanel>
		</ResizablePanelGroup>
	);
}

/** The top row of the mobile workspace view: the sidebar trigger (on desktop it lives inside the sidebar) and the document picker. */
function TriggerRow({ tabs, workspaceId }: ViewProps) {
	const { t } = useTranslation();
	const [picking, setPicking] = useState(false);
	return (
		<div className='flex h-10 shrink-0 items-center justify-between px-2'>
			<SidebarTrigger />
			<Button aria-label={t('app.documents.picker.title')} onClick={() => setPicking(true)} size='icon-sm' variant='ghost'>
				<FilesIcon />
			</Button>
			<DocumentPickerDialog onOpen={tabs.openAll} onOpenChange={setPicking} open={picking} openIds={tabs.tabs} workspaceId={workspaceId} />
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
