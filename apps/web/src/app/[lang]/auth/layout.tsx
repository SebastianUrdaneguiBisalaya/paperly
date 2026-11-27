import { Separator } from '@paperly/ui/components/separator';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { AsciiLogo } from './_components/ascii-logo';

/**
 * Shared layout of the authentication pages, always dark whatever the visitor's theme. The page itself scrolls: the
 * form column grows with its content while the Paperly mark, drawn in ASCII, stays pinned on the right. Below `lg`
 * the mark is hidden and the form is centered.
 */
export default async function AuthLayout({ children }: LayoutProps<'/[lang]/auth'>) {
	const t = await getT();
	return (
		<div className='dark grid min-h-dvh bg-background text-foreground [color-scheme:dark] lg:grid-cols-2'>
			<div className='flex min-h-dvh flex-col px-6 sm:px-12 lg:px-16 xl:px-24'>
				<main className='flex flex-1 flex-col items-center justify-center py-16 lg:items-start'>
					<div className='w-full max-w-sm'>{children}</div>
				</main>
				<footer className='flex w-full max-w-sm items-center justify-center gap-3 self-center pb-8 text-muted-foreground text-xs lg:self-start'>
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/terms'>
						{t('legal.terms')}
					</Link>
					<Separator className='h-3.5 data-vertical:self-auto' orientation='vertical' />
					<Link className='underline-offset-4 hover:text-foreground hover:underline' href='/privacy'>
						{t('legal.privacy')}
					</Link>
				</footer>
			</div>
			<div className='sticky top-0 hidden h-dvh self-start overflow-hidden lg:block'>
				<AsciiLogo className='absolute inset-0' />
				{/* Blends the form column into the field so the change between them is not abrupt. */}
				<div aria-hidden className='pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-background to-transparent' />
			</div>
		</div>
	);
}
