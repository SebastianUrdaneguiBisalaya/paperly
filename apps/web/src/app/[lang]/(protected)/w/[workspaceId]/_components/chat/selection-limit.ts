import { MAX_IMAGE_SELECTIONS, MAX_SELECTIONS, type SelectionLimit } from '@paperly/client';
import type { Translator } from '@paperly/i18n';
import { toast } from '@paperly/ui/components/toast';

/** Tells the user why a selection was not added to the question: it already has the most selections, or images. */
export function toastSelectionLimit(limit: SelectionLimit, t: Translator): void {
	const title = limit === 'images' ? t('app.chat.selection.limitImages', { max: MAX_IMAGE_SELECTIONS }) : t('app.chat.selection.limitSelections', { max: MAX_SELECTIONS });
	toast.add({ title, type: 'warning' });
}
