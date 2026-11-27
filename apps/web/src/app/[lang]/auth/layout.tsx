import { Separator } from '@paperly/ui/components/separator';
import Image from 'next/image';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { AsciiLogo } from './_components/ascii-logo';

/**
 * Shared layout of the authentication pages, always dark whatever the visitor's theme: forms on the left, aligned to
 * the start, and the Paperly icon drawn in ASCII on the right, hidden on small screens.
 */
export default async function AuthLayout({ children }: LayoutProps<'/[lang]/auth'>) {
	const t = await getT();
	return (
		<div className='dark grid h-dvh bg-background text-foreground [color-scheme:dark] lg:grid-cols-2'>
			<div className='flex min-h-0 flex-col overflow-y-auto'>
				<header className='flex items-center gap-2 px-6 pt-6 sm:px-12'>
					<Image alt='' className='size-7 invert' height={28} priority src='/paperly-logo.png' width={28} />
					<span className='font-heading font-semibold text-lg tracking-tight'>paperly</span>
				</header>
				<main className='flex flex-1 flex-col items-start justify-center px-6 py-12 sm:px-12'>
					<div className='w-full max-w-sm'>{children}</div>
				</main>
				<footer className='flex items-center gap-3 px-6 pb-6 text-muted-foreground text-xs sm:px-12'>
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/terms'>
						{t('legal.terms')}
					</Link>
					<Separator className='h-3.5 data-vertical:self-auto' orientation='vertical' />
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/privacy'>
						{t('legal.privacy')}
					</Link>
				</footer>
			</div>
			<div className='relative hidden overflow-hidden lg:block'>
				<AsciiLogo className='absolute inset-0' />
				{/* Blends the dark form column into the field so the change between them is not abrupt. */}
				<div aria-hidden className='pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-background to-transparent' />
			</div>
		</div>
	);
}
