import { Button } from '@paperly/ui/components/button';
import { Spinner } from '@paperly/ui/components/spinner';
import type { ReactNode } from 'react';

interface SubmitButtonProps {
	readonly children: ReactNode;
	readonly pending: boolean;
}

/** Full-width submit button that shows a spinner while the form is being sent. */
export function SubmitButton({ children, pending }: SubmitButtonProps) {
	return (
		<Button className='w-full' disabled={pending} size='lg' type='submit'>
			{pending ? <Spinner /> : null}
			{children}
		</Button>
	);
}
