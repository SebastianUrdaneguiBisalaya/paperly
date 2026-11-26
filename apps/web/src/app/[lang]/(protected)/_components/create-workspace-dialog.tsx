'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useCreateWorkspace } from '@paperly/client';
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
	const createWorkspace = useCreateWorkspace();
	const {
		formState: { errors },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { name: '' }, resolver: zodResolver(createWorkspaceSchema(t)) });

	const onSubmit = handleSubmit(({ name }) => {
		createWorkspace.mutate(name, {
			onError: error =>
				setError('root', {
					message: error.code === 'quota_exceeded' && maxWorkspaces !== null ? t('app.workspaces.limitReached', { count: maxWorkspaces }) : t('app.workspaces.createFailed'),
				}),
			// The workspaces were refetched before it settles, so the switcher already lists it.
			onSuccess: workspace => {
				onOpenChange(false);
				reset();
				router.push(`/w/${workspace.id}`);
			},
		});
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
						<Button disabled={createWorkspace.isPending} type='submit'>
							{createWorkspace.isPending ? <Spinner /> : null}
							{t('app.workspaces.createDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
