'use client';

import { documentsQuery, meQuery } from '@paperly/client';
import { Drawer, DrawerContent, DrawerTitle } from '@paperly/ui/components/drawer';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@paperly/ui/components/resizable';
import { useIsMobile } from '@paperly/ui/hooks/use-mobile';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useDefaultLayout } from 'react-resizable-panels';
import { type DocumentTabs as DocumentTabsState, useDocumentTabs } from '../../../_lib/use-document-tabs';
import { ChatPanel } from './chat/chat-panel';
import { DocumentTabs } from './document-tabs';
import { DocumentViewer } from './document-viewer';
import { DocumentsPanel } from './documents-panel';

const PANEL_IDS = ['documents', 'chat'];

/**
 * The workspace view. On desktop, resizable panels: documents (uploads, tabs
 * and the viewer) and the chat; the sizes are remembered per user in this
 * browser. On mobile the chat fills the view and open documents show in a
 * drawer.
 */
export function WorkspaceView({ workspaceId }: { readonly workspaceId: string }) {
	const isMobile = useIsMobile();
	const tabs = useDocumentTabs();
	const { data: me } = useQuery(meQuery());

	if (isMobile) {
		return (
			<>
				<ChatPanel workspaceId={workspaceId} />
				<Drawer onOpenChange={open => (open ? null : tabs.dismiss())} open={tabs.active !== null}>
					<DrawerContent className='h-[90dvh]'>
						<DrawerTitle className='sr-only'>{tabs.active}</DrawerTitle>
						<OpenDocuments tabs={tabs} workspaceId={workspaceId} />
					</DrawerContent>
				</Drawer>
			</>
		);
	}
	// The saved sizes are read when the group mounts, so it waits for the user.
	if (!me) return null;
	return <DesktopView tabs={tabs} userId={me.user.id} workspaceId={workspaceId} />;
}

interface ViewProps {
	readonly tabs: DocumentTabsState;
	readonly workspaceId: string;
}

function DesktopView({ tabs, userId, workspaceId }: ViewProps & { readonly userId: string }) {
	const layout = useDefaultLayout({ id: `paperly:workspace-view:${userId}`, panelIds: PANEL_IDS });
	return (
		<ResizablePanelGroup defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged} orientation='horizontal'>
			<ResizablePanel defaultSize='55' id='documents' minSize='25'>
				<DocumentsPanel workspaceId={workspaceId}>{tabs.active ? <OpenDocuments tabs={tabs} workspaceId={workspaceId} /> : null}</DocumentsPanel>
			</ResizablePanel>
			<ResizableHandle withHandle />
			<ResizablePanel id='chat' minSize='25'>
				<ChatPanel workspaceId={workspaceId} />
			</ResizablePanel>
		</ResizablePanelGroup>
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
