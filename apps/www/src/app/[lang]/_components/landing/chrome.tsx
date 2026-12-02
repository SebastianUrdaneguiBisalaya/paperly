import { Button } from '@paperly/ui/components/button';
import Image from 'next/image';
import Link from 'next/link';
import { getLocale, getT } from '@/lib/i18n';
import { REPOSITORY_URL } from '@/lib/repository';
import { LanguageSwitch } from './language-switch';
import { WAITLIST_ID } from './waitlist-section';

const AUTHOR = { name: 'Sebastian Urdanegui', url: 'https://sebastianurdanegui.com' } as const;
// Read once when the module loads: a prerendered page cannot read the clock while rendering.
const YEAR = new Date().getFullYear();

/** The page header: the Paperly mark and name, the code on GitHub and the way to the waitlist. */
export async function SiteHeader() {
	const locale = await getLocale();
	const t = await getT();
	return (
		<header className='absolute inset-x-0 top-0 z-50'>
			<div className='mx-auto flex h-16 w-full max-w-[75rem] items-center justify-between gap-4 px-5 sm:px-8'>
				<Link aria-label={t('landing.header.home')} className='flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/60' href={`/${locale}`}>
					<Image alt='' className='invert' height={24} priority src='/paperly-logo.png' width={24} />
					<span className='font-heading font-semibold text-base tracking-tight'>Paperly</span>
				</Link>
				<div className='flex items-center gap-1.5'>
					<Button
						className='text-white/70 hover:bg-transparent hover:text-white'
						nativeButton={false}
						render={<a href={REPOSITORY_URL} rel='noopener' target='_blank' />}
						size='sm'
						variant='ghost'
					>
						{t('landing.header.github')}
					</Button>
					<Button className='rounded-lg bg-white px-3 font-medium text-black hover:bg-white/85' nativeButton={false} render={<a href={`#${WAITLIST_ID}`} />} size='sm'>
						{t('landing.header.joinWaitlist')}
					</Button>
				</div>
			</div>
		</header>
	);
}

/** The footer: the year and the language, and who built Paperly. */
export async function SiteFooter() {
	const t = await getT();
	return (
		<footer>
			<div className='mx-auto flex max-w-[75rem] flex-col items-center gap-3 px-5 py-6 text-muted-foreground text-xs sm:flex-row sm:justify-between sm:px-8'>
				<div className='flex items-center gap-4'>
					<span>{t('landing.footer.rights', { year: YEAR })}</span>
					<LanguageSwitch />
				</div>
				<p>
					{t('landing.footer.builtBy')}{' '}
					<a className='text-foreground underline-offset-4 hover:underline' href={AUTHOR.url} rel='noopener' target='_blank'>
						{AUTHOR.name}
					</a>
				</p>
			</div>
		</footer>
	);
}
