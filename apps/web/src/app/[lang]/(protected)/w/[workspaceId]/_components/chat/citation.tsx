'use client';

import type { ChatCitation } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@paperly/ui/components/hover-card';
import { Marker, MarkerContent, MarkerIcon } from '@paperly/ui/components/marker';
import { useIsMobile } from '@paperly/ui/hooks/use-mobile';
import { FileTextIcon } from 'lucide-react';
import { useDocumentTabs } from '../../../../_lib/use-document-tabs';

/** Opens a citation's document in the viewer, at its page, with its blocks highlighted. */
function useOpenCitation(): (citation: ChatCitation) => void {
	const tabs = useDocumentTabs();
	return citation => tabs.open(citation.documentId, { blocks: citation.blockIds, page: citation.page });
}

/** The document and page of a citation. */
function CitationSummary({ citation }: { readonly citation: ChatCitation }) {
	const { t } = useTranslation();
	return (
		<div className='flex flex-col gap-2'>
			<div className='flex min-w-0 items-center gap-2 font-medium text-sm'>
				<FileTextIcon className='size-4 shrink-0' />
				<span className='truncate'>{citation.documentName}</span>
			</div>
			<p className='text-muted-foreground text-xs'>{t('app.chat.citation.page', { page: citation.page })}</p>
		</div>
	);
}

/**
 * An inline `[n]` citation that opens its source in the viewer on click. On
 * desktop it also previews the source on hover; touch screens have no hover,
 * so a tap opens it directly.
 */
export function CitationLink({ citation }: { readonly citation: ChatCitation }) {
	const isMobile = useIsMobile();
	const open = useOpenCitation();
	const label = (
		<span className='mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-muted px-1 align-super font-medium text-[0.65rem] text-muted-foreground tabular-nums hover:bg-accent hover:text-accent-foreground'>
			{citation.number}
		</span>
	);

	if (isMobile) {
		return (
			<button onClick={() => open(citation)} type='button'>
				{label}
			</button>
		);
	}
	return (
		<HoverCard>
			<HoverCardTrigger onClick={() => open(citation)} render={<button type='button' />}>
				{label}
			</HoverCardTrigger>
			<HoverCardContent className='w-64'>
				<CitationSummary citation={citation} />
			</HoverCardContent>
		</HoverCard>
	);
}

/** The sources an answer cites, below it; each one opens its passage in the viewer. */
export function CitationSources({ citations }: { readonly citations: ReadonlyMap<number, ChatCitation> }) {
	const { t } = useTranslation();
	const open = useOpenCitation();
	if (citations.size === 0) return null;
	return (
		<div className='mt-2 flex flex-col gap-1'>
			<span className='font-medium text-muted-foreground text-xs'>{t('app.chat.citation.sources')}</span>
			{[...citations.values()].map(citation => (
				<Marker key={citation.number} render={<button onClick={() => open(citation)} type='button' />}>
					<MarkerIcon>
						<FileTextIcon />
					</MarkerIcon>
					<MarkerContent>
						[{citation.number}] {citation.documentName} · {t('app.chat.citation.page', { page: citation.page })}
					</MarkerContent>
				</Marker>
			))}
		</div>
	);
}
