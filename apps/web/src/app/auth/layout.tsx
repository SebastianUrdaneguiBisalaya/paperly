import { Separator } from '@paperly/ui/components/separator';
import Link from 'next/link';

/** Shared layout of the authentication pages: full available height, content centered, legal links at the bottom. */
export default function AuthLayout({ children }: LayoutProps<'/auth'>) {
	return (
		<div className='flex h-dvh flex-col overflow-y-auto'>
			<main className='flex flex-1 items-center justify-center px-6 py-12'>
				<div className='w-full max-w-sm'>{children}</div>
			</main>
			<footer className='flex items-center justify-center gap-3 px-6 pb-6 text-muted-foreground text-xs'>
				<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/terms'>
					Términos y condiciones
				</Link>
				<Separator className='h-3.5 data-vertical:self-auto' orientation='vertical' />
				<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/privacy'>
					Política de privacidad
				</Link>
			</footer>
		</div>
	);
}
