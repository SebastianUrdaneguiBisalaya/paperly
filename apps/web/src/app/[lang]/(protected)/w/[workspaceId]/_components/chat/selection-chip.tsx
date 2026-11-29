'use client';

import type { ChatSelection } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { FileTextIcon, ImageIcon, XIcon } from 'lucide-react';

/** A key of a selection in a list: the same text of a page, or the same image, is added once. */
export function selectionKey(selection: ChatSelection): string {
	return selection.kind === 'image' ? selection.key : `${selection.documentId}:${selection.page}:${selection.text}`;
}

interface SelectionChipProps {
	/** Removes the selection; without it the chip has no remove button. */
	readonly onRemove?: () => void;
	readonly selection: ChatSelection;
}

/**
 * What a question is about, e.g. "Report.pdf · p. 4 · 3 lines selected" or
 * "Report.pdf · p. 4 · Figure"; hovering it shows the selected text, or a
 * figure's description.
 */
export function SelectionChip({ onRemove, selection }: SelectionChipProps) {
	const { t } = useTranslation();
	return (
		<span
			className='inline-flex max-w-full items-center gap-1.5 rounded-md border bg-muted px-2 py-1 text-muted-foreground text-xs'
			title={selection.kind === 'text' ? selection.text : (selection.description ?? undefined)}
		>
			{selection.kind === 'text' ? <FileTextIcon className='size-3.5 shrink-0' /> : <ImageIcon className='size-3.5 shrink-0' />}
			<span className='min-w-0 truncate'>
				{selection.documentName} · {t('app.chat.selection.page', { page: selection.page })} ·{' '}
				{selection.kind === 'text' ? t('app.chat.selection.lines', { count: selection.lines }) : t(`app.chat.selection.${selection.source}`)}
			</span>
			{onRemove ? (
				<button aria-label={t('app.chat.selection.remove')} className='shrink-0 rounded-sm hover:text-foreground' onClick={onRemove} type='button'>
					<XIcon className='size-3.5' />
				</button>
			) : null}
		</span>
	);
}
