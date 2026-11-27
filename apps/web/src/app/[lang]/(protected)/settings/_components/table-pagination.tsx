'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';

interface TablePaginationProps {
	readonly disabled?: boolean;
	readonly onNext: () => void;
	readonly onPrevious: () => void;
	/** 1-based. */
	readonly page: number;
	readonly pageCount: number;
}

/** Previous and next buttons with the current page, under a table. */
export function TablePagination({ disabled = false, onNext, onPrevious, page, pageCount }: TablePaginationProps) {
	const { t } = useTranslation();
	return (
		<div className='flex items-center justify-end gap-2'>
			<span className='me-auto text-muted-foreground text-sm tabular-nums'>{t('app.settings.pagination.page', { count: Math.max(1, pageCount), page })}</span>
			<Button disabled={disabled || page <= 1} onClick={onPrevious} size='sm' variant='outline'>
				{t('app.settings.pagination.previous')}
			</Button>
			<Button disabled={disabled || page >= pageCount} onClick={onNext} size='sm' variant='outline'>
				{t('app.settings.pagination.next')}
			</Button>
		</div>
	);
}
