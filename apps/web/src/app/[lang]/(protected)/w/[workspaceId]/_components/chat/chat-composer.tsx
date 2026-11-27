'use client';

import { chatModelsQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@paperly/ui/components/select';
import { useQuery } from '@tanstack/react-query';
import { useHotkeys } from '@usehotkeys/react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useRef, useState } from 'react';

/** Matches `MAX_MESSAGE_CHARS` of `@paperly/chat`, which is not client-safe. */
const MAX_MESSAGE_CHARS = 4000;

interface ChatComposerProps {
	/** Whether an answer is on its way; sending waits, and the button stops it. */
	readonly busy: boolean;
	/** The picked model; `null` for the default one. */
	readonly model: string | null;
	readonly onModelChange: (model: string | null) => void;
	readonly onSend: (text: string) => void;
	readonly onStop: () => void;
}

/** The message box: Enter sends, Shift+Enter adds a line; the model picker and the send or stop button sit below. */
export function ChatComposer({ busy, model, onModelChange, onSend, onStop }: ChatComposerProps) {
	const { t } = useTranslation();
	const [text, setText] = useState('');
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const { data: models } = useQuery(chatModelsQuery());
	const fallback = models?.find(option => option.isDefault)?.id ?? models?.[0]?.id ?? null;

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
				<InputGroupAddon align='block-end' className='justify-between'>
					{models && models.length > 0 ? (
						<Select
							items={models.map(option => ({ label: option.isDefault ? t('app.chat.composer.defaultModel', { model: option.id }) : option.id, value: option.id }))}
							onValueChange={value => onModelChange(typeof value === 'string' && value !== fallback ? value : null)}
							value={model ?? fallback}
						>
							<SelectTrigger aria-label={t('app.chat.composer.model')} size='sm'>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{models.map(option => (
									<SelectItem key={option.id} value={option.id}>
										{option.isDefault ? t('app.chat.composer.defaultModel', { model: option.id }) : option.id}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					) : (
						<span />
					)}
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
