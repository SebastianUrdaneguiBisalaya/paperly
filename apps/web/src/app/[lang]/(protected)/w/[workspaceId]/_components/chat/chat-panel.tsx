'use client';

import { conversationQuery, historyEntries, mergeEntries, queueFirstMessage, useConversationChat, useCreateConversation } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Alert, AlertDescription } from '@paperly/ui/components/alert';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { MessageGroup } from '@paperly/ui/components/message';
import { Spinner } from '@paperly/ui/components/spinner';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AlertCircleIcon, MessageSquareIcon } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLoadMore } from '../../../../_lib/use-load-more';
import { useWorkspaceHref } from '../../../../_lib/use-workspace-href';
import { ChatComposer } from './chat-composer';
import { ChatEntryView } from './chat-entry';

/** Characters of the first message kept as the title of a new conversation. */
const TITLE_LENGTH = 80;

/** How close to the bottom (px) still counts as following the answer. */
const FOLLOW_THRESHOLD = 120;

const SUGGESTIONS = ['summary', 'compare', 'report'] as const;

/** The chat of the workspace view: the open conversation (`/c/[conversationId]`), or a new chat. */
export function ChatPanel({ workspaceId }: { readonly workspaceId: string }) {
	const params = useParams();
	const conversationId = typeof params.conversationId === 'string' ? params.conversationId : null;
	// The picked model is kept while moving between conversations.
	const [model, setModel] = useState<string | null>(null);
	if (!conversationId) return <NewChat model={model} onModelChange={setModel} workspaceId={workspaceId} />;
	return <Conversation conversationId={conversationId} key={conversationId} model={model} onModelChange={setModel} workspaceId={workspaceId} />;
}

interface ModelProps {
	readonly model: string | null;
	readonly onModelChange: (model: string | null) => void;
	readonly workspaceId: string;
}

/** A chat without a conversation yet: the first message creates it (titled after the message) and opens it. */
function NewChat({ model, onModelChange, workspaceId }: ModelProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const href = useWorkspaceHref();
	const create = useCreateConversation(workspaceId);

	const start = (text: string) =>
		create.mutate(text.slice(0, TITLE_LENGTH), {
			onSuccess: conversation => {
				queueFirstMessage(conversation.id, text);
				router.push(href(`/w/${workspaceId}/c/${conversation.id}`));
			},
		});

	return (
		<div className='flex h-full min-h-0 flex-col'>
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<MessageSquareIcon />
					</EmptyMedia>
					<EmptyTitle>{t('app.chat.empty.title')}</EmptyTitle>
					<EmptyDescription>{t('app.chat.empty.description')}</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					{SUGGESTIONS.map(suggestion => (
						<Button disabled={create.isPending} key={suggestion} onClick={() => start(t(`app.chat.empty.suggestions.${suggestion}`))} size='sm' variant='outline'>
							{t(`app.chat.empty.suggestions.${suggestion}`)}
						</Button>
					))}
				</EmptyContent>
			</Empty>
			{create.isError ? <SendError code={create.error.code} /> : null}
			<ChatComposer busy={create.isPending} model={model} onModelChange={onModelChange} onSend={start} onStop={() => undefined} />
		</div>
	);
}

/** A conversation: its stored history, loading older pages when scrolled up, and the live answer. */
function Conversation({ conversationId, model, onModelChange, workspaceId }: ModelProps & { readonly conversationId: string }) {
	const { t } = useTranslation();
	// While it is open, the chat already shows new messages; the history refetches the next time it opens.
	const history = useInfiniteQuery({ ...conversationQuery(workspaceId, conversationId), refetchOnWindowFocus: false });
	const chat = useConversationChat(workspaceId, conversationId, model);
	const entries = mergeEntries(historyEntries(history.data), chat.live);
	const busy = chat.status === 'submitted' || chat.status === 'streaming';
	const loadOlderRef = useLoadMore(() => void history.fetchNextPage(), history.hasNextPage && !history.isFetchingNextPage);
	const scrollRef = useFollowBottom(entries);

	return (
		<div className='flex h-full min-h-0 flex-col'>
			<div className='min-h-0 flex-1 overflow-y-auto' ref={scrollRef}>
				<MessageGroup className='mx-auto w-full max-w-3xl gap-6 p-4'>
					<div aria-hidden ref={loadOlderRef} />
					{history.isFetchingNextPage || history.isPending ? <Spinner className='mx-auto' /> : null}
					{history.isError ? <p className='text-center text-destructive text-sm'>{t('app.chat.messagesFailed')}</p> : null}
					{entries.map((entry, index) => (
						<ChatEntryView entry={entry} key={entry.id} streaming={chat.status === 'streaming' && index === entries.length - 1 && entry.role === 'assistant'} />
					))}
					{chat.status === 'submitted' ? <Spinner /> : null}
				</MessageGroup>
			</div>
			{chat.errorCode ? <SendError code={chat.errorCode} /> : null}
			<ChatComposer busy={busy} model={model} onModelChange={onModelChange} onSend={chat.send} onStop={chat.stop} />
		</div>
	);
}

/** Why a message could not be answered. */
function SendError({ code }: { readonly code: string }) {
	const { t } = useTranslation();
	const message = code === 'quota_exceeded' ? t('app.chat.errors.quota_exceeded') : code === 'validation_error' ? t('app.chat.errors.validation_error') : t('app.chat.errors.generic');
	return (
		<Alert className='mx-3 w-auto' variant='destructive'>
			<AlertCircleIcon />
			<AlertDescription>{message}</AlertDescription>
		</Alert>
	);
}

/**
 * Keeps the scroll at the bottom while the user is there: on open, on every
 * new message and while an answer streams. Scrolling up stops following.
 */
function useFollowBottom(entries: readonly { readonly id: string }[]) {
	const ref = useRef<HTMLDivElement>(null);
	const following = useRef(true);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const onScroll = () => {
			following.current = element.scrollHeight - element.scrollTop - element.clientHeight < FOLLOW_THRESHOLD;
		};
		element.addEventListener('scroll', onScroll, { passive: true });
		// Streaming grows the last message without adding one, so size changes are followed too.
		const observer = new ResizeObserver(() => {
			if (following.current) element.scrollTop = element.scrollHeight;
		});
		const content = element.firstElementChild;
		if (content) observer.observe(content);
		return () => {
			element.removeEventListener('scroll', onScroll);
			observer.disconnect();
		};
	}, []);

	const last = entries.at(-1)?.id;
	useEffect(() => {
		const element = ref.current;
		if (element && last && following.current) element.scrollTop = element.scrollHeight;
	}, [last]);

	return ref;
}
