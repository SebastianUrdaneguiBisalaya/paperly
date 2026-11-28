'use client';

import { useTranslation } from '@paperly/i18n/react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { useHotkeys } from '@usehotkeys/react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useRef, useState } from 'react';

/** Matches `MAX_MESSAGE_CHARS` of `@paperly/chat`, which is not client-safe. */
const MAX_MESSAGE_CHARS = 4000;

interface ChatComposerProps {
	/** Whether an answer is on its way; sending waits, and the button stops it. */
	readonly busy: boolean;
	readonly onSend: (text: string) => void;
	readonly onStop: () => void;
}

/** The message box: Enter sends, Shift+Enter adds a line; the send or stop button sits below. */
export function ChatComposer({ busy, onSend, onStop }: ChatComposerProps) {
	const { t } = useTranslation();
	const [text, setText] = useState('');
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const send = () => {
		const content = text.trim();
		if (!content || busy) return;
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
						<InputGroupButton aria-label={t('app.chat.composer.send')} disabled={!text.trim()} size='icon-sm' type='submit' variant='default'>
							<ArrowUpIcon />
						</InputGroupButton>
					)}
				</InputGroupAddon>
			</InputGroup>
		</form>
	);
}
