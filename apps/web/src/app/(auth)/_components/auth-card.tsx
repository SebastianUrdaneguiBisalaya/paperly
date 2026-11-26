import type { ReactNode } from 'react';

interface AuthCardProps {
	readonly children?: ReactNode;
	readonly description?: ReactNode;
	readonly footer?: ReactNode;
	readonly title: string;
}

/** Brand, title, description, form and footer: the frame every authentication page shares. */
export function AuthCard({ children, description, footer, title }: AuthCardProps) {
	return (
		<div className='flex flex-col gap-8'>
			<div className='flex flex-col gap-2 text-center'>
				<p className='font-heading font-semibold text-2xl tracking-tight'>Paperly</p>
				<h1 className='font-heading font-semibold text-3xl tracking-tight'>{title}</h1>
				{description ? <p className='text-balance text-muted-foreground text-sm'>{description}</p> : null}
			</div>
			{children}
			{footer ? <div className='text-center text-muted-foreground text-sm [&_a]:font-medium [&_a]:text-foreground [&_a]:underline-offset-4 [&_a:hover]:underline'>{footer}</div> : null}
		</div>
	);
}
