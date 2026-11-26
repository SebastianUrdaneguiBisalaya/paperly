import { Field, FieldError, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import type { ComponentProps, ReactNode } from 'react';

interface TextFieldProps extends ComponentProps<'input'> {
	/** Rendered next to the label, e.g. a "forgot password" link. */
	readonly action?: ReactNode;
	readonly error?: string;
	readonly id: string;
	readonly label: string;
}

/** Labeled input with its validation error, meant to be spread with react-hook-form's `register`. */
export function TextField({ action, error, id, label, ...props }: TextFieldProps) {
	return (
		<Field data-invalid={error ? true : undefined}>
			<div className='flex items-center justify-between'>
				<FieldLabel htmlFor={id}>{label}</FieldLabel>
				{action}
			</div>
			<Input aria-invalid={error ? true : undefined} id={id} {...props} />
			<FieldError>{error}</FieldError>
		</Field>
	);
}
