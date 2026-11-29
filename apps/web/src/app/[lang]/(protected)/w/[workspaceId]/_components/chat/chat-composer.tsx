'use client';

import type { ChatSelection } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { useHotkeys } from '@usehotkeys/react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SelectionChip } from './selection-chip';

/** Matches `MAX_MESSAGE_CHARS` of `@paperly/chat`, which is not client-safe. */
const MAX_MESSAGE_CHARS = 4000;

interface ChatComposerProps {
	/** Why nothing can be sent (no open document, or none processed yet), shown below the input; `null` when it can. */
	readonly blocked: string | null;
	/** Whether an answer is on its way; sending waits, and the button stops it. */
	readonly busy: boolean;
	/** Removes the selection before it is sent. */
	readonly onClearSelection: () => void;
	readonly onSend: (text: string) => void;
	readonly onStop: () => void;
	/** What the next message is about, selected in the viewer; shown above the input. */
	readonly selection: ChatSelection | null;
}

/**
 * The message box: Enter sends, Shift+Enter adds a line; the send or stop
 * button sits below. A selection from the viewer shows above the input, which
 * takes the focus so the question can be typed right away.
 */
export function ChatComposer({ blocked, busy, onClearSelection, onSend, onStop, selection }: ChatComposerProps) {
	const { t } = useTranslation();
	const [text, setText] = useState('');
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		if (selection) textareaRef.current?.focus();
	}, [selection]);

	const send = () => {
		const content = text.trim();
		if (!content || busy || blocked) return;
		onSend(content);
		setText('');
	};
	useHotkeys('enter', send, { element: textareaRef, ignoreInputs: false, label: t('app.chat.composer.sendMessage'), preventDefault: true });

	return (
		<form
			className='p-3'
			onSubmit={event => {
				event.preventDefault();
				send();
			}}
		>
			{selection ? (
				<div className='mb-2 flex'>
					<SelectionChip onRemove={onClearSelection} selection={selection} />
				</div>
			) : null}
			<InputGroup>
				<InputGroupTextarea
					aria-label={t('app.chat.composer.placeholder')}
					className='max-h-48 min-h-12'
					maxLength={MAX_MESSAGE_CHARS}
					onChange={event => setText(event.target.value)}
					placeholder={t('app.chat.composer.placeholder')}
					ref={textareaRef}
					value={text}
				/>
				<InputGroupAddon align='block-end' className='justify-end'>
					{busy ? (
						<InputGroupButton aria-label={t('app.chat.composer.stop')} onClick={onStop} size='icon-sm' variant='default'>
							<SquareIcon />
						</InputGroupButton>
					) : (
						<InputGroupButton aria-label={t('app.chat.composer.send')} disabled={!text.trim() || blocked !== null} size='icon-sm' type='submit' variant='default'>
							<ArrowUpIcon />
						</InputGroupButton>
					)}
				</InputGroupAddon>
			</InputGroup>
			{blocked ? <p className='mt-2 text-muted-foreground text-xs'>{blocked}</p> : null}
		</form>
	);
}
