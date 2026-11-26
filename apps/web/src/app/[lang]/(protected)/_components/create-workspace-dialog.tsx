'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { ApiErrorCode, ApiResponse } from '@paperly/api';
import type { Translator } from '@paperly/i18n';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@paperly/ui/components/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import { Spinner } from '@paperly/ui/components/spinner';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

/** Matches `workspaceBodySchema` of `@paperly/workspaces`, which is not client-safe. */
const NAME_MAX = 100;

function createWorkspaceSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('app.workspaces.createDialog.nameRequired') })
			.max(NAME_MAX, { error: t('app.workspaces.createDialog.nameTooLong', { count: NAME_MAX }) }),
	});
}

interface CreateWorkspaceDialogProps {
	/** The plan's workspace limit, for the message when it is reached; `null` when unknown. */
	readonly maxWorkspaces: number | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
}

/** Creates a workspace with `POST /api/workspaces` and opens it. */
export function CreateWorkspaceDialog({ maxWorkspaces, onOpenChange, open }: CreateWorkspaceDialogProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { name: '' }, resolver: zodResolver(createWorkspaceSchema(t)) });

	const onSubmit = handleSubmit(async ({ name }) => {
		const created = await create(name);
		if (!created.ok) {
			setError('root', { message: created.code === 'quota_exceeded' && maxWorkspaces !== null ? t('app.workspaces.limitReached', { count: maxWorkspaces }) : t('app.workspaces.createFailed') });
			return;
		}
		onOpenChange(false);
		reset();
		router.push(`/w/${created.id}`);
		// The sidebar lists the workspaces on the server.
		router.refresh();
	});

	const changeOpen = (next: boolean) => {
		if (!next) reset();
		onOpenChange(next);
	};

	return (
		<Dialog onOpenChange={changeOpen} open={open}>
			<DialogContent>
				<form noValidate onSubmit={onSubmit}>
					<DialogHeader>
						<DialogTitle>{t('app.workspaces.createDialog.title')}</DialogTitle>
						<DialogDescription>{t('app.workspaces.createDialog.description')}</DialogDescription>
					</DialogHeader>
					<FieldGroup className='py-4'>
						<Field data-invalid={errors.name ? true : undefined}>
							<FieldLabel htmlFor='workspace-name'>{t('app.workspaces.createDialog.name')}</FieldLabel>
							<Input
								aria-invalid={errors.name ? true : undefined}
								autoComplete='off'
								autoFocus
								id='workspace-name'
								placeholder={t('app.workspaces.createDialog.namePlaceholder')}
								{...register('name')}
							/>
							<FieldError>{errors.name?.message}</FieldError>
						</Field>
						<FieldError>{errors.root?.message}</FieldError>
					</FieldGroup>
					<DialogFooter>
						<DialogClose render={<Button type='button' variant='outline' />}>{t('app.workspaces.createDialog.cancel')}</DialogClose>
						<Button disabled={isSubmitting} type='submit'>
							{isSubmitting ? <Spinner /> : null}
							{t('app.workspaces.createDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

type CreateResult = { readonly id: string; readonly ok: true } | { readonly code: ApiErrorCode | null; readonly ok: false };

/** Sends the name; a failure carries the envelope's error code (`null` when the request failed). */
async function create(name: string): Promise<CreateResult> {
	try {
		const response = await fetch('/api/workspaces', { body: JSON.stringify({ name }), headers: { 'Content-Type': 'application/json' }, method: 'POST' });
		const body: ApiResponse<{ readonly id: string }> = await response.json();
		if (body.ok) return { id: body.data.id, ok: true };
		return { code: body.error.code, ok: false };
	} catch {
		return { code: null, ok: false };
	}
}
