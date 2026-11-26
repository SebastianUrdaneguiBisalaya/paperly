'use client';

import { Trans, useTranslation } from '@paperly/i18n/react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useEmailParam } from '../_lib/use-email-param';
import { AuthCard } from './auth-card';

interface EmailStepProps {
	readonly children: ReactNode;
	/** Minutes until the emailed code expires. */
	readonly expiresInMinutes: number;
	readonly footer?: ReactNode;
	/** The server does not reveal whether the account exists (password reset). */
	readonly ifAccountExists?: boolean;
	/** Where to start over when the URL has no email. */
	readonly restartHref: string;
	readonly title: string;
}

/**
 * Card of a step that follows an emailed code. Shows the email from the URL and
 * the code expiry; without an email, links back to the start of the flow.
 */
export function EmailStep({ children, expiresInMinutes, footer, ifAccountExists = false, restartHref, title }: EmailStepProps) {
	const { t } = useTranslation();
	const email = useEmailParam();

	if (!email) {
		return <AuthCard description={t('auth.emailStep.missingDescription')} footer={<Link href={restartHref}>{t('auth.emailStep.restart')}</Link>} title={t('auth.emailStep.missingTitle')} />;
	}

	const recipient = { email: <span className='font-medium text-foreground' /> };
	const description = ifAccountExists ? (
		<Trans components={recipient} i18nKey='auth.emailStep.sentIfAccountExists' values={{ email }} />
	) : (
		<Trans components={recipient} i18nKey='auth.emailStep.sent' values={{ email }} />
	);

	return (
		<AuthCard
			description={
				<>
					{description} {t('auth.emailStep.expires', { count: expiresInMinutes })}
				</>
			}
			footer={footer}
			title={title}
		>
			{children}
		</AuthCard>
	);
}
