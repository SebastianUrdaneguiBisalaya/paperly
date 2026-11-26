'use client';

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
	const email = useEmailParam();

	if (!email) {
		return <AuthCard description='No encontramos el correo de este paso.' footer={<Link href={restartHref}>Volver a empezar</Link>} title='Enlace incompleto' />;
	}

	const recipient = <span className='font-medium text-foreground'>{email}</span>;
	const description = ifAccountExists ? <>Si {recipient} tiene una cuenta, le enviamos un código.</> : <>Enviamos un código a {recipient}.</>;

	return (
		<AuthCard
			description={
				<>
					{description} Vence en {expiresInMinutes} minutos.
				</>
			}
			footer={footer}
			title={title}
		>
			{children}
		</AuthCard>
	);
}
