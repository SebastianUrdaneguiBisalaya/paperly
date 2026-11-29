'use client';

import type { ChatSelection } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { useHotkeys } from '@usehotkeys/react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SelectionChip, selectionKey } from './selection-chip';

/** Matches `MAX_MESSAGE_CHARS` of `@paperly/chat`, which is not client-safe. */
const MAX_MESSAGE_CHARS = 4000;

interface ChatComposerProps {
	/** Why nothing can be sent (no open document, or none processed yet), shown below the input; `null` when it can. */
	readonly blocked: string | null;
	/** Whether an answer is on its way; sending waits, and the button stops it. */
	readonly busy: boolean;
	/** Removes one selection before it is sent. */
	readonly onRemoveSelection: (selection: ChatSelection) => void;
	readonly onSend: (text: string) => void;
	readonly onStop: () => void;
	/** What the next message is about, selected in the viewer, in order; shown above the input. */
	readonly selections: readonly ChatSelection[];
}

/**
 * The message box: Enter sends, Shift+Enter adds a line; the send or stop
 * button sits below. The selections from the viewer show above the input,
 * each removable; adding one gives the input the focus so the question can be
 * typed right away.
 */
export function ChatComposer({ blocked, busy, onRemoveSelection, onSend, onStop, selections }: ChatComposerProps) {
	const { t } = useTranslation();
	const [text, setText] = useState('');
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const count = selections.length;
	useEffect(() => {
		if (count > 0) textareaRef.current?.focus();
	}, [count]);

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
			{selections.length > 0 ? (
				<div className='mb-2 flex flex-wrap gap-1.5'>
					{selections.map(selection => (
						<SelectionChip key={selectionKey(selection)} onRemove={() => onRemoveSelection(selection)} selection={selection} />
					))}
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
