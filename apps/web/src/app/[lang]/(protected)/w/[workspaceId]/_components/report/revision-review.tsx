'use client';

import { type ReadyRevision, type RevisionDiffRow, revisionDiff, useAcceptRevision, useRejectRevision } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { type ReportDocument, reportMarkdown } from '@paperly/report-blocks';
import { Alert, AlertDescription, AlertTitle } from '@paperly/ui/components/alert';
import { Badge } from '@paperly/ui/components/badge';
import { Button } from '@paperly/ui/components/button';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { CheckIcon, SparklesIcon, XIcon } from 'lucide-react';
import { useMemo } from 'react';
import { Streamdown } from 'streamdown';

interface RevisionReviewProps {
	/** The current version, which the revision was made on. */
	readonly base: ReportDocument;
	/** Called once the revision is saved as the new current version. */
	readonly onAccepted?: () => void;
	readonly reportId: string;
	readonly revision: ReadyRevision;
	/** Whether the editor has unsaved changes; accepting reloads it, so it waits until they are saved. */
	readonly unsaved?: boolean;
	readonly workspaceId: string;
}

/** An AI change awaiting a decision, as a diff of the current version, with Accept / Reject. */
export function RevisionReview({ base, onAccepted, reportId, revision, unsaved = false, workspaceId }: RevisionReviewProps) {
	const { t } = useTranslation();
	const accept = useAcceptRevision(workspaceId, reportId);
	const reject = useRejectRevision(workspaceId, reportId);
	const diff = useMemo(() => revisionDiff(base, revision.operations), [base, revision.operations]);
	const busy = accept.isPending || reject.isPending;

	return (
		<div className='flex flex-col gap-4'>
			<Alert>
				<SparklesIcon />
				<AlertTitle>{t('app.reports.revision.title')}</AlertTitle>
				<AlertDescription>
					<p>{revision.instruction}</p>
					<div className='mt-2 flex gap-2'>
						<Button
							disabled={busy || diff === null || unsaved}
							onClick={() => accept.mutate(revision.id, { onError: () => toast.add({ title: t('app.reports.revision.acceptFailed'), type: 'error' }), onSuccess: () => onAccepted?.() })}
							size='sm'
						>
							{accept.isPending ? <Spinner /> : <CheckIcon />}
							{t('app.reports.revision.accept')}
						</Button>
						<Button
							disabled={busy}
							onClick={() => reject.mutate(revision.id, { onError: () => toast.add({ title: t('app.reports.revision.rejectFailed'), type: 'error' }) })}
							size='sm'
							variant='outline'
						>
							{reject.isPending ? <Spinner /> : <XIcon />}
							{t('app.reports.revision.reject')}
						</Button>
					</div>
				</AlertDescription>
			</Alert>
			{diff === null ? (
				<p className='text-destructive text-sm'>{t('app.reports.revision.invalid')}</p>
			) : (
				<>
					{diff.title === null ? null : <p className='font-medium text-sm'>{t('app.reports.revision.newTitle', { title: diff.title })}</p>}
					{diff.rows.map(row => (
						<DiffRow key={`${row.kind}-${row.block.id}`} row={row} />
					))}
				</>
			)}
		</div>
	);
}

/** One block of the diff: unchanged, added, removed, or changed (the old one struck through above the new one). */
function DiffRow({ row }: { readonly row: RevisionDiffRow }) {
	const { t } = useTranslation();
	if (row.kind === 'same') return <Streamdown>{reportMarkdown([row.block])}</Streamdown>;
	if (row.kind === 'removed') return <Removed markdown={reportMarkdown([row.block])} />;
	return (
		<div className='flex flex-col gap-1'>
			{row.kind === 'changed' ? <Removed markdown={reportMarkdown([row.before])} /> : null}
			<div className='rounded-md border-emerald-500 border-l-2 bg-emerald-500/10 px-3 py-1'>
				{row.kind === 'added' ? <Badge variant='outline'>{t('app.reports.revision.added')}</Badge> : null}
				<Streamdown>{reportMarkdown([row.block])}</Streamdown>
			</div>
		</div>
	);
}

function Removed({ markdown }: { readonly markdown: string }) {
	const { t } = useTranslation();
	return (
		<div className='rounded-md border-destructive border-l-2 bg-destructive/10 px-3 py-1 text-muted-foreground line-through'>
			<span className='sr-only'>{t('app.reports.revision.removed')}</span>
			<Streamdown>{markdown}</Streamdown>
		</div>
	);
}
