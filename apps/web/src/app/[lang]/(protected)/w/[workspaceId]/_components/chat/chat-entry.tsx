'use client';

import { type ChatEntry, citationNumber, linkCitations } from '@paperly/client';
import { Bubble, BubbleContent } from '@paperly/ui/components/bubble';
import { Message, MessageContent } from '@paperly/ui/components/message';
import { type ComponentProps, useMemo } from 'react';
import { Streamdown } from 'streamdown';
import { CitationLink, CitationSources } from './citation';
import { ReportTrace } from './report-trace';
import { SelectionChip, selectionKey } from './selection-chip';
import { Thinking } from './thinking';

interface ChatEntryViewProps {
	readonly entry: ChatEntry;
	/** Whether this answer is still streaming. */
	readonly streaming: boolean;
}

/** A message: the user's in a bubble; an answer as Markdown with its citations, report actions and sources. */
export function ChatEntryView({ entry, streaming }: ChatEntryViewProps) {
	const components = useMemo(
		() => ({
			a: ({ children, href, ...props }: ComponentProps<'a'>) => {
				const number = citationNumber(href);
				const citation = number === null ? undefined : entry.citations.get(number);
				if (citation) return <CitationLink citation={citation} />;
				return (
					<a href={href} rel='noreferrer' target='_blank' {...props}>
						{children}
					</a>
				);
			},
		}),
		[entry.citations]
	);

	if (entry.role === 'user') {
		const text = entry.parts.flatMap(part => (part.type === 'text' ? [part.text] : [])).join('');
		return (
			<Message align='end'>
				{/* Full width, so the bubble's `max-w-[80%]` resolves against the chat and not against its own text. */}
				<div className='flex w-full min-w-0 flex-col items-end gap-1.5'>
					{entry.selections.length > 0 ? (
						<div className='flex max-w-full flex-wrap justify-end gap-1.5'>
							{entry.selections.map(selection => (
								<SelectionChip key={selectionKey(selection)} selection={selection} />
							))}
						</div>
					) : null}
					<Bubble variant='secondary'>
						<BubbleContent className='whitespace-pre-wrap'>{text}</BubbleContent>
					</Bubble>
				</div>
			</Message>
		);
	}
	// The sources arrive before the first words, so a streaming answer can still be empty.
	if (streaming && entry.parts.every(part => part.type === 'text' && part.text.trim() === '')) return <Thinking />;
	return (
		<Message>
			<MessageContent className='flex min-w-0 flex-col gap-2'>
				{entry.parts.map((part, index) =>
					part.type === 'report' ? (
						// Parts have no id; their order is stable.
						// biome-ignore lint/suspicious/noArrayIndexKey: parts are append-only
						<ReportTrace action={part.action} key={index} />
					) : (
						// biome-ignore lint/suspicious/noArrayIndexKey: parts are append-only
						<Streamdown components={components} isAnimating={streaming} key={index}>
							{linkCitations(part.text, entry.citations)}
						</Streamdown>
					)
				)}
				{streaming ? null : <CitationSources citations={entry.citations} />}
			</MessageContent>
		</Message>
	);
}
