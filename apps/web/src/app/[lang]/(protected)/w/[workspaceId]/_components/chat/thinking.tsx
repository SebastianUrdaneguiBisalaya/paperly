'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Message, MessageContent } from '@paperly/ui/components/message';

/** "Thinking…" with a light sweeping over it, while the answer has no text yet. */
export function Thinking() {
	const { t } = useTranslation();
	return (
		<Message>
			<MessageContent>
				<span
					className='animate-shimmer bg-[length:200%_100%] bg-[linear-gradient(90deg,var(--color-muted-foreground)_35%,var(--color-foreground)_50%,var(--color-muted-foreground)_65%)] bg-clip-text text-sm text-transparent motion-reduce:animate-none'
					role='status'
				>
					{t('app.chat.thinking')}
				</span>
			</MessageContent>
		</Message>
	);
}
