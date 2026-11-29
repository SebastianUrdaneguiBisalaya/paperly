'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type ConversationSummary, conversationsQuery, useDeleteConversation, useRenameConversation } from '@paperly/client';
import type { Translator } from '@paperly/i18n';
import { useTranslation } from '@paperly/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@paperly/ui/components/alert-dialog';
import { Button } from '@paperly/ui/components/button';
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@paperly/ui/components/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { Field, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import {
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
	useSidebar,
} from '@paperly/ui/components/sidebar';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useInfiniteQuery } from '@tanstack/react-query';
import { MessageSquareIcon, MoreHorizontalIcon, PencilIcon, SquarePenIcon, TrashIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useIsBrowser } from '../_lib/use-is-browser';
import { useLoadMore } from '../_lib/use-load-more';
import { useWorkspaceHref } from '../_lib/use-workspace-href';
import { collapsedItemClassName, SidebarCollapsedList } from './sidebar-collapsed-list';

/** Matches `MAX_CONVERSATION_TITLE_LENGTH` of `@paperly/chat`, which is not client-safe. */
const TITLE_MAX = 200;

/**
 * The chats group of the sidebar inside a workspace: conversations most
 * recently active first, loading more on scroll, a "New chat" action, and a
 * menu to rename or delete each one.
 */
export function SidebarChats() {
	const params = useParams();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	if (!workspaceId) return null;
	return <WorkspaceChats activeId={typeof params.conversationId === 'string' ? params.conversationId : null} workspaceId={workspaceId} />;
}

interface WorkspaceChatsProps {
	readonly activeId: string | null;
	readonly workspaceId: string;
}

function WorkspaceChats({ activeId, workspaceId }: WorkspaceChatsProps) {
	const { t } = useTranslation();
	const href = useWorkspaceHref();
	const conversations = useInfiniteQuery(conversationsQuery(workspaceId));
	// The list is not prefetched on the server, so it shows its skeleton until hydrated (see `useIsBrowser`).
	const isBrowser = useIsBrowser();
	const loadMoreRef = useLoadMore(() => void conversations.fetchNextPage(), conversations.hasNextPage && !conversations.isFetchingNextPage);
	const [renaming, setRenaming] = useState<ConversationSummary | null>(null);
	const [deleting, setDeleting] = useState<ConversationSummary | null>(null);
	const items = conversations.data?.pages.flatMap(page => page.items) ?? [];
	const { isMobile, state } = useSidebar();

	// Collapsed to icons: one icon whose list opens on hover. The mobile sidebar is a sheet, never collapsed.
	if (state === 'collapsed' && !isMobile) {
		return (
			<SidebarCollapsedList
				action={
					<Button nativeButton={false} render={<Link href={href(`/w/${workspaceId}`)} />} size='icon-xs' title={t('app.chat.newChat')} variant='ghost'>
						<SquarePenIcon />
						<span className='sr-only'>{t('app.chat.newChat')}</span>
					</Button>
				}
				active={activeId !== null}
				icon={<MessageSquareIcon />}
				label={t('app.sidebar.chats')}
			>
				{!isBrowser || conversations.isPending ? (
					<ChatsSkeleton />
				) : conversations.isError ? (
					<li className='px-2 py-1 text-destructive text-xs'>{t('app.chat.loadFailed')}</li>
				) : items.length === 0 ? (
					<li className='px-2 py-1 text-muted-foreground text-xs'>{t('app.sidebar.noChats')}</li>
				) : (
					items.map(conversation => (
						<li key={conversation.id}>
							<Link className={collapsedItemClassName(conversation.id === activeId)} href={href(`/w/${workspaceId}/c/${conversation.id}`)}>
								<span className='truncate'>{conversation.title ?? t('app.chat.untitled')}</span>
							</Link>
						</li>
					))
				)}
				{conversations.isFetchingNextPage ? <ChatsSkeleton /> : null}
				<li aria-hidden ref={loadMoreRef} />
			</SidebarCollapsedList>
		);
	}

	return (
		// Chats and reports split the free height of the sidebar in half; each scrolls inside.
		<SidebarGroup className='min-h-0 flex-1 basis-0'>
			<SidebarGroupLabel>{t('app.sidebar.chats')}</SidebarGroupLabel>
			<SidebarGroupAction render={<Link href={href(`/w/${workspaceId}`)} />} title={t('app.chat.newChat')}>
				<SquarePenIcon />
				<span className='sr-only'>{t('app.chat.newChat')}</span>
			</SidebarGroupAction>
			<SidebarGroupContent className='min-h-0 flex-1 overflow-y-auto'>
				<SidebarMenu>
					{!isBrowser || conversations.isPending ? (
						<ChatsSkeleton />
					) : conversations.isError ? (
						<li className='px-2 py-1 text-destructive text-xs'>{t('app.chat.loadFailed')}</li>
					) : (
						items.map(conversation => (
							<ChatItem
								active={conversation.id === activeId}
								conversation={conversation}
								href={href(`/w/${workspaceId}/c/${conversation.id}`)}
								key={conversation.id}
								onDelete={setDeleting}
								onRename={setRenaming}
							/>
						))
					)}
					{conversations.isFetchingNextPage ? <ChatsSkeleton /> : null}
					<li aria-hidden ref={loadMoreRef} />
				</SidebarMenu>
			</SidebarGroupContent>
			<RenameChatDialog conversation={renaming} onOpenChange={next => (next ? null : setRenaming(null))} workspaceId={workspaceId} />
			<DeleteChatDialog activeId={activeId} conversation={deleting} onOpenChange={next => (next ? null : setDeleting(null))} workspaceId={workspaceId} />
		</SidebarGroup>
	);
}

interface ChatItemProps {
	readonly active: boolean;
	readonly conversation: ConversationSummary;
	readonly href: string;
	readonly onDelete: (conversation: ConversationSummary) => void;
	readonly onRename: (conversation: ConversationSummary) => void;
}

/** A conversation; `⋯` opens its menu. */
function ChatItem({ active, conversation, href, onDelete, onRename }: ChatItemProps) {
	const { t } = useTranslation();
	const { isMobile } = useSidebar();
	const title = conversation.title ?? t('app.chat.untitled');
	return (
		<SidebarMenuItem>
			<SidebarMenuButton isActive={active} render={<Link href={href} />} tooltip={title}>
				<MessageSquareIcon />
				<span className='truncate'>{title}</span>
			</SidebarMenuButton>
			<DropdownMenu>
				<DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
					<MoreHorizontalIcon />
					<span className='sr-only'>{t('app.chat.menu')}</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent align={isMobile ? 'end' : 'start'} side={isMobile ? 'bottom' : 'right'}>
					<DropdownMenuItem onClick={() => onRename(conversation)}>
						<PencilIcon />
						{t('app.chat.rename')}
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => onDelete(conversation)} variant='destructive'>
						<TrashIcon />
						{t('app.chat.delete')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</SidebarMenuItem>
	);
}

function renameSchema(t: Translator) {
	return z.object({
		title: z
			.string()
			.trim()
			.min(1, { error: t('app.chat.renameDialog.nameRequired') })
			.max(TITLE_MAX, { error: t('app.chat.renameDialog.nameTooLong', { count: TITLE_MAX }) }),
	});
}

interface ChatDialogProps {
	/** The conversation; `null` closes the dialog. */
	readonly conversation: ConversationSummary | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly workspaceId: string;
}

/** Renames a conversation; the sidebar and the chat refetch on success. */
function RenameChatDialog({ conversation, onOpenChange, workspaceId }: ChatDialogProps) {
	const { t } = useTranslation();
	const rename = useRenameConversation(workspaceId);
	const {
		formState: { errors },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { title: '' }, resolver: zodResolver(renameSchema(t)) });

	useEffect(() => {
		if (conversation) reset({ title: conversation.title ?? '' });
	}, [conversation, reset]);

	const onSubmit = handleSubmit(({ title }) => {
		if (!conversation) return;
		rename.mutate({ conversationId: conversation.id, title }, { onError: () => setError('root', { message: t('app.chat.renameDialog.failed') }), onSuccess: () => onOpenChange(false) });
	});

	return (
		<Dialog onOpenChange={onOpenChange} open={conversation !== null}>
			<DialogContent>
				<form noValidate onSubmit={onSubmit}>
					<DialogHeader>
						<DialogTitle>{t('app.chat.renameDialog.title')}</DialogTitle>
					</DialogHeader>
					<FieldGroup className='py-4'>
						<Field data-invalid={errors.title ? true : undefined}>
							<FieldLabel htmlFor='chat-title'>{t('app.chat.renameDialog.name')}</FieldLabel>
							<Input aria-invalid={errors.title ? true : undefined} autoComplete='off' autoFocus id='chat-title' {...register('title')} />
							<FieldError>{errors.title?.message}</FieldError>
						</Field>
						<FieldError>{errors.root?.message}</FieldError>
					</FieldGroup>
					<DialogFooter>
						<DialogClose render={<Button type='button' variant='outline' />}>{t('app.chat.renameDialog.cancel')}</DialogClose>
						<Button disabled={rename.isPending} type='submit'>
							{rename.isPending ? <Spinner /> : null}
							{t('app.chat.renameDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Confirms deleting a conversation; leaves it first when it is open. */
function DeleteChatDialog({ activeId, conversation, onOpenChange, workspaceId }: ChatDialogProps & { readonly activeId: string | null }) {
	const { t } = useTranslation();
	const router = useRouter();
	const href = useWorkspaceHref();
	const remove = useDeleteConversation(workspaceId);

	const confirm = () => {
		if (!conversation) return;
		remove.mutate(conversation.id, {
			onError: () => toast.add({ title: t('app.chat.deleteFailed'), type: 'error' }),
			onSuccess: () => {
				if (conversation.id === activeId) router.push(href(`/w/${workspaceId}`));
				onOpenChange(false);
			},
		});
	};

	return (
		<AlertDialog onOpenChange={onOpenChange} open={conversation !== null}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('app.chat.deleteDialog.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('app.chat.deleteDialog.description', { name: conversation?.title ?? t('app.chat.untitled') })}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('app.chat.deleteDialog.cancel')}</AlertDialogCancel>
					<AlertDialogAction disabled={remove.isPending} onClick={confirm} variant='destructive'>
						{remove.isPending ? <Spinner /> : null}
						{t('app.chat.deleteDialog.confirm')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/** Three text rows, the shape of the conversations. */
function ChatsSkeleton() {
	return (
		<>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
		</>
	);
}
