'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@paperly/ui/components/input-group';
import { Spinner } from '@paperly/ui/components/spinner';
import type { AiPopoverProps, AskAiButtonProps } from '@useblocknotes/react';
import { ArrowUpIcon, CheckIcon, SparklesIcon, SquareIcon, XIcon } from 'lucide-react';
import { createContext, type KeyboardEvent, useCallback, useContext, useEffect, useRef, useState } from 'react';

/** What accepting or rejecting an AI change does: the editor saves or discards its revision. */
export interface RevisionActions {
	/** Saves the revision as a version, then applies it in the editor. */
	readonly accept: () => void;
	/** Whether the revision is being saved. */
	readonly accepting: boolean;
	/** Discards the revision in the editor and on the server. */
	readonly reject: () => void;
}

/** The revision actions of the editor, read by the AI popover it renders. */
export const RevisionActionsContext = createContext<RevisionActions | null>(null);

/** Whether the editor has unsaved changes; the AI works on the saved version, so it waits for a save. */
export const UnsavedChangesContext = createContext(false);

const POPOVER_CLASS = 'z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-lg border bg-popover p-2 text-popover-foreground text-sm shadow-md';

/**
 * The AI prompt of the editor: the instruction while idle, then the progress
 * of the stream with Stop, then Accept / Discard of the pending change. The
 * editor positions it (`floating`) and keeps the AI state (`ai`).
 */
export function EditorAiPopover({ ai, floating }: AiPopoverProps) {
	const { t } = useTranslation();
	const actions = useContext(RevisionActionsContext);
	const [instruction, setInstruction] = useState('');
	const running = ai.status === 'loading' || ai.status === 'streaming';
	const idle = ai.status === 'idle';
	const box = useRef<HTMLDivElement | null>(null);
	const { ref: floatingRef } = floating;
	const ref = useCallback(
		(node: HTMLDivElement | null) => {
			floatingRef(node);
			box.current = node;
		},
		[floatingRef]
	);

	// Before anything is asked, Escape or a click outside closes the prompt, so another text can be selected.
	useEffect(() => {
		if (!idle) return;
		const onKeyDown = (event: globalThis.KeyboardEvent) => {
			if (event.key !== 'Escape') return;
			event.preventDefault();
			ai.reject();
		};
		const onPointerDown = (event: PointerEvent) => {
			if (event.target instanceof Node && box.current?.contains(event.target)) return;
			ai.reject();
		};
		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('pointerdown', onPointerDown);
		return () => {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('pointerdown', onPointerDown);
		};
	}, [ai, idle]);

	if (ai.status === 'idle') {
		const send = () => {
			const text = instruction.trim();
			if (!text) return;
			ai.start(text);
			setInstruction('');
		};
		const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
			if (event.key === 'Enter' && !event.shiftKey) {
				event.preventDefault();
				send();
			}
		};
		return (
			<div {...floating} className={POPOVER_CLASS} ref={ref}>
				<InputGroup>
					<InputGroupTextarea
						autoFocus
						onChange={event => setInstruction(event.target.value)}
						onKeyDown={onKeyDown}
						placeholder={t('app.reports.editor.aiPlaceholder')}
						rows={2}
						value={instruction}
					/>
					<InputGroupAddon align='block-end' className='justify-end'>
						<InputGroupButton aria-label={t('app.reports.editor.send')} disabled={!instruction.trim()} onClick={send} size='icon-sm' variant='default'>
							<ArrowUpIcon />
						</InputGroupButton>
					</InputGroupAddon>
				</InputGroup>
			</div>
		);
	}

	return (
		<div {...floating} className={POPOVER_CLASS} ref={ref}>
			{running ? (
				<div className='flex items-center gap-2'>
					<Spinner />
					<span className='flex-1 text-muted-foreground'>{t('app.reports.editor.writing')}</span>
					<Button onClick={() => ai.cancel()} size='sm' variant='outline'>
						<SquareIcon />
						{t('app.reports.editor.stop')}
					</Button>
				</div>
			) : (
				<>
					{ai.status === 'error' ? <p className='text-destructive'>{t('app.reports.editor.aiFailed')}</p> : null}
					<div className='flex justify-end gap-2'>
						<Button disabled={actions?.accepting} onClick={() => actions?.reject()} size='sm' variant='outline'>
							<XIcon />
							{t('app.reports.editor.discard')}
						</Button>
						<Button disabled={!ai.hasChanges || actions?.accepting} onClick={() => actions?.accept()} size='sm'>
							{actions?.accepting ? <Spinner /> : <CheckIcon />}
							{t('app.reports.editor.keep')}
						</Button>
					</div>
				</>
			)}
		</div>
	);
}

/** The button above a selection that opens the AI prompt. */
export function EditorAskAiButton({ ai, floating }: AskAiButtonProps) {
	const { t } = useTranslation();
	const unsaved = useContext(UnsavedChangesContext);
	return (
		<div {...floating} className='z-50'>
			<Button
				// The outline variant is see-through in the dark theme; over the report it needs a solid background.
				className='bg-popover shadow-md hover:bg-accent dark:bg-popover dark:hover:bg-accent'
				disabled={unsaved}
				onClick={() => ai.ask()}
				// Keeps the editor's selection when clicked.
				onMouseDown={event => event.preventDefault()}
				size='sm'
				title={unsaved ? t('app.reports.editor.saveFirst') : undefined}
				variant='outline'
			>
				<SparklesIcon />
				{t('app.reports.editor.ask')}
			</Button>
		</div>
	);
}
